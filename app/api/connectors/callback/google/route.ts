import { run, setSetting } from '@/lib/db'
import { originOf } from '@/lib/http'

export const dynamic = 'force-dynamic'

const GOOGLE_CONNECTORS = ['gmail', 'google-calendar', 'google-drive', 'google-docs', 'google-sheets']

/** GET /api/connectors/callback/google?code=... → trade code for tokens, mark Google services connected */
export async function GET(req: Request) {
  const u = new URL(req.url)
  const code = u.searchParams.get('code')
  const err = u.searchParams.get('error')
  const home = new URL('/', originOf(req))
  if (err) { home.searchParams.set('google', 'error'); return Response.redirect(home.toString(), 302) }
  if (!code) { home.searchParams.set('google', 'error'); return Response.redirect(home.toString(), 302) }

  const redirectUri = `${originOf(req)}/api/connectors/callback/google`
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })
  if (!res.ok) { home.searchParams.set('google', 'error'); return Response.redirect(home.toString(), 302) }
  const token = await res.json() as any

  // who is this?
  let account = 'Google account'
  try {
    const me = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` } })
    if (me.ok) { const j = await me.json() as any; account = j.email || j.name || account }
  } catch { /* optional */ }

  await setSetting('google_token', {
    access_token: token.access_token,
    refresh_token: token.refresh_token || null,
    expires_at: Date.now() + (token.expires_in || 3600) * 1000,
    account,
  })
  for (const id of GOOGLE_CONNECTORS) {
    const exists = await (await import('@/lib/db')).get('SELECT id FROM connectors WHERE id = ?', [id])
    if (exists) await run("UPDATE connectors SET status = 'connected', account = ?, connected_at = ? WHERE id = ?", [account, Date.now(), id])
    else await run("INSERT INTO connectors (id, name, category, status, account, connected_at) VALUES (?, ?, 'Google Workspace', 'connected', ?, ?)", [id, id, account, Date.now()])
  }
  home.searchParams.set('google', 'connected')
  return Response.redirect(home.toString(), 302)
}
