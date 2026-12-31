/**
 * Workflow engine — a small, dependency-free runner for no-code automations.
 *
 * A workflow = { trigger, steps[] }. Steps are chained by passing the previous
 * output in as `{{input}}` in the next step's prompt. Every step is logged so
 * the UI can show exactly what happened.
 *
 * Step kinds:
 *   agent   → run a Jarvis agent (assistant/research/copywriter/coder/planner/image)
 *   tool    → weather | news | search | time | crypto
 *   make    → create a doc (saved to Files), add a reminder, or send a notification
 *   wait    → pause N seconds (max 5s, edge-friendly)
 */
import { chat, ChatMessage } from './ai'
import { getAgent, runResearch, runImageAgent } from './agents'
import { getWeather, getNews, webSearch, getCrypto, getTime } from './tools'
import { run, uid, all, get } from './db'

export type WorkflowStep = {
  id: string
  kind: 'agent' | 'tool' | 'make' | 'wait'
  agent?: string
  tool?: string
  action?: string
  prompt?: string
  seconds?: number
  label?: string
}

export type Workflow = {
  id: string
  name: string
  description: string
  trigger: string
  triggerDetail?: string
  schedule?: string | null
  steps: WorkflowStep[]
  enabled: boolean
  last_run: number | null
  created_at: number
}

export type RunLogEntry = { step: string; kind: string; output: string; ms: number }

function fill(template: string, input: string, vars: Record<string, string>) {
  return template
    .replace(/\{\{\s*input\s*\}\}/gi, input)
    .replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (m, k) => vars[k.toLowerCase()] ?? m)
}

export async function runWorkflow(workflow: Workflow, triggerInput = ''): Promise<{ status: 'success' | 'failed'; log: RunLogEntry[]; output: string }> {
  const log: RunLogEntry[] = []
  let input = triggerInput
  const vars: Record<string, string> = {
    date: new Date().toLocaleDateString(),
    time: new Date().toLocaleTimeString(),
  }
  let failed = false

  for (const step of workflow.steps) {
    const started = Date.now()
    const label = step.label || `${step.kind}:${step.agent || step.tool || step.action || ''}`
    try {
      let output = ''
      if (step.kind === 'agent') {
        const prompt = fill(step.prompt || '{{input}}', input, vars)
        if (step.agent === 'research') {
          output = (await runResearch(prompt)).answer
        } else if (step.agent === 'image') {
          output = (await runImageAgent(prompt)).url
        } else {
          const agent = getAgent(step.agent || 'assistant')
          const messages: ChatMessage[] = [
            { role: 'system', content: agent.system },
            { role: 'user', content: prompt },
          ]
          output = await chat(messages, { maxTokens: 1200 })
        }
      } else if (step.kind === 'tool') {
        const arg = fill(step.prompt || '{{input}}', input, vars)
        switch (step.tool) {
          case 'weather': {
            const w = await getWeather(arg || 'London')
            output = w ? `${w.place}: ${w.condition}, ${w.temperature}°C (feels ${w.feelsLike}°C), high ${w.todayMax}°C / low ${w.todayMin}°C` : 'Weather unavailable'
            break
          }
          case 'news': {
            const n = await getNews(arg || 'technology', 5)
            output = n.map((x) => `• ${x.title}`).join('\n') || 'No news found'
            break
          }
          case 'search': {
            const r = await webSearch(arg)
            output = r.map((x, i) => `${i + 1}. ${x.title} — ${x.snippet}`).join('\n') || 'No results'
            break
          }
          case 'time':
            output = JSON.stringify(getTime())
            break
          case 'crypto': {
            const c = await getCrypto()
            output = JSON.stringify(c)
            break
          }
          default:
            output = arg
        }
      } else if (step.kind === 'make') {
        const content = fill(step.prompt || '{{input}}', input, vars)
        if (step.action === 'save_doc') {
          const id = uid('file_')
          const name = `${workflow.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.md`
          await run('INSERT INTO files (id, name, mime, size, content, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
            id, name, 'text/markdown', content.length, content, content.slice(0, 180), Date.now(),
          ])
          output = `Saved file "${name}" (${content.length} chars)`
        } else if (step.action === 'remind') {
          const id = uid('rem_')
          await run('INSERT INTO reminders (id, text, due_at, repeat, done, created_at) VALUES (?, ?, ?, ?, 0, ?)', [
            id, content, Date.now() + 3600_000, 'once', Date.now(),
          ])
          output = `Reminder set: "${content}"`
        } else {
          output = content
        }
      } else if (step.kind === 'wait') {
        await new Promise((r) => setTimeout(r, Math.min(5000, (step.seconds || 1) * 1000)))
        output = input
      }
      input = output
      log.push({ step: label, kind: step.kind, output: output.slice(0, 2000), ms: Date.now() - started })
    } catch (err: any) {
      log.push({ step: label, kind: step.kind, output: `ERROR: ${err?.message || err}`, ms: Date.now() - started })
      failed = true
      break
    }
  }

  await run('INSERT INTO workflow_runs (workflow_id, status, log, started_at, finished_at) VALUES (?, ?, ?, ?, ?)', [
    workflow.id, failed ? 'failed' : 'success', JSON.stringify(log), Date.now(), Date.now(),
  ])
  await run('UPDATE workflows SET last_run = ? WHERE id = ?', [Date.now(), workflow.id])
  return { status: failed ? 'failed' : 'success', log, output: input }
}

