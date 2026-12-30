/**
 * AI provider adapter — one interface, many brains.
 *
 * Resolution order (first one available wins):
 *   1. Groq          GROQ_API_KEY  (free tier, ultra-fast, OpenAI-compatible)
 *   2. Google Gemini GEMINI_API_KEY (free tier)
 *   3. OpenAI-compat OPENAI_API_KEY (+ OPENAI_BASE_URL for OpenRouter / Together / LM Studio…)
 *   4. Ollama        OLLAMA_URL     (local, free, no key)
 *   5. Pollinations  (no key at all — free public endpoint, zero-config default)
 *   6. Offline       tiny rule-based brain so the app always answers something
 *
 * Keys can come from EITHER process.env OR the in-app Settings page (stored in
 * the `settings` table under `ai_keys`). That means a user can paste a Gemini or
 * Groq key in the UI at runtime — no redeploy needed.
 *
 * Every call is wrapped in a retry + automatic failover chain, so a dead key or
 * a rate-limited provider never leaves the chat spinning forever.
 */
import { run, getSetting } from './db'

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

export type ProviderId = 'groq' | 'gemini' | 'openai' | 'ollama' | 'pollinations' | 'offline'

export type ProviderInfo = {
  id: ProviderId
  label: string
  model: string
  free: boolean
  streaming: boolean
  keyless?: boolean
  /** where the key came from: env / settings / none */
  source?: 'env' | 'settings' | 'none'
}

const GROQ_DEFAULT = 'llama-3.3-70b-versatile'
const OPENAI_DEFAULT = 'gpt-4o-mini'
const GEMINI_DEFAULT = 'gemini-2.0-flash'
const OLLAMA_DEFAULT = 'llama3.2'
const POLLINATIONS_DEFAULT = 'openai'

/* ------------------------------ runtime keys ------------------------------ */

export type AiKeys = { groq?: string; gemini?: string; openai?: string; openaiBase?: string; openaiModel?: string; groqModel?: string; geminiModel?: string; ollamaUrl?: string }

/** Read keys saved from the Settings page (cached 5s to avoid a DB hit per token). */
let keyCache: { at: number; keys: AiKeys } | null = null

export async function getRuntimeKeys(force = false): Promise<AiKeys> {
  if (!force && keyCache && Date.now() - keyCache.at < 5000) return keyCache.keys
  try {
    const keys = await getSetting<AiKeys>('ai_keys', {})
    keyCache = { at: Date.now(), keys: keys || {} }
  } catch {
    keyCache = { at: Date.now(), keys: {} }
  }
  return keyCache!.keys
}

export async function saveRuntimeKeys(patch: AiKeys): Promise<AiKeys> {
  const cur = await getRuntimeKeys(true)
  const next: AiKeys = { ...cur }
  for (const [k, v] of Object.entries(patch)) {
    const val = (v as string | undefined)?.trim()
    if (val) (next as any)[k] = val
    else if (v === '') delete (next as any)[k]
  }
  await (await import('./db')).setSetting('ai_keys', next)
  keyCache = { at: Date.now(), keys: next }
  return next
}

/** Resolve a key from settings first, then env. */
async function resolveKeys() {
  const rt = await getRuntimeKeys()
  return {
    groq: rt.groq || process.env.GROQ_API_KEY || '',
    gemini: rt.gemini || process.env.GEMINI_API_KEY || '',
    openai: rt.openai || process.env.OPENAI_API_KEY || '',
    openaiBase: rt.openaiBase || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    openaiModel: rt.openaiModel || process.env.OPENAI_MODEL || OPENAI_DEFAULT,
    groqModel: rt.groqModel || process.env.GROQ_MODEL || GROQ_DEFAULT,
    geminiModel: rt.geminiModel || process.env.GEMINI_MODEL || GEMINI_DEFAULT,
    ollamaUrl: rt.ollamaUrl || process.env.OLLAMA_URL || '',
    fromSettings: !!(rt.groq || rt.gemini || rt.openai),
  }
}

