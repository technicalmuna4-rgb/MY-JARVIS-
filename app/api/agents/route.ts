import { AGENTS } from '@/lib/agents'
import { providerInfoAsync } from '@/lib/ai'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/agents → catalog + provider status */
export async function GET() {
  return json({
    agents: AGENTS.map((a) => ({ id: a.id, name: a.name, role: a.role, description: a.description, color: a.color, capabilities: a.capabilities })),
    provider: await providerInfoAsync(),
  })
}
