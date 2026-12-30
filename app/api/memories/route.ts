import { addMemory, listMemories } from '@/lib/memory'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/memories */
export async function GET() {
  return json({ memories: await listMemories(100) })
}

/** POST /api/memories → { content } */
export async function POST(req: Request) {
  const body = await readJson<{ content?: string }>(req)
  if (!body.content?.trim()) return json({ error: 'content is required' }, { status: 400 })
  await addMemory(body.content)
  return json({ ok: true, memories: await listMemories(100) })
}
