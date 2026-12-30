import { run } from '@/lib/db'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: { id: string } }

/** DELETE /api/memories/[id] */
export async function DELETE(_req: Request, { params }: Ctx) {
  await run('DELETE FROM memories WHERE id = ?', [Number(params.id)])
  return json({ ok: true })
}
