'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Rocket, Download, ExternalLink, Loader2, Check, Smartphone, Server, Cloud,
  ShieldCheck, Copy, RefreshCw, TriangleAlert,
} from 'lucide-react'
import AppShell from '@/components/AppShell'
import { api } from '@/lib/client'
import { useApp } from '@/components/AppProvider'

type Health = {
  ok: boolean
  version: string
  time: string
  runtime: { node: string; platform: string; uptimeSec: number }
  db: { driver: string; ok: boolean; ms: number; error?: string }
  storage: { writable: boolean; dir: string }
  ai: { provider: string; model: string; available: string[]; keys: Record<string, boolean> }
  checks: { name: string; ok: boolean; detail: string }[]
}

type HostingInfo = {
  currentUrl: string
  bundling: boolean
  apk: { available: boolean; sizeKb: number; url: string }
  bundles: { id: string; label: string; description: string; filename: string; url: string; sizeKb: number; exists: boolean }[]
  targets: { id: string; name: string; free: boolean; url: string; note: string }[]
}

const TARGETS = [
  { id: 'vercel', name: 'Vercel', url: 'https://vercel.com/new', badge: 'Best for Next.js', note: 'Free Hobby plan. Import the repo, no config needed — vercel.json is included.' },
  { id: 'netlify', name: 'Netlify', url: 'https://app.netlify.com/start', badge: 'Free 100 GB', note: 'Free plan. netlify.toml + @netlify/plugin-nextjs already in deploy/netlify.' },
  { id: 'render', name: 'Render', url: 'https://render.com/deploy', badge: 'Free web service', note: 'Dockerfile in deploy/docker. Free instance sleeps after 15 min idle.' },
  { id: 'koyeb', name: 'Koyeb', url: 'https://app.koyeb.com/deploy', badge: 'Free always-on', note: 'Deploy the Docker image; free tier gives one always-on instance.' },
  { id: 'local', name: 'Your own PC', url: '#local', badge: '100% offline', note: 'npm install && npm run build && npm start → http://localhost:3000' },
]

