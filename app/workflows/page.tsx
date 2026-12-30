'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Plus, Play, Trash2, Loader2, Clock, Zap, Bot, Wrench, FileText, X, ChevronRight, CheckCircle2, XCircle, CalendarClock,
} from 'lucide-react'
import AppShell from '@/components/AppShell'
import { api, post, patch, del, timeAgo } from '@/lib/client'
import { useApp } from '@/components/AppProvider'

type Step = {
  id: string; kind: 'agent' | 'tool' | 'make' | 'wait'; agent?: string; tool?: string; action?: string
  prompt?: string; seconds?: number; label?: string
}
type Workflow = {
  id: string; name: string; description: string; trigger: string; schedule?: string | null
  steps: Step[]; enabled: boolean; last_run: number | null; created_at: number
}
type Template = Omit<Workflow, 'id' | 'created_at' | 'last_run'>
type RunLog = { step: string; kind: string; output: string; ms: number }

const AGENTS = ['assistant', 'research', 'copywriter', 'coder', 'planner', 'image']
const TOOLS = ['weather', 'news', 'search', 'time', 'crypto']
const TRIGGERS = [
  { id: 'manual', label: 'Run manually', icon: Play },
  { id: 'schedule', label: 'Schedule (cron)', icon: CalendarClock },
  { id: 'voice', label: 'Voice command', icon: Zap },
  { id: 'webhook', label: 'Webhook / API', icon: Zap },
]

const KIND_META: Record<string, { label: string; icon: any; color: string }> = {
  agent: { label: 'AI Agent', icon: Bot, color: '#a78bfa' },
  tool: { label: 'Free Tool', icon: Wrench, color: '#60a5fa' },
  make: { label: 'Action', icon: FileText, color: '#34d399' },
  wait: { label: 'Wait', icon: Clock, color: '#fbbf24' },
}

let stepSeq = 0
const newStep = (kind: Step['kind'] = 'agent'): Step => ({
  id: `s${Date.now().toString(36)}${stepSeq++}`, kind, agent: kind === 'agent' ? 'assistant' : undefined,
  tool: kind === 'tool' ? 'weather' : undefined, action: kind === 'make' ? 'save_doc' : undefined,
  prompt: '', label: '',
})

