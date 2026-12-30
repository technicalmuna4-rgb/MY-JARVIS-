import fs from 'fs'
import path from 'path'
import { all, get } from '@/lib/db'
import { providerInfoAsync, availableProviders, getRuntimeKeys } from '@/lib/ai'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'

const START = Date.now()

/**
 * GET /api/health → self-check used by the Hosting page.
 * Never throws: every check is isolated so one broken subsystem still reports.
 */
export async function GET() {
  const checks: { name: string; ok: boolean; detail: string }[] = []

  // database
  let dbOk = true
  let dbMs = 0
  let dbError = ''
  try {
    const t0 = Date.now()
    await get('SELECT 1 AS x')
    dbMs = Date.now() - t0
    checks.push({ name: 'Database', ok: true, detail: `reachable in ${dbMs} ms` })
  } catch (e: any) {
    dbOk = false
    dbError = e?.message || 'query failed'
    checks.push({ name: 'Database', ok: false, detail: dbError })
  }

  // storage (needs a writable directory for the SQLite file)
  const dir = process.env.JARVIS_DATA_DIR || path.join(process.cwd(), 'data')
  let writable = false
  try {
    fs.mkdirSync(dir, { recursive: true })
    const probe = path.join(dir, '.health')
    fs.writeFileSync(probe, String(Date.now()))
    fs.rmSync(probe)
    writable = true
    checks.push({ name: 'Storage', ok: true, detail: `writable at ${dir}` })
  } catch (e: any) {
    checks.push({ name: 'Storage', ok: false, detail: e?.message || 'not writable' })
  }

  // AI brain
  let ai: any = { provider: 'unknown', model: '', available: [], keys: { groq: false, gemini: false, openai: false, ollama: false } }
  try {
    const info = await providerInfoAsync()
    const keys = await getRuntimeKeys()
    ai = {
      provider: info.label,
      model: info.model || '',
      available: availableProviders(),
      keys: {
        groq: !!keys.groq,
        gemini: !!keys.gemini,
        openai: !!keys.openai,
        ollama: !!keys.ollamaUrl,
      },
    }
    checks.push({
      name: 'AI brain',
      ok: true,
      detail: `${info.label}${info.model ? ' · ' + info.model : ''}${info.keyless ? ' (no key needed)' : ''}`,
    })
  } catch (e: any) {
    checks.push({ name: 'AI brain', ok: false, detail: e?.message || 'provider lookup failed' })
  }

  // data counts (nice for diagnostics)
  let counts: Record<string, number> = {}
  try {
    const row = await get<{ c: number }>('SELECT COUNT(*) AS c FROM conversations')
    counts = { conversations: row?.c ?? 0 }
  } catch { /* ignore */ }

  const ok = checks.every((c) => c.ok)

  return json(
    {
      ok,
      version: '1.0.0',
      time: new Date().toISOString(),
      runtime: {
        node: process.version,
        platform: process.platform,
        uptimeSec: Math.floor((Date.now() - START) / 1000),
      },
      db: {
        driver: process.env.TURSO_DATABASE_URL ? 'turso (libSQL)' : 'sqlite (better-sqlite3)',
        ok: dbOk,
        ms: dbMs,
        error: dbError || undefined,
      },
      storage: { writable, dir },
      ai,
      counts,
      checks,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