export default function HostingPage() {
  const { toast } = useApp()
  const [health, setHealth] = useState<Health | null>(null)
  const [healthErr, setHealthErr] = useState('')
  const [info, setInfo] = useState<HostingInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [copied, setCopied] = useState('')

  const loadHealth = useCallback(async () => {
    try {
      const h = await api<Health>('/api/health')
      setHealth(h)
      setHealthErr('')
    } catch (e: any) {
      setHealthErr(e.message || 'Health check failed')
    }
  }, [])

  const loadInfo = useCallback(async () => {
    try {
      const i = await api<HostingInfo>('/api/hosting')
      setInfo(i)
    } catch (e: any) { toast(e.message || 'Could not read hosting info', 'err') }
  }, [toast])

  useEffect(() => {
    ;(async () => {
      await Promise.all([loadHealth(), loadInfo()])
      setLoading(false)
    })()
    const t = setInterval(loadHealth, 20000)
    return () => clearInterval(t)
  }, [loadHealth, loadInfo])

  const rebuildBundle = async (id: string) => {
    setBusy(id)
    try {
      await api('/api/hosting', { method: 'POST', body: JSON.stringify({ action: 'bundle', id }) })
      await loadInfo()
      toast(`${id} bundle ready`, 'ok')
    } catch (e: any) { toast(e.message || 'Bundle failed', 'err') }
    setBusy('')
  }

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied(''), 1500)
    } catch { toast('Copy failed — select manually', 'err') }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-5 pb-10">
        <header>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Deploy & Install</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Hosting — free forever</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Jarvis costs ₹0 to run. Pick any free host below, or install the Android APK. Every platform already has its
            config folder ready inside <code className="text-zinc-300">deploy/</code>.
          </p>
        </header>

        {/* ---------- live status ---------- */}
        <section className="glass-strong p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-jarvis-pink" />
              <h2 className="text-sm font-semibold text-white">Live self-check</h2>
              {health?.ok ? (
                <span className="chip border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> healthy
                </span>
              ) : (
                <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-300">
                  <TriangleAlert size={11} /> checking…
                </span>
              )}
            </div>
            <button onClick={() => { loadHealth(); toast('Re-checking…', 'ok') }} className="btn-ghost text-xs">
              <RefreshCw size={13} /> Re-check
            </button>
          </div>

          {healthErr && <p className="mb-3 text-xs text-red-400">{healthErr}</p>}

          {health && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['AI brain', health.ai.provider],
                  ['Model', health.ai.model || '—'],
                  ['Database', health.db.driver],
                  ['Uptime', `${Math.floor(health.runtime.uptimeSec / 60)} min`],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-xl border border-white/[0.07] bg-black/25 px-4 py-3">
                    <div className="truncate text-sm font-semibold text-white">{String(v)}</div>
                    <div className="text-[11px] text-zinc-500">{k}</div>
                  </div>
                ))}
              </div>

              <ul className="mt-4 space-y-1.5">
                {health.checks.map((c) => (
                  <li key={c.name} className="flex items-start gap-2 text-xs">
                    {c.ok ? (
                      <Check size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                    ) : (
                      <TriangleAlert size={13} className="mt-0.5 shrink-0 text-amber-400" />
                    )}
                    <span className="text-zinc-400">
                      <b className="text-zinc-200">{c.name}</b> — {c.detail}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {['groq', 'gemini', 'openai', 'ollama'].map((k) => (
                  <span key={k} className="chip">
                    {k}:{' '}
                    <b className={health.ai.keys[k] ? 'text-emerald-400' : 'text-zinc-500'}>
                      {health.ai.keys[k] ? 'key set' : 'not set'}
                    </b>
                  </span>
                ))}
                <a href="/account" className="text-[11px] text-jarvis-pink underline-offset-2 hover:underline">
                  add free keys →
                </a>
              </div>
            </>
          )}
        </section>

        {/* ---------- APK ---------- */}
        <section className="glass p-5 sm:p-6">
          <div className="mb-1 flex items-center gap-2">
            <Smartphone size={16} className="text-jarvis-pink" />
            <h2 className="text-sm font-semibold text-white">Android app (APK)</h2>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-zinc-500">
            The APK is a native WebView wrapper: same Jarvis, but with microphone permission, back-button history,
            offline screen and home-screen icon. Sideload it on any Android 7+ phone.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <a href="/downloads/Jarvis.apk" download className="btn-primary">
              <Download size={15} /> Download Jarvis.apk
            </a>
            {info?.apk?.available ? (
              <span className="text-xs text-zinc-500">
                {info.apk.sizeKb} KB · signed · v1.0.0
              </span>
            ) : (
              <span className="text-xs text-amber-300">APK not built yet in this deploy</span>
            )}
          </div>

          <ol className="mt-4 space-y-1.5 text-xs leading-relaxed text-zinc-400">
            <li><b className="text-zinc-200">1.</b> Tap <b>Download Jarvis.apk</b> on your phone.</li>
            <li><b className="text-zinc-200">2.</b> Open the file and allow <i>“Install unknown apps”</i> for your browser.</li>
            <li><b className="text-zinc-200">3.</b> Install → open Jarvis → allow the microphone.</li>
            <li><b className="text-zinc-200">4.</b> It opens the live site in full-screen mode. Voice works.</li>
          </ol>

          <div className="mt-4 rounded-xl border border-white/[0.07] bg-black/25 p-3.5 text-[11px] leading-relaxed text-zinc-500">
            <b className="text-zinc-300">Rebuild for your own URL:</b>{' '}
            <code className="text-zinc-300">node scripts/build-apk.mjs --url https://your-site.vercel.app</code>
            <br />
            The URL is baked into <code>android/app/src/main/assets/app_config.txt</code>.
          </div>
        </section>

        {/* ---------- deploy bundles ---------- */}
        <section className="glass p-5 sm:p-6">
          <div className="mb-1 flex items-center gap-2">
            <Cloud size={16} className="text-jarvis-pink" />
            <h2 className="text-sm font-semibold text-white">Deploy folders — download & upload</h2>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-zinc-500">
            Each host gets its own ready-to-upload zip. Generate one and download it, then drop it on the host.
          </p>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <Loader2 size={15} className="animate-spin" /> Reading bundles…
            </div>
          ) : (
            <ul className="space-y-2.5">
              {(info?.bundles || []).map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-black/25 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">{b.label}</div>
                    <div className="text-[11px] text-zinc-500">{b.description}</div>
                    <div className="mt-0.5 text-[10px] text-zinc-600">{b.filename}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {b.exists ? (
                      <a href={b.url} download className="btn-ghost text-xs">
                        <Download size={13} /> {b.sizeKb} KB
                      </a>
                    ) : (
                      <button onClick={() => rebuildBundle(b.id)} disabled={busy === b.id} className="btn-ghost text-xs">
                        {busy === b.id ? <Loader2 size={13} className="animate-spin" /> : <Rocket size={13} />} Build
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------- free hosts ---------- */}
        <section className="glass p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Server size={16} className="text-jarvis-pink" />
            <h2 className="text-sm font-semibold text-white">Free hosts — click to start</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {TARGETS.map((t) => (
              <a
                key={t.id}
                href={t.url}
                target={t.url === '#local' ? undefined : '_blank'}
                rel="noreferrer"
                className="group rounded-xl border border-white/[0.07] bg-black/25 p-4 transition hover:border-jarvis-pink/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{t.name}</span>
                  <span className="chip text-[10px]">{t.badge}</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">{t.note}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] text-jarvis-pink">
                  Open <ExternalLink size={11} />
                </span>
              </a>
            ))}
          </div>
        </section>

        {/* ---------- manual steps ---------- */}
        <section className="glass p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Rocket size={16} className="text-jarvis-pink" />
            <h2 className="text-sm font-semibold text-white">Three ways to go live</h2>
          </div>

          <div className="space-y-4 text-xs leading-relaxed text-zinc-400">
            <div className="rounded-xl border border-white/[0.07] bg-black/25 p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <b className="text-zinc-200">A · Vercel CLI (fastest, free)</b>
                <button onClick={() => copy('npx vercel --prod', 'vercel')} className="btn-ghost !px-2 !py-1 text-[10px]">
                  {copied === 'vercel' ? <Check size={11} /> : <Copy size={11} />} copy
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-black/50 p-3 text-[11px] text-zinc-300">{`npm i -g vercel
vercel login
vercel --prod`}</pre>
              <p className="mt-2 text-[11px] text-zinc-500">
                Or push to GitHub and import at vercel.com/new — <code>vercel.json</code> is already included.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-black/25 p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <b className="text-zinc-200">B · Netlify</b>
                <button onClick={() => copy('netlify deploy --prod --dir=.next', 'netlify')} className="btn-ghost !px-2 !py-1 text-[10px]">
                  {copied === 'netlify' ? <Check size={11} /> : <Copy size={11} />} copy
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-black/50 p-3 text-[11px] text-zinc-300">{`npm i -g netlify-cli
netlify login
cd deploy/netlify
netlify deploy --prod`}</pre>
              <p className="mt-2 text-[11px] text-zinc-500">
                The <code>netlify.toml</code> already enables <code>@netlify/plugin-nextjs</code>.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-black/25 p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <b className="text-zinc-200">C · Your own PC (100% offline)</b>
                <button onClick={() => copy('npm install && npm run build && npm start', 'local')} className="btn-ghost !px-2 !py-1 text-[10px]">
                  {copied === 'local' ? <Check size={11} /> : <Copy size={11} />} copy
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-black/50 p-3 text-[11px] text-zinc-300">{`npm install
npm run build
npm start   →  http://localhost:3000`}</pre>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-black/25 px-4 py-3">
            <div className="min-w-0">
              <div className="text-[11px] text-zinc-500">This instance is running at</div>
              <div className="truncate text-xs font-medium text-zinc-200">{info?.currentUrl || '…'}</div>
            </div>
            <button onClick={() => copy(info?.currentUrl || '', 'url')} className="btn-ghost text-xs">
              {copied === 'url' ? <Check size={13} /> : <Copy size={13} />} Copy URL
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  )
}
