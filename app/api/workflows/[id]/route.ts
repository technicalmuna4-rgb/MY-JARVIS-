import { all, get, run } from '@/lib/db'
import { rowToWorkflow } from '@/lib/workflows'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: { id: string } }

/** GET /api/workflows/[id] → workflow + recent runs */
export async function GET(_req: Request, { params }: Ctx) {
  const row = await get('SELECT * FROM workflows WHERE id = ?', [params.id])
  if (!row) return json({ error: 'Not found' }, { status: 404 })
  const runs = await all('SELECT * FROM workflow_runs WHERE workflow_id = ? ORDER BY id DESC LIMIT 20', [params.id])
  return json({ workflow: rowToWorkflow(row), runs: runs.map((r: any) => ({ ...r, log: JSON.parse(r.log || '[]') })) })
}

/** PATCH /api/workflows/[id] → edit / toggle */
export async function PATCH(req: Request, { params }: Ctx) {
  const body = await readJson<any>(req)
  const cur = await get('SELECT * FROM workflows WHERE id = ?', [params.id])
  if (!cur) return json({ error: 'Not found' }, { status: 404 })
  const next = {
    name: body.name ?? cur.name,
    description: body.description ?? cur.description,
    trigger: body.trigger ?? cur.trigger,
    schedule: body.schedule !== undefined ? body.schedule : cur.schedule,
    steps: body.steps ? JSON.stringify(body.steps) : cur.steps,
    enabled: body.enabled !== undefined ? (body.enabled ? 1 : 0) : cur.enabled,
  }
  await run('UPDATE workflows SET name = ?, description = ?, trigger = ?, schedule = ?, steps = ?, enabled = ? WHERE id = ?', [
    next.name, next.description, next.trigger, next.schedule, next.steps, next.enabled, params.id,
  ])
  return json({ ok: true })
}

/** DELETE /api/workflows/[id] */
export async function DELETE(_req: Request, { params }: Ctx) {
  await run('DELETE FROM workflow_runs WHERE workflow_id = ?', [params.id])
  await run('DELETE FROM workflows WHERE id = ?', [params.id])
  return json({ ok: true })
}
