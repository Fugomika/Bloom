import { Buffer } from 'node:buffer'
import { parseBotMessage, AiError } from './ai.js'
import { rest, uploadObject, removeObject } from './supabase.js'

const WHISPER = '@cf/openai/whisper-large-v3-turbo'
const MAX_IMAGE_BYTES = 3_500_000
const MAX_AUDIO_SECONDS = 180
const MAX_AUDIO_BYTES = 5_000_000
const LINK_TTL = 30 * 60
const WIB_OFFSET = 7 * 3600 * 1000
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const CATEGORY_LABELS = {
  food: 'Makanan', transport: 'Transport', shopping: 'Belanja', bills: 'Tagihan', fun: 'Hiburan',
  health: 'Kesehatan', education: 'Pendidikan', other_exp: 'Lainnya',
  salary: 'Gaji', bonus: 'Bonus', gift: 'Hadiah', invest: 'Investasi', other_inc: 'Lainnya',
}
const DEFAULT_TARGETS = { carb: 5, protein: 80, fried: 2 }
const HELP = `Kirim apa saja yang kamu makan atau bayar: teks, foto makanan, foto struk, screenshot transfer, atau pesan suara.

• Makanan → masuk Diet, langsung dihitung AI
• Transaksi → masuk Finance
• Makanan + harga → masuk keduanya

/hariini — rekap hari ini
/batal — hapus catatan terakhir dari bot`

// ── Signing: every bot secret is derived from the bot token, so there is only one secret to manage ──

async function hmac(env, label, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${label}:${env.TELEGRAM_BOT_TOKEN}`),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)))
}

export async function webhookSecret(env) {
  return Buffer.from(await hmac(env, 'webhook', 'bloom')).toString('hex').slice(0, 48)
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// Deep-link payloads are limited to 64 chars of [A-Za-z0-9_-]: 32 hex user id + 7 base36 expiry + 16 sig
async function makeLinkCode(env, userId) {
  const body = userId.replace(/-/g, '') + (Math.floor(Date.now() / 1000) + LINK_TTL).toString(36).padStart(7, '0')
  const sig = Buffer.from(await hmac(env, 'link', body)).toString('base64url').slice(0, 16)
  return body + sig
}

async function readLinkCode(env, code) {
  if (!/^[0-9a-f]{32}[0-9a-z]{7}[A-Za-z0-9_-]{16}$/.test(code || '')) return null
  const body = code.slice(0, 39)
  const sig = Buffer.from(await hmac(env, 'link', body)).toString('base64url').slice(0, 16)
  if (!safeEqual(sig, code.slice(39))) return null
  if (parseInt(body.slice(32), 36) < Date.now() / 1000) return null
  const h = body.slice(0, 32)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// ── Telegram API ──

async function tg(env, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!data.ok) throw new Error(`[telegram] ${method} ${data.description}`)
  return data.result
}

async function download(env, fileId) {
  const file = await tg(env, 'getFile', { file_id: fileId })
  const res = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${file.file_path}`)
  if (!res.ok) throw new Error(`[telegram] download ${res.status}`)
  return new Uint8Array(await res.arrayBuffer())
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function reply(env, msg, html) {
  return tg(env, 'sendMessage', {
    chat_id: msg.chat.id,
    text: html,
    parse_mode: 'HTML',
    reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true },
    link_preview_options: { is_disabled: true },
  })
}

// ── Dates (Asia/Jakarta has no DST) ──

function wib(unixMs) {
  const d = new Date(unixMs + WIB_OFFSET)
  const pad = n => String(n).padStart(2, '0')
  return {
    date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
    label: `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} pukul ${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())} WIB`,
  }
}

