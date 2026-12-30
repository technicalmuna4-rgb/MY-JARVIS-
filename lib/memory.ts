/**
 * Memory + prompt assembly.
 * Every chat/talk request gets a system prompt built from:
 *   - Jarvis persona
 *   - the user profile (name, wake word)
 *   - saved long-term memories (facts the user asked Jarvis to remember)
 *   - the connected apps that actually have credentials
 */
import { all, getSetting, setSetting, run } from './db'
import { CONNECTORS } from './connectors'

export type Profile = {
  name: string
  email: string
  plan: string
  avatar: string
  wakeWord: string
  voiceName: string
  autoSpeak: boolean
  location: string
}

export const DEFAULT_PROFILE: Profile = {
  name: 'Friend', email: '', plan: 'Free', avatar: '', wakeWord: 'Jarvis',
  voiceName: '', autoSpeak: true, location: '',
}

export async function getProfile(): Promise<Profile> {
  return { ...DEFAULT_PROFILE, ...(await getSetting('profile', DEFAULT_PROFILE)) }
}

export async function saveProfile(patch: Partial<Profile>) {
  const cur = await getProfile()
  const next = { ...cur, ...patch }
  await setSetting('profile', next)
  return next
}

export async function listMemories(limit = 50) {
  return all<{ id: number; content: string; created_at: number }>(
    'SELECT id, content, created_at FROM memories ORDER BY id DESC LIMIT ?', [limit])
}

export async function addMemory(content: string) {
  const c = content.trim().slice(0, 500)
  if (!c) return
  await run('INSERT INTO memories (content, created_at) VALUES (?, ?)', [c, Date.now()])
}

export async function deleteMemory(id: number) {
  await run('DELETE FROM memories WHERE id = ?', [id])
}

/** Which Google Workspace services have a live token right now. */
export async function connectedGoogleServices(): Promise<string[]> {
  const token = await getSetting<{ access_token?: string; expires_at?: number } | null>('google_token', null)
  if (!token?.access_token) return []
  return ['gmail', 'google-calendar', 'google-drive', 'google-docs', 'google-sheets']
}

export async function buildSystemPrompt(opts: { agentSystem: string; includeMemory?: boolean }) {
  const profile = await getProfile()
  const memories = opts.includeMemory === false ? [] : await listMemories(20)
  const connected = await all<{ id: string }>("SELECT id FROM connectors WHERE status = 'connected'")
  const connectedNames = connected
    .map((c) => CONNECTORS.find((x) => x.id === c.id)?.name)
    .filter(Boolean) as string[]

  const now = new Date()
  const lines = [
    opts.agentSystem,
    '',
    '## Session context',
    `- User name: ${profile.name}`,
    `- Current date/time (UTC): ${now.toUTCString()}`,
    profile.location ? `- User location: ${profile.location}` : '',
    connectedNames.length ? `- Connected apps: ${connectedNames.join(', ')}` : '',
    '',
    '## Rules',
    '- Be concise. Prefer short paragraphs and tight bullet lists.',
    '- Use markdown. Never output raw HTML.',
    '- If the user says "remember that ..." the app saves it to long-term memory automatically.',
    '- You cannot browse the web inside this chat unless the user invokes the Research agent; if you need live data, say so briefly and suggest it.',
  ]
  if (memories.length) {
    lines.push('', '## Things you remember about the user')
    for (const m of memories) lines.push(`- ${m.content}`)
  }
  return lines.filter((l) => l !== '').join('\n')
}

/** Heuristic: does this user message ask Jarvis to remember something? */
export function extractMemory(text: string): string | null {
  const m = text.match(/^\s*(?:jarvis[,\s]+)?(?:please\s+)?remember(?:\s+that)?\s+(.+)$/i)
  if (!m) return null
  return m[1].replace(/[.!?]+$/, '').trim()
}
