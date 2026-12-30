import { all, get, run } from '@/lib/db'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

type Ctx = { params: { id: string } }

/** GET /api/conversations/[id] → conversation + messages */
export async function GET(_req: Request, { params }: Ctx) {
  const conversation = await get('SELECT * FROM conversations WHERE id = ?', [params.id])
  if (!conversation) return json({ error: 'Not found' }, { status: 404 })
  const messages = await all(
    'SELECT id, role, content, agent, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC',
    [params.id],
  )
  return json({ conversation, messages })
}

/** PATCH /api/conversations/[id] → rename */
export async function PATCH(req: Request, { params }: Ctx) {
  const body = await readJson<{ title?: string }>(req)
  if (body.title) await run('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?', [body.title.slice(0, 120), Date.now(), params.id])
  return json({ ok: true })
}

/** DELETE /api/conversations/[id] */
export async function DELETE(_req: Request, { params }: Ctx) {
  await run('DELETE FROM messages WHERE conversation_id = ?', [params.id])
  await run('DELETE FROM conversations WHERE id = ?', [params.id])
  return json({ ok: true })
}
