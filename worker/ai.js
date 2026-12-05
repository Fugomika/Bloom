import Anthropic from '@anthropic-ai/sdk'

const MODEL = 'claude-haiku-5-5'

const DIET_RULES = `Ukuran yang dipakai dietisien mereka:
- 1 porsi karbo = 100 g nasi putih = sekitar 175 kkal. Hitung karbo lain dengan setara ini: 1 bungkus mi instan atau bihun = 1 porsi, 2 kentang sedang = 1 porsi, 1 lembar roti tawar sekitar 0,5 porsi. Nasi merah sama dengan nasi putih. Nasi porang sekitar 0,25 porsi per 100 g.
- Protein dalam gram (mis. 1 telur ayam sekitar 6 g, 100 g dada ayam matang sekitar 30 g, 1 potong tempe sedang sekitar 8 g, 1 potong tahu sedang sekitar 4 g).
- Gorengan = jumlah potong makanan yang digoreng terendam minyak: tahu/tempe goreng, bakwan, nugget, ayam goreng, telur dadar atau ceplok goreng, dan sejenisnya. Satu genggam kerupuk dihitung 1. Tumisan dan makanan yang ditulis "no minyak" tidak dihitung.

Cara memperkirakan:
- Kalau berat ditulis, pakai beratnya. Kalau tidak, pakai porsi umum warung atau rumahan Indonesia.
- Masakan bersantan, berkuah gulai, atau berminyak (nasi padang, gudeg, martabak, gorengan) jauh lebih tinggi kalori dari kelihatannya. Jangan meremehkan minyak dan santan, karena itulah yang paling sering membuat perkiraan meleset.
- Kalau tertulis "less kuah", "gak pake kuah", atau sebagian makanan tidak dihabiskan (mis. "makan 9/20"), sesuaikan angkanya.
- Angka dengan "rb" atau "k" (mis. "tempe 5rb") adalah harga beli, bukan jumlah. Pecahan setelah item ("5rb/2", "telor setengah") artinya hanya separuhnya yang dimakan, bukan setengah matang.
- Nama restoran atau merek (mis. Gekikara Ramen, Seindonesia Jumbo, Mixue) berarti porsi restoran itu, bukan versi instan atau rumahan.
- Kalau foto dan teks berbeda, teks yang ditulis orangnya lebih bisa dipercaya untuk jumlah, foto untuk ukuran porsi.`

const NOTE_RULE = `Isi "note" dengan satu sampai dua kalimat bahasa Indonesia yang santai: rincian singkat asumsi porsimu (mis. "Nasi ~150 g (1,5 porsi), 2 telur bulat balado, tempe orek. Kuah dianggap sedikit."). Jangan memberi nasihat diet. Isi "confidence" dengan "low" kalau deskripsi terlalu samar atau porsinya sulit ditebak.`

const ESTIMATE_SYSTEM = `Kamu membantu dua orang di Indonesia mencatat makan untuk program diet dari dokter gizi. Dari deskripsi teks dan/atau foto, perkirakan isi gizi satu kali makan.

${DIET_RULES}

${NOTE_RULE}`

const NUTRITION = {
  cal: { type: 'integer', description: 'Perkiraan total kalori (kkal)' },
  carb: { type: 'number', description: 'Porsi karbo, kelipatan 0,5' },
  protein: { type: 'number', description: 'Protein dalam gram' },
  fried: { type: 'integer', description: 'Jumlah gorengan' },
  note: { type: 'string' },
  confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
}
const NUTRITION_KEYS = Object.keys(NUTRITION)

const ESTIMATE_SCHEMA = {
  type: 'object',
  properties: NUTRITION,
  required: NUTRITION_KEYS,
  additionalProperties: false,
}

export const EXPENSE_CATEGORIES = ['food', 'transport', 'shopping', 'bills', 'fun', 'health', 'education', 'other_exp']
export const INCOME_CATEGORIES = ['salary', 'bonus', 'gift', 'invest', 'other_inc']

const BOT_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: ['meal', 'finance', 'both', 'other'] },
    day_offset: { type: 'integer', description: '0 = hari pesan dikirim, -1 = kemarin, dst.' },
    time: { type: 'string', description: 'Jam makan/transaksi "HH:MM", atau "" kalau tidak disebut' },
    meal_name: { type: 'string', description: 'Deskripsi singkat makanan' },
    ...NUTRITION,
    transactions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['expense', 'income'] },
          amount: { type: 'integer', description: 'Rupiah' },
          category: { type: 'string', enum: [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES] },
          note: { type: 'string' },
        },
        required: ['type', 'amount', 'category', 'note'],
        additionalProperties: false,
      },
    },
    reply: { type: 'string' },
  },
  required: ['kind', 'day_offset', 'time', 'meal_name', ...NUTRITION_KEYS, 'transactions', 'reply'],
  additionalProperties: false,
}

