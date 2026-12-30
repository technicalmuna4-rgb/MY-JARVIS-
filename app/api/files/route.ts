import { all, run, uid } from '@/lib/db'
import { json, readJson } from '@/lib/http'
import { chat } from '@/lib/ai'

export const dynamic = 'force-dynamic'

/** GET /api/files?q=search */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get('q') || '').trim()
  const rows = q
    ? await all('SELECT id, name, mime, size, summary, created_at FROM files WHERE name LIKE ? OR content LIKE ? ORDER BY created_at DESC LIMIT 200', [`%${q}%`, `%${q}%`])
    : await all('SELECT id, name, mime, size, summary, created_at FROM files ORDER BY created_at DESC LIMIT 200')
  return json({ files: rows })
}

type Body = { name?: string; content?: string; mime?: string; summarize?: boolean }

/** POST /api/files → save a text file (optionally AI-summarised) */
export async function POST(req: Request) {
  const body = await readJson<Body>(req)
  const content = (body.content || '').trim()
  if (!content) return json({ error: 'content is required (text files only)' }, { status: 400 })
  const name = (body.name || `note-${new Date().toISOString().slice(0, 10)}.md`).slice(0, 160)

  let summary = content.slice(0, 200)
  if (body.summarize !== false && content.length > 400) {
    try {
      summary = await chat([
        { role: 'system', content: 'Summarise the document in 2 concise sentences. No preamble.' },
        { role: 'user', content: content.slice(0, 6000) },
      ], { maxTokens: 180 })
    } catch { /* keep the plain summary */ }
  }

  const id = uid('file_')
  await run('INSERT INTO files (id, name, mime, size, content, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    id, name, body.mime || 'text/markdown', content.length, content, summary, Date.now(),
  ])
  return json({ id, name, summary })
}
