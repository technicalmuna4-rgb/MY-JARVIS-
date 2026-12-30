'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Bot, Loader2, Send, ImageIcon, Search, PenLine, Code2, CalendarClock, Sparkles, Volume2, Square } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Markdown from '@/components/Markdown'
import { api, post } from '@/lib/client'
import { useSpeechSynthesis } from '@/lib/useVoice'
import { useApp } from '@/components/AppProvider'

type Agent = {
  id: string; name: string; role: string; description: string; color: string; capabilities: string[]
  status?: string
}

const ICONS: Record<string, any> = {
  assistant: Sparkles, research: Search, image: ImageIcon, copywriter: PenLine, coder: Code2, planner: CalendarClock,
}

type Result = { agent: string; type: 'text' | 'image'; output: string; sources?: { title: string; url: string }[]; prompt?: string }

function AgentsInner() {
  const search = useSearchParams()
  const { toast, boot } = useApp()
  const [agents, setAgents] = useState<Agent[]>([])
  const [activeId, setActiveId] = useState('assistant')
  const [input, setInput] = useState('')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [imageSize, setImageSize] = useState<'square' | 'landscape' | 'portrait'>('square')
  const [loading, setLoading] = useState(true)
  const tts = useSpeechSynthesis()
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api<{ agents: Agent[] }>('/api/agents')
      .then((d) => setAgents(d.agents || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const a = search.get('agent')
    if (a) setActiveId(a)
  }, [search])

  const active = agents.find((a) => a.id === activeId) || agents[0]

  const run = async () => {
    const text = input.trim()
    if (!text || running || !active) return
    setRunning(true)
    setResult(null)
    tts.stop()
    try {
      const r = await post<Result>('/api/agents/run', {
        agent: active.id, input: text, size: imageSize, save: true,
      })
      setResult(r)
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (e: any) {
      toast(e.message || 'Agent failed', 'err')
    } finally {
      setRunning(false)
    }
  }

  const placeholders: Record<string, string> = {
    assistant: 'Ask anything, or describe a task for Jarvis to handle…',
    research: 'Topic to research — e.g. “the best free LLM APIs in 2026”',
    image: 'Describe the image — e.g. “a neon cyberpunk city at night, cinematic”',
    copywriter: 'What should I write? e.g. “a LinkedIn post about launching my AI app”',
    coder: 'Describe the code you need or paste an error to debug…',
    planner: 'Your goal — e.g. “a 7-day plan to launch my product”',
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Specialists</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">AI Agents</h1>
            <p className="mt-1 text-sm text-zinc-400">
              Six focused agents. Pick one, give it a task, get a finished result. Powered by {boot?.provider?.label || '…'}.
            </p>
          </div>
          <span className="chip border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {agents.length || 6} agents ready
          </span>
        </header>

        {loading ? (
          <div className="flex items-center gap-2 text-zinc-500"><Loader2 size={16} className="animate-spin" /> Loading agents…</div>
        ) : (
          <>
            {/* ---------- agent cards ---------- */}
            <div className="mb-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {agents.map((a) => {
                const Icon = ICONS[a.id] || Bot
                const on = a.id === activeId
                return (
                  <button
                    key={a.id}
                    onClick={() => { setActiveId(a.id); setResult(null) }}
                    className={`glass flex items-start gap-3 p-4 text-left transition ${
                      on ? 'border-jarvis-pink/40 bg-jarvis-pink/[0.07] shadow-glow' : 'hover:border-white/15'
                    }`}
                    aria-pressed={on}
                  >
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                      style={{ background: `linear-gradient(135deg, ${a.color}55, ${a.color}18)`, boxShadow: `0 0 18px ${a.color}30` }}
                    >
                      <Icon size={18} style={{ color: a.color }} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{a.name}</span>
                        <span className="chip border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[9px] text-emerald-300">Ready</span>
                      </span>
                      <span className="mt-0.5 block text-[11px] text-zinc-500">{a.role}</span>
                      <span className="mt-1.5 block line-clamp-2 text-xs leading-relaxed text-zinc-400">{a.description}</span>
                    </span>
                  </button>
                )
              })}
            </div>

            {/* ---------- run panel ---------- */}
            {active && (
              <section className="glass-strong p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="grid h-9 w-9 place-items-center rounded-xl"
                      style={{ background: `linear-gradient(135deg, ${active.color}55, ${active.color}18)` }}
                    >
                      {(() => { const I = ICONS[active.id] || Bot; return <I size={17} style={{ color: active.color }} /> })()}
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-white">{active.name} agent</h2>
                      <p className="text-[11px] text-zinc-500">{active.capabilities.join(' · ')}</p>
                    </div>
                  </div>
                  {active.id === 'image' && (
                    <div className="flex gap-1.5">
                      {(['square', 'landscape', 'portrait'] as const).map((s) => (
                        <button
                          key={s}
                          onClick={() => setImageSize(s)}
                          className={`rounded-full px-3 py-1.5 text-[11px] ${imageSize === s ? 'bg-jarvis-pink text-white' : 'border border-white/10 text-zinc-400 hover:text-white'}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run() }}
                  rows={3}
                  placeholder={placeholders[active.id] || 'Describe the task…'}
                  className="input min-h-[96px] resize-none text-sm"
                />

                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-zinc-600">⌘/Ctrl + Enter to run · results auto-save to Files</span>
                  <button onClick={run} disabled={running || !input.trim()} className="btn-primary">
                    {running ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                    {running ? 'Working…' : `Run ${active.name}`}
                  </button>
                </div>

                {/* ---------- result ---------- */}
                <div ref={resultRef}>
                  {running && (
                    <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/25 p-4 text-sm text-zinc-400">
                      <Loader2 size={16} className="animate-spin text-jarvis-pink" />
                      {active.id === 'research' ? 'Searching the web and reading pages…' : active.id === 'image' ? 'Generating your image…' : `${active.name} is thinking…`}
                    </div>
                  )}

                  {result && !running && (
                    <div className="mt-5 rounded-2xl border border-white/[0.08] bg-black/25 p-4 sm:p-5">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="chip">
                          <Sparkles size={11} className="text-jarvis-pink" /> {active.name} result
                        </span>
                        {result.type === 'text' && (
                          <button
                            onClick={() => tts.speaking ? tts.stop() : tts.speak(result.output, boot?.profile?.voiceName)}
                            className="btn-ghost !px-2.5 !py-1.5 text-[11px]"
                          >
                            {tts.speaking ? <Square size={12} /> : <Volume2 size={12} />} {tts.speaking ? 'Stop' : 'Read aloud'}
                          </button>
                        )}
                      </div>

                      {result.type === 'image' ? (
                        <div className="space-y-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={result.output}
                            alt={result.prompt || 'Generated image'}
                            className="mx-auto max-h-[520px] w-auto rounded-2xl border border-white/10 shadow-card"
                          />
                          {result.prompt && <p className="text-center text-[11px] text-zinc-500">Prompt: {result.prompt}</p>}
                          <div className="flex justify-center gap-2">
                            <a href={result.output} target="_blank" rel="noopener noreferrer" className="btn-ghost text-xs">Open full size</a>
                            <a href={result.output} download="jarvis-image.jpg" target="_blank" rel="noopener noreferrer" className="btn-ghost text-xs">Download</a>
                          </div>
                        </div>
                      ) : (
                        <>
                          <Markdown>{result.output}</Markdown>
                          {result.sources && result.sources.length > 0 && (
                            <div className="mt-4 border-t border-white/[0.07] pt-3">
                              <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Sources</div>
                              <ul className="space-y-1 text-xs">
                                {result.sources.slice(0, 8).map((s, i) => (
                                  <li key={i}>
                                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-jarvis-pink hover:underline">{s.title}</a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}

export default function AgentsPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-6 text-zinc-500">Loading agents…</div>}>
        <AgentsInner />
      </Suspense>
    </AppShell>
  )
}
