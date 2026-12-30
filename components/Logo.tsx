import Link from 'next/link'

export default function Logo({ compact = false, href = '/' }: { compact?: boolean; href?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-jarvis-pink to-jarvis-red shadow-glow">
        <span className="absolute inset-[3px] rounded-lg bg-[#0a0a0f]" />
        <span className="relative h-3 w-3 rounded-full bg-gradient-to-br from-rose-200 to-jarvis-pink shadow-[0_0_12px_rgba(255,45,120,.9)]" />
      </span>
      {!compact && (
        <span className="text-lg font-semibold tracking-tight">
          <span className="text-white">Jar</span>
          <span className="neon-text">vis</span>
        </span>
      )}
    </Link>
  )
}
