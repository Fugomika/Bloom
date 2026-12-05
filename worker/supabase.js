// Caller-scoped checks use the user's own token so RLS decides; the service key is only
// used by the Telegram bot, which has no Supabase session of its own.

export async function authorize(request, env) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const headers = { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}` }

  const userRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers })
  if (!userRes.ok) return null
  const user = await userRes.json()

  const pairRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/partners?select=user_id&user_id=eq.${encodeURIComponent(user.id)}`,
    { headers },
  )
  if (!pairRes.ok) return null
  const rows = await pairRes.json()
  return rows.length ? user : null
}

function serviceHeaders(env, extra = {}) {
  const key = env.SUPABASE_SERVICE_KEY
  // New-style sb_secret_ keys go in apikey only; legacy service_role JWTs also need Authorization
  const headers = { apikey: key, ...extra }
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`
  return headers
}

export async function rest(env, path, { method = 'GET', body, prefer } = {}) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: serviceHeaders(env, {
      'content-type': 'application/json',
      ...(prefer ? { prefer } : {}),
    }),
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`[supabase] ${method} ${path.split('?')[0]} ${res.status} ${await res.text()}`)
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

export async function uploadObject(env, path, bytes, contentType) {
  const res = await fetch(`${env.SUPABASE_URL}/storage/v1/object/wardrobe/${path}`, {
    method: 'POST',
    headers: serviceHeaders(env, { 'content-type': contentType }),
    body: bytes,
  })
  if (!res.ok) throw new Error(`[storage] upload ${res.status} ${await res.text()}`)
}

export async function removeObject(env, path) {
  await fetch(`${env.SUPABASE_URL}/storage/v1/object/wardrobe`, {
    method: 'DELETE',
    headers: serviceHeaders(env, { 'content-type': 'application/json' }),
    body: JSON.stringify({ prefixes: [path] }),
  })
}
