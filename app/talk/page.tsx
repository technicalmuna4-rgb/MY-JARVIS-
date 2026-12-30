'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Volume2, VolumeX, Square, Loader2, Radio, Sparkles, Ear } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Orb, { OrbState } from '@/components/Orb'
import Markdown from '@/components/Markdown'
import { api, streamChatRequest, timeAgo } from '@/lib/client'
import { useSpeechRecognition, useSpeechSynthesis } from '@/lib/useVoice'
import { useApp } from '@/components/AppProvider'

type Turn = { id: string; role: 'user' | 'assistant'; content: string; created_at: number }

/** Waveform: 24 bars animated with CSS delays (cheap, 60fps, no audio graph needed). */
function Waveform({ active }: { active: boolean }) {
  return (
    <div className="flex h-10 items-center justify-center gap-[3px]" aria-hidden>
      {Array.from({ length: 24 }).map((_, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full bg-gradient-to-t from-jarvis-pink to-rose-300 ${active ? 'wave-bar' : ''}`}
          style={{
            height: active ? `${14 + ((i * 37) % 22)}px` : '4px',
            animationDelay: `${(i % 12) * 0.07}s`,
            opacity: active ? 0.9 : 0.25,
            transition: 'height .25s ease, opacity .25s ease',
          }}
        />
      ))}
    </div>
  )
}

/**
 * Talk page — hands-free voice conversation.
 *
 * Echo-loop fix (the bug where Jarvis went silent / answered itself):
 *   1. While TTS is speaking → recognition is MUTED (setMuted(true)) so the mic
 *      never transcribes Jarvis' own voice.
 *   2. Only after speech finishes (onDone callback) do we unmute and wait a
 *      short "tail" (300ms) for the speaker's reverb to die out.
 *   3. The mic session stays alive for the whole conversation ("hands-free" mode),
 *      so after Jarvis answers it simply goes back to listening for the next
 *      question — no need to click the mic again.
 *   4. A watchdog resets state if the browser silently kills the recogniser.
 */
export default function TalkPage() {
  const { boot, toast } = useApp()
  const [convId, setConvId] = useState<string | null>(null)
  const [turns, setTurns] = useState<Turn[]>([])
  const [orbState, setOrbState] = useState<OrbState>('idle')
  const [thinking, setThinking] = useState(false)
  const [handsFree, setHandsFree] = useState(false)
  const handsFreeRef = useRef(false)
  const busyRef = useRef(false)
  const convIdRef = useRef<string | null>(null)
  const tts = useSpeechSynthesis()
  const ttsRef = useRef(tts)
  useEffect(() => { ttsRef.current = tts }, [tts])
  useEffect(() => { convIdRef.current = convId }, [convId])

  const wakeWord = (boot?.profile?.wakeWord || 'Jarvis').toLowerCase().trim()
  const autoSpeak = boot?.profile?.autoSpeak !== false

  const stt = useSpeechRecognition({
    onResult: (text, final) => { if (final) handleUtterance(text) },
  })
  const sttRef = useRef(stt)
  useEffect(() => { sttRef.current = stt }, [stt])

  /** Re-arm the mic after Jarvis finished speaking. */
  const resumeListening = useCallback(() => {
    if (!handsFreeRef.current) { setOrbState('idle'); return }
    // small tail so speaker reverb doesn't get captured
    setTimeout(() => {
      sttRef.current.setMuted(false)
      if (!sttRef.current.listening) sttRef.current.start()
      if (!busyRef.current) setOrbState('listening')
    }, 320)
  }, [])

  const handleUtterance = useCallback(async (raw: string) => {
    let text = raw.trim()
    if (!text) return
    if (busyRef.current) return // ignore speech arriving mid-answer

    // "Jarvis, ..." → drop the wake word. "Jarvis" alone → wake acknowledgement.
    const lower = text.toLowerCase()
    if (lower.startsWith(wakeWord)) {
      text = text.slice(wakeWord.length).replace(/^[\s,.:;!-]+/, '').trim()
      if (!text) {
        setOrbState('listening')
        ttsRef.current.speak('Yes?', boot?.profile?.voiceName, resumeListening)
        return
      }
    }

    busyRef.current = true
    setThinking(true)
    setOrbState('thinking')
    // stop the mic from hearing our own answer
    sttRef.current.setMuted(true)

    const userTurn: Turn = { id: `u-${Date.now()}`, role: 'user', content: text, created_at: Date.now() }
    const aId = `a-${Date.now()}`
    setTurns((t) => [...t, userTurn, { id: aId, role: 'assistant', content: '', created_at: Date.now() }])

    try {
      const { conversationId, full } = await streamChatRequest(
        { conversationId: convIdRef.current || undefined, message: text, agent: 'assistant', mode: 'talk' },
        (delta) => {
          setOrbState('speaking')
          setTurns((t) => t.map((x) => (x.id === aId ? { ...x, content: x.content + delta } : x)))
        },
      )
      if (conversationId) { setConvId(conversationId); convIdRef.current = conversationId }
      const answer = full || 'Done.'

      if (autoSpeak) {
        setOrbState('speaking')
        // unmute ONLY after TTS finishes
        ttsRef.current.speak(answer, boot?.profile?.voiceName, resumeListening)
      } else {
        resumeListening()
      }
    } catch (e: any) {
      toast(e.message || 'Voice request failed', 'err')
      setOrbState(handsFreeRef.current ? 'listening' : 'idle')
      resumeListening()
    } finally {
      busyRef.current = false
      setThinking(false)
    }
  }, [wakeWord, autoSpeak, boot?.profile?.voiceName, toast, resumeListening])

  // reflect recogniser state in the orb
  useEffect(() => {
    if (tts.speaking || busyRef.current) return
    if (stt.listening) setOrbState('listening')
    else if (orbState === 'listening') setOrbState('idle')
  }, [stt.listening, tts.speaking, orbState])

  // watchdog: if the browser dropped the recogniser while hands-free is on, revive it
  useEffect(() => {
    const id = setInterval(() => {
      if (!handsFreeRef.current) return
      if (busyRef.current || ttsRef.current.speaking) return
      if (!sttRef.current.listening) sttRef.current.start()
    }, 4000)
    return () => clearInterval(id)
  }, [])

  const startHandsFree = useCallback(() => {
    handsFreeRef.current = true
    setHandsFree(true)
    tts.stop()
    stt.clear()
    stt.setMuted(false)
    stt.start()
  }, [stt, tts])

  const stopAll = useCallback(() => {
    handsFreeRef.current = false
    setHandsFree(false)
    stt.setMuted(true)
    stt.stop()
    tts.stop()
    setOrbState('idle')
  }, [stt, tts])

  const toggleMic = useCallback(() => {
    if (handsFreeRef.current) stopAll()
    else startHandsFree()
  }, [startHandsFree, stopAll])

  // load the previous voice conversation so history persists
  useEffect(() => {
    api<{ conversations: { id: string; mode: string; updated_at: number }[] }>('/api/conversations')
      .then(async (d) => {
        const voiceConv = (d.conversations || []).find((c) => c.mode === 'talk')
        if (!voiceConv) return
        const full = await api<{ messages: Turn[] }>(`/api/conversations/${voiceConv.id}`)
        setConvId(voiceConv.id); convIdRef.current = voiceConv.id
        setTurns((full.messages || []).slice(-30) as any)
      })
      .catch(() => {})
  }, [])

  const supported = stt.supported

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl">
        <header className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Voice assistant</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Talk to Jarvis</h1>
          </div>
          <button
            onClick={() => tts.stop()}
            className="btn-ghost !px-3 !py-2 text-xs"
            title="Stop speaking"
          >
            {tts.speaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
            {tts.speaking ? 'Stop' : 'Voice'}
          </button>
        </header>

        {/* ---------- orb stage ---------- */}
        <section className="glass-strong relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-jarvis-radial" />
          <div className="relative flex flex-col items-center">
            <Orb state={orbState} size={260} onClick={supported ? toggleMic : undefined} />

            <div className="mt-2 h-10">
              <Waveform active={orbState === 'listening' || orbState === 'speaking'} />
            </div>

            <p className="mt-1 text-sm capitalize text-zinc-300">
              {orbState === 'listening' && 'Listening…'}
              {orbState === 'thinking' && 'Thinking…'}
              {orbState === 'speaking' && 'Speaking…'}
              {orbState === 'idle' && (handsFree ? 'Waiting…' : 'Tap the orb or the mic to start')}
            </p>
            {handsFree && !stt.listening && !busyRef.current && (
              <p className="mt-1 text-[11px] text-zinc-500">Hands-free is on — Jarvis will keep listening after each answer.</p>
            )}
            {stt.listening && stt.transcript && (
              <p className="mt-1 max-w-xl truncate text-xs italic text-zinc-500">“{stt.transcript}”</p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={toggleMic}
                disabled={!supported}
                className={`btn !px-5 !py-3 ${handsFree ? 'bg-red-500/90 text-white hover:bg-red-500' : 'btn-primary'}`}
              >
                {handsFree ? <MicOff size={17} /> : thinking ? <Loader2 size={17} className="animate-spin" /> : <Mic size={17} />}
                {handsFree ? 'Stop hands-free' : 'Start hands-free'}
              </button>
              <button
                onClick={() => { tts.stop(); if (handsFreeRef.current) resumeListening() }}
                className="btn-ghost !px-4 !py-3"
              >
                <Square size={15} /> Stop speaking
              </button>
              <span className={`chip ${handsFree ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : ''}`}>
                <Ear size={12} /> Wake word: <b className="text-zinc-200">{boot?.profile?.wakeWord || 'Jarvis'}</b>
              </span>
            </div>

            {!supported && (
              <p className="mt-4 max-w-md text-center text-xs text-amber-300/90">
                Voice input needs Chrome, Edge or Safari (Web Speech API). You can still type below — replies will be spoken.
              </p>
            )}
            {stt.error && <p className="mt-3 text-xs text-red-400">{stt.error}</p>}
          </div>
        </section>

        {/* ---------- text fallback ---------- */}
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            const v = String(fd.get('text') || '').trim()
            if (v) handleUtterance(v)
            e.currentTarget.reset()
          }}
        >
          <input name="text" className="input" placeholder={`Type a command (e.g. “${boot?.profile?.wakeWord || 'Jarvis'}, what's the weather in Karachi?”)`} />
          <button type="submit" className="btn-primary !px-4">
            <Sparkles size={15} /> Send
          </button>
        </form>

        {/* ---------- transcript ---------- */}
        {turns.length > 0 && (
          <section className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="card-title">Conversation history</h2>
              <span className="text-[11px] text-zinc-500">{turns.length} turns</span>
            </div>
            <ul className="space-y-3">
              {turns.map((t) => (
                <li key={t.id} className={`flex gap-3 ${t.role === 'user' ? 'justify-end' : ''}`}>
                  {t.role === 'assistant' && (
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-jarvis-pink/15 text-[10px] font-bold text-jarvis-pink ring-1 ring-jarvis-pink/30">J</span>
                  )}
                  <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${t.role === 'user' ? 'bg-gradient-to-br from-jarvis-pink to-jarvis-red text-white' : 'border border-white/[0.07] bg-white/[0.04]'}`}>
                    {t.role === 'assistant' ? (t.content ? <Markdown>{t.content}</Markdown> : <span className="text-zinc-500">…</span>) : <span className="whitespace-pre-wrap">{t.content}</span>}
                    <div className="mt-1 text-[10px] opacity-50">{timeAgo(t.created_at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  )
}
