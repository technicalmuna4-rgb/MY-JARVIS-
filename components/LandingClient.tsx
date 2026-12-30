'use client'

import { Download } from 'lucide-react'
import { useApp } from './AppProvider'

/** Install button for the landing page — shows the native PWA prompt when available. */
export default function LandingClient() {
  const { install, installEvent, installed } = useApp()
  if (installed) return null
  return (
    <button onClick={install} disabled={!installEvent} className="btn-ghost !px-5 !py-3 text-base disabled:opacity-50" title={installEvent ? 'Install Jarvis as an app' : 'Open in Chrome or Edge to install'}>
      <Download size={16} /> Install app
    </button>
  )
}
