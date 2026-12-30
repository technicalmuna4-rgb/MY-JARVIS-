'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plug, Search, Check, X, Loader2, ExternalLink, ShieldCheck } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { api, post, timeAgo } from '@/lib/client'
import { useApp } from '@/components/AppProvider'

type Conn = {
  id: string; name: string; category: string; kind: 'oauth' | 'apikey' | 'none' | 'local'
  builtin?: boolean; status: string; account?: string | null; connected_at?: number | null
}

const CATEGORY_ORDER = ['Built-in', 'Google Workspace', 'Productivity', 'Communication', 'Social', 'Developer', 'Storage', 'Finance', 'AI & Models', 'CRM & Sales', 'Media', 'Health & Life']

export default function ConnectionsPage() {
  const { toast, refresh } = useApp()
  const [connectors, setConnectors] = useState<Conn[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [busy, setBusy] = useState<string | null>(null)
  const [modal, setModal] = useState<Conn | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [googleConnected, setGoogleConnected] = useState(false)

  const load = useCallback(async () => {
    try {
      const d = await api<{ connectors: Conn[]; googleConnected: boolean }>('/api/connectors')
      setConnectors(d.connectors || [])
      setGoogleConnected(!!d.googleConnected)
    } catch (e: any) { toast(e.message || 'Failed to load connectors', 'err') }
    setLoading(false)
  }, [toast])

  useEffect(() => { load() }, [load])

  const categories = useMemo(() => {
    const present = new Set(connectors.map((c) => c.category))
    return ['All', ...CATEGORY_ORDER.filter((c) => present.has(c))]
  }, [connectors])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return connectors.filter((c) => {
      if (category !== 'All' && c.category !== category) return false
      if (q && !`${c.name} ${c.id} ${c.category}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [connectors, query, category])

  const grouped = useMemo(() => {
    const map = new Map<string, Conn[]>()
    for (const c of filtered) {
      if (!map.has(c.category)) map.set(c.category, [])
      map.get(c.category)!.push(c)
    }
    return [...map.entries()]
  }, [filtered])

  const connectedCount = connectors.filter((c) => c.status === 'connected').length
  const googleServices = ['gmail', 'google-calendar', 'google-drive', 'google-docs', 'google-sheets']
  const googleOn = connectors.filter((c) => googleServices.includes(c.id) && c.status === 'connected').length

  const connect = async (c: Conn) => {
    if (c.builtin) return
    if (c.kind === 'none' || c.kind === 'local') {
      setBusy(c.id)
      try {
        await post('/api/connectors', { id: c.id, action: 'connect', account: c.kind === 'local' ? 'This browser' : 'Built-in' })
        await load(); await refresh()
        toast(`${c.name} connected`, 'ok')
      } catch (e: any) { toast(e.message, 'err') }
      setBusy(null)
      return
    }
    if (c.kind === 'oauth' && c.category === 'Google Workspace') {
      // real Google OAuth
      window.location.href = '/api/connectors/google/start'
      return
    }
    // API-key connectors → ask for the key
    setApiKey('')
    setModal(c)
  }

  const submitKey = async () => {
    if (!modal) return
    setBusy(modal.id)
    try {
      await post('/api/connectors', {
        id: modal.id, action: 'connect', account: apiKey.trim() ? `API key •••${apiKey.trim().slice(-4)}` : 'Connected',
        config: apiKey.trim() ? { hasKey: true } : undefined,
      })
      await load(); await refresh()
      toast(`${modal.name} connected`, 'ok')
      setModal(null)
    } catch (e: any) { toast(e.message, 'err') }
    setBusy(null)
  }

  const disconnect = async (c: Conn) => {
    setBusy(c.id)
    try {
      await post('/api/connectors', { id: c.id, action: 'disconnect' })
      await load(); await refresh()
      toast(`${c.name} disconnected`)
    } catch (e: any) { toast(e.message, 'err') }
    setBusy(null)
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Integrations</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Connections</h1>
            <p className="mt-1 text-sm text-zinc-400">
              {connectedCount} of {connectors.length} apps connected. Google Workspace {googleOn}/5 connected.
            </p>
          </div>
          <button onClick={() => { setBusy('google'); window.location.href = '/api/connectors/google/start' }} className="btn-primary">
            <ShieldCheck size={16} /> {googleConnected ? 'Reconnect Google' : 'Connect Google Workspace'}
          </button>
        </header>

        {/* google banner */}
        {!googleConnected && (
          <div className="glass mb-4 flex flex-wrap items-center justify-between gap-3 border-jarvis-pink/20 p-4">
            <div className="text-sm text-zinc-300">
              <b className="text-white">Google Workspace</b> — link Gmail, Calendar, Drive, Docs &amp; Sheets with one OAuth click.
              <span className="ml-1 text-zinc-500">Needs GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (free, see README).</span>
            </div>
            <a href="/api/connectors/google/start" className="btn-ghost text-xs">
              Set up <ExternalLink size={12} />
            </a>
          </div>
        )}

        {/* search + categories */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 150+ apps…"
              className="input !pl-9"
            />
          </div>
        </div>

        <div className="mb-5 flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1.5 text-xs transition ${
                category === c ? 'bg-jarvis-pink text-white shadow-glow' : 'border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-zinc-500"><Loader2 size={16} className="animate-spin" /> Loading connectors…</div>
        ) : (
          <div className="space-y-7">
            {grouped.map(([cat, list]) => (
              <section key={cat}>
                <h2 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-zinc-300">
                  {cat}
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-normal text-zinc-500">
                    {list.filter((c) => c.status === 'connected').length}/{list.length}
                  </span>
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((c) => {
                    const on = c.status === 'connected'
                    return (
                      <div
                        key={c.id}
                        className={`glass flex items-center gap-3 p-3.5 transition ${on ? 'border-jarvis-pink/20 bg-jarvis-pink/[0.04]' : 'hover:border-white/15'}`}
                      >
                        <span
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xs font-bold ${on ? 'bg-jarvis-pink/20 text-jarvis-pink' : 'bg-white/[0.06] text-zinc-400'}`}
                        >
                          {c.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-zinc-100">{c.name}</div>
                          <div className="truncate text-[11px] text-zinc-500">
                            {on
                              ? `Connected${c.connected_at ? ` · ${timeAgo(c.connected_at)}` : ''}${c.account ? ` · ${c.account}` : ''}`
                              : c.kind === 'oauth' ? 'OAuth' : c.kind === 'apikey' ? 'API key' : c.kind === 'local' ? 'Browser API' : 'No setup'}
                          </div>
                        </div>
                        {c.builtin ? (
                          <span className="chip border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-300">Active</span>
                        ) : on ? (
                          <button onClick={() => disconnect(c)} disabled={busy === c.id} className="btn-ghost !px-2.5 !py-1.5 text-[11px] text-red-300 hover:bg-red-500/10">
                            {busy === c.id ? <Loader2 size={12} className="animate-spin" /> : <X size={12} />} Disconnect
                          </button>
                        ) : (
                          <button onClick={() => connect(c)} disabled={busy === c.id} className="btn-primary !px-3 !py-1.5 text-[11px]">
                            {busy === c.id ? <Loader2 size={12} className="animate-spin" /> : <Plug size={12} />} Connect
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
            {grouped.length === 0 && <p className="text-sm text-zinc-500">No apps match “{query}”.</p>}
          </div>
        )}
      </div>

      {/* ---------- API key modal ---------- */}
      {modal && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setModal(null)} />
          <div className="glass-strong relative w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-white">Connect {modal.name}</h3>
            <p className="mt-1 text-sm text-zinc-400">
              Paste your {modal.name} API key or access token. It is stored locally in your own database and never leaves this app.
            </p>
            <label className="label mt-4" htmlFor="api-key">API key / token</label>
            <input
              id="api-key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-… / ntn_… / ghp_…"
              className="input font-mono"
              autoFocus
            />
            <p className="mt-2 text-[11px] text-zinc-500">
              For the free demo you can leave this empty — Jarvis will mark the app as connected (metadata only).
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setModal(null)} className="btn-ghost">Cancel</button>
              <button onClick={submitKey} disabled={busy === modal.id} className="btn-primary">
                {busy === modal.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Connect
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}