/** All providers currently usable, in priority order (used for failover). */
export async function availableProviders(): Promise<ProviderInfo[]> {
  const k = await resolveKeys()
  const out: ProviderInfo[] = []
  if (k.groq) out.push({ id: 'groq', label: 'Groq · Llama 3.3 70B', model: k.groqModel, free: true, streaming: true, source: 'env' })
  if (k.gemini) out.push({ id: 'gemini', label: 'Google Gemini', model: k.geminiModel, free: true, streaming: true, source: 'env' })
  if (k.openai) out.push({ id: 'openai', label: 'OpenAI-compatible', model: k.openaiModel, free: false, streaming: true, source: 'env' })
  if (k.ollamaUrl) out.push({ id: 'ollama', label: 'Ollama (local)', model: process.env.OLLAMA_MODEL || OLLAMA_DEFAULT, free: true, streaming: true, source: 'env' })
  out.push({ id: 'pollinations', label: 'Free cloud (no key)', model: process.env.POLLINATIONS_MODEL || POLLINATIONS_DEFAULT, free: true, streaming: false, keyless: true, source: 'none' })
  return out
}

/** Sync-ish public helper (kept for callers that don't await). Prefer `providerInfoAsync`. */
export function providerInfo(): ProviderInfo {
  const envHasGroq = !!process.env.GROQ_API_KEY
  const envHasGemini = !!process.env.GEMINI_API_KEY
  const envHasOpenAI = !!process.env.OPENAI_API_KEY
  if (envHasGroq) return { id: 'groq', label: 'Groq · Llama 3.3 70B', model: process.env.GROQ_MODEL || GROQ_DEFAULT, free: true, streaming: true, source: 'env' }
  if (envHasGemini) return { id: 'gemini', label: 'Google Gemini', model: process.env.GEMINI_MODEL || GEMINI_DEFAULT, free: true, streaming: true, source: 'env' }
  if (envHasOpenAI) return { id: 'openai', label: 'OpenAI-compatible', model: process.env.OPENAI_MODEL || OPENAI_DEFAULT, free: false, streaming: true, source: 'env' }
  if (process.env.OLLAMA_URL) return { id: 'ollama', label: 'Ollama (local)', model: process.env.OLLAMA_MODEL || OLLAMA_DEFAULT, free: true, streaming: true, source: 'env' }
  if (keyCache?.keys?.groq) return { id: 'groq', label: 'Groq · Llama 3.3 70B', model: keyCache.keys.groqModel || GROQ_DEFAULT, free: true, streaming: true, source: 'settings' }
  if (keyCache?.keys?.gemini) return { id: 'gemini', label: 'Google Gemini', model: keyCache.keys.geminiModel || GEMINI_DEFAULT, free: true, streaming: true, source: 'settings' }
  if (keyCache?.keys?.openai) return { id: 'openai', label: 'OpenAI-compatible', model: keyCache.keys.openaiModel || OPENAI_DEFAULT, free: false, streaming: true, source: 'settings' }
  return { id: 'pollinations', label: 'Free cloud (no key)', model: process.env.POLLINATIONS_MODEL || POLLINATIONS_DEFAULT, free: true, streaming: false, keyless: true, source: 'none' }
}

export async function providerInfoAsync(): Promise<ProviderInfo> {
  const list = await availableProviders()
  return list[0]
}

/* ------------------------------------------------------------------ */
/* Low-level callers                                                   */
/* ------------------------------------------------------------------ */

async function openaiCall(info: ProviderInfo, messages: ChatMessage[], opts: ChatOptions, keys: Awaited<ReturnType<typeof resolveKeys>>): Promise<string> {
  let url = 'https://text.pollinations.ai/openai'
  let key = ''
  if (info.id === 'groq') { url = 'https://api.groq.com/openai/v1/chat/completions'; key = keys.groq }
  else if (info.id === 'openai') { url = `${keys.openaiBase.replace(/\/$/, '')}/chat/completions`; key = keys.openai }
  else if (info.id === 'ollama') { url = `${keys.ollamaUrl.replace(/\/$/, '')}/v1/chat/completions`; key = 'ollama' }

  const body: any = {
    model: opts.model || info.model,
    messages,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.maxTokens ?? 1200,
  }
  if (info.id === 'pollinations') body.referrer = 'jarvis-ai-assistant'

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 45000),
  })
  if (!res.ok) {
    const t = await res.text().catch(() => '')
    throw new Error(`${info.id} HTTP ${res.status}: ${t.slice(0, 200)}`)
  }
  const data = await res.json()
  const content = data?.choices?.[0]?.message?.content?.trim() || ''
  if (!content) throw new Error(`${info.id} returned an empty response`)
  return content
}

