'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Send, Plus, Trash2, Mic, MicOff, Volume2, Square, Loader2, MessageSquare } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Markdown from '@/components/Markdown'
import Orb, { OrbState } from '@/components/Orb'
import { api, del, streamChatRequest, timeAgo } from '@/lib/client'
import { useSpeechRecognition, useSpeechSynthesis } from '@/lib/useVoice'
import { useApp } from '@/components/AppProvider'

type Conv = { id: string; title: string; mode: string; updated_at: number; message_count: number }
type Msg = { id: number | string; role: 'user' | 'assistant'; content: string; agent?: string | null; created_at?: number }

const AGENT_OPTIONS = [
  { id: 'assistant', label: 'Assistant' },
  { id: 'research', label: 'Research' },
  { id: 'copywriter', label: 'Copywriter' },
  { id: 'coder', label: 'Coder' },
  { id: 'planner', label: 'Planner' },
]

function ChatInner() {
  const search = useSearchParams()
  const { toast, boot } = useApp()
  const [convs, setConvs] = useState<Conv[]>([])
  const [convId, setConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [agent, setAgent] = useState('assistant')
  const [orbState, setOrbState] = useState<OrbState>('idle')
  const [loadingConv, setLoadingConv] = useState(false)
  const [intents, setIntents] = useState<Record<string, { intent: string; action?: { label: string; href: string } }>>({})
  const bottomRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const tts = useSpeechSynthesis()
  const stt = useSpeechRecognition({
    onResult: (text) => {
      setInput((prev) => (prev ? `${prev} ${text}` : text))
    },
  })

  const loadConvs = useCallback(async () => {
    try {
      const d = await api<{ conversations: Conv[] }>('/api/conversations')
      setConvs(d.conversations || [])
    } catch { /* ignore */ }
  }, [])

  const openConv = useCallback(async (id: string) => {
    setConvId(id)
    setLoadingConv(true)
    try {
      const d = await api<{ messages: Msg[] }>(`/api/conversations/${id}`)
      setMessages(d.messages || [])
    } catch (e: any) {
      toast(e.message || 'Could not load conversation', 'err')
    } finally {
      setLoadingConv(false)
    }
  }, [toast])

  useEffect(() => { loadConvs() }, [loadConvs])

  useEffect(() => {
    const c = search.get('c')
    const isNew = search.get('new')
    if (isNew) { setConvId(null); setMessages([]); setInput('') }
    else if (c) openConv(c)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  const newChat = () => {
    abortRef.current?.abort()
    setConvId(null)
    setMessages([])
    setInput('')
    setSending(false)
    setOrbState('idle')
  }

  const removeConv = async (id: string) => {
    try {
      await del(`/api/conversations/${id}`)
      setConvs((c) => c.filter((x) => x.id !== id))
      if (convId === id) newChat()
    } catch (e: any) { toast(e.message || 'Delete failed', 'err') }
  }

  const send = async (override?: string) => {
    const text = (override ?? input).trim()
    if (!text || sending) return
    setInput('')
    setSending(true)
    setOrbState('thinking')
    tts.stop()

    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', content: text }
    const assistantId = `a-${Date.now()}`
    setMessages((m) => [...m, userMsg, { id: assistantId, role: 'assistant', content: '', agent }])

    abortRef.current = new AbortController()
    try {
      const { conversationId, intent } = await streamChatRequest(
        { conversationId: convId || undefined, message: text, agent, mode: 'chat' },
        (delta) => {
          setOrbState('speaking')
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: x.content + delta } : x)))
        },
        abortRef.current.signal,
      )
      if (conversationId && conversationId !== convId) setConvId(conversationId)
      if (intent) setIntents((prev) => ({ ...prev, [assistantId]: { intent: intent.intent, action: intent.action } }))
      const finalText = await new Promise<string>((resolve) => {
        setMessages((m) => {
          const found = m.find((x) => x.id === assistantId)
          resolve(found?.content || '')
          return m
        })
      })
      if (boot?.profile?.autoSpeak !== false && finalText) tts.speak(finalText, boot?.profile?.voiceName)
      loadConvs()
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        toast(e.message || 'Message failed', 'err')
        setMessages((m) => m.map((x) => (x.id === assistantId && !x.content ? { ...x, content: '⚠️ Something went wrong. Please try again.' } : x)))
      }
    } finally {
      setSending(false)
      setTimeout(() => setOrbState((s) => (s === 'thinking' ? 'idle' : s)), 400)
    }
  }

  const stop = () => {
    abortRef.current?.abort()
    setSending(false)
    setOrbState('idle')
    tts.stop()
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-6xl gap-4 lg:h-[calc(100dvh-3.5rem)]">
      {/* ---------- conversation list (desktop) ---------- */}
      <aside className="hidden w-[250px] shrink-0 flex-col lg:flex">
        <button onClick={newChat} className="btn-primary mb-3 w-full">
          <Plus size={16} /> New chat
        </button>
        <div className="glass flex-1 overflow-y-auto p-2">
          {convs.length === 0 ? (
            <p className="px-2 py-4 text-xs text-zinc-500">No conversations yet.</p>
          ) : (
            <ul className="space-y-0.5">
              {convs.map((c) => (
                <li key={c.id} className="group relative">
                  <button
                    onClick={() => openConv(c.id)}
                    className={`w-full rounded-xl px-3 py-2.5 text-left text-sm transition ${
                      convId === c.id ? 'bg-jarvis-pink/15 text-white' : 'text-zinc-400 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className="block truncate pr-5">{c.title || 'Untitled'}</span>
                    <span className="mt-0.5 block text-[10px] text-zinc-600">
                      {c.message_count} msgs · {timeAgo(c.updated_at)}
                    </span>
                  </button>
                  <button
                    onClick={() => removeConv(c.id)}
                    className="absolute right-2 top-2.5 hidden rounded p-1 text-zinc-500 hover:text-red-400 group-hover:block"
                    aria-label="Delete conversation"
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* ---------- chat column ---------- */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Orb state={orbState} size={44} />
            <div>
              <h1 className="text-sm font-semibold text-white">Chat</h1>
              <p className="text-[11px] text-zinc-500">{boot?.provider?.label || 'Connecting…'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={agent}
              onChange={(e) => setAgent(e.target.value)}
              className="input !w-auto !py-2 text-xs"
              aria-label="Agent"
            >
              {AGENT_OPTIONS.map((a) => (
                <option key={a.id} value={a.id} className="bg-[#12121a]">
                  {a.label}
                </option>
              ))}
            </select>
            <button onClick={newChat} className="btn-ghost !px-2.5 !py-2 lg:hidden" aria-label="New chat">
              <Plus size={16} />
            </button>
          </div>
        </header>

        <div className="glass flex-1 overflow-y-auto p-4 sm:p-5">
          {loadingConv ? (
            <div className="flex h-full items-center justify-center text-zinc-500">
              <Loader2 className="animate-spin" size={20} />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <Orb state="idle" size={150} />
              <h2 className="mt-4 text-lg font-semibold text-white">How can I help?</h2>
              <p className="mt-1 max-w-sm text-sm text-zinc-500">
                Ask anything, or try one of these:
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {[
                  'What can you do?',
                  'What is the weather in Karachi?',
                  'Write a LinkedIn post about AI agents',
                  'Plan my morning in 3 steps',
                ].map((s) => (
                  <button key={s} onClick={() => send(s)} className="chip hover:border-jarvis-pink/40 hover:text-white">
                    <MessageSquare size={12} /> {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="space-y-5">
              {messages.map((m) => (
                <li key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && (
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-jarvis-pink/15 text-[10px] font-bold text-jarvis-pink ring-1 ring-jarvis-pink/30">
                      J
                    </span>
                  )}
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm sm:max-w-[78%] ${
                      m.role === 'user'
                        ? 'bg-gradient-to-br from-jarvis-pink to-jarvis-red text-white shadow-glow'
                        : 'border border-white/[0.07] bg-white/[0.04] text-zinc-100'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      m.content ? <Markdown>{m.content}</Markdown> : <span className="inline-flex items-center gap-2 text-zinc-500"><Loader2 size={13} className="animate-spin" /> Thinking…</span>
                    ) : (
                      <span className="whitespace-pre-wrap break-words">{m.content}</span>
                    )}
                    {m.role === 'assistant' && m.content && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          onClick={() => tts.speaking ? tts.stop() : tts.speak(m.content, boot?.profile?.voiceName)}
                          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-jarvis-pink"
                          aria-label={tts.speaking ? 'Stop speaking' : 'Read aloud'}
                        >
                          {tts.speaking ? <Square size={12} /> : <Volume2 size={13} />}
                        </button>
                        {m.agent && m.agent !== 'assistant' && (
                          <span className="text-[10px] uppercase tracking-wide text-zinc-600">{m.agent}</span>
                        )}
                        {intents[String(m.id)]?.intent && (
                          <span className="rounded-full bg-jarvis-pink/10 px-2 py-0.5 text-[10px] font-medium text-jarvis-pink">
                            {intents[String(m.id)]?.intent?.replace(/\./g, ' · ')}
                          </span>
                        )}
                        {intents[String(m.id)]?.action && (
                          <Link
                            href={intents[String(m.id)]!.action!.href}
                            className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-zinc-300 hover:border-jarvis-pink/40 hover:text-jarvis-pink"
                          >
                            {intents[String(m.id)]!.action!.label} →
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div ref={bottomRef} />
        </div>

        {/* ---------- composer ---------- */}
        <div className="mt-3 flex items-end gap-2">
          <div className="glass flex flex-1 items-end gap-2 p-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
              }}
              rows={1}
              placeholder={stt.listening ? 'Listening…' : 'Message Jarvis… (Shift+Enter for a new line)'}
              className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
            {stt.supported && (
              <button
                onClick={stt.toggle}
                className={`rounded-xl p-2.5 transition ${stt.listening ? 'bg-jarvis-pink/20 text-jarvis-pink' : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'}`}
                aria-label={stt.listening ? 'Stop listening' : 'Speak'}
                title={stt.listening ? 'Stop listening' : 'Speak your message'}
              >
                {stt.listening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
            )}
            {sending ? (
              <button onClick={stop} className="btn-primary !px-3.5 !py-2.5" aria-label="Stop generating">
                <Square size={15} />
              </button>
            ) : (
              <button onClick={() => send()} disabled={!input.trim()} className="btn-primary !px-3.5 !py-2.5" aria-label="Send">
                <Send size={15} />
              </button>
            )}
          </div>
        </div>
        {stt.error && <p className="mt-2 text-xs text-red-400">{stt.error}</p>}
      </section>
    </div>
  )
}

export default function ChatPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-6 text-zinc-500">Loading chat…</div>}>
        <ChatInner />
      </Suspense>
    </AppShell>
  )
}