const BOT_SYSTEM = `Kamu adalah bot Telegram pencatat untuk dua orang di Indonesia. Setiap pesan (teks, foto, screenshot, atau transkrip pesan suara) kamu ubah menjadi catatan makan untuk program diet, catatan keuangan, atau keduanya.

Tentukan "kind":
- "meal": orang itu menceritakan apa yang dia makan atau minum, tanpa harga.
- "finance": pengeluaran atau pemasukan yang bukan makanan yang dia makan (bensin, belanja, tagihan, gaji, transfer, struk belanja bulanan, screenshot m-banking atau e-wallet).
- "both": makanan yang dia makan dan harganya disebut (mis. "warteg 18rb nasi tahu tempe", struk restoran berisi makanannya). Catat makannya dan pengeluarannya.
- "other": bukan keduanya (sapaan, pertanyaan). Isi "reply" dengan satu kalimat singkat yang menjelaskan bahwa kamu hanya mencatat makanan dan transaksi.

Untuk makanan:
${DIET_RULES}
Isi "meal_name" dengan deskripsi singkat makanannya dalam kata-kata orangnya. Kalau bukan makanan, isi angka gizi dengan 0, "meal_name" dan "note" dengan "", dan "confidence" dengan "low".
${NOTE_RULE}

Untuk keuangan:
- "amount" dalam rupiah bulat: "18rb" = 18000, "1,5jt" = 1500000, "25k" = 25000.
- Satu transaksi per item yang berbeda kategori atau berbeda waktu. Struk belanja cukup satu transaksi dengan total akhirnya. Screenshot mutasi berisi beberapa transaksi: catat masing-masing.
- Kategori pengeluaran: food (makan dan minum), transport (bensin, ojek, parkir, tol), shopping (belanja barang, kebutuhan rumah), bills (listrik, pulsa, internet, langganan, cicilan), fun (hiburan, nonton, game), health (obat, dokter), education (kuliah, buku, kursus), other_exp.
- Kategori pemasukan: salary, bonus, gift, invest, other_inc.
- "note" transaksi: nama singkat, mis. "Warteg", "Bensin Pertamax", "Shopee: sabun cuci".
- Transfer antar rekening sendiri atau top up e-wallet sendiri bukan pengeluaran: abaikan.
- Kalau tidak ada transaksi, "transactions" berisi array kosong.

Waktu: pesan dikirim pada waktu yang disebut di awal pesan (WIB). "Tadi malam", "td malem", "semalem" yang dikirim pagi atau siang berarti kemarin (day_offset -1), kecuali dikirim malam hari itu juga. "Kemarin" = -1. Isi "time" kalau jamnya disebut atau tersirat (pagi ≈ 07:00, siang ≈ 12:00, sore ≈ 16:00, malam ≈ 19:00), selain itu "".

"reply" hanya diisi untuk kind "other"; selain itu "".`

function clamp(n, max) {
  const v = Number(n)
  return Number.isFinite(v) ? Math.min(Math.max(v, 0), max) : 0
}

export class AiError extends Error {
  constructor(message, status) { super(message); this.status = status }
}

async function callClaude(env, system, schema, content) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  let res
  try {
    res = await client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system,
      output_config: { format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content }],
    })
  } catch (err) {
    console.error('[ai] API error', err?.status, err?.message)
    if (err instanceof Anthropic.RateLimitError) throw new AiError('AI sedang sibuk, coba lagi sebentar.', 429)
    throw new AiError('Gagal menghubungi AI.', 502)
  }
  if (res.stop_reason === 'refusal') throw new AiError('AI menolak memproses catatan ini.', 422)
  const block = res.content.find(b => b.type === 'text')
  try {
    return { out: JSON.parse(block?.text || ''), usage: res.usage }
  } catch {
    console.error('[ai] unparseable output', res.stop_reason)
    throw new AiError('Jawaban AI tidak bisa dibaca, coba lagi.', 502)
  }
}

function nutrition(out) {
  return {
    cal: Math.round(clamp(out.cal, 10000)),
    carb: Math.round(clamp(out.carb, 50) * 2) / 2,
    protein: Math.round(clamp(out.protein, 500)),
    fried: Math.round(clamp(out.fried, 50)),
    note: String(out.note || '').slice(0, 500),
    confidence: ['low', 'medium', 'high'].includes(out.confidence) ? out.confidence : 'low',
  }
}

function buildContent(text, image, fallback) {
  const content = []
  if (image) content.push({ type: 'image', source: { type: 'base64', media_type: image.media_type, data: image.data } })
  content.push({ type: 'text', text: text || fallback })
  return content
}

export async function estimateMeal(env, text, image) {
  const content = buildContent(text && `Catatan makan: ${text}`, image, 'Tidak ada catatan teks, perkirakan dari foto saja.')
  const { out, usage } = await callClaude(env, ESTIMATE_SYSTEM, ESTIMATE_SCHEMA, content)
  return { ...nutrition(out), usage: { input: usage.input_tokens, output: usage.output_tokens } }
}

export async function parseBotMessage(env, text, image, sentAt) {
  const header = `Dikirim: ${sentAt}.`
  const content = buildContent(text ? `${header}\nPesan: ${text}` : '', image, `${header}\nTidak ada teks, baca dari gambarnya saja.`)
  const { out } = await callClaude(env, BOT_SYSTEM, BOT_SCHEMA, content)
  const kind = ['meal', 'finance', 'both', 'other'].includes(out.kind) ? out.kind : 'other'
  const categories = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]
  return {
    kind,
    dayOffset: Math.max(-7, Math.min(0, Math.round(Number(out.day_offset) || 0))),
    time: /^\d{2}:\d{2}$/.test(out.time || '') ? out.time : '',
    mealName: String(out.meal_name || '').slice(0, 300),
    ...nutrition(out),
    transactions: (Array.isArray(out.transactions) ? out.transactions : []).slice(0, 15)
      .map(t => {
        const type = t.type === 'income' ? 'income' : 'expense'
        const valid = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
        return {
          type,
          amount: Math.round(clamp(t.amount, 1e10)),
          category: categories.includes(t.category) && valid.includes(t.category) ? t.category : (type === 'income' ? 'other_inc' : 'other_exp'),
          note: String(t.note || '').slice(0, 200),
        }
      })
      .filter(t => t.amount > 0),
    reply: String(out.reply || '').slice(0, 300),
  }
}
