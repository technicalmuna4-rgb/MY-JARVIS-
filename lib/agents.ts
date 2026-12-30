/**
 * Jarvis agents — each is a persona + a tool loop.
 * All run on the free AI adapter in lib/ai.ts.
 */
import { chat, ChatMessage } from './ai'
import { webSearch, getNews, getWeather, imageUrl, readPage } from './tools'

export type AgentId = 'assistant' | 'research' | 'image' | 'copywriter' | 'coder' | 'planner'

export type AgentDef = {
  id: AgentId
  name: string
  role: string
  description: string
  color: string
  capabilities: string[]
  system: string
}

export const AGENTS: AgentDef[] = [
  {
    id: 'assistant',
    name: 'Assistant',
    role: 'Chief of staff',
    description: 'Orchestrates every other agent, answers questions, remembers context and routes work.',
    color: '#ff2d78',
    capabilities: ['Chat', 'Routing', 'Memory', 'Workflows'],
    system:
      'You are Jarvis, a sharp, warm personal AI assistant. Be concise, confident and practical. ' +
      'Use markdown when it helps (short lists, bold key points). Never invent facts — say when you are unsure.',
  },
  {
    id: 'research',
    name: 'Research',
    role: 'Deep researcher',
    description: 'Searches the live web, reads pages and returns a cited, structured brief.',
    color: '#60a5fa',
    capabilities: ['Web search', 'Page reading', 'Summaries', 'Citations'],
    system:
      'You are the Research agent. Given sources, produce a tight brief: key findings as bullets, ' +
      'then "Sources" with markdown links. Flag disagreements between sources. Do not invent citations.',
  },
  {
    id: 'image',
    name: 'Image',
    role: 'Visual creator',
    description: 'Generates original images from a prompt using the free Pollinations engine.',
    color: '#a78bfa',
    capabilities: ['Text to image', 'Posters', 'Illustrations', 'Logos'],
    system:
      'You are the Image agent. Turn the user request into ONE vivid, detailed English image prompt. ' +
      'Reply with the prompt only — no quotes, no explanation.',
  },
  {
    id: 'copywriter',
    name: 'Copywriter',
    role: 'Wordsmith',
    description: 'Writes posts, emails, articles, hooks and CTAs in your voice.',
    color: '#34d399',
    capabilities: ['Posts', 'Emails', 'Articles', 'Hooks', 'CTAs'],
    system:
      'You are the Copywriter agent. Write clean, human, high-converting copy. Default to short paragraphs. ' +
      'When the user asks for a post, give a hook + body + CTA. Ask for tone only if it is truly unclear.',
  },
  {
    id: 'coder',
    name: 'Coder',
    role: 'Pair programmer',
    description: 'Explains, writes and reviews code in any language.',
    color: '#fbbf24',
    capabilities: ['Code', 'Debug', 'Review', 'Explain'],
    system:
      'You are the Coder agent. Give complete, runnable code in fenced blocks with the language tag. ' +
      'Explain the non-obvious parts briefly. Prefer simple, dependency-light solutions.',
  },
  {
    id: 'planner',
    name: 'Planner',
    role: 'Day organiser',
    description: 'Turns goals into schedules, checklists and reminders.',
    color: '#fb7185',
    capabilities: ['Schedules', 'Checklists', 'Reminders', 'Goals'],
    system:
      'You are the Planner agent. Turn vague goals into concrete plans with time blocks and next actions. ' +
      'Keep it realistic and end with the single next step.',
  },
]

export function getAgent(id: string): AgentDef {
  return AGENTS.find((a) => a.id === id) || AGENTS[0]
}

/** Small local tool dispatcher for the research agent (no keys needed). */
export async function gatherContext(query: string): Promise<string> {
  const parts: string[] = []
  try {
    const results = await webSearch(query)
    if (results.length) {
      parts.push(
        'Web results:\n' +
          results.map((r, i) => `[${i + 1}] ${r.title} — ${r.snippet} (${r.url})`).join('\n'),
      )
    }
  } catch { /* ignore */ }
  try {
    const news = await getNews(query, 4)
    if (news.length) parts.push('Recent news:\n' + news.map((n) => `- ${n.title} (${n.date})`).join('\n'))
  } catch { /* ignore */ }
  return parts.join('\n\n').slice(0, 7000)
}

