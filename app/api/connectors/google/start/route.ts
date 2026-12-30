import { json, originOf } from '@/lib/http'
import { GOOGLE_SCOPES } from '@/lib/connectors'

export const dynamic = 'force-dynamic'

/**
 * GET /api/connectors/google/start
 * Redirects to Google's OAuth consent screen. Needs GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET.
 */
export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) {
    return json({
      error: 'Google OAuth is not configured.',
      hint: 'Create a free OAuth client at console.cloud.google.com → APIs & Services → Credentials, then set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local. See README → Google Workspace setup.',
    }, { status: 400 })
  }
  const redirectUri = `${originOf(req)}/api/connectors/callback/google`
  const state = Math.random().toString(36).slice(2)
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', GOOGLE_SCOPES)
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent')
  url.searchParams.set('state', state)
  return Response.redirect(url.toString(), 302)
}
