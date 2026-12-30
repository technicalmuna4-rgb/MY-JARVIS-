import { get, run } from '@/lib/db'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: { id: string } }

/** GET /api/files/[id] → full file */
export async function GET(_req: Request, { params }: Ctx) {
  const file = await get('SELECT * FROM files WHERE id = ?', [params.id])
  if (!file) return json({ error: 'Not found' }, { status: 404 })
  return json({ file })
}

/** DELETE /api/files/[id] */
export async function DELETE(_req: Request, { params }: Ctx) {
  await run('DELETE FROM files WHERE id = ?', [params.id])
  return json({ ok: true })
}
