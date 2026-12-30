import { all, get, run, uid, getSetting, setSetting } from '@/lib/db'
import { CONNECTORS, seedConnectorRows } from '@/lib/connectors'
import { providerInfoAsync } from '@/lib/ai'
import { getProfile, listMemories } from '@/lib/memory'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'

/**
 * GET /api/bootstrap
 * Single call the client makes on boot: profile, provider, connectors, counts.
 * Also seeds the connector catalog the first time it runs.
 */
export async function GET() {
  // seed connectors once
  const seeded = await getSetting('connectors_seeded', false)
  if (!seeded) {
    for (const c of seedConnectorRows()) {
      await run(
        'INSERT OR IGNORE INTO connectors (id, name, category, status, connected_at) VALUES (?, ?, ?, ?, ?)',
        [c.id, c.name, c.category, c.status, c.connected_at],
      )
    }
    await setSetting('connectors_seeded', true)
  }

  // keep catalog names/categories fresh without losing status
  const existing = await all<{ id: string }>('SELECT id FROM connectors')
  const existingIds = new Set(existing.map((e) => e.id))
  for (const c of CONNECTORS) {
    if (!existingIds.has(c.id)) {
      await run('INSERT OR IGNORE INTO connectors (id, name, category, status, connected_at) VALUES (?, ?, ?, ?, ?)', [
        c.id, c.name, c.category, c.builtin ? 'connected' : 'disconnected', c.builtin ? Date.now() : null,
      ])
    }
  }

  const connectors = await all<any>(
    'SELECT id, name, category, status, account, connected_at FROM connectors ORDER BY category, name',
  )
  const connected = connectors.filter((c) => c.status === 'connected').length
  const profile = await getProfile()
  const counts = {
    conversations: (await get<{ n: number }>('SELECT COUNT(*) AS n FROM conversations'))?.n || 0,
    messages: (await get<{ n: number }>('SELECT COUNT(*) AS n FROM messages'))?.n || 0,
    files: (await get<{ n: number }>('SELECT COUNT(*) AS n FROM files'))?.n || 0,
    workflows: (await get<{ n: number }>('SELECT COUNT(*) AS n FROM workflows'))?.n || 0,
    memories: (await get<{ n: number }>('SELECT COUNT(*) AS n FROM memories'))?.n || 0,
  }
  const googleConnected = !!(await getSetting<any>('google_token', null))?.access_token

  return json({
    profile,
    provider: await providerInfoAsync(),
    connectors,
    connectedCount: connected,
    totalConnectors: connectors.length,
    counts,
    googleConnected,
    memories: await listMemories(20),
  })
}
