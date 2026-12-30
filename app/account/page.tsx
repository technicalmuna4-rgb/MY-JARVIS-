'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  User, Save, Loader2, Brain, Trash2, Plus, BarChart3, Volume2, Download, KeyRound, Check,
} from 'lucide-react'
import AppShell from '@/components/AppShell'
import { api, patch, post, del, timeAgo } from '@/lib/client'
import { useApp } from '@/components/AppProvider'
import { useSpeechSynthesis } from '@/lib/useVoice'

type Profile = {
  name: string; email: string; plan: string; avatar: string; wakeWord: string
  voiceName: string; autoSpeak: boolean; location: string
}
type Mem = { id: number; content: string; created_at: number }
type AiKeysState = {
  keys: { groq: string; gemini: string; openai: string; openaiBase: string; groqModel: string; geminiModel: string; openaiModel: string; ollamaUrl: string }
  has: { groq: boolean; gemini: boolean; openai: boolean; ollama: boolean }
  env: { groq: boolean; gemini: boolean; openai: boolean; ollama: boolean }
  provider: { id: string; label: string; model: string; free: boolean; keyless?: boolean }
}
type Usage = {
  provider: { id: string; label: string; model: string; free: boolean; keyless?: boolean }
  total: { requests: number; tokens: number }
  byKind: { kind: string; n: number; tokens: number }[]
  byModel: { model: string; n: number }[]
  series: { day: string; n: number; tokens: number }[]
}

