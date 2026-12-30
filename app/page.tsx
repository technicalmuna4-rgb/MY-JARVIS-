import Link from 'next/link'
import {
  Mic, MessageSquare, Network, Workflow, Plug, FolderOpen, Bot, ArrowRight, Sparkles, Download, Check,
} from 'lucide-react'
import Orb from '@/components/Orb'
import Logo from '@/components/Logo'
import LandingClient from '@/components/LandingClient'

const FEATURES = [
  { icon: Mic, title: 'Talk', text: 'Voice in, voice out. Wake word, live transcript, spoken replies.', href: '/talk' },
  { icon: MessageSquare, title: 'Chat', text: 'Streaming markdown chat with memory across every conversation.', href: '/chat' },
  { icon: Network, title: 'Network', text: 'See your whole Jarvis graph — core, agents and every connected app.', href: '/network' },
  { icon: Workflow, title: 'Workflows', text: 'No-code automations: trigger → agent → action, run or schedule.', href: '/workflows' },
  { icon: Plug, title: 'Connections', text: '150+ apps — Google Workspace, Notion, Slack, GitHub, Stripe and more.', href: '/connections' },
  { icon: FolderOpen, title: 'Files', text: 'Save notes and briefs, search them, let Jarvis summarise them.', href: '/files' },
]

const STATS = [
  { k: '150+', v: 'App connectors' },
  { k: '6', v: 'Specialised agents' },
  { k: '$0', v: 'To run — free APIs' },
  { k: '1 tap', v: 'Install as an app' },
]

export default function LandingPage() {
  return (
    <div className="relative overflow-hidden">
      {/* ---------- top nav ---------- */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0a0a0f]/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-zinc-400 md:flex">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#how" className="hover:text-white">How it works</a>
            <Link href="/connections" className="hover:text-white">Connections</Link>
            <Link href="/account" className="hover:text-white">Account</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="btn-primary !px-4 !py-2 text-xs sm:text-sm">
              Open Jarvis <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- hero ---------- */}
      <section className="relative mx-auto max-w-6xl px-5 pb-10 pt-14 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <span className="chip mb-5 border-jarvis-pink/30 bg-jarvis-pink/10 text-jarvis-pink">
              <Sparkles size={13} /> 100% free to build &amp; run
            </span>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              The assistant that <span className="neon-text">talks, thinks</span> and gets work done.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              Jarvis is your personal AI — voice &amp; text, six specialist agents, no-code workflows and 150+
              app connections. Install it on your phone or PC as an app and it lives wherever you do.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/dashboard" className="btn-primary !px-6 !py-3 text-base">
                Open Jarvis <ArrowRight size={17} />
              </Link>
              <Link href="/talk" className="btn-ghost !px-5 !py-3 text-base">
                <Mic size={16} /> Try voice
              </Link>
              <LandingClient />
            </div>

            <ul className="mt-8 grid grid-cols-2 gap-2 text-sm text-zinc-400 sm:grid-cols-4">
              {['Voice + text', 'Streaming AI', 'PWA installable', 'No API key needed'].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check size={14} className="text-emerald-400" /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* orb */}
          <div className="relative mx-auto flex aspect-square w-full max-w-[460px] items-center justify-center">
            <div className="absolute inset-8 rounded-full border border-white/[0.05]" />
            <div className="absolute inset-16 rounded-full border border-dashed border-jarvis-pink/20" />
            <div className="absolute inset-0 rounded-full bg-jarvis-radial" />
            <Orb state="idle" size={400} className="relative animate-floaty" />
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/60 px-3.5 py-1.5 text-[11px] text-zinc-400 backdrop-blur">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Neural core online
            </div>
          </div>
        </div>

        {/* stats */}
        <div className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.v} className="glass px-4 py-4 text-center">
              <div className="text-2xl font-semibold text-white">{s.k}</div>
              <div className="mt-0.5 text-xs text-zinc-500">{s.v}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- features ---------- */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-16">
        <div className="mb-9 max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Everything in one command center</h2>
          <p className="mt-3 text-zinc-400">
            Nine modules, one neural core. Everything works out of the box with free APIs — add a Groq key for the
            fastest brain, or run completely keyless.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text, href }) => (
            <Link
              key={title}
              href={href}
              className="glass group p-5 transition hover:border-jarvis-pink/30 hover:bg-jarvis-pink/[0.06]"
            >
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-jarvis-pink/12 text-jarvis-pink ring-1 ring-jarvis-pink/25">
                <Icon size={19} />
              </div>
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{text}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs text-jarvis-pink opacity-0 transition group-hover:opacity-100">
                Open <ArrowRight size={12} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-14">
        <div className="glass-strong overflow-hidden p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">How Jarvis thinks</h2>
              <ol className="mt-6 space-y-4">
                {[
                  ['You speak or type', 'Browser-native speech recognition transcribes you in real time — free, no cloud STT bill.'],
                  ['Jarvis routes the intent', 'Simple asks (time, weather) are answered instantly. Others go to a specialist agent.'],
                  ['The agent works', 'Research reads live sources. Image generates with Pollinations. Copywriter drafts. Planner schedules.'],
                  ['You get an answer', 'Streamed token-by-token, spoken aloud with natural browser voices, saved to your history.'],
                ].map(([t, d], i) => (
                  <li key={t} className="flex gap-4">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-jarvis-pink/15 text-xs font-semibold text-jarvis-pink ring-1 ring-jarvis-pink/30">
                      {i + 1}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-white">{t}</div>
                      <div className="mt-0.5 text-sm text-zinc-400">{d}</div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-black/40 p-4 font-mono text-[12.5px] leading-relaxed sm:p-5">
              <div className="mb-3 flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                <span className="ml-2 text-[11px] text-zinc-500">jarvis://session</span>
              </div>
              <p className="text-zinc-500"># you, out loud</p>
              <p className="text-zinc-200">“Jarvis, research the best free LLM APIs and save a doc”</p>
              <p className="mt-3 text-zinc-500"># routing → research agent</p>
              <p className="text-sky-300">web_search("best free LLM APIs") … 8 sources</p>
              <p className="text-sky-300">read_page(…) … 3 pages summarised</p>
              <p className="mt-3 text-zinc-500"># output</p>
              <p className="text-emerald-300">✓ Brief written · ✓ saved to Files · ✓ spoken aloud</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="relative overflow-hidden rounded-3xl border border-jarvis-pink/20 bg-gradient-to-br from-jarvis-pink/[0.14] via-[#12121a] to-[#0a0a0f] p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-jarvis-pink/25 blur-3xl" />
          <h2 className="relative text-2xl font-semibold tracking-tight sm:text-3xl">Ready when you are.</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-zinc-400">
            No signup wall. It runs locally on your own machine or on a free Vercel deploy.
          </p>
          <div className="relative mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard" className="btn-primary !px-6 !py-3 text-base">
              Open Jarvis <ArrowRight size={17} />
            </Link>
            <Link href="/connections" className="btn-ghost !px-5 !py-3 text-base">
              <Plug size={16} /> Browse connections
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] px-5 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 text-xs text-zinc-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <Logo compact />
            <span>Jarvis — open-source personal AI assistant</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/dashboard" className="hover:text-zinc-300">Dashboard</Link>
            <Link href="/talk" className="hover:text-zinc-300">Talk</Link>
            <Link href="/workflows" className="hover:text-zinc-300">Workflows</Link>
            <Link href="/account" className="hover:text-zinc-300">Account</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
