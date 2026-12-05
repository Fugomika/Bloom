import { estimateMeal, AiError } from './ai.js'
import { authorize } from './supabase.js'
import * as telegram from './telegram.js'

const MAX_TEXT = 2000
// The client resizes photos to 1200px WebP (~100-300KB); this only stops abuse
const MAX_IMAGE_B64 = 4_000_000
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

async function estimate(request, env) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'AI belum dikonfigurasi di server.' }, 503)

  const user = await authorize(request, env)
  if (!user) return json({ error: 'Tidak diizinkan.' }, 401)

  let body
  try { body = await request.json() } catch { return json({ error: 'Body bukan JSON.' }, 400) }

  const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : ''
  const image = body.image
  const hasImage = image && IMAGE_TYPES.includes(image.media_type) && typeof image.data === 'string'
  if (hasImage && image.data.length > MAX_IMAGE_B64) return json({ error: 'Foto terlalu besar.' }, 413)
  if (!text && !hasImage) return json({ error: 'Isi teks atau foto dulu.' }, 400)

  try {
    return json(await estimateMeal(env, text, hasImage ? image : null))
  } catch (err) {
    if (err instanceof AiError) return json({ error: err.message }, err.status)
    throw err
  }
}

async function telegramRoute(path, request, env, ctx) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.SUPABASE_SERVICE_KEY || !env.ANTHROPIC_API_KEY) {
    return json({ error: 'Bot Telegram belum dikonfigurasi di server.' }, 503)
  }
  if (path === 'webhook') return telegram.webhook(request, env, ctx)

  const user = await authorize(request, env)
  if (!user) return json({ error: 'Tidak diizinkan.' }, 401)
  if (path === 'link') return json({ url: await telegram.linkUrl(env, user, new URL(request.url).origin) })
  if (path === 'setup') return json(await telegram.setup(env, new URL(request.url).origin))
  return json({ error: 'Not found' }, 404)
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

    if (url.pathname === '/api/estimate') return estimate(request, env)
    const tgPath = url.pathname.match(/^\/api\/telegram\/(webhook|link|setup)$/)?.[1]
    if (tgPath) return telegramRoute(tgPath, request, env, ctx)
    return json({ error: 'Not found' }, 404)
  },
}