export function rowToWorkflow(r: any): Workflow {
  return {
    id: r.id, name: r.name, description: r.description || '', trigger: r.trigger,
    schedule: r.schedule, steps: JSON.parse(r.steps || '[]'), enabled: !!r.enabled,
    last_run: r.last_run, created_at: r.created_at,
  }
}

export async function listWorkflows(): Promise<Workflow[]> {
  const rows = await all('SELECT * FROM workflows ORDER BY created_at DESC')
  return rows.map(rowToWorkflow)
}

export async function getWorkflow(id: string): Promise<Workflow | undefined> {
  const r = await get('SELECT * FROM workflows WHERE id = ?', [id])
  return r ? rowToWorkflow(r) : undefined
}

/** Built-in starter templates offered in the builder. */
export const WORKFLOW_TEMPLATES: Omit<Workflow, 'id' | 'created_at' | 'last_run'>[] = [
  {
    name: 'AI Report',
    description: 'An assistant creates a report from voice input and saves it to Files.',
    trigger: 'voice', triggerDetail: 'Jarvis, create a report {{topic}}', enabled: true,
    steps: [
      { id: 's1', kind: 'agent', agent: 'assistant', prompt: 'Create a clear, well-structured report about: {{input}}', label: 'Create report' },
      { id: 's2', kind: 'make', action: 'save_doc', prompt: '# AI Report\n\n{{input}}', label: 'Save report' },
    ],
  },
  {
    name: 'Morning Brief',
    description: 'Weather + top news + a short plan for the day, saved as a note.',
    trigger: 'schedule', schedule: '0 8 * * *', enabled: true,
    steps: [
      { id: 's1', kind: 'tool', tool: 'weather', prompt: 'London', label: 'Get weather' },
      { id: 's2', kind: 'tool', tool: 'news', prompt: 'technology', label: 'Top news' },
      { id: 's3', kind: 'agent', agent: 'assistant', prompt: 'Write a short morning brief using this data:\n{{input}}', label: 'Compose brief' },
      { id: 's4', kind: 'make', action: 'save_doc', prompt: '{{input}}', label: 'Save brief' },
    ],
  },
  {
    name: 'Research → Doc',
    description: 'Research a topic on the web and save a markdown brief into Files.',
    trigger: 'voice', triggerDetail: 'Jarvis, research {{topic}}', enabled: true,
    steps: [
      { id: 's1', kind: 'agent', agent: 'research', prompt: 'Research this topic thoroughly: {{input}}', label: 'Research agent' },
      { id: 's2', kind: 'make', action: 'save_doc', prompt: '# Research Brief\n\n{{input}}', label: 'Save doc' },
    ],
  },
  {
    name: 'Daily LinkedIn Post',
    description: 'Copywriter drafts a post from a topic, then you approve and publish.',
    trigger: 'schedule', schedule: '0 9 * * 1-5', enabled: false,
    steps: [
      { id: 's1', kind: 'agent', agent: 'copywriter', prompt: 'Write a punchy LinkedIn post about: {{input}}', label: 'Draft post' },
      { id: 's2', kind: 'make', action: 'save_doc', prompt: '{{input}}', label: 'Save draft' },
    ],
  },
  {
    name: 'AI Image of the Day',
    description: 'Image agent creates a visual from a daily theme.',
    trigger: 'schedule', schedule: '0 10 * * *', enabled: false,
    steps: [
      { id: 's1', kind: 'agent', agent: 'image', prompt: 'a futuristic neon city at night, cinematic', label: 'Generate image' },
    ],
  },
  {
    name: 'Weekly Review',
    description: 'Summarises what you asked Jarvis this week (from recent chats).',
    trigger: 'manual', enabled: true,
    steps: [
      { id: 's1', kind: 'agent', agent: 'planner', prompt: 'Create a concise weekly review checklist for someone building a product.', label: 'Weekly plan' },
      { id: 's2', kind: 'make', action: 'save_doc', prompt: '{{input}}', label: 'Save review' },
    ],
  },
]
