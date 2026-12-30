/**
 * Intent router — the "automation brain".
 *
 * Voice or chat input is matched against a small set of deterministic intents so
 * that a spoken sentence actually DOES something (creates a reminder, runs a
 * workflow, saves a research doc, generates an image...) instead of only being
 * discussed. Everything here is intentionally cheap: no LLM call unless the
 * intent itself needs one.
 */
import { all, get, run, uid } from './db'
import { getWeather, imageUrl, webSearch, getCrypto } from './tools'
import { runWorkflow, listWorkflows } from './workflows'
import { runResearch } from './agents'

export type IntentResult = {
  /** markdown answer shown in chat and spoken aloud */
  text: string
  /** short machine label, e.g. 'reminder.created' */
  intent: string
  /** structured payload for the UI (links, ids, images…) */
  data?: Record<string, any>
  /** suggestion shown as a quick action under the message */
  action?: { label: string; href: string }
}

const stripWake = (t: string) =>
  t.replace(/^\s*(hey\s+)?(jarvis|jarvis[,:])\s*/i, '').trim()

const cleanPlace = (s: string) =>
  s.replace(/\b(today|tomorrow|now|please|right now|currently)\b/gi, '').replace(/[?.!]+$/, '').trim()

/* --------------------------------- date/time parsing --------------------------------- */

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

/** Very forgiving natural-language date parser: "tomorrow at 9", "friday 4pm", "in 2 hours". */
export function parseWhen(input: string, now = new Date()): { at: Date; label: string } | null {
  const s = input.toLowerCase().trim()
  let base = new Date(now.getTime())
  let matched = false

  // "in 2 hours" / "in 30 minutes" / "in 3 days"
  const rel = s.match(/in\s+(\d+)\s*(minute|min|hour|hr|day|week)s?/)
  if (rel) {
    const n = parseInt(rel[1], 10)
    const unit = rel[2]
    const ms =
      unit.startsWith('min') ? n * 60_000 :
      unit.startsWith('h') ? n * 3_600_000 :
      unit.startsWith('d') ? n * 86_400_000 : n * 604_800_000
    const at = new Date(now.getTime() + ms)
    return { at, label: at.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) }
  }

  // day word
  const dayIdx = WEEKDAYS.findIndex((d) => new RegExp(`\\b${d}\\b`).test(s))
  if (dayIdx >= 0) {
    const d = new Date(now.getTime())
    const diff = (dayIdx - d.getDay() + 7) % 7 || 7
    d.setDate(d.getDate() + diff)
    base = d
    matched = true
  } else if (/\btomorrow\b/.test(s)) {
    base.setDate(base.getDate() + 1)
    matched = true
  } else if (/\btonight\b/.test(s)) {
    matched = true
  } else if (/\btoday\b/.test(s)) {
    matched = true
  }

  // time: "9am", "9:30 pm", "at 14:00", "at 9"
  const tm = s.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/)
  if (tm) {
    let h = parseInt(tm[1], 10)
    const m = tm[2] ? parseInt(tm[2], 10) : 0
    const mer = tm[3]
    if (mer === 'pm' && h < 12) h += 12
    if (mer === 'am' && h === 12) h = 0
    if (!mer && h <= 7) h += 12 // "at 5" → 17:00 (heuristic for spoken reminders)
    if (h >= 0 && h <= 23) {
      base.setHours(h, m, 0, 0)
      matched = true
    }
  } else if (/\btonight\b/.test(s)) {
    base.setHours(20, 0, 0, 0)
  } else if (matched) {
    // date without a time → default 09:00
    base.setHours(9, 0, 0, 0)
  }

  if (!matched) return null
  if (base.getTime() <= now.getTime()) base = new Date(base.getTime() + 86_400_000)
  return { at: base, label: base.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) }
}

/* --------------------------------- helpers --------------------------------- */

async function saveFile(name: string, content: string, mime = 'text/markdown') {
  const id = uid('file_')
  await run(
    'INSERT INTO files (id, name, mime, size, content, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, name, mime, content.length, content, content.slice(0, 200), Date.now()],
  )
  return id
}

async function createReminder(text: string, at: Date | null, repeat = '') {
  const id = uid('rem_')
  await run('INSERT INTO reminders (id, text, due_at, repeat, done, created_at) VALUES (?, ?, ?, ?, 0, ?)', [
    id, text.slice(0, 300), at ? at.getTime() : null, repeat, Date.now(),
  ])
  return id
}

/* --------------------------------- intent matchers --------------------------------- */

