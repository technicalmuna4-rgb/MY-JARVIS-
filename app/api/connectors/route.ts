import { all, get, run } from '@/lib/db'
import { CONNECTORS, findConnector } from '@/lib/connectors'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/connectors → merged catalog + live status */
export async function GET() {
  const rows = await all<any>('SELECT id, status, account, connected_at FROM connectors')
  const byId = new Map(rows.map((r) => [r.id, r]))
  const connectors = CONNECTORS.map((c) => {
    const r = byId.get(c.id)
    return { ...c, status: r?.status || 'disconnected', account: r?.account || null, connected_at: r?.connected_at || null }
  })
  return json({
    connectors,
    connected: connectors.filter((c) => c.status === 'connected').length,
    total: connectors.length,
    googleConnected: !!(await get<any>("SELECT value FROM settings WHERE key = 'google_token'")),
  })
}

type Body = { id: string; action: 'connect' | 'disconnect'; account?: string; config?: Record<string, any> }

/** POST /api/connectors → connect / disconnect an app */
export async function POST(req: Request) {
  const body = await readJson<Body>(req)
  const def = findConnector(body.id)
  if (!def) return json({ error: 'Unknown connector' }, { status: 404 })

  if (body.action === 'disconnect') {
    if (def.id.startsWith('google-') || def.id === 'youtube') {
      // google services share one token: only disconnect when disconnecting all
    }
    await run("UPDATE connectors SET status = 'disconnected', config = NULL, connected_at = NULL WHERE id = ?", [def.id])
    return json({ ok: true, id: def.id, status: 'disconnected' })
  }

  if (def.kind === 'oauth' && def.category === 'Google Workspace') {
    return json({ error: 'Use Google OAuth (Connect Google button) for this app.', needsOAuth: true }, { status: 400 })
  }

  const exists = await get('SELECT id FROM connectors WHERE id = ?', [def.id])
  const now = Date.now()
  const config = body.config ? JSON.stringify(body.config) : null
  if (exists) {
    await run("UPDATE connectors SET status = 'connected', account = ?, config = COALESCE(?, config), connected_at = ? WHERE id = ?", [
      body.account || 'Connected', config, now, def.id,
    ])
  } else {
    await run('INSERT INTO connectors (id, name, category, status, account, config, connected_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      def.id, def.name, def.category, 'connected', body.account || 'Connected', config, now,
    ])
  }
  return json({ ok: true, id: def.id, status: 'connected' })
}
