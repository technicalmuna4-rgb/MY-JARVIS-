'use client'

/** Client-side helpers shared across pages. */

export async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
  })
  const text = await res.text()
  let data: any = null
  try { data = text ? JSON.parse(text) : null } catch { data = { raw: text } }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`)
  return data as T
}

export const post = <T = any>(url: string, body?: any) =>
  api<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) })
export const patch = <T = any>(url: string, body?: any) =>
  api<T>(url, { method: 'PATCH', body: JSON.stringify(body ?? {}) })
export const del = <T = any>(url: string) => api<T>(url, { method: 'DELETE' })

export function timeAgo(ts?: number | null) {
  if (!ts) return ''
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`
  return new Date(ts).toLocaleDateString()
}

export function fmtBytes(n?: number) {
  if (!n) return '0 B'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  if (h < 22) return 'Good evening'
  return 'Good night'
}

/** Read an SSE stream from /api/chat, calling onDelta for each token. */
export type IntentPayload = { intent: string; text?: string; data?: any; action?: { label: string; href: string } }

export async function streamChatRequest(
  body: { conversationId?: string; message: string; agent?: string; mode?: string },
  onDelta: (delta: string) => void,
  signal?: AbortSignal,
): Promise<{ conversationId?: string; full: string; intent?: IntentPayload }> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => '')
    throw new Error(t || `Chat failed (${res.status})`)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  let full = ''
  let conversationId: string | undefined
  let intent: IntentPayload | undefined
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const parts = buf.split('\n\n')
    buf = parts.pop() || ''
    for (const part of parts) {
      const line = part.trim()
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (!payload) continue
      try {
        const json = JSON.parse(payload)
        if (json.conversationId) conversationId = json.conversationId
        if (json.intent) intent = json.intent
        if (json.delta) { full += json.delta; onDelta(json.delta) }
        if (json.error) throw new Error(json.error)
      } catch (e: any) {
        if (e?.message && !e.message.startsWith('Unexpected')) throw e
      }
    }
  }
  return { conversationId, full, intent }
}
