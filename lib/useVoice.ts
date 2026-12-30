'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Browser-native voice: Web Speech API recognition + SpeechSynthesis.
 * Both free, supported in Chrome / Edge / Safari (partial).
 *
 * ⚠️ KEY FIX (echo loop):
 * Chrome/Safari on many devices feed the *speaker output* back into the mic.
 * Without a mute gate, Jarvis hears its own TTS, treats it as a new user
 * utterance, and goes silent / answers itself in a loop.
 * We expose `setMuted(bool)` and flip it while TTS is playing; the recognition
 * handler drops any result that arrives while muted.
 */

type SR = any

function getRecognitionCtor(): SR | null {
  if (typeof window === 'undefined') return null
  const w = window as any
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export type SpeechRecognitionOpts = {
  lang?: string
  onResult?: (text: string, final: boolean) => void
  /** called when the recogniser actually starts/stops (after restart) */
  onStateChange?: (listening: boolean) => void
}

export function useSpeechRecognition(opts: SpeechRecognitionOpts = {}) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<any>(null)
  const onResultRef = useRef(opts.onResult)
  const onStateRef = useRef(opts.onStateChange)
  /** true = user wants the mic on (auto-restart after Chrome's silence timeout) */
  const wantRef = useRef(false)
  /** true = recogniser is currently being restarted on purpose */
  const restartingRef = useRef(false)
  /** mute gate: drop everything the mic hears while Jarvis is talking */
  const mutedRef = useRef(false)

  useEffect(() => { onResultRef.current = opts.onResult }, [opts.onResult])
  useEffect(() => { onStateRef.current = opts.onStateChange }, [opts.onStateChange])

  useEffect(() => {
    const Ctor = getRecognitionCtor()
    setSupported(!!Ctor)
    if (!Ctor) return

    const rec = new Ctor()
    rec.lang = opts.lang || 'en-US'
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1

    rec.onstart = () => {
      restartingRef.current = false
      setListening(true)
      onStateRef.current?.(true)
    }

    rec.onend = () => {
      restartingRef.current = false
      // Chrome ends the session after ~60s of silence. If the user still wants
      // the mic on, restart after a tiny delay (keeps the UI state honest).
      if (wantRef.current) {
        setTimeout(() => {
          if (!wantRef.current) return
          restartingRef.current = true
          try { rec.start() } catch { /* already started */ }
        }, 120)
      } else {
        setListening(false)
        onStateRef.current?.(false)
      }
    }

    rec.onerror = (e: any) => {
      const code = e?.error || 'unknown'
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setError('Microphone permission denied. Allow mic access in your browser settings.')
        wantRef.current = false
        setListening(false)
        onStateRef.current?.(false)
      } else if (code === 'no-speech') {
        // benign: silence timeout, onend will restart
      } else if (code === 'aborted') {
        // benign: we stopped it ourselves
      } else {
        setError(`Speech recognition error: ${code}`)
      }
    }

    rec.onresult = (event: any) => {
      // 🚫 Echo gate — Jarvis must never transcribe its own voice.
      if (mutedRef.current) return

      let interim = ''
      let finalText = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i]
        const txt = r[0]?.transcript || ''
        if (r.isFinal) finalText += txt
        else interim += txt
      }
      setTranscript(finalText || interim)
      if (finalText.trim()) onResultRef.current?.(finalText.trim(), true)
    }

    recRef.current = rec
    return () => {
      wantRef.current = false
      try { rec.abort() } catch { /* noop */ }
      recRef.current = null
    }
  }, [opts.lang])

  const start = useCallback(() => {
    setError(null)
    if (!recRef.current) return
    if (wantRef.current) return // already on
    wantRef.current = true
    try {
      recRef.current.start()
    } catch {
      /* InvalidStateError if already running */
    }
  }, [])

  const stop = useCallback(() => {
    wantRef.current = false
    try { recRef.current?.stop() } catch { /* noop */ }
    setListening(false)
    onStateRef.current?.(false)
  }, [])

  const toggle = useCallback(() => {
    if (wantRef.current) stop()
    else start()
  }, [start, stop])

  /** Freeze/unfreeze transcription without tearing down the session. */
  const setMuted = useCallback((m: boolean) => {
    mutedRef.current = m
    if (m) setTranscript('')
  }, [])

  return {
    supported, listening, transcript, error,
    start, stop, toggle, setMuted,
    clear: () => setTranscript(''),
  }
}

/* ------------------------------ TTS ------------------------------ */

export function useSpeechSynthesis() {
  const [speaking, setSpeaking] = useState(false)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [supported, setSupported] = useState(false)
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    setSupported(true)
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.onvoiceschanged = load
    return () => {
      window.speechSynthesis.onvoiceschanged = null
      try { window.speechSynthesis.cancel() } catch { /* noop */ }
    }
  }, [])

  /**
   * @param onDone optional callback that fires when speech really ends
   *               (used by Talk to re-arm the mic only AFTER Jarvis finished speaking)
   */
  const speak = useCallback((text: string, voiceName?: string, onDone?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onDone?.()
      return
    }
    const clean = text
      .replace(/```[\s\S]*?```/g, ' code block omitted. ')
      .replace(/[#*_`>\[\]()]/g, ' ')
      .replace(/https?:\/\/\S+/g, ' link ')
      .replace(/\s+/g, ' ')
      .trim()
    if (!clean) { onDone?.(); return }

    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(clean.slice(0, 4000))
    const list = window.speechSynthesis.getVoices()
    const chosen =
      (voiceName && list.find((v) => v.name === voiceName)) ||
      list.find((v) => /en-(US|GB)/i.test(v.lang) && /female|samantha|google|zira|aria/i.test(v.name)) ||
      list.find((v) => /^en/i.test(v.lang)) ||
      list[0]
    if (chosen) u.voice = chosen
    u.rate = 1.02
    u.pitch = 1.0

    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      setSpeaking(false)
      utterRef.current = null
      onDone?.()
    }
    u.onstart = () => setSpeaking(true)
    u.onend = finish
    u.onerror = finish

    utterRef.current = u
    window.speechSynthesis.speak(u)
  }, [])

  const stop = useCallback(() => {
    try { window.speechSynthesis?.cancel() } catch { /* noop */ }
    setSpeaking(false)
    utterRef.current = null
  }, [])

  return { supported, speaking, voices, speak, stop }
}