const WEATHER_RE = /\b(weather|temperature|forecast|rain|mausam)\b/i
const TIME_RE = /\b(time|date|today|what day)\b/i

/** Deterministic intent shortcuts so the assistant feels instant for common asks. */
export async function tryDirectTool(text: string): Promise<string | null> {
  if (WEATHER_RE.test(text)) {
    const m = text.match(/\bin\s+([a-zA-Z\s,'-]+?)(?:\?|$|\.|today|tomorrow)/i)
    const place = (m?.[1] || 'London').trim().replace(/,$/, '')
    try {
      const w = await getWeather(place)
      if (w) {
        return `**Weather in ${w.place}**\n\n- ${w.condition}, **${w.temperature}°C** (feels like ${w.feelsLike}°C)\n- High ${w.todayMax}°C · Low ${w.todayMin}°C\n- Humidity ${w.humidity}% · Wind ${w.wind} km/h`
      }
    } catch { /* fall through to LLM */ }
  }
  if (TIME_RE.test(text) && text.length < 60) {
    const now = new Date()
    return `It's **${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}** on ${now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`
  }
  return null
}

/** Research agent: gather sources → synthesize brief. */
export async function runResearch(query: string): Promise<{ answer: string; sources: { title: string; url: string }[] }> {
  const ctx = await gatherContext(query)
  const messages: ChatMessage[] = [
    { role: 'system', content: getAgent('research').system },
    { role: 'user', content: `Question: ${query}\n\n${ctx || '(no web results available — answer from general knowledge and say so)'}` },
  ]
  const answer = await chat(messages, { maxTokens: 1400 })
  const sources: { title: string; url: string }[] = []
  for (const m of answer.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g)) sources.push({ title: m[1], url: m[2] })
  return { answer, sources }
}

/** Image agent: prompt → image URL (free Pollinations). */
export async function runImageAgent(prompt: string, size: 'square' | 'landscape' | 'portrait' = 'square') {
  const dims = size === 'landscape' ? { width: 1280, height: 720 } : size === 'portrait' ? { width: 768, height: 1280 } : { width: 1024, height: 1024 }
  const refined = await chat(
    [
      { role: 'system', content: getAgent('image').system },
      { role: 'user', content: prompt },
    ],
    { maxTokens: 180, temperature: 0.8 },
  )
  // If the prompt-refinement call failed (offline fallback text) or got weirdly long,
  // just use the user's own prompt — the image URL must always be valid.
  const usable = refined && !/offline mode|GROQ_API_KEY|I'm currently/i.test(refined) && refined.length < 500
  const finalPrompt = (usable ? refined : prompt).trim().replace(/^["']|["']$/g, '')
  return { prompt: finalPrompt, url: imageUrl(finalPrompt, dims) }
}

/** Read a list of URLs and summarise (used by research + files). */
export async function summariseUrls(urls: string[]) {
  const docs: string[] = []
  for (const u of urls.slice(0, 4)) {
    try {
      const p = await readPage(u)
      docs.push(`# ${p.title}\n${p.text.slice(0, 3000)}`)
    } catch { /* skip unreadable */ }
  }
  if (!docs.length) return 'Could not read those pages.'
  return chat(
    [
      { role: 'system', content: getAgent('research').system },
      { role: 'user', content: `Summarise these pages into a short brief with bullets:\n\n${docs.join('\n\n---\n\n')}` },
    ],
    { maxTokens: 900 },
  )
}

/** Stream an agent reply with optional context (used by /api/chat). */
export async function* agentStream(agentId: string, messages: ChatMessage[], opts: { context?: string } = {}) {
  const agent = getAgent(agentId)
  const sys: ChatMessage[] = [{ role: 'system', content: agent.system + (opts.context ? `\n\nContext:\n${opts.context}` : '') }]
  yield* (await import('./ai')).streamChat([...sys, ...messages])
}
