'use client'

import { useEffect, useRef } from 'react'

export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking'

type Props = {
  state?: OrbState
  size?: number
  className?: string
  onClick?: () => void
}

/**
 * Jarvis neural core.
 * A dependency-free canvas "particle sphere": ~420 points distributed on a
 * Fibonacci sphere, projected to 2D and rotated each frame. State changes the
 * energy (rotation speed, pulse amplitude, glow colour) without re-mounting.
 */
export default function Orb({ state = 'idle', size = 320, className = '', onClick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<OrbState>(state)
  const energyRef = useRef(0)

  useEffect(() => { stateRef.current = state }, [state])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.scale(dpr, dpr)

    // Fibonacci sphere points
    const N = 420
    const pts: { x: number; y: number; z: number }[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const theta = golden * i
      pts.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r })
    }

    // A few "synapse" arcs between nearby points
    const arcs: [number, number][] = []
    for (let i = 0; i < 42; i++) {
      arcs.push([Math.floor(Math.random() * N), Math.floor(Math.random() * N)])
    }

    let raf = 0
    let t = 0
    let last = performance.now()

    const draw = (now: number) => {
      const dt = Math.min(50, now - last) / 1000
      last = now

      const st = stateRef.current
      const target = st === 'idle' ? 0.15 : st === 'thinking' ? 0.95 : st === 'listening' ? 0.7 : 0.85
      energyRef.current += (target - energyRef.current) * Math.min(1, dt * 4)
      const energy = energyRef.current

      t += dt * (0.25 + energy * 1.5)
      const cx = size / 2
      const cy = size / 2
      const R = size * 0.3
      ctx.clearRect(0, 0, size, size)

      const hue = st === 'listening' ? 340 : st === 'thinking' ? 320 : st === 'speaking' ? 350 : 335
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.5)
      glow.addColorStop(0, `hsla(${hue}, 95%, 62%, ${0.22 + energy * 0.3})`)
      glow.addColorStop(0.45, `hsla(${hue}, 95%, 55%, ${0.08 + energy * 0.14})`)
      glow.addColorStop(1, 'hsla(335, 95%, 50%, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, size, size)

      // tilt + rotate
      const rotY = t * 0.9
      const tiltX = 0.35 + Math.sin(t * 0.4) * 0.08
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY)
      const cosX = Math.cos(tiltX), sinX = Math.sin(tiltX)

      const projected = pts.map((p) => {
        let x = p.x * cosY - p.z * sinY
        let z = p.x * sinY + p.z * cosY
        let y = p.y * cosX - z * sinX
        z = p.y * sinX + z * cosX
        const pulse = 1 + Math.sin(t * 2 + p.y * 4) * 0.025 * (1 + energy * 2)
        const scale = 1 / (2.2 - z * 0.9)
        return { x: cx + x * R * pulse * scale * 1.7, y: cy + y * R * pulse * scale * 1.7, z }
      })

      // arcs (synapses)
      ctx.lineWidth = 0.7
      for (const [a, b] of arcs) {
        const pa = projected[a], pb = projected[b]
        const alpha = 0.05 + energy * 0.1
        ctx.strokeStyle = `hsla(${hue}, 100%, 70%, ${alpha})`
        ctx.beginPath()
        ctx.moveTo(pa.x, pa.y)
        ctx.lineTo(pb.x, pb.y)
        ctx.stroke()
      }

      // points
      for (const p of projected) {
        const depth = (p.z + 1) / 2 // 0 far → 1 near
        const r = 0.7 + depth * 1.9
        ctx.fillStyle = `hsla(${hue}, 100%, ${62 + depth * 25}%, ${0.25 + depth * 0.75})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.fill()
      }

      // core
      const coreR = size * (0.075 + Math.sin(t * 3) * 0.006 + energy * 0.02)
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2)
      core.addColorStop(0, 'rgba(255,240,246,0.95)')
      core.addColorStop(0.35, `hsla(${hue}, 100%, 68%, 0.9)`)
      core.addColorStop(1, 'hsla(335, 100%, 50%, 0)')
      ctx.fillStyle = core
      ctx.beginPath()
      ctx.arc(cx, cy, coreR * 2, 0, Math.PI * 2)
      ctx.fill()

      // orbit ring
      ctx.strokeStyle = `hsla(${hue}, 100%, 65%, ${0.18 + energy * 0.3})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(cx, cy, R * 1.62, R * 0.55, Math.sin(t * 0.3) * 0.25, 0, Math.PI * 2)
      ctx.stroke()

      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [size])

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Jarvis neural core — ${state}`}
      className={`relative shrink-0 rounded-full outline-none transition-transform focus-visible:ring-2 focus-visible:ring-jarvis-pink/60 ${
        onClick ? 'cursor-pointer hover:scale-[1.02] active:scale-[0.99]' : 'cursor-default'
      } ${className}`}
      style={{ width: size, height: size }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block" />
      {state !== 'idle' && (
        <span className="pointer-events-none absolute inset-0 animate-pulseGlow rounded-full ring-1 ring-jarvis-pink/30" />
      )}
    </button>
  )
}
