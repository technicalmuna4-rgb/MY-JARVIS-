import fs from 'fs'
import path from 'path'
import { json, readJson, originOf } from '@/lib/http'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const ROOT = process.cwd()
const DL_DIR = path.join(ROOT, 'public', 'downloads')

type BundleDef = { id: string; label: string; description: string; filename: string; sources: string[] }

const BUNDLES: BundleDef[] = [
  {
    id: 'vercel',
    label: 'Vercel folder',
    description: 'vercel.json + .env.example + guide — drop on vercel.com',
    filename: 'jarvis-vercel.zip',
    sources: ['deploy/vercel'],
  },
  {
    id: 'netlify',
    label: 'Netlify folder',
    description: 'netlify.toml + plugin + .env.example + guide',
    filename: 'jarvis-netlify.zip',
    sources: ['deploy/netlify'],
  },
  {
    id: 'docker',
    label: 'Docker folder',
    description: 'Dockerfile + docker-compose for Render / Koyeb / Fly',
    filename: 'jarvis-docker.zip',
    sources: ['deploy/docker'],
  },
  {
    id: 'apk',
    label: 'Android APK',
    description: 'Signed Jarvis.apk — sideload on Android 7+',
    filename: 'Jarvis.apk',
    sources: [],
  },
]

function findZipTool(): 'zip' | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const cp = require('child_process')
    cp.execFileSync('zip', ['-v'], { stdio: 'ignore' })
    return 'zip'
  } catch { return null }
}

/** GET /api/hosting → current URL, apk size, bundle readiness */
export async function GET(req: Request) {
  const url = originOf(req)
  const apkPath = path.join(DL_DIR, 'Jarvis.apk')
  const apkExists = fs.existsSync(apkPath)

  const bundles = BUNDLES.map((b) => {
    const file = path.join(DL_DIR, b.filename)
    const exists = fs.existsSync(file)
    const sizeKb = exists ? Math.max(1, Math.round(fs.statSync(file).size / 1024)) : 0
    return {
      id: b.id,
      label: b.label,
      description: b.description,
      filename: b.filename,
      url: `/downloads/${b.filename}`,
      sizeKb,
      exists,
    }
  })

  return json({
    currentUrl: url,
    bundling: false,
    apk: {
      available: apkExists,
      sizeKb: apkExists ? Math.max(1, Math.round(fs.statSync(apkPath).size / 1024)) : 0,
      url: '/downloads/Jarvis.apk',
    },
    bundles,
    targets: [],
  })
}

/** POST /api/hosting → build one of the bundles (zips the deploy/<id> folder) */
export async function POST(req: Request) {
  const body = await readJson<{ action?: string; id?: string }>(req)
  if (body.action !== 'bundle' || !body.id) return json({ error: 'unsupported action' }, { status: 400 })

  const def = BUNDLES.find((b) => b.id === body.id)
  if (!def) return json({ error: 'unknown bundle' }, { status: 404 })

  fs.mkdirSync(DL_DIR, { recursive: true })
  const out = path.join(DL_DIR, def.filename)

  if (def.id === 'apk') {
    return json({ ok: true, url: `/downloads/${def.filename}`, skipped: 'apk is pre-built' })
  }

  if (!findZipTool()) {
    return json({ error: 'zip binary not available on this host' }, { status: 501 })
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const cp = require('child_process')
    const dirs = def.sources.map((s) => path.join(ROOT, s)).filter((p) => fs.existsSync(p))
    if (!dirs.length) return json({ error: 'source folder missing' }, { status: 404 })
    fs.rmSync(out, { force: true })
    // zip with the folder structure preserved so the user can drop it straight on the host
    cp.execFileSync('zip', ['-r', '-q', out, ...def.sources], { cwd: ROOT })
    const sizeKb = Math.max(1, Math.round(fs.statSync(out).size / 1024))
    return json({ ok: true, url: `/downloads/${def.filename}`, sizeKb })
  } catch (e: any) {
    return json({ error: e?.message || 'zip failed' }, { status: 500 })
  }
}
