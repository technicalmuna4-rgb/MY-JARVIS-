'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Sparkles, Mic, MessageSquare, ArrowRight, Clock, FileText, Workflow as WorkflowIcon, Plug, Bot, Bell,
} from 'lucide-react'
import AppShell from '@/components/AppShell'
import Orb from '@/components/Orb'
import { api, greeting, timeAgo } from '@/lib/client'
import { useApp } from '@/components/AppProvider'

type Dash = {
  profile: { name: string }
  provider: { label: string; model: string; free: boolean }
  stats: { conversations: number; messages: number; files: number; workflows: number; requests: number; tokens: number; connectedApps: number }
  agents: { id: string; name: string; role: string; description: string; color: string; capabilities: string[]; status: string }[]
  reminders: { id: string; text: string; due_at: number; done: number }[]
  recentRuns: { id: number; workflow_name: string | null; status: string; started_at: number }[]
  recentMessages: { content: string; agent: string | null; conversation_id: string; created_at: number }[]
}

export default function DashboardPage() {
  const { boot } = useApp()
  const [dash, setDash] = useState<Dash | null>(null)

  useEffect(() => {
    api<Dash>('/api/dashboard').then(setDash).catch(() => {})
  }, [])

  const name = dash?.profile?.name || boot?.profile?.name || 'Friend'
  const stats = dash?.stats

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        {/* ---------- hero greeting ---------- */}
        <section className="glass-strong relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-jarvis-pink/20 blur-3xl" />
          <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Overview</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                {greeting()}, <span className="neon-text">{name}</span>.
              </h1>
              <p className="mt-2 text-sm text-zinc-400 sm:text-base">
                Jarvis and {Math.max(0, (dash?.agents.length || 1) - 1)} agents are ready.
                {stats ? ` ${stats.connectedApps} apps connected.` : ''}
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href="/talk" className="btn-primary">
                  <Mic size={16} /> Talk to Jarvis
                </Link>
                <Link href="/chat?new=1" className="btn-ghost">
                  <MessageSquare size={16} /> New chat
                </Link>
                <Link href="/workflows" className="btn-ghost">
                  <WorkflowIcon size={16} /> Workflows
                </Link>
              </div>
            </div>

            <Orb state="idle" size={180} className="hidden sm:block" />

            <div className="grid w-full grid-cols-3 gap-2 sm:w-auto sm:grid-cols-1 sm:gap-1.5">
              {[
                ['Messages', stats?.messages ?? 0],
                ['Requests', stats?.requests ?? 0],
                ['Files', stats?.files ?? 0],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-xl border border-white/[0.07] bg-black/30 px-3 py-2 text-center sm:text-left">
                  <div className="text-lg font-semibold text-white">{v as number}</div>
                  <div className="text-[11px] text-zinc-500">{k}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- stats row ---------- */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { icon: MessageSquare, label: 'Conversations', value: stats?.conversations ?? 0, href: '/chat' },
            { icon: WorkflowIcon, label: 'Workflows', value: stats?.workflows ?? 0, href: '/workflows' },
            { icon: Plug, label: 'Connected apps', value: stats?.connectedApps ?? 0, href: '/connections' },
            { icon: FileText, label: 'Saved files', value: stats?.files ?? 0, href: '/files' },
          ].map(({ icon: Icon, label, value, href }) => (
            <Link key={label} href={href} className="glass flex items-center gap-3 p-4 transition hover:border-jarvis-pink/25">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-jarvis-pink/12 text-jarvis-pink ring-1 ring-jarvis-pink/20">
                <Icon size={18} />
              </span>
              <div>
                <div className="text-xl font-semibold leading-none text-white">{value}</div>
                <div className="mt-1 text-xs text-zinc-500">{label}</div>
              </div>
            </Link>
          ))}
        </section>

        {/* ---------- agents grid ---------- */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="card-title">AI Agents</h2>
            <Link href="/agents" className="inline-flex items-center gap-1 text-xs text-jarvis-pink hover:underline">
              Open assistant <ArrowRight size={12} />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(dash?.agents || []).map((a) => (
              <Link
                key={a.id}
                href={`/agents?agent=${a.id}`}
                className="glass group p-4 transition hover:border-jarvis-pink/25 hover:bg-jarvis-pink/[0.04]"
              >
                <div className="flex items-start justify-between">
                  <span
                    className="grid h-9 w-9 place-items-center rounded-xl text-white"
                    style={{ background: `linear-gradient(135deg, ${a.color}55, ${a.color}18)`, boxShadow: `0 0 18px ${a.color}30` }}
                  >
                    <Bot size={17} style={{ color: a.color }} />
                  </span>
                  <span className="chip border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Ready
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-white">{a.name}</h3>
                <p className="mt-0.5 text-xs text-zinc-500">{a.role}</p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-400">{a.description}</p>
              </Link>
            ))}
            {!dash && Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/[0.04]" />)}
          </div>
        </section>

        {/* ---------- bottom two columns ---------- */}
        <section className="grid gap-4 lg:grid-cols-2">
          {/* reminders */}
          <div className="glass p-5">
            <div className="mb-3 flex items-center gap-2">
              <Bell size={16} className="text-jarvis-pink" />
              <h2 className="card-title">Reminders</h2>
            </div>
            {(dash?.reminders || []).length === 0 ? (
              <p className="text-sm text-zinc-500">No reminders yet. Try: “Jarvis, remind me to stretch at 3pm”.</p>
            ) : (
              <ul className="space-y-2">
                {dash!.reminders.map((r) => (
                  <li key={r.id} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
                    <span className="text-sm text-zinc-200">{r.text}</span>
                    <span className="flex items-center gap-1 text-[11px] text-zinc-500">
                      <Clock size={11} /> {new Date(r.due_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* recent activity */}
          <div className="glass p-5">
            <h2 className="card-title mb-3">Recent activity</h2>
            {((dash?.recentRuns || []).length === 0 && (dash?.recentMessages || []).length === 0) ? (
              <p className="text-sm text-zinc-500">Nothing yet — start a chat or run a workflow.</p>
            ) : (
              <ul className="space-y-2.5">
                {(dash?.recentRuns || []).map((r) => (
                  <li key={`run-${r.id}`} className="flex items-start gap-2.5 text-sm">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${r.status === 'success' ? 'bg-emerald-400' : 'bg-red-400'}`} />
                    <span className="text-zinc-300">
                      Workflow <span className="font-medium text-white">{r.workflow_name || 'Untitled'}</span>{' '}
                      <span className="text-zinc-500">· {r.status} · {timeAgo(r.started_at)}</span>
                    </span>
                  </li>
                ))}
                {(dash?.recentMessages || []).slice(0, 3).map((m, i) => (
                  <li key={`msg-${i}`} className="flex items-start gap-2.5 text-sm">
                    <Sparkles size={13} className="mt-1 shrink-0 text-jarvis-pink" />
                    <Link href={`/chat?c=${m.conversation_id}`} className="line-clamp-2 text-zinc-400 hover:text-zinc-200">
                      {m.content.slice(0, 120)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  )
}
