'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileText, Search, Plus, Trash2, Loader2, X, Download, FolderOpen } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Markdown from '@/components/Markdown'
import { api, post, del, fmtBytes, timeAgo } from '@/lib/client'
import { useApp } from '@/components/AppProvider'

type FileItem = { id: string; name: string; mime: string; size: number; summary: string | null; created_at: number }
type FileFull = FileItem & { content: string }

export default function FilesPage() {
  const { toast } = useApp()
  const [files, setFiles] = useState<FileItem[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newContent, setNewContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState<FileFull | null>(null)
  const [loadingFile, setLoadingFile] = useState(false)

  const load = useCallback(async (q = '') => {
    try {
      const d = await api<{ files: FileItem[] }>(`/api/files${q ? `?q=${encodeURIComponent(q)}` : ''}`)
      setFiles(d.files || [])
    } catch (e: any) { toast(e.message, 'err') }
    setLoading(false)
  }, [toast])

  useEffect(() => { load() }, [load])

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => load(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query, load])

  const save = async () => {
    if (!newContent.trim()) { toast('Write something first', 'err'); return }
    setSaving(true)
    try {
      await post('/api/files', { name: newName.trim() || `note-${new Date().toISOString().slice(0, 10)}.md`, content: newContent, summarize: true })
      toast('Saved', 'ok')
      setCreating(false); setNewName(''); setNewContent('')
      await load(query.trim())
    } catch (e: any) { toast(e.message, 'err') }
    setSaving(false)
  }

  const openFile = async (id: string) => {
    setLoadingFile(true)
    try {
      const d = await api<{ file: FileFull }>(`/api/files/${id}`)
      setOpen(d.file)
    } catch (e: any) { toast(e.message, 'err') }
    setLoadingFile(false)
  }

  const remove = async (id: string) => {
    try {
      await del(`/api/files/${id}`)
      setFiles((f) => f.filter((x) => x.id !== id))
      if (open?.id === id) setOpen(null)
      toast('Deleted')
    } catch (e: any) { toast(e.message, 'err') }
  }

  const download = (f: FileFull) => {
    const blob = new Blob([f.content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = f.name; a.click()
    URL.revokeObjectURL(url)
  }

  const totalSize = useMemo(() => files.reduce((n, f) => n + (f.size || 0), 0), [files])

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Knowledge</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Files</h1>
            <p className="mt-1 text-sm text-zinc-400">{files.length} documents · {fmtBytes(totalSize)} · stored in your local SQLite database</p>
          </div>
          <button onClick={() => setCreating(true)} className="btn-primary">
            <Plus size={16} /> New note
          </button>
        </header>

        <div className="relative mb-5">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your files…" className="input !pl-9" />
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-zinc-500"><Loader2 size={16} className="animate-spin" /> Loading files…</div>
        ) : files.length === 0 ? (
          <div className="glass flex flex-col items-center p-10 text-center">
            <FolderOpen size={26} className="text-zinc-600" />
            <p className="mt-3 text-sm text-zinc-400">No files yet. Save a note, or let the Research agent save its brief here.</p>
            <button onClick={() => setCreating(true)} className="btn-ghost mt-4 text-xs"><Plus size={13} /> Create your first note</button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {files.map((f) => (
              <article key={f.id} className="glass flex flex-col p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-jarvis-pink/12 text-jarvis-pink ring-1 ring-jarvis-pink/20">
                    <FileText size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-medium text-white">{f.name}</h3>
                    <p className="text-[11px] text-zinc-500">{fmtBytes(f.size)} · {timeAgo(f.created_at)}</p>
                  </div>
                </div>
                <p className="mt-2.5 line-clamp-3 flex-1 text-xs leading-relaxed text-zinc-400">{f.summary || 'No summary'}</p>
                <div className="mt-3 flex items-center justify-between">
                  <button onClick={() => openFile(f.id)} className="btn-ghost !px-3 !py-1.5 text-[11px]">Open</button>
                  <button onClick={() => remove(f.id)} className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-400" aria-label="Delete file">
                    <Trash2 size={13} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* ---------- create modal ---------- */}
      {creating && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setCreating(false)} />
          <div className="glass-strong relative flex max-h-[88dvh] w-full max-w-2xl flex-col p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">New note</h3>
              <button onClick={() => setCreating(false)} className="rounded p-1 text-zinc-500 hover:text-white" aria-label="Close"><X size={17} /></button>
            </div>
            <label className="label" htmlFor="note-name">File name</label>
            <input id="note-name" className="input mb-3" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={`note-${new Date().toISOString().slice(0, 10)}.md`} />
            <label className="label" htmlFor="note-content">Content (markdown supported)</label>
            <textarea id="note-content" className="input min-h-[260px] flex-1 resize-none font-mono text-[13px]" value={newContent} onChange={(e) => setNewContent(e.target.value)} placeholder="Write anything… Jarvis will summarise it automatically." />
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setCreating(false)} className="btn-ghost">Cancel</button>
              <button onClick={save} disabled={saving} className="btn-primary">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Save note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- view modal ---------- */}
      {(open || loadingFile) && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setOpen(null)} />
          <div className="glass-strong relative flex max-h-[88dvh] w-full max-w-3xl flex-col p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="truncate text-lg font-semibold text-white">{open?.name || 'Loading…'}</h3>
              <div className="flex items-center gap-1.5">
                {open && (
                  <button onClick={() => download(open)} className="btn-ghost !px-2.5 !py-1.5 text-[11px]"><Download size={12} /> Download</button>
                )}
                <button onClick={() => setOpen(null)} className="rounded p-1 text-zinc-500 hover:text-white" aria-label="Close"><X size={17} /></button>
              </div>
            </div>
            {loadingFile && !open ? (
              <div className="flex items-center gap-2 py-8 text-zinc-500"><Loader2 size={16} className="animate-spin" /> Loading…</div>
            ) : (
              <>
                {open?.summary && (
                  <div className="mb-3 rounded-xl border border-jarvis-pink/20 bg-jarvis-pink/[0.06] p-3 text-xs text-zinc-300">
                    <span className="font-medium text-jarvis-pink">AI summary: </span>{open.summary}
                  </div>
                )}
                <div className="flex-1 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/30 p-4">
                  <Markdown>{open?.content || ''}</Markdown>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}
