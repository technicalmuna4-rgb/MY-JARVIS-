'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/lib/client'

export type Profile = {
  name: string
  email: string
  plan: string
  avatar: string
  wakeWord: string
  voiceName: string
  autoSpeak: boolean
  location: string
}

export type ProviderInfo = {
  id: string
  label: string
  model: string
  free: boolean
  streaming: boolean
  keyless?: boolean
}

export type BootData = {
  profile: Profile
  provider: ProviderInfo
  connectors: any[]
  connectedCount: number
  totalConnectors: number
  counts: { conversations: number; messages: number; files: number; workflows: number; memories: number }
  googleConnected: boolean
  memories: { id: number; content: string; created_at: number }[]
}

type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' }

type Ctx = {
  boot: BootData | null
  loading: boolean
  refresh: () => Promise<void>
  setBoot: (b: BootData) => void
  toast: (text: string, kind?: Toast['kind']) => void
  toasts: Toast[]
  /** PWA install prompt (Chrome/Edge/Android) */
  installEvent: any
  install: () => Promise<void>
  installed: boolean
}

const AppCtx = createContext<Ctx | null>(null)

export function useApp() {
  const ctx = useContext(AppCtx)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [boot, setBoot] = useState<BootData | null>(null)
  const [loading, setLoading] = useState(true)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [installEvent, setInstallEvent] = useState<any>(null)
  const [installed, setInstalled] = useState(false)
  const toastId = useRef(0)

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = ++toastId.current
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const data = await api<BootData>('/api/bootstrap')
      setBoot(data)
    } catch (err) {
      console.warn('[jarvis] bootstrap failed', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  // PWA install prompt
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvent(e) }
    const onInstalled = () => { setInstalled(true); setInstallEvent(null) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = useCallback(async () => {
    if (!installEvent) return
    installEvent.prompt()
    const choice = await installEvent.userChoice.catch(() => null)
    if (choice?.outcome === 'accepted') { setInstalled(true); setInstallEvent(null) }
  }, [installEvent])

  const value = useMemo<Ctx>(
    () => ({ boot, loading, refresh, setBoot: setBoot as any, toast, toasts, installEvent, install, installed }),
    [boot, loading, refresh, toast, toasts, installEvent, install, installed],
  )

  return (
    <AppCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-24 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2 px-4 sm:bottom-8">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto max-w-sm rounded-xl border px-4 py-2.5 text-sm shadow-card backdrop-blur-xl ${
              t.kind === 'ok'
                ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-100'
                : t.kind === 'err'
                  ? 'border-red-400/30 bg-red-500/15 text-red-100'
                  : 'border-white/10 bg-[#14141f]/90 text-zinc-100'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  )
}
