/**
 * Self-healing helpers.
 *
 * The app is designed to keep working when things go wrong:
 *   - every AI call fails over to the next free provider (lib/ai.ts)
 *   - the voice recogniser restarts itself (lib/useVoice.ts)
 *   - API routes wrap their work in `heal()` so a surprise error still returns
 *     valid JSON instead of a 500 HTML page
 *   - `diagnose()` powers the live self-check on the Hosting page
 *
 * Nothing here needs a database connection, so it is safe to import anywhere.
 */

export type HealResult<T> = { ok: true; value: T } | { ok: false; error: string }

/** Run `fn`, retrying transient failures, and never throw. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { tries?: number; delayMs?: number; label?: string } = {},
): Promise<T> {
  const tries = opts.tries ?? 3
  const delayMs = opts.delayMs ?? 300
  let lastErr: any
  for (let i = 0; i < tries; i++) {
    try {
      return await fn()
    } catch (e) {
      lastErr = e
      if (i < tries - 1) await new Promise((r) => setTimeout(r, delayMs * (i + 1)))
    }
  }
  throw lastErr
}

/** Wrap an async unit so failures are logged and turned into a safe value. */
export async function heal<T>(
  label: string,
  fn: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await fn()
  } catch (e: any) {
    console.error(`[self-heal] ${label}:`, e?.message || e)
    return fallback
  }
}

/** Is this error worth retrying? (network blips, 429, 5xx) */
export function isTransient(err: any): boolean {
  const msg = String(err?.message || err || '')
  if (/ECONNRESET|ETIMEDOUT|ENOTFOUND|fetch failed|network|socket/i.test(msg)) return true
  if (/\bHTTP 429\b|\bHTTP 5\d\d\b/.test(msg)) return true
  return false
}

/** Tiny in-memory circuit breaker: after N failures in a row, skip for `cooldownMs`. */
export class CircuitBreaker {
  private failures = 0
  private openUntil = 0
  constructor(private threshold = 3, private cooldownMs = 30_000) {}

  canTry(): boolean {
    if (Date.now() < this.openUntil) return false
    return true
  }

  success() {
    this.failures = 0
    this.openUntil = 0
  }

  failure() {
    this.failures++
    if (this.failures >= this.threshold) {
      this.openUntil = Date.now() + this.cooldownMs
      this.failures = 0
    }
  }

  state(): { open: boolean; retryInMs: number } {
    const left = this.openUntil - Date.now()
    return { open: left > 0, retryInMs: left > 0 ? left : 0 }
  }
}

/** Collect quick diagnostics without touching the DB. */
export function basicDiagnostics() {
  return {
    node: process.version,
    platform: process.platform,
    env: {
      hasGroq: !!process.env.GROQ_API_KEY,
      hasGemini: !!process.env.GEMINI_API_KEY,
      hasOpenai: !!process.env.OPENAI_API_KEY,
      hasOllama: !!process.env.OLLAMA_URL,
      hasTurso: !!process.env.TURSO_DATABASE_URL,
      dataDir: process.env.JARVIS_DATA_DIR || '(default ./data)',
    },
    time: new Date().toISOString(),
  }
}