export default function WorkflowsPage() {
  const { toast } = useApp()
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Workflow | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [saving, setSaving] = useState(false)
  const [running, setRunning] = useState<string | null>(null)
  const [runResult, setRunResult] = useState<{ workflowId: string; status: string; log: RunLog[]; output: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const d = await api<{ workflows: Workflow[]; templates: Template[] }>('/api/workflows')
      setWorkflows(d.workflows || [])
      setTemplates(d.templates || [])
    } catch (e: any) { toast(e.message, 'err') }
    setLoading(false)
  }, [toast])

  useEffect(() => { load() }, [load])

  const startNew = () => {
    setIsNew(true)
    setEditing({
      id: '', name: 'Untitled workflow', description: '', trigger: 'manual', schedule: '0 8 * * *',
      steps: [newStep('agent')], enabled: true, last_run: null, created_at: Date.now(),
    })
  }

  const fromTemplate = async (t: Template) => {
    setSaving(true)
    try {
      await post('/api/workflows', { ...t })
      toast(`Created “${t.name}”`, 'ok')
      await load()
    } catch (e: any) { toast(e.message, 'err') }
    setSaving(false)
  }

  const save = async () => {
    if (!editing) return
    if (!editing.name.trim()) { toast('Give your workflow a name', 'err'); return }
    if (!editing.steps.length) { toast('Add at least one step', 'err'); return }
    setSaving(true)
    try {
      if (isNew) {
        await post('/api/workflows', {
          name: editing.name, description: editing.description, trigger: editing.trigger,
          schedule: editing.trigger === 'schedule' ? editing.schedule : null,
          steps: editing.steps, enabled: editing.enabled,
        })
        toast('Workflow created', 'ok')
      } else {
        await patch(`/api/workflows/${editing.id}`, {
          name: editing.name, description: editing.description, trigger: editing.trigger,
          schedule: editing.trigger === 'schedule' ? editing.schedule : null,
          steps: editing.steps, enabled: editing.enabled,
        })
        toast('Workflow saved', 'ok')
      }
      setEditing(null); setIsNew(false)
      await load()
    } catch (e: any) { toast(e.message, 'err') }
    setSaving(false)
  }

  const remove = async (id: string) => {
    try { await del(`/api/workflows/${id}`); setWorkflows((w) => w.filter((x) => x.id !== id)); toast('Deleted') }
    catch (e: any) { toast(e.message, 'err') }
  }

  const toggle = async (w: Workflow) => {
    try {
      await patch(`/api/workflows/${w.id}`, { enabled: !w.enabled })
      setWorkflows((list) => list.map((x) => (x.id === w.id ? { ...x, enabled: !x.enabled } : x)))
    } catch (e: any) { toast(e.message, 'err') }
  }

  const run = async (w: Workflow) => {
    setRunning(w.id)
    setRunResult(null)
    try {
      const res = await post<{ workflowId: string; status: string; log: RunLog[]; output: string }>('/api/workflows/run', {
        id: w.id, input: w.trigger === 'manual' ? window.prompt('Input for this run (optional)', '') || '' : '',
      })
      setRunResult(res)
      toast(res.status === 'success' ? 'Workflow finished' : 'Workflow failed', res.status === 'success' ? 'ok' : 'err')
      load()
    } catch (e: any) { toast(e.message, 'err') }
    setRunning(null)
  }

  /* ------------------------- step editing helpers ------------------------- */
  const updateStep = (idx: number, patchObj: Partial<Step>) => {
    if (!editing) return
    const steps = editing.steps.map((s, i) => (i === idx ? { ...s, ...patchObj } : s))
    setEditing({ ...editing, steps })
  }
  const addStep = () => editing && setEditing({ ...editing, steps: [...editing.steps, newStep('agent')] })
  const removeStep = (idx: number) => editing && setEditing({ ...editing, steps: editing.steps.filter((_, i) => i !== idx) })
  const moveStep = (idx: number, dir: -1 | 1) => {
    if (!editing) return
    const j = idx + dir
    if (j < 0 || j >= editing.steps.length) return
    const steps = [...editing.steps]
    ;[steps[idx], steps[j]] = [steps[j], steps[idx]]
    setEditing({ ...editing, steps })
  }

  const triggerMeta = useMemo(() => Object.fromEntries(TRIGGERS.map((t) => [t.id, t])), [])

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Automation</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Workflows</h1>
            <p className="mt-1 text-sm text-zinc-400">Chain a trigger → agents → actions. Run it now or on a schedule.</p>
          </div>
          <button onClick={startNew} className="btn-primary">
            <Plus size={16} /> New workflow
          </button>
        </header>

        {/* ---------- run result ---------- */}
        {runResult && (
          <section className="glass-strong mb-5 border-jarvis-pink/20 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                {runResult.status === 'success'
                  ? <CheckCircle2 size={16} className="text-emerald-400" />
                  : <XCircle size={16} className="text-red-400" />}
                Last run — {runResult.status}
              </h2>
              <button onClick={() => setRunResult(null)} className="rounded p-1 text-zinc-500 hover:text-white" aria-label="Close result">
                <X size={15} />
              </button>
            </div>
            <ol className="space-y-2">
              {runResult.log.map((l, i) => (
                <li key={i} className="rounded-xl border border-white/[0.06] bg-black/25 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-200">{l.step}</span>
                    <span className="text-zinc-500">{l.ms} ms</span>
                  </div>
                  <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap break-words text-[12px] leading-relaxed text-zinc-400">{l.output}</pre>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* ---------- list ---------- */}
        {loading ? (
          <div className="flex items-center gap-2 text-zinc-500"><Loader2 size={16} className="animate-spin" /> Loading workflows…</div>
        ) : workflows.length === 0 ? (
          <div className="glass p-8 text-center">
            <p className="text-sm text-zinc-400">No workflows yet. Start from a template below — or build your own.</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {workflows.map((w) => {
              const T = triggerMeta[w.trigger] || TRIGGERS[0]
              const Icon = T.icon
              return (
                <article key={w.id} className="glass flex flex-col p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-white">{w.name}</h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{w.description}</p>
                    </div>
                    <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
                      <input type="checkbox" checked={w.enabled} onChange={() => toggle(w)} className="accent-jarvis-pink" />
                      {w.enabled ? 'On' : 'Off'}
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="chip"><Icon size={11} className="text-jarvis-pink" /> {T.label}{w.schedule ? ` · ${w.schedule}` : ''}</span>
                    {w.steps.map((s, i) => {
                      const M = KIND_META[s.kind] || KIND_META.agent
                      const SIcon = M.icon
                      return (
                        <span key={s.id} className="chip">
                          {i > 0 && <ChevronRight size={10} className="text-zinc-600" />}
                          <SIcon size={11} style={{ color: M.color }} />
                          {s.agent || s.tool || s.action || s.kind}
                        </span>
                      )
                    })}
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[11px] text-zinc-600">
                      {w.last_run ? `Last run ${timeAgo(w.last_run)}` : 'Never run'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => { setIsNew(false); setEditing(w) }} className="btn-ghost !px-2.5 !py-1.5 text-[11px]">Edit</button>
                      <button onClick={() => run(w)} disabled={running === w.id} className="btn-primary !px-3 !py-1.5 text-[11px]">
                        {running === w.id ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />} Run
                      </button>
                      <button onClick={() => remove(w.id)} className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-400" aria-label="Delete workflow">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {/* ---------- templates ---------- */}
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-zinc-300">Templates</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t, i) => (
              <div key={t.name} className="glass flex flex-col p-4">
                <h3 className="text-sm font-semibold text-white">{t.name}</h3>
                <p className="mt-1 flex-1 text-xs leading-relaxed text-zinc-400">{t.description}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[11px] text-zinc-600">{t.steps.length} steps · {t.trigger}</span>
                  <button onClick={() => fromTemplate(t)} disabled={saving} className="btn-ghost !px-3 !py-1.5 text-[11px]">
                    <Plus size={12} /> Use template
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ---------- editor drawer ---------- */}
      {editing && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => { setEditing(null); setIsNew(false) }} />
          <aside className="relative flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-[#0c0c14]">
            <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <h2 className="text-base font-semibold text-white">{isNew ? 'New workflow' : 'Edit workflow'}</h2>
              <button onClick={() => { setEditing(null); setIsNew(false) }} className="rounded p-1.5 text-zinc-500 hover:text-white" aria-label="Close editor">
                <X size={18} />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              <div>
                <label className="label" htmlFor="wf-name">Name</label>
                <input id="wf-name" className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="wf-desc">Description</label>
                <textarea id="wf-desc" className="input min-h-[64px] resize-none" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="wf-trigger">Trigger</label>
                  <select id="wf-trigger" className="input" value={editing.trigger} onChange={(e) => setEditing({ ...editing, trigger: e.target.value })}>
                    {TRIGGERS.map((t) => <option key={t.id} value={t.id} className="bg-[#12121a]">{t.label}</option>)}
                  </select>
                </div>
                {editing.trigger === 'schedule' && (
                  <div>
                    <label className="label" htmlFor="wf-cron">Cron schedule</label>
                    <input id="wf-cron" className="input font-mono" value={editing.schedule || ''} onChange={(e) => setEditing({ ...editing, schedule: e.target.value })} placeholder="0 8 * * *" />
                  </div>
                )}
              </div>

              {/* steps */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="label !mb-0">Steps</span>
                  <button onClick={addStep} className="btn-ghost !px-2.5 !py-1.5 text-[11px]"><Plus size={12} /> Add step</button>
                </div>
                <ol className="space-y-3">
                  {editing.steps.map((s, idx) => {
                    const M = KIND_META[s.kind] || KIND_META.agent
                    const SIcon = M.icon
                    return (
                      <li key={s.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                        <div className="mb-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs font-medium" style={{ color: M.color }}>
                            <SIcon size={14} /> Step {idx + 1}
                          </div>
                          <div className="flex items-center gap-1">
                            <button onClick={() => moveStep(idx, -1)} className="rounded p-1 text-zinc-600 hover:text-white" aria-label="Move up">↑</button>
                            <button onClick={() => moveStep(idx, 1)} className="rounded p-1 text-zinc-600 hover:text-white" aria-label="Move down">↓</button>
                            <button onClick={() => removeStep(idx)} className="rounded p-1 text-zinc-600 hover:text-red-400" aria-label="Remove step"><Trash2 size={13} /></button>
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="label">Kind</label>
                            <select
                              className="input"
                              value={s.kind}
                              onChange={(e) => {
                                const kind = e.target.value as Step['kind']
                                updateStep(idx, {
                                  kind,
                                  agent: kind === 'agent' ? s.agent || 'assistant' : undefined,
                                  tool: kind === 'tool' ? s.tool || 'weather' : undefined,
                                  action: kind === 'make' ? s.action || 'save_doc' : undefined,
                                })
                              }}
                            >
                              <option value="agent" className="bg-[#12121a]">AI Agent</option>
                              <option value="tool" className="bg-[#12121a]">Free Tool</option>
                              <option value="make" className="bg-[#12121a]">Action</option>
                              <option value="wait" className="bg-[#12121a]">Wait</option>
                            </select>
                          </div>

                          {s.kind === 'agent' && (
                            <div>
                              <label className="label">Agent</label>
                              <select className="input" value={s.agent || 'assistant'} onChange={(e) => updateStep(idx, { agent: e.target.value })}>
                                {AGENTS.map((a) => <option key={a} value={a} className="bg-[#12121a]">{a}</option>)}
                              </select>
                            </div>
                          )}
                          {s.kind === 'tool' && (
                            <div>
                              <label className="label">Tool</label>
                              <select className="input" value={s.tool || 'weather'} onChange={(e) => updateStep(idx, { tool: e.target.value })}>
                                {TOOLS.map((t) => <option key={t} value={t} className="bg-[#12121a]">{t}</option>)}
                              </select>
                            </div>
                          )}
                          {s.kind === 'make' && (
                            <div>
                              <label className="label">Action</label>
                              <select className="input" value={s.action || 'save_doc'} onChange={(e) => updateStep(idx, { action: e.target.value })}>
                                <option value="save_doc" className="bg-[#12121a]">Save to Files</option>
                                <option value="remind" className="bg-[#12121a]">Create reminder</option>
                              </select>
                            </div>
                          )}
                          {s.kind === 'wait' && (
                            <div>
                              <label className="label">Seconds</label>
                              <input type="number" min={1} max={5} className="input" value={s.seconds || 1} onChange={(e) => updateStep(idx, { seconds: Number(e.target.value) })} />
                            </div>
                          )}
                        </div>

                        {s.kind !== 'wait' && (
                          <div className="mt-2.5">
                            <label className="label">Prompt / input <span className="normal-case text-zinc-600">— use {'{{input}}'} for the previous step’s output</span></label>
                            <textarea
                              className="input min-h-[70px] resize-none font-mono text-[12.5px]"
                              value={s.prompt || ''}
                              onChange={(e) => updateStep(idx, { prompt: e.target.value })}
                              placeholder={s.kind === 'tool' ? 'e.g. London (weather) or AI news (news)' : 'e.g. Write a 3-bullet brief about {{input}}'}
                            />
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ol>
              </div>
            </div>

            <footer className="flex items-center justify-end gap-2 border-t border-white/[0.07] px-5 py-4">
              <button onClick={() => { setEditing(null); setIsNew(false) }} className="btn-ghost">Cancel</button>
              <button onClick={save} disabled={saving} className="btn-primary">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} {isNew ? 'Create workflow' : 'Save changes'}
              </button>
            </footer>
          </aside>
        </div>
      )}
    </AppShell>
  )
}