async function geminiCall(info: ProviderInfo, messages: ChatMessage[], opts: ChatOptions, keys: Awaited<ReturnType<typeof resolveKeys>>): Promise<string> {
  const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n')
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
  const model = opts.model || info.model
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(keys.gemini)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}),
        generationConfig: { temperature: opts.temperature ?? 0.7, maxOutputTokens: opts.maxTokens ?? 1200 },
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 45000),
    },
  )
  if (!res.ok) {
    const t = await res.text().catch(() => '')
    throw new Error(`gemini HTTP ${res.status}: ${t.slice(0, 200)}`)
  }
  const data = await res.json()
  const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('').trim()
  if (!text) throw new Error('gemini returned an empty response')
  return text
}

function offlineBrain(messages: ChatMessage[]): string {
  const last = [...messages].reverse().find((m) => m.role === 'user')?.content?.trim() || ''
  const q = last.toLowerCase()
  if (/^(hi|hello|hey|salam|assalam|hola)\b/.test(q))
    return "Hello! I'm Jarvis. I'm running in offline mode right now — add a free GROQ_API_KEY (or Gemini key) in Settings and I'll get a real brain instantly."
  if (q.includes('time')) return `The time is ${new Date().toLocaleTimeString()}.`
  if (q.includes('date') || q.includes('today')) return `Today is ${new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.`
  if (q.includes('who are you') || q.includes('your name'))
    return "I'm Jarvis — your personal AI assistant. I can chat, talk, remember things, run workflows and connect to your apps."
  return (
    "I'm currently in **offline mode** (no AI provider key found), so I can't reason about that yet.\n\n" +
    'Open **Account → AI keys** and paste a free key to switch me on:\n' +
    '- **Groq** (free, fastest) — console.groq.com/keys\n' +
    '- **Gemini** (free tier) — aistudio.google.com/apikey\n' +
    '- or point me at a local Ollama\n\n' +
    'Everything else in the app (voice, memory, workflows, connectors, files) already works without a key.'
  )
}

export type ChatOptions = {
  model?: string
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
  /** skip the failover chain and throw the real error instead */
  strict?: boolean
}

/**
 * Non-streaming completion with a full failover chain:
 * each configured provider is tried (with 1 retry on transient errors) before
 * falling back to the next, ending at the keyless Pollinations endpoint.
 */
export async function chat(messages: ChatMessage[], opts: ChatOptions = {}): Promise<string> {
  const keys = await resolveKeys()
  const providers = await availableProviders()

  let lastErr: any = null
  for (const info of providers) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const text =
          info.id === 'gemini' ? await geminiCall(info, messages, opts, keys) : await openaiCall(info, messages, opts, keys)
        await logUsage('chat', info.model, estimateTokens(messages, text))
        return text
      } catch (err: any) {
        lastErr = err
        // 4xx (bad key / bad request) → don't retry, move on
        const msg = String(err?.message || '')
        const is4xx = /\bHTTP 4\d\d\b|\bHTTP 401\b|\bHTTP 403\b/.test(msg) || /API key/i.test(msg)
        if (is4xx) break
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)))
      }
    }
  }
  if (opts.strict) throw lastErr || new Error('No AI provider available')
  console.error('[ai] all providers failed, using offline brain:', lastErr?.message)
  return offlineBrain(messages)
}

/**
 * Token stream. Providers with native SSE stream token-by-token; everything
 * else is chunked by word so the UI animates identically.
 */
