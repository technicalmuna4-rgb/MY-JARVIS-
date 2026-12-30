import { all, get, getSetting } from '@/lib/db'
import { providerInfoAsync } from '@/lib/ai'
import { AGENTS } from '@/lib/agents'
import { getProfile } from '@/lib/memory'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/dashboard → everything the overview page needs in one call */
export async function GET() {
  const profile = await getProfile()
  const [convs, msgs, files, workflows, reminders, usage, recentRuns, connectors] = await Promise.all([
    get<{ n: number }>('SELECT COUNT(*) AS n FROM conversations'),
    get<{ n: number }>('SELECT COUNT(*) AS n FROM messages'),
    get<{ n: number }>('SELECT COUNT(*) AS n FROM files'),
    get<{ n: number }>('SELECT COUNT(*) AS n FROM workflows'),
    all('SELECT * FROM reminders WHERE done = 0 ORDER BY due_at ASC LIMIT 5'),
    get<{ n: number; tokens: number }>('SELECT COUNT(*) AS n, COALESCE(SUM(tokens),0) AS tokens FROM usage_log'),
    all(
      `SELECT r.id, r.workflow_id, r.status, r.started_at, r.finished_at, w.name AS workflow_name
       FROM workflow_runs r LEFT JOIN workflows w ON w.id = r.workflow_id
       ORDER BY r.id DESC LIMIT 6`,
    ),
    get<{ n: number }>("SELECT COUNT(*) AS n FROM connectors WHERE status = 'connected'"),
  ])

  const lastMessages = await all(
    `SELECT m.role, m.content, m.agent, m.created_at, c.title AS conversation_title, m.conversation_id
     FROM messages m JOIN conversations c ON c.id = m.conversation_id
     WHERE m.role = 'assistant' ORDER BY m.id DESC LIMIT 4`,
  )

  return json({
    profile,
    provider: await providerInfoAsync(),
    stats: {
      conversations: convs?.n || 0,
      messages: msgs?.n || 0,
      files: files?.n || 0,
      workflows: workflows?.n || 0,
      requests: usage?.n || 0,
      tokens: usage?.tokens || 0,
      connectedApps: connectors?.n || 0,
    },
    agents: AGENTS.map((a) => ({
      id: a.id, name: a.name, role: a.role, description: a.description, color: a.color, capabilities: a.capabilities,
      status: a.id === 'assistant' ? 'ready' : 'ready',
    })),
    reminders,
    recentRuns,
    recentMessages: lastMessages,
  })
}
