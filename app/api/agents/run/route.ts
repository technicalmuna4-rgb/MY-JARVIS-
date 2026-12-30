import { runResearch, runImageAgent, getAgent } from '@/lib/agents'
import { chat, ChatMessage } from '@/lib/ai'
import { run as dbRun, uid } from '@/lib/db'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Body = { agent: string; input: string; size?: 'square' | 'landscape' | 'portrait'; save?: boolean }

/** POST /api/agents/run → run a specialized agent once */
export async function POST(req: Request) {
  const body = await readJson<Body>(req)
  const input = (body.input || '').trim()
  if (!input) return json({ error: 'input is required' }, { status: 400 })
  const agent = getAgent(body.agent || 'assistant')

  try {
    if (agent.id === 'research') {
      const r = await runResearch(input)
      return json({ agent: agent.id, type: 'text', output: r.answer, sources: r.sources })
    }
    if (agent.id === 'image') {
      const r = await runImageAgent(input, body.size || 'square')
      return json({ agent: agent.id, type: 'image', output: r.url, prompt: r.prompt })
    }
    const messages: ChatMessage[] = [
      { role: 'system', content: agent.system },
      { role: 'user', content: input },
    ]
    const out = await chat(messages, { maxTokens: 1600 })
    // optionally save as a file so it shows up in Files
    if (body.save) {
      const name = `${agent.id}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.md`
      await dbRun('INSERT INTO files (id, name, mime, size, content, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
        uid('file_'), name, 'text/markdown', out.length, out, out.slice(0, 180), Date.now(),
      ])
    }
    return json({ agent: agent.id, type: 'text', output: out })
  } catch (err: any) {
    return json({ error: err?.message || 'Agent failed' }, { status: 500 })
  }
}