export async function* streamChat(messages: ChatMessage[], opts: ChatOptions = {}): AsyncGenerator<string> {
  const keys = await resolveKeys()
  const providers = await availableProviders()
  const first = providers[0]

  // native streaming for OpenAI-compatible + Gemini
  if ((first.id === 'groq' || first.id === 'openai' || first.id === 'ollama' || first.id === 'gemini') && !opts.strict) {
    try {
      if (first.id === 'gemini') {
        yield* geminiStream(first, messages, opts, keys)
      } else {
        yield* openaiStream(first, messages, opts, keys)
      }
      return
    } catch (err: any) {
      console.error('[ai] streaming failed, falling back to buffered:', err?.message)
    }
  }

  const text = await chat(messages, opts)
  yield* chunkText(text)
}

async function* openaiStream(info: ProviderInfo, messages: ChatMessage[], opts: ChatOptions, keys: Awaited<ReturnType<typeof resolveKeys>>): AsyncGenerator<string> {
  let url = ''
  let key = ''
  if (info.id === 'groq') { url = 'https://api.groq.com/openai/v1/chat/completions'; key = keys.groq }
  else if (info.id === 'openai') { url = `${keys.openaiBase.replace(/\/$/, '')}/chat/completions`; key = keys.openai }
  else { url = `${keys.ollamaUrl.replace(/\/$/, '')}/v1/chat/completions`; key = 'ollama' }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({
      model: opts.model || info.model,
      messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 1200,
      stream: true,
    }),
  })
  if (!res.ok || !res.body) throw new Error(`stream HTTP ${res.status}`)

  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const payload = trimmed.slice(5).trim()
      if (payload === '[DONE]') return
      try {
        const json = JSON.parse(payload)
        const delta = json?.choices?.[0]?.delta?.content
        if (delta) yield delta
      } catch { /* partial */ }
    }
  }
}

async function* geminiStream(info: ProviderInfo, messages: ChatMessage[], opts: ChatOptions, keys: Awaited<ReturnType<typeof resolveKeys>>): AsyncGenerator<string> {
  const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n')
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
  const model = opts.model || info.model
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(keys.gemini)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}),
        generationConfig: { temperature: opts.temperature ?? 0.7, maxOutputTokens: opts.maxTokens ?? 1200 },
      }),
    },
  )
  if (!res.ok || !res.body) throw new Error(`gemini stream HTTP ${res.status}`)
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const payload = trimmed.slice(5).trim()
      if (!payload || payload === '[DONE]') continue
      try {
        const json = JSON.parse(payload)
        const parts = json?.candidates?.[0]?.content?.parts || []
        for (const p of parts) if (p?.text) yield p.text
      } catch { /* partial */ }
    }
  }
}

export async function* chunkText(text: string): AsyncGenerator<string> {
  const parts = text.match(/\S+\s*/g) || [text]
  for (let i = 0; i < parts.length; i += 3) {
    yield parts.slice(i, i + 3).join('')
    await new Promise((r) => setTimeout(r, 8))
  }
}

export function estimateTokens(messages: ChatMessage[], out: string) {
  const chars = messages.reduce((n, m) => n + m.content.length, 0) + out.length
  return Math.max(1, Math.round(chars / 4))
}

export async function logUsage(kind: string, model: string, tokens: number) {
  try {
    await run('INSERT INTO usage_log (kind, model, tokens, created_at) VALUES (?, ?, ?, ?)', [kind, model, tokens, Date.now()])
  } catch { /* usage logging must never break a request */ }
}

/** Ask for JSON and parse it defensively (models love markdown fences). */
export async function chatJSON<T>(messages: ChatMessage[], fallback: T, opts: ChatOptions = {}): Promise<T> {
  const raw = await chat(messages, { ...opts, temperature: opts.temperature ?? 0.3 })
  const cleaned = raw.replace(/```(?:json)?/gi, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  try {
    if (start !== -1 && end > start) return JSON.parse(cleaned.slice(start, end + 1)) as T
    const as = cleaned.indexOf('[')
    const ae = cleaned.lastIndexOf(']')
    if (as !== -1 && ae > as) return JSON.parse(cleaned.slice(as, ae + 1)) as T
  } catch { /* fall through */ }
  return fallback
}
