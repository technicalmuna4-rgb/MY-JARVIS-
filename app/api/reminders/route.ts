import { all, run, uid } from '@/lib/db'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/reminders */
export async function GET() {
  const reminders = await all('SELECT * FROM reminders ORDER BY done ASC, due_at ASC LIMIT 100')
  return json({ reminders })
}

/** POST /api/reminders → { text, dueAt?, repeat? } */
export async function POST(req: Request) {
  const body = await readJson<{ text?: string; dueAt?: number; repeat?: string }>(req)
  if (!body.text?.trim()) return json({ error: 'text is required' }, { status: 400 })
  const id = uid('rem_')
  await run('INSERT INTO reminders (id, text, due_at, repeat, done, created_at) VALUES (?, ?, ?, ?, 0, ?)', [
    id, body.text.trim().slice(0, 300), body.dueAt || Date.now() + 3600_000, body.repeat || 'once', Date.now(),
  ])
  return json({ id })
}