const REMIND_RE = /^\s*(remind me|set (a )?reminder|reminder to|yaad dila|yaad dilaana|yaad dilana)\b/i
const RUN_WORKFLOW_RE = /^\s*(run|start|execute|chalao|chala|run my)\b/i
const RESEARCH_RE = /^\s*(research|deep dive|investigate|find out about|research about|research on|search and save|khoj karo|research kar)\b/i
const IMAGE_RE = /^\s*((generate|create|make|draw|design|paint|soch|bana)\s+)?(an?\s+)?(image|picture|photo|logo|poster|illustration|artwork|drawing)\b/i
const SEARCH_RE = /^\s*(search|google|look up|lookup|find|web search|search the web|dhundo)\b/i
const FILE_LIST_RE = /^\s*(list|show|what are)\s+(my\s+)?(files|documents|notes)\b/i
const CRYPTO_RE = /\b(bitcoin|ethereum|solana|btc|eth|sol|crypto|cryptocurrency)\b/i
const WORKFLOW_LIST_RE = /^\s*(list|show|what are)\s+(my\s+)?(workflows|automations)\b/i
const HELP_RE = /^\s*(what can you do|help|commands|kya kar sakte ho)\b/i

function ctx(extra: Partial<IntentResult>): IntentResult {
  return extra as IntentResult
}

/**
 * Try to satisfy `raw` with a deterministic action.
 * Returns null → nothing matched, caller should fall back to the LLM.
 */
