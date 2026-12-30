import { all, run, uid } from '@/lib/db'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/conversations → list newest first */
export async function GET() {
  const conversations = await all(
    `SELECT c.id, c.title, c.mode, c.created_at, c.updated_at,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
     FROM conversations c ORDER BY c.updated_at DESC LIMIT 200`,
  )
  return json({ conversations })
}

/** POST /api/conversations → create empty conversation */
export async function POST(req: Request) {
  const body = await readJson<{ title?: string; mode?: string }>(req)
  const id = uid('conv_')
  const now = Date.now()
  await run('INSERT INTO conversations (id, title, mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
    id, (body.title || 'New conversation').slice(0, 80), body.mode || 'chat', now, now,
  ])
  return json({ id })
}