export default function AccountPage() {
  const { boot, toast, refresh } = useApp()
  const tts = useSpeechSynthesis()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [saving, setSaving] = useState(false)
  const [memories, setMemories] = useState<Mem[]>([])
  const [newMemory, setNewMemory] = useState('')
  const [usage, setUsage] = useState<Usage | null>(null)
  const [loading, setLoading] = useState(true)
  const [aiKeys, setAiKeys] = useState<AiKeysState | null>(null)
  const [keyForm, setKeyForm] = useState({ groq: '', gemini: '', openai: '', groqModel: '', geminiModel: '', openaiModel: '', ollamaUrl: '' })
  const [savingKeys, setSavingKeys] = useState(false)

  const load = useCallback(async () => {
    try {
      const [p, m, u, k] = await Promise.all([
        api<{ profile: Profile }>('/api/profile'),
        api<{ memories: Mem[] }>('/api/memories'),
        api<Usage>('/api/usage'),
        api<AiKeysState>('/api/ai-keys'),
      ])
      setProfile(p.profile)
      setMemories(m.memories || [])
      setUsage(u)
      setAiKeys(k)
      setKeyForm((f) => ({
        ...f,
        groqModel: k.keys.groqModel || '',
        geminiModel: k.keys.geminiModel || '',
        openaiModel: k.keys.openaiModel || '',
        ollamaUrl: k.keys.ollamaUrl || '',
      }))
    } catch (e: any) { toast(e.message, 'err') }
    setLoading(false)
  }, [toast])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!profile) return
    setSaving(true)
    try {
      const r = await patch<{ profile: Profile }>('/api/profile', profile)
      setProfile(r.profile)
      await refresh()
      toast('Profile saved', 'ok')
    } catch (e: any) { toast(e.message, 'err') }
    setSaving(false)
  }

  const addMem = async () => {
    const content = newMemory.trim()
    if (!content) return
    try {
      const r = await post<{ memories: Mem[] }>('/api/memories', { content })
      setMemories(r.memories || [])
      setNewMemory('')
      toast('Memory added', 'ok')
    } catch (e: any) { toast(e.message, 'err') }
  }

  const removeMem = async (id: number) => {
    try {
      await del(`/api/memories/${id}`)
      setMemories((m) => m.filter((x) => x.id !== id))
    } catch (e: any) { toast(e.message, 'err') }
  }

  const saveKeys = async () => {
    setSavingKeys(true)
    try {
      const patchBody: Record<string, string> = {}
      if (keyForm.groq.trim()) patchBody.groq = keyForm.groq.trim()
      if (keyForm.gemini.trim()) patchBody.gemini = keyForm.gemini.trim()
      if (keyForm.openai.trim()) patchBody.openai = keyForm.openai.trim()
      patchBody.groqModel = keyForm.groqModel
      patchBody.geminiModel = keyForm.geminiModel
      patchBody.openaiModel = keyForm.openaiModel
      patchBody.ollamaUrl = keyForm.ollamaUrl
      const r = await post<{ ok: boolean; provider: AiKeysState['provider'] }>('/api/ai-keys', patchBody)
      toast(`Keys saved — now using ${r.provider.label}`, 'ok')
      setKeyForm((f) => ({ ...f, groq: '', gemini: '', openai: '' }))
      await load()
      await refresh()
    } catch (e: any) { toast(e.message, 'err') }
    setSavingKeys(false)
  }

  const clearKey = async (which: 'groq' | 'gemini' | 'openai' | 'ollamaUrl') => {
    try {
      await post('/api/ai-keys', { [which]: '' })
      toast('Key removed', 'ok')
      await load()
      await refresh()
    } catch (e: any) { toast(e.message, 'err') }
  }

  const maxSeries = Math.max(1, ...(usage?.series || []).map((s) => s.n))

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-5">
        <header>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Settings</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Account</h1>
        </header>

        {loading || !profile ? (
          <div className="flex items-center gap-2 text-zinc-500"><Loader2 size={16} className="animate-spin" /> Loading…</div>
        ) : (
          <>
            {/* ---------- profile ---------- */}
            <section className="glass-strong p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-jarvis-pink to-jarvis-red text-base font-bold text-white">
                  {(profile.name || 'J').slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-white"><User size={15} /> Profile</h2>
                  <p className="text-[11px] text-zinc-500">{profile.plan} plan · stored locally in your database</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="name">Your name</label>
                  <input id="name" className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="email">Email</label>
                  <input id="email" className="input" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="you@example.com" />
                </div>
                <div>
                  <label className="label" htmlFor="wake">Wake word</label>
                  <input id="wake" className="input" value={profile.wakeWord} onChange={(e) => setProfile({ ...profile, wakeWord: e.target.value })} placeholder="Jarvis" />
                </div>
                <div>
                  <label className="label" htmlFor="loc">Location (for weather)</label>
                  <input id="loc" className="input" value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} placeholder="Karachi" />
                </div>
                <div>
                  <label className="label" htmlFor="voice">Voice</label>
                  <select id="voice" className="input" value={profile.voiceName} onChange={(e) => setProfile({ ...profile, voiceName: e.target.value })}>
                    <option value="" className="bg-[#12121a]">Auto (best English voice)</option>
                    {tts.voices.filter((v) => /^en/i.test(v.lang)).map((v) => (
                      <option key={v.name} value={v.name} className="bg-[#12121a]">{v.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm">
                    <span className="flex items-center gap-2 text-zinc-300"><Volume2 size={15} /> Speak replies automatically</span>
                    <input
                      type="checkbox"
                      checked={profile.autoSpeak}
                      onChange={(e) => setProfile({ ...profile, autoSpeak: e.target.checked })}
                      className="h-4 w-4 accent-jarvis-pink"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  onClick={() => tts.speak(`Hi ${profile.name || 'there'}, this is your Jarvis voice.`, profile.voiceName)}
                  className="btn-ghost text-xs"
                >
                  <Volume2 size={14} /> Test voice
                </button>
                <button onClick={save} disabled={saving} className="btn-primary">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save profile
                </button>
              </div>
            </section>

            {/* ---------- AI provider / free keys ---------- */}
            <section className="glass-strong p-5 sm:p-6">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound size={16} className="text-jarvis-pink" />
                  <h2 className="text-sm font-semibold text-white">AI brain — free keys (optional)</h2>
                </div>
                <span className="chip">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {aiKeys?.provider?.label || '…'}
                </span>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-zinc-500">
                Jarvis works with <b className="text-zinc-300">zero keys</b> (free Pollinations brain). Add a free
                <b className="text-zinc-300"> Groq</b> or <b className="text-zinc-300"> Gemini</b> key to make replies much faster and smarter.
                Keys are stored in your own database and never leave your server.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="k-groq">
                    Groq API key {aiKeys?.has.groq && <span className="text-emerald-400">· active</span>}
                  </label>
                  <div className="flex gap-2">
                    <input id="k-groq" className="input" type="password" autoComplete="off"
                      value={keyForm.groq}
                      onChange={(e) => setKeyForm({ ...keyForm, groq: e.target.value })}
                      placeholder={aiKeys?.keys.groq || 'gsk_… (console.groq.com/keys)'} />
                    {aiKeys?.has.groq && (
                      <button onClick={() => clearKey('groq')} className="btn-ghost !px-2.5" aria-label="Remove Groq key"><Trash2 size={13} /></button>
                    )}
                  </div>
                  <input className="input mt-2" value={keyForm.groqModel}
                    onChange={(e) => setKeyForm({ ...keyForm, groqModel: e.target.value })}
                    placeholder="model (optional) — llama-3.3-70b-versatile" />
                </div>

                <div>
                  <label className="label" htmlFor="k-gemini">
                    Google Gemini key {aiKeys?.has.gemini && <span className="text-emerald-400">· active</span>}
                  </label>
                  <div className="flex gap-2">
                    <input id="k-gemini" className="input" type="password" autoComplete="off"
                      value={keyForm.gemini}
                      onChange={(e) => setKeyForm({ ...keyForm, gemini: e.target.value })}
                      placeholder={aiKeys?.keys.gemini || 'AIza… (aistudio.google.com/apikey)'} />
                    {aiKeys?.has.gemini && (
                      <button onClick={() => clearKey('gemini')} className="btn-ghost !px-2.5" aria-label="Remove Gemini key"><Trash2 size={13} /></button>
                    )}
                  </div>
                  <input className="input mt-2" value={keyForm.geminiModel}
                    onChange={(e) => setKeyForm({ ...keyForm, geminiModel: e.target.value })}
                    placeholder="model (optional) — gemini-2.0-flash" />
                </div>

                <div>
                  <label className="label" htmlFor="k-openai">
                    OpenAI-compatible key {(aiKeys?.has.openai) && <span className="text-emerald-400">· active</span>}
                  </label>
                  <div className="flex gap-2">
                    <input id="k-openai" className="input" type="password" autoComplete="off"
                      value={keyForm.openai}
                      onChange={(e) => setKeyForm({ ...keyForm, openai: e.target.value })}
                      placeholder={aiKeys?.keys.openai || 'sk-… (OpenRouter, Together, OpenAI…)'} />
                    {aiKeys?.has.openai && (
                      <button onClick={() => clearKey('openai')} className="btn-ghost !px-2.5" aria-label="Remove OpenAI key"><Trash2 size={13} /></button>
                    )}
                  </div>
                  <input className="input mt-2" value={keyForm.openaiModel}
                    onChange={(e) => setKeyForm({ ...keyForm, openaiModel: e.target.value })}
                    placeholder="model — e.g. meta-llama/llama-3.3-70b-instruct:free" />
                </div>

                <div>
                  <label className="label" htmlFor="k-ollama">Ollama / local model URL (optional)</label>
                  <div className="flex gap-2">
                    <input id="k-ollama" className="input"
                      value={keyForm.ollamaUrl}
                      onChange={(e) => setKeyForm({ ...keyForm, ollamaUrl: e.target.value })}
                      placeholder="http://localhost:11434" />
                    {aiKeys?.has.ollama && (
                      <button onClick={() => clearKey('ollamaUrl')} className="btn-ghost !px-2.5" aria-label="Remove Ollama URL"><Trash2 size={13} /></button>
                    )}
                  </div>
                  <p className="mt-2 text-[11px] text-zinc-500">Runs fully offline if you have Ollama installed.</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 text-[11px] text-zinc-500">
                  {(['groq', 'gemini', 'openai', 'ollama'] as const).map((k) => (
                    <span key={k} className="chip">
                      {k}: <b className={aiKeys?.has[k] ? 'text-emerald-400' : 'text-zinc-500'}>{aiKeys?.has[k] ? 'on' : 'off'}</b>
                    </span>
                  ))}
                </div>
                <button onClick={saveKeys} disabled={savingKeys} className="btn-primary">
                  {savingKeys ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save keys
                </button>
              </div>
            </section>

            {/* ---------- memory ---------- */}
            <section className="glass p-5 sm:p-6">
              <div className="mb-1 flex items-center gap-2">
                <Brain size={16} className="text-jarvis-pink" />
                <h2 className="text-sm font-semibold text-white">Long-term memory</h2>
              </div>
              <p className="mb-4 text-xs text-zinc-500">
                Say “Jarvis, remember that …” in chat or voice and it lands here. Every reply gets these facts.
              </p>

              <div className="mb-4 flex gap-2">
                <input
                  value={newMemory}
                  onChange={(e) => setNewMemory(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') addMem() }}
                  className="input"
                  placeholder="Add a fact Jarvis should remember…"
                />
                <button onClick={addMem} disabled={!newMemory.trim()} className="btn-primary !px-4"><Plus size={15} /></button>
              </div>

              {memories.length === 0 ? (
                <p className="text-sm text-zinc-500">No memories yet.</p>
              ) : (
                <ul className="space-y-2">
                  {memories.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
                      <span className="text-sm text-zinc-200">{m.content}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="hidden text-[10px] text-zinc-600 sm:inline">{timeAgo(m.created_at)}</span>
                        <button onClick={() => removeMem(m.id)} className="rounded p-1 text-zinc-500 hover:text-red-400" aria-label="Delete memory"><Trash2 size={13} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* ---------- usage ---------- */}
            <section className="glass p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} className="text-jarvis-pink" />
                  <h2 className="text-sm font-semibold text-white">Usage</h2>
                </div>
                <span className="chip"><KeyRound size={11} /> {usage?.provider.label}</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ['AI requests', usage?.total.requests ?? 0],
                  ['Est. tokens', usage?.total.tokens ?? 0],
                  ['Active model', usage?.provider.model || '—'],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-xl border border-white/[0.07] bg-black/25 px-4 py-3">
                    <div className="truncate text-lg font-semibold text-white">{String(v)}</div>
                    <div className="text-[11px] text-zinc-500">{k}</div>
                  </div>
                ))}
              </div>

              {/* 14-day bar chart */}
              <div className="mt-4">
                <div className="mb-2 text-[11px] text-zinc-500">Last 14 days</div>
                <div className="flex h-24 items-end gap-1.5">
                  {(usage?.series || []).map((s) => (
                    <div key={s.day} className="group relative flex flex-1 flex-col items-center justify-end" title={`${s.day}: ${s.n} requests`}>
                      <div
                        className="w-full rounded-t bg-gradient-to-t from-jarvis-pink/40 to-jarvis-pink transition group-hover:from-jarvis-pink"
                        style={{ height: `${Math.max(3, (s.n / maxSeries) * 84)}px` }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-zinc-600">
                  <span>{(usage?.series || [])[0]?.day || ''}</span>
                  <span>{(usage?.series || []).slice(-1)[0]?.day || ''}</span>
                </div>
              </div>

              {(usage?.byKind || []).length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {usage!.byKind.map((k) => (
                    <span key={k.kind} className="chip">{k.kind}: <b className="text-zinc-200">{k.n}</b></span>
                  ))}
                </div>
              )}
            </section>

            {/* ---------- download / PWA ---------- */}
            <section className="glass p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <Download size={16} className="text-jarvis-pink" />
                <h2 className="text-sm font-semibold text-white">Install Jarvis as an app</h2>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3.5 text-xs leading-relaxed text-zinc-400">
                  <b className="text-zinc-200">Android / Chrome:</b> menu (⋮) → <b>Install app</b> / Add to Home screen. The Jarvis icon appears on your home screen.
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3.5 text-xs leading-relaxed text-zinc-400">
                  <b className="text-zinc-200">Windows / macOS (Chrome or Edge):</b> the install icon (⊕/monitor) in the address bar → <b>Install</b>. Jarvis opens as its own window.
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3.5 text-xs leading-relaxed text-zinc-400">
                  <b className="text-zinc-200">iPhone / iPad (Safari):</b> Share → <b>Add to Home Screen</b>.
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3.5 text-xs leading-relaxed text-zinc-400">
                  <b className="text-zinc-200">Source code:</b> the full Next.js project is your local folder — zip and share it.
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-zinc-500">
                <Check size={13} className="text-emerald-400" /> PWA manifest, service worker and icons are already configured.
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  )
}
