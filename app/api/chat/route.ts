import { all, get, run, uid } from '@/lib/db'
import { getAgent } from '@/lib/agents'
import { resolveIntent, type IntentResult } from '@/lib/intents'
import { buildSystemPrompt, extractMemory, addMemory } from '@/lib/memory'
import { streamChat, providerInfoAsync, ChatMessage } from '@/lib/ai'
import { json, readJson, sseResponse } from '@/lib/http'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Body = {
  conversationId?: string
  message: string
  agent?: string
  mode?: 'chat' | 'talk'
  /** when true the response is a single JSON object instead of an SSE stream */
  json?: boolean
}

/** GET /api/chat?conversationId=... → conversation + messages */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const conversationId = url.searchParams.get('conversationId')
  if (!conversationId) {
    const list = await all('SELECT * FROM conversations ORDER BY updated_at DESC LIMIT 100')
    return json({ conversations: list })
  }
  const conversation = await get('SELECT * FROM conversations WHERE id = ?', [conversationId])
  if (!conversation) return json({ error: 'not found' }, { status: 404 })
  const messages = await all(
    'SELECT id, role, content, agent, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC',
    [conversationId],
  )
  return json({ conversation, messages })
}

/** POST /api/chat → stream a reply (SSE) or return JSON when `json: true` */
export async function POST(req: Request) {
  const body = await readJson<Body>(req)
  const text = (body.message || '').trim()
  if (!text) return json({ error: 'message is required' }, { status: 400 })

  const agentId = body.agent || 'assistant'
  const agent = getAgent(agentId)
  const now = Date.now()

  // 1. conversation
  let conversationId = body.conversationId
  if (!conversationId) {
    conversationId = uid('conv_')
    await run('INSERT INTO conversations (id, title, mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
      conversationId, text.slice(0, 60), body.mode || 'chat', now, now,
    ])
  } else {
    const exists = await get('SELECT id FROM conversations WHERE id = ?', [conversationId])
    if (!exists) {
      await run('INSERT INTO conversations (id, title, mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
        conversationId, text.slice(0, 60), body.mode || 'chat', now, now,
      ])
    }
  }

  // 2. remember requests
  const memory = extractMemory(text)
  if (memory) await addMemory(memory)

  // 3. persist user message
  await run('INSERT INTO messages (conversation_id, role, content, agent, created_at) VALUES (?, ?, ?, ?, ?)', [
    conversationId, 'user', text, agentId, now,
  ])
  await run('UPDATE conversations SET updated_at = ? WHERE id = ?', [now, conversationId])

  // 4. history (last 24 turns)
  const history = await all<{ role: string; content: string }>(
    'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 24',
    [conversationId],
  )
  const historyAsc = history.reverse()
  const messages: ChatMessage[] = historyAsc
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

  const finish = async (answer: string) => {
    await run('INSERT INTO messages (conversation_id, role, content, agent, created_at) VALUES (?, ?, ?, ?, ?)', [
      conversationId, 'assistant', answer, agentId, Date.now(),
    ])
    await run('UPDATE conversations SET updated_at = ? WHERE id = ?', [Date.now(), conversationId])
  }

  // 5. linked automation — the assistant actually DOES the thing (reminder, workflow,
  //    research→doc, image, search, weather…) instead of only talking about it.
  let intent: IntentResult | null = null
  if (agentId === 'assistant' || agentId === 'research') {
    try {
      intent = await resolveIntent(text)
    } catch {
      intent = null // matcher failure must never break the chat
    }
  }

  if (intent) {
    await finish(intent.text)
    if (body.json) {
      return json({
        conversationId,
        answer: intent.text,
        agent: agentId,
        provider: await providerInfoAsync(),
        intent,
      })
    }
    // stream the deterministic answer as one or two deltas so the UI streams like usual
    const gen = (async function* () {
      const chunks = intent!.text.match(/[\s\S]{1,220}/g) || [intent!.text]
      for (const c of chunks) yield c
    })()
    return sseResponse(gen, { conversationId, agent: agentId, intent })
  }

  const system = await buildSystemPrompt({ agentSystem: agent.system })

  if (body.json) {
    let out = ''
    for await (const chunk of streamChat([{ role: 'system', content: system }, ...messages])) out += chunk
    await finish(out)
    return json({ conversationId, answer: out, agent: agentId, provider: await providerInfoAsync() })
  }

  // 6. streaming response
  const gen = (async function* () {
    let full = ''
    try {
      for await (const chunk of streamChat([{ role: 'system', content: system }, ...messages])) {
        full += chunk
        yield chunk
      }
    } finally {
      if (full.trim()) await finish(full)
    }
  })()

  return sseResponse(gen, { conversationId, agent: agentId })
}
