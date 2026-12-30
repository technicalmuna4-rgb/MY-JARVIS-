import { all, run, uid } from '@/lib/db'
import { listWorkflows, WORKFLOW_TEMPLATES } from '@/lib/workflows'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/workflows → list + templates */
export async function GET() {
  return json({ workflows: await listWorkflows(), templates: WORKFLOW_TEMPLATES })
}

type Body = {
  name?: string
  description?: string
  trigger?: string
  schedule?: string | null
  steps?: any[]
  enabled?: boolean
  templateIndex?: number
}

/** POST /api/workflows → create from body or from a template */
export async function POST(req: Request) {
  const body = await readJson<Body>(req)
  let src: Partial<Body> = body
  if (typeof body.templateIndex === 'number') src = WORKFLOW_TEMPLATES[body.templateIndex] || {}
  if (!src.name || !Array.isArray(src.steps)) return json({ error: 'name and steps are required' }, { status: 400 })

  const id = uid('wf_')
  await run(
    'INSERT INTO workflows (id, name, description, trigger, steps, schedule, enabled, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, src.name, src.description || '', src.trigger || 'manual', JSON.stringify(src.steps), src.schedule || null, src.enabled === false ? 0 : 1, Date.now()],
  )
  return json({ id })
}
