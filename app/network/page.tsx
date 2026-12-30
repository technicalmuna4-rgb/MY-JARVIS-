'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import ReactFlow, {
  Background, BackgroundVariant, Edge, Node, Position, Handle, useNodesState, useEdgesState, MarkerType,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { Radio, RefreshCw, Plug } from 'lucide-react'
import Link from 'next/link'
import AppShell from '@/components/AppShell'
import { api } from '@/lib/client'
import { useApp } from '@/components/AppProvider'

type CoreNode = { id: string; position: { x: number; y: number }; data: { label: string; sub?: string; color?: string; pulse?: boolean }; style: any; sourcePosition?: Position; targetPosition?: Position }

/** Custom node: glowing pill. */
function JarvisNode({ data }: any) {
  return (
    <div
      className="relative rounded-xl border px-3 py-2 text-center backdrop-blur"
      style={{
        borderColor: `${data.color}66`,
        background: `radial-gradient(circle at 50% 0%, ${data.color}30, rgba(10,10,15,.9))`,
        boxShadow: `0 0 22px ${data.color}30`,
        minWidth: 130,
      }}
    >
      <Handle type="target" position={Position.Left} />
      <div className="text-[12px] font-semibold text-white">{data.label}</div>
      {data.sub && <div className="text-[10px]" style={{ color: data.color }}>{data.sub}</div>}
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

const nodeTypes = { jarvis: JarvisNode }

const CORE_APPS = [
  { id: 'voice', label: 'Voice', color: '#ff2d78' },
  { id: 'chat', label: 'Chat', color: '#ff2d78' },
  { id: 'web', label: 'Web Search', color: '#60a5fa' },
  { id: 'files', label: 'Files', color: '#34d399' },
  { id: 'agents', label: 'AI Agents', color: '#a78bfa' },
  { id: 'workflows', label: 'Workflows', color: '#fbbf24' },
  { id: 'gmail', label: 'Gmail', color: '#ea4335' },
  { id: 'google-calendar', label: 'Calendar', color: '#4285f4' },
  { id: 'google-drive', label: 'Drive', color: '#34a853' },
  { id: 'google-docs', label: 'Docs', color: '#4285f4' },
  { id: 'google-sheets', label: 'Sheets', color: '#0f9d58' },
  { id: 'notion', label: 'Notion', color: '#e5e7eb' },
  { id: 'slack', label: 'Slack', color: '#e01e5a' },
  { id: 'discord', label: 'Discord', color: '#5865f2' },
  { id: 'telegram', label: 'Telegram', color: '#2aabee' },
  { id: 'github', label: 'GitHub', color: '#e5e7eb' },
  { id: 'instagram', label: 'Instagram', color: '#e1306c' },
  { id: 'linkedin', label: 'LinkedIn', color: '#0a66c2' },
  { id: 'openai', label: 'OpenAI', color: '#10a37f' },
  { id: 'groq', label: 'Groq', color: '#f55036' },
]

export default function NetworkPage() {
  const { boot } = useApp()
  const [connected, setConnected] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const d = await api<{ connectors: { id: string; status: string }[] }>('/api/connectors')
      setConnected(new Set((d.connectors || []).filter((c) => c.status === 'connected').map((c) => c.id)))
    } catch { /* ignore */ }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const { nodes: initialNodes, edges: initialEdges } = useMemo(() => {
    const nodes: Node[] = [
      {
        id: 'jarvis-core',
        type: 'jarvis',
        position: { x: 0, y: 0 },
        data: { label: 'JARVIS CORE', sub: 'neural engine', color: '#ff2d78' },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      },
    ]
    const edges: Edge[] = []

    const R = 290
    CORE_APPS.forEach((app, i) => {
      const angle = (i / CORE_APPS.length) * Math.PI * 2 - Math.PI / 2
      const x = Math.cos(angle) * R + 40
      const y = Math.sin(angle) * R - 20
      const isOn = connected.has(app.id)
      nodes.push({
        id: app.id,
        type: 'jarvis',
        position: { x, y },
        data: { label: app.label, sub: isOn ? 'linked' : 'not linked', color: isOn ? app.color : '#52525b' },
        style: { opacity: isOn ? 1 : 0.55 },
      })
      edges.push({
        id: `e-${app.id}`,
        source: 'jarvis-core',
        target: app.id,
        animated: isOn,
        style: { stroke: isOn ? app.color : '#2d2d3d', strokeWidth: isOn ? 1.6 : 1, strokeDasharray: isOn ? undefined : '4 4' },
        markerEnd: { type: MarkerType.ArrowClosed, color: isOn ? app.color : '#2d2d3d', width: 14, height: 14 },
      })
    })
    return { nodes, edges }
  }, [connected])

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  useEffect(() => { setNodes(initialNodes); setEdges(initialEdges) }, [initialNodes, initialEdges, setNodes, setEdges])

  const activeLinks = useMemo(
    () => CORE_APPS.filter((a) => connected.has(a.id)).length,
    [connected],
  )
  const totalLinks = CORE_APPS.length

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-jarvis-pink/80">Neural graph</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Your Jarvis Network</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="chip border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
              <Radio size={11} className="animate-pulse" /> LIVE
            </span>
            <span className="chip">
              {activeLinks} of {totalLinks} links active
            </span>
            <button onClick={load} className="btn-ghost !px-3 !py-2 text-xs" title="Refresh">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        <div className="glass-strong relative overflow-hidden" style={{ height: 560 }}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.22 }}
            proOptions={{ hideAttribution: true }}
            minZoom={0.35}
            maxZoom={1.6}
            nodesConnectable={false}
            elementsSelectable
            panOnScroll
          >
            <Background variant={BackgroundVariant.Dots} gap={26} size={1} color="#2a2a3a" />
          </ReactFlow>

          <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-[11px] text-zinc-400 backdrop-blur">
            Drag nodes · scroll to zoom · dashed lines are inactive
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Connectors linked', value: `${boot?.connectedCount ?? 0} / ${boot?.totalConnectors ?? 0}` },
            { label: 'Provider', value: boot?.provider?.label || '—' },
            { label: 'Model', value: boot?.provider?.model || '—' },
            { label: 'Conversations', value: boot?.counts?.conversations ?? 0 },
          ].map((s) => (
            <div key={s.label} className="glass p-4">
              <div className="text-xs text-zinc-500">{s.label}</div>
              <div className="mt-1 truncate text-base font-semibold text-white">{String(s.value)}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end">
          <Link href="/connections" className="btn-ghost text-xs">
            <Plug size={14} /> Manage connections
          </Link>
        </div>
      </div>
    </AppShell>
  )
}
