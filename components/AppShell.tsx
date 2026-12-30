'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  LayoutDashboard, MessageSquare, Mic, Network, Workflow, FolderOpen, Plug, Bot, User, Menu, X,
  Download, Sparkles, Wifi, WifiOff, Rocket,
} from 'lucide-react'
import Logo from './Logo'
import { useApp } from './AppProvider'

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/talk', label: 'Talk', icon: Mic },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/network', label: 'Network', icon: Network },
  { href: '/workflows', label: 'Workflows', icon: Workflow },
  { href: '/agents', label: 'Assistant', icon: Bot },
  { href: '/files', label: 'Files', icon: FolderOpen },
  { href: '/connections', label: 'Connections', icon: Plug },
  { href: '/hosting', label: 'Hosting', icon: Rocket },
  { href: '/account', label: 'Account', icon: User },
]

const MOBILE_NAV = NAV.filter((n) => ['/dashboard', '/talk', '/chat', '/network', '/agents'].includes(n.href))

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { boot, install, installEvent, installed, loading } = useApp()
  const [open, setOpen] = useState(false)
  const profile = boot?.profile
  const provider = boot?.provider

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/')

  return (
    <div className="flex min-h-[100dvh]">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-white/[0.06] bg-[#0c0c14]/80 px-3.5 py-4 backdrop-blur-xl lg:flex">
        <div className="flex items-center justify-between px-2 pb-4">
          <Logo href="/dashboard" />
          <span className="chip border-jarvis-pink/30 bg-jarvis-pink/10 text-jarvis-pink">BETA</span>
        </div>

        <Link href="/chat?new=1" className="btn-primary mb-4 w-full">
          <Sparkles size={16} /> New Conversation
        </Link>

        <nav className="flex-1 space-y-0.5 overflow-y-auto pb-3" aria-label="Main navigation">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                isActive(href)
                  ? 'bg-gradient-to-r from-jarvis-pink/20 to-transparent font-medium text-white shadow-[inset_2px_0_0_0_#ff2d78]'
                  : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
              }`}
            >
              <Icon size={17} className={isActive(href) ? 'text-jarvis-pink' : ''} />
              {label}
              {href === '/connections' && boot && (
                <span className="ml-auto rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-zinc-400">
                  {boot.connectedCount}
                </span>
              )}
            </Link>
          ))}
        </nav>

        {/* provider + install */}
        <div className="space-y-2 border-t border-white/[0.06] pt-3">
          <div className="glass flex items-center gap-2 px-3 py-2.5 text-xs">
            {provider?.keyless ? <Wifi size={14} className="text-amber-300" /> : <Wifi size={14} className="text-emerald-400" />}
            <div className="min-w-0">
              <div className="truncate text-zinc-200">{provider?.label || 'Connecting…'}</div>
              <div className="truncate text-[10px] text-zinc-500">{provider?.model || ''}</div>
            </div>
          </div>

          {!installed && (
            <button onClick={install} disabled={!installEvent} className="btn-ghost w-full text-xs disabled:opacity-40" title={installEvent ? 'Install Jarvis as an app' : 'Open in Chrome/Edge to install'}>
              <Download size={14} /> {installEvent ? 'Install app' : 'Install (use Chrome/Edge)'}
            </button>
          )}

          <Link href="/account" className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-white/[0.05]">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-jarvis-pink to-jarvis-red text-xs font-bold text-white">
              {(profile?.name || 'J').slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm text-zinc-200">{profile?.name || 'Friend'}</span>
              <span className="block text-[11px] text-zinc-500">{profile?.plan || 'Free'} plan</span>
            </span>
          </Link>
        </div>
      </aside>

      {/* ---------- Mobile top bar ---------- */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.06] bg-[#0c0c14]/85 px-4 backdrop-blur-xl lg:hidden">
        <Logo href="/dashboard" />
        <button onClick={() => setOpen(true)} className="btn-ghost !px-2.5 !py-2" aria-label="Open menu">
          <Menu size={18} />
        </button>
      </header>

      {/* ---------- Mobile drawer ---------- */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 flex h-full w-[290px] flex-col border-l border-white/10 bg-[#0c0c14] p-4">
            <div className="mb-4 flex items-center justify-between">
              <Logo href="/dashboard" />
              <button onClick={() => setOpen(false)} className="btn-ghost !px-2 !py-2" aria-label="Close menu">
                <X size={18} />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto">
              {NAV.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm ${
                    isActive(href) ? 'bg-jarvis-pink/15 text-white' : 'text-zinc-400'
                  }`}
                >
                  <Icon size={17} className={isActive(href) ? 'text-jarvis-pink' : ''} />
                  {label}
                </Link>
              ))}
            </nav>
            <button onClick={install} disabled={!installEvent} className="btn-primary w-full">
              <Download size={15} /> Install Jarvis
            </button>
          </div>
        </div>
      )}

      {/* ---------- Main ---------- */}
      <div className="flex min-h-[100dvh] w-full flex-col lg:pl-[248px]">
        <main className="flex-1 px-4 pb-28 pt-[4.5rem] sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          {loading && !boot ? (
            <div className="mx-auto flex max-w-5xl flex-col gap-4">
              <div className="h-8 w-56 animate-pulse rounded-lg bg-white/[0.06]" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/[0.04]" />
                ))}
              </div>
            </div>
          ) : (
            children
          )}
        </main>

        {/* ---------- Mobile bottom nav ---------- */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/[0.07] bg-[#0c0c14]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
          aria-label="Mobile navigation"
        >
          {MOBILE_NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 py-2.5 text-[10px] ${
                isActive(href) ? 'text-jarvis-pink' : 'text-zinc-500'
              }`}
            >
              <Icon size={19} />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  )
}