export async function resolveIntent(raw: string): Promise<IntentResult | null> {
  const text = stripWake(raw).trim()
  if (!text || text.length > 400) return null

  /* ---- reminders ---- */
  if (REMIND_RE.test(text)) {
    let body = text.replace(REMIND_RE, '').trim()
    // "to call mom at 7pm" → body "call mom", when from the tail
    const whenMatch = body.match(/(?:at|in|on)\s+[\d:apm\s]+\w*/i)
    const whenStr = whenMatch ? whenMatch[0] : ''
    const parsed = whenStr ? parseWhen(whenStr) : parseWhen(body)
    body = body
      .replace(/^to\s+/i, '')
      .replace(whenStr, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
    const task = body || 'Reminder'
    const repeat = /\b(every day|daily|every morning)\b/i.test(text) ? 'daily'
      : /\b(every week|weekly)\b/i.test(text) ? 'weekly' : ''
    const id = await createReminder(task, parsed?.at ?? null, repeat)
    return ctx({
      intent: 'reminder.created',
      text: parsed
        ? `Reminder set: **${task}** — ${parsed.label}. I'll ping you.`
        : `Reminder saved: **${task}**. Tell me a time ("at 7pm") to make it buzz you.`,
      data: { reminderId: id, dueAt: parsed?.at?.getTime() ?? null },
      action: { label: 'Open dashboard', href: '/dashboard' },
    })
  }

  /* ---- run a workflow ---- */
  if (RUN_WORKFLOW_RE.test(text)) {
    const name = text.replace(RUN_WORKFLOW_RE, '').replace(/["']/g, '').trim()
    if (name) {
      const workflows = await listWorkflows()
      if (workflows.length) {
        const hit =
          workflows.find((w) => w.name.toLowerCase() === name.toLowerCase()) ||
          workflows.find((w) => name.toLowerCase().includes(w.name.toLowerCase())) ||
          workflows.find((w) => w.name.toLowerCase().includes(name.toLowerCase().split(/\s+/)[0]))
        if (hit) {
          const r = await runWorkflow(hit, name)
          const tail = r.output ? `\n\n${r.output.slice(0, 800)}` : ''
          return ctx({
            intent: 'workflow.run',
            text: `Ran **${hit.name}** (${r.status}) ✔︎${tail}`,
            data: { workflowId: hit.id, status: r.status },
            action: { label: 'Open workflows', href: '/workflows' },
          })
        }
        // "run my morning briefing" when only one workflow exists → be helpful
        if (workflows.length === 1 && /\bworkflow|automation\b/i.test(text)) {
          const only = workflows[0]
          const r = await runWorkflow(only, name)
          return ctx({
            intent: 'workflow.run',
            text: `Ran **${only.name}** (${r.status}) ✔︎${r.output ? '\n\n' + r.output.slice(0, 800) : ''}`,
            data: { workflowId: only.id, status: r.status },
          })
        }
      }
    }
  }

  if (WORKFLOW_LIST_RE.test(text)) {
    const workflows = await listWorkflows()
    return ctx({
      intent: 'workflow.list',
      text: workflows.length
        ? `You have **${workflows.length}** automation${workflows.length > 1 ? 's' : ''}:\n\n` +
          workflows.map((w) => `- **${w.name}** — ${w.enabled ? 'enabled' : 'paused'} (${w.steps.length} steps)`).join('\n') +
          `\n\nSay "run <name>" to run one.`
        : 'No workflows yet — open the Workflows page and start from a template.',
      action: { label: 'Open workflows', href: '/workflows' },
    })
  }

  /* ---- web search ---- */
  if (SEARCH_RE.test(text)) {
    const q = text.replace(SEARCH_RE, '').replace(/^(for|about|the web for|web for)\s+/i, '').replace(/[?.!]+$/, '').trim()
    if (q) {
      const results = await webSearch(q)
      if (results.length) {
        return ctx({
          intent: 'search.web',
          text: `Here's what I found for **${q}**:\n\n` +
            results.slice(0, 5).map((r, i) => `**${i + 1}. ${r.title}**\n${r.snippet}\n${r.url}`).join('\n\n'),
          data: { results: results.slice(0, 5) },
        })
      }
    }
  }

  /* ---- research → save doc ---- */
  if (RESEARCH_RE.test(text)) {
    const q = text
      .replace(RESEARCH_RE, '')
      .replace(/^(about|on|into|for)\s+/i, '')
      .replace(/[?.!]+$/, '')
      .trim()
    if (q) {
      const r = await runResearch(q)
      const doc =
        `# Research: ${q}\n\n${r.answer}\n\n## Sources\n` +
        (r.sources.length ? r.sources.map((s) => `- [${s.title}](${s.url})`).join('\n') : '- (no sources)')
      const fileId = await saveFile(`research-${q.slice(0, 40).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.md`, doc)
      return ctx({
        intent: 'research.save',
        text: `${r.answer.slice(0, 1400)}\n\n---\nSaved as a document in **Files** — say "open files" to read it.`,
        data: { fileId, sources: r.sources },
        action: { label: 'Open files', href: '/files' },
      })
    }
  }

  /* ---- image generation ---- */
  if (IMAGE_RE.test(text)) {
    const prompt = text
      .replace(IMAGE_RE, '')
      .replace(/^(of|about|for|showing)\s+/i, '')
      .replace(/[?.!]+$/, '')
      .trim()
    if (prompt) {
      const url = imageUrl(prompt, { width: 1024, height: 1024 })
      return ctx({
        intent: 'image.generate',
        text: `Here's an image of **${prompt}**.\n\n![${prompt}](${url})`,
        data: { url, prompt },
        action: { label: 'Open image agent', href: '/agents' },
      })
    }
  }

  /* ---- weather ---- */
  if (/\b(weather|temperature|forecast|rain|mausam)\b/i.test(text)) {
    const m = text.match(/\bin\s+([a-zA-Z\s,'-]+?)(?:\?|$|\.|today|tomorrow)/i)
    const place = cleanPlace(m?.[1] || 'London')
    try {
      const w = await getWeather(place)
      if (w) {
        return ctx({
          intent: 'weather',
          text: `**Weather in ${w.place}**\n\n- ${w.condition}, **${w.temperature}°C** (feels like ${w.feelsLike}°C)\n- High ${w.todayMax}°C · Low ${w.todayMin}°C\n- Humidity ${w.humidity}% · Wind ${w.wind} km/h`,
          data: w,
        })
      }
    } catch { /* fall through */ }
  }

  /* ---- crypto price ---- */
  if (CRYPTO_RE.test(text) && /\b(price|rate|worth|value|kya hai|kitna)\b/i.test(text)) {
    try {
      const rows = await getCrypto()
      if (rows.length) {
        return ctx({
          intent: 'crypto',
          text: `**Live crypto prices**\n\n` +
            rows.map((c: any) => `- **${c.name}** (${c.symbol}) — $${c.price?.toLocaleString?.() ?? c.price} (${c.change24h > 0 ? '+' : ''}${c.change24h?.toFixed?.(2) ?? c.change24h}% 24h)`).join('\n'),
          data: rows,
        })
      }
    } catch { /* fall through */ }
  }

  /* ---- time ---- */
  if (/\b(time|date|today|what day|kya time)\b/i.test(text) && text.length < 60) {
    const now = new Date()
    return ctx({
      intent: 'time',
      text: `It's **${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}** on ${now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`,
    })
  }

  /* ---- files ---- */
  if (FILE_LIST_RE.test(text)) {
    const rows = await all<{ name: string; created_at: number }>('SELECT name, created_at FROM files ORDER BY created_at DESC LIMIT 10')
    return ctx({
      intent: 'files.list',
      text: rows.length
        ? `Your latest documents:\n\n${rows.map((f) => `- ${f.name}`).join('\n')}`
        : 'No files yet. Say "research <topic>" and I will save a document for you.',
      action: { label: 'Open files', href: '/files' },
    })
  }

  /* ---- help ---- */
  if (HELP_RE.test(text)) {
    return ctx({
      intent: 'help',
      text:
        'I can run things for you — just say:\n\n' +
        '- "remind me to call Ali at 7pm"\n' +
        '- "research the future of EVs"\n' +
        '- "generate an image of a neon city"\n' +
        '- "run morning brief"\n' +
        '- "search for AI tools"\n' +
        '- "weather in Karachi"\n' +
        '- "list my workflows" / "list my files"\n' +
        '- "remember that I prefer Urdu"\n\n' +
        'Anything else I answer with my AI brain (Groq / Gemini / Pollinations).',
    })
  }

  return null
}

/** Does this text look like an action (so we should NOT stream an LLM answer)? */
export function looksActionable(text: string): boolean {
  const t = stripWake(text)
  return (
    REMIND_RE.test(t) ||
    RESEARCH_RE.test(t) ||
    IMAGE_RE.test(t) ||
    SEARCH_RE.test(t) ||
    FILE_LIST_RE.test(t) ||
    WORKFLOW_LIST_RE.test(t) ||
    RUN_WORKFLOW_RE.test(t) ||
    HELP_RE.test(t)
  )
}
