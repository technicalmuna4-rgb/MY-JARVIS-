import { getProfile, saveProfile } from '@/lib/memory'
import { json, readJson } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/profile */
export async function GET() {
  return json({ profile: await getProfile() })
}

/** PATCH /api/profile → update name / wake word / voice / location / autoSpeak */
export async function PATCH(req: Request) {
  const body = await readJson<Record<string, any>>(req)
  const allowed = ['name', 'email', 'avatar', 'wakeWord', 'voiceName', 'autoSpeak', 'location', 'plan']
  const patch: Record<string, any> = {}
  for (const k of allowed) if (k in body) patch[k] = body[k]
  return json({ profile: await saveProfile(patch) })
}