function dayName(date, todayDate) {
  if (date === todayDate) return 'hari ini'
  const d = new Date(date + 'T00:00:00Z')
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`
}

const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID')
const fmt = n => (Math.round((n || 0) * 10) / 10).toLocaleString('id-ID')

// ── Data ──

async function dayTotals(env, userId, date) {
  const [meals, settings] = await Promise.all([
    rest(env, `meals?select=name,time,cal,carb,protein,fried&user_id=eq.${userId}&date=eq.${date}&order=time.asc.nullsfirst`),
    rest(env, `settings?select=calorie_goal,diet_targets&user_id=eq.${userId}`),
  ])
  const s = settings[0] || {}
  const t = { kcal: s.calorie_goal || 2000, ...DEFAULT_TARGETS, ...(s.diet_targets || {}) }
  const sum = k => meals.reduce((a, m) => a + (Number(m[k]) || 0), 0)
  const line = `${fmt(sum('cal'))}/${fmt(t.kcal)} kkal · ${fmt(sum('carb'))}/${fmt(t.carb)} karbo · ${fmt(sum('protein'))}/${fmt(t.protein)} g protein · ${fmt(sum('fried'))}/${fmt(t.fried)} gorengan`
  return { meals, line, over: sum('cal') > t.kcal }
}

// ── Handlers ──

async function handleStart(env, msg, code) {
  const userId = code ? await readLinkCode(env, code) : null
  if (!userId) {
    return reply(env, msg, code
      ? 'Link-nya sudah kedaluwarsa atau tidak valid. Buka Bloom → Diet → <b>Hubungkan Telegram</b> lagi.'
      : 'Halo! Buka Bloom → Diet → <b>Hubungkan Telegram</b> untuk menghubungkan akunmu.')
  }
  const pair = await rest(env, `partners?select=my_name&user_id=eq.${userId}`)
  if (!pair.length) return reply(env, msg, 'Akun ini tidak bisa memakai bot.')
  await rest(env, `telegram_links?or=(tg_id.eq.${msg.from.id},user_id.eq.${userId})`, { method: 'DELETE' })
  await rest(env, 'telegram_links', { method: 'POST', body: { tg_id: msg.from.id, user_id: userId } })
  return reply(env, msg, `Terhubung sebagai <b>${esc(pair[0].my_name || 'kamu')}</b> ✅\n\n${esc(HELP)}`)
}

async function handleToday(env, msg, userId) {
  const now = wib(Date.now())
  const [{ meals, line }, txs] = await Promise.all([
    dayTotals(env, userId, now.date),
    rest(env, `finance_transactions?select=type,amount,category,note&user_id=eq.${userId}&date=eq.${now.date}&category=neq.adjust&order=at.asc`),
  ])
  const parts = ['<b>Rekap hari ini</b>']
  parts.push(meals.length
    ? meals.map(m => `• ${m.time ? m.time + ' ' : ''}${esc(m.name)}${m.cal != null ? ` — ${fmt(m.cal)} kkal` : ' — <i>belum dihitung</i>'}`).join('\n') + `\n${line}`
    : 'Belum ada catatan makan.')
  if (txs.length) {
    const out = txs.filter(t => t.type === 'expense').reduce((a, t) => a + Number(t.amount), 0)
    parts.push(txs.map(t => `${t.type === 'income' ? '💰' : '💸'} ${rp(t.amount)} · ${esc(t.note || CATEGORY_LABELS[t.category] || '')}`).join('\n') + `\nTotal keluar: <b>${rp(out)}</b>`)
  }
  return reply(env, msg, parts.join('\n\n'))
}

async function handleUndo(env, msg, link) {
  const b = link.last_batch
  if (!b || (!b.meals?.length && !b.txs?.length)) return reply(env, msg, 'Tidak ada catatan dari bot yang bisa dibatalkan.')
  const uid = link.user_id
  if (b.meals?.length) {
    const meals = await rest(env, `meals?id=in.(${b.meals.join(',')})&user_id=eq.${uid}`, { method: 'DELETE', prefer: 'return=representation' })
    await Promise.all(meals.filter(m => m.image_path).map(m => removeObject(env, m.image_path)))
  }
  if (b.txs?.length) await rest(env, `finance_transactions?id=in.(${b.txs.join(',')})&user_id=eq.${uid}`, { method: 'DELETE' })
  await rest(env, `telegram_links?tg_id=eq.${msg.from.id}`, { method: 'PATCH', body: { last_batch: null } })
  const what = [b.meals?.length && `${b.meals.length} catatan makan`, b.txs?.length && `${b.txs.length} transaksi`].filter(Boolean).join(' dan ')
  return reply(env, msg, `Dibatalkan: ${what}. 🗑`)
}

async function transcribe(env, bytes) {
  const res = await env.AI.run(WHISPER, { audio: Buffer.from(bytes).toString('base64'), language: 'id' })
  return (res?.text || '').trim()
}

async function handleEntry(env, msg, link) {
  const userId = link.user_id
  tg(env, 'sendChatAction', { chat_id: msg.chat.id, action: 'typing' }).catch(() => {})

  let text = (msg.text || msg.caption || '').trim()
  let transcript = ''
  let image = null
  let imageBytes = null

  const voice = msg.voice || msg.audio || (msg.document?.mime_type?.startsWith('audio/') ? msg.document : null)
  if (voice) {
    if (voice.duration > MAX_AUDIO_SECONDS || voice.file_size > MAX_AUDIO_BYTES) return reply(env, msg, 'Pesan suaranya kepanjangan, maksimal 3 menit ya.')
    transcript = await transcribe(env, await download(env, voice.file_id))
    if (!transcript) return reply(env, msg, 'Suaranya tidak kedengaran jelas, coba ulangi atau ketik saja.')
    text = [transcript, text].filter(Boolean).join('\n')
  }

  const photo = msg.photo?.at(-1)
  const doc = msg.document?.mime_type && ['image/jpeg', 'image/png', 'image/webp'].includes(msg.document.mime_type) ? msg.document : null
  const pic = photo || doc
  if (pic) {
    if (pic.file_size > MAX_IMAGE_BYTES) return reply(env, msg, 'Gambarnya terlalu besar, coba kirim sebagai foto biasa (bukan file).')
    imageBytes = await download(env, pic.file_id)
    image = { media_type: doc ? doc.mime_type : 'image/jpeg', data: Buffer.from(imageBytes).toString('base64') }
  }

  if (!text && !image) return reply(env, msg, esc(HELP))

  const sent = wib(msg.date * 1000)
  const p = await parseBotMessage(env, text.slice(0, 2000), image, sent.label)
  if (p.kind === 'other') return reply(env, msg, esc(p.reply || HELP))

  const when = wib(msg.date * 1000 + p.dayOffset * 86400_000)
  const date = when.date
  const time = p.time || (p.dayOffset === 0 ? sent.time : null)
  const batch = { meals: [], txs: [] }
  const lines = []
  if (transcript) lines.push(`🎙 <i>“${esc(transcript)}”</i>`)

  if (p.kind === 'meal' || p.kind === 'both') {
    const id = crypto.randomUUID()
    let image_path = ''
    if (imageBytes) {
      const ext = image.media_type.split('/')[1].replace('jpeg', 'jpg')
      image_path = `${userId}/meals/${id}-${Date.now()}.${ext}`
      await uploadObject(env, image_path, imageBytes, image.media_type)
    }
    await rest(env, 'meals', {
      method: 'POST',
      body: {
        id, user_id: userId, date, time, name: (p.mealName || text || 'Makan').slice(0, 300),
        cal: p.cal, carb: p.carb, protein: p.protein, fried: p.fried, image_path, type: 'snack', at: Date.now(),
      },
    })
    batch.meals.push(id)
    const { line, over } = await dayTotals(env, userId, date)
    lines.push(
      `🍽 <b>${esc(p.mealName || text)}</b>${date !== sent.date || time ? ` <i>(${dayName(date, sent.date)}${time ? ' ' + time : ''})</i>` : ''}`,
      `≈ <b>${fmt(p.cal)} kkal</b> · ${fmt(p.carb)} karbo · ${fmt(p.protein)} g protein · ${fmt(p.fried)} gorengan${p.confidence === 'low' ? ' <i>(tebakan kasar)</i>' : ''}`,
      p.note ? `<i>${esc(p.note)}</i>` : '',
      `\n📊 ${date === sent.date ? 'Hari ini' : 'Total ' + dayName(date, sent.date)}: ${line}${over ? ' ⚠️' : ''}`,
    )
  }

  if ((p.kind === 'finance' || p.kind === 'both') && p.transactions.length) {
    const rows = p.transactions.map(t => ({ id: crypto.randomUUID(), user_id: userId, ...t, date, at: Date.now() }))
    await rest(env, 'finance_transactions', { method: 'POST', body: rows })
    batch.txs.push(...rows.map(r => r.id))
    rows.forEach((t, i) => {
      lines.push(`${i === 0 && lines.length ? '\n' : ''}${t.type === 'income' ? '💰' : '💸'} <b>${rp(t.amount)}</b> · ${CATEGORY_LABELS[t.category]} · ${esc(t.note)}`)
    })
  }

  if (!batch.meals.length && !batch.txs.length) return reply(env, msg, 'Aku tidak menemukan makanan atau nominal transaksi di situ. Coba tulis lebih jelas ya.')

  await rest(env, `telegram_links?tg_id=eq.${msg.from.id}`, { method: 'PATCH', body: { last_batch: batch } })
  lines.push('\n<i>Salah? /batal</i>')
  return reply(env, msg, lines.filter(l => l !== '').join('\n'))
}

async function handleUpdate(env, update) {
  const msg = update.message
  if (!msg?.from || msg.from.is_bot) return
  // An album arrives as one update per photo with the caption on just one of them; read that one
  // so a single meal is not logged several times
  if (msg.media_group_id && !msg.caption) return
  const text = (msg.text || '').trim()
  try {
    const start = text.match(/^\/start(?:@\w+)?(?:\s+(\S+))?$/)
    if (start) return await handleStart(env, msg, start[1])

    const links = await rest(env, `telegram_links?select=user_id,last_batch&tg_id=eq.${msg.from.id}`)
    // Unlinked senders get no AI, so strangers who find the bot cannot spend credit
    if (!links.length) return await reply(env, msg, 'Akun Telegram ini belum terhubung. Buka Bloom → Diet → <b>Hubungkan Telegram</b>.')
    const link = links[0]

    const cmd = text.match(/^\/(\w+)/)?.[1]
    if (cmd === 'batal') return await handleUndo(env, msg, link)
    if (cmd === 'hariini') return await handleToday(env, msg, link.user_id)
    if (cmd) return await reply(env, msg, esc(HELP))
    await handleEntry(env, msg, link)
  } catch (err) {
    console.error('[telegram]', err?.message || err)
    const text = err instanceof AiError ? err.message : 'Ada error, catatan belum tersimpan. Coba lagi ya.'
    await reply(env, msg, esc(text)).catch(() => {})
  }
}

// ── HTTP endpoints ──

export async function webhook(request, env, ctx) {
  const got = request.headers.get('x-telegram-bot-api-secret-token') || ''
  if (!safeEqual(got, await webhookSecret(env))) return new Response('forbidden', { status: 403 })
  const update = await request.json()
  // Reply to Telegram immediately; AI calls take seconds and a slow webhook gets retried
  ctx.waitUntil(handleUpdate(env, update))
  return new Response('ok')
}

// Re-registering the webhook here means a rotated bot token heals itself the next time
// someone presses "Hubungkan Telegram"
export async function linkUrl(env, user, origin) {
  const { username } = await setup(env, origin)
  return `https://t.me/${username}?start=${await makeLinkCode(env, user.id)}`
}

export async function setup(env, origin) {
  // Local `wrangler dev` must never repoint the production bot at localhost
  if (!origin.startsWith('https://')) return { username: (await tg(env, 'getMe', {})).username }
  await tg(env, 'setWebhook', {
    url: `${origin}/api/telegram/webhook`,
    secret_token: await webhookSecret(env),
    allowed_updates: ['message'],
  })
  await tg(env, 'setMyCommands', {
    commands: [
      { command: 'hariini', description: 'Rekap makan dan pengeluaran hari ini' },
      { command: 'batal', description: 'Hapus catatan terakhir dari bot' },
    ],
  })
  const me = await tg(env, 'getMe', {})
  return { username: me.username }
}
