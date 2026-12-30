import { run } from '@/lib/db'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: { id: string } }

/** PATCH /api/reminders/[id] → mark done */
export async function PATCH(_req: Request, { params }: Ctx) {
  await run('UPDATE reminders SET done = 1 WHERE id = ?', [params.id])
  return json({ ok: true })
}

/** DELETE /api/reminders/[id] */
export async function DELETE(_req: Request, { params }: Ctx) {
  await run('DELETE FROM reminders WHERE id = ?', [params.id])
  return json({ ok: true })
}
