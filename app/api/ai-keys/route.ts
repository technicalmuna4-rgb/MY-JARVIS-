import { getRuntimeKeys, saveRuntimeKeys, providerInfoAsync, providerInfo } from '@/lib/ai'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/ai-keys → masked key state + active provider */
export async function GET() {
  const keys = await getRuntimeKeys(true)
  const mask = (v?: string) => (v ? `${v.slice(0, 4)}••••${v.slice(-4)}` : '')
  return json({
    keys: {
      groq: mask(keys.groq),
      gemini: mask(keys.gemini),
      openai: mask(keys.openai),
      openaiBase: keys.openaiBase || '',
      groqModel: keys.groqModel || '',
      geminiModel: keys.geminiModel || '',
      openaiModel: keys.openaiModel || '',
      ollamaUrl: keys.ollamaUrl || '',
    },
    has: {
      groq: !!keys.groq,
      gemini: !!keys.gemini,
      openai: !!keys.openai,
      ollama: !!keys.ollamaUrl,
    },
    env: {
      groq: !!process.env.GROQ_API_KEY,
      gemini: !!process.env.GEMINI_API_KEY,
      openai: !!process.env.OPENAI_API_KEY,
      ollama: !!process.env.OLLAMA_URL,
    },
    provider: await providerInfoAsync(),
  })
}

/** POST /api/ai-keys → save keys from the Settings page (stored in Settings DB, never sent anywhere else) */
export async function POST(req: Request) {
  const body = await readJson<Record<string, string>>(req)
  const allowed = ['groq', 'gemini', 'openai', 'openaiBase', 'openaiModel', 'groqModel', 'geminiModel', 'ollamaUrl']
  const patch: Record<string, string> = {}
  for (const k of allowed) if (k in body) patch[k] = String(body[k] ?? '')
  const saved = await saveRuntimeKeys(patch)
  // return masked state
  const mask = (v?: string) => (v ? `${v.slice(0, 4)}••••${v.slice(-4)}` : '')
  return json({
    ok: true,
    keys: { groq: mask(saved.groq), gemini: mask(saved.gemini), openai: mask(saved.openai) },
    provider: await providerInfoAsync(),
  })
}
