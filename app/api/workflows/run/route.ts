import { getWorkflow, runWorkflow } from '@/lib/workflows'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** POST /api/workflows/run → { id, input } execute a workflow now */
export async function POST(req: Request) {
  const body = await readJson<{ id?: string; input?: string }>(req)
  if (!body.id) return json({ error: 'id is required' }, { status: 400 })
  const wf = await getWorkflow(body.id)
  if (!wf) return json({ error: 'Workflow not found' }, { status: 404 })
  const result = await runWorkflow(wf, body.input || '')
  return json({ ...result, workflowId: wf.id })
}
