import { all, get } from '@/lib/db'
import { providerInfoAsync } from '@/lib/ai'
import { json } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** GET /api/usage → totals + last 14 days chart data */
export async function GET() {
  const total = await get<{ n: number; tokens: number }>('SELECT COUNT(*) AS n, COALESCE(SUM(tokens),0) AS tokens FROM usage_log')
  const byKind = await all('SELECT kind, COUNT(*) AS n, COALESCE(SUM(tokens),0) AS tokens FROM usage_log GROUP BY kind ORDER BY n DESC')
  const days = await all(
    `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day, COUNT(*) AS n, COALESCE(SUM(tokens),0) AS tokens
     FROM usage_log WHERE created_at >= ? GROUP BY day ORDER BY day ASC`,
    [Date.now() - 14 * 86400_000],
  )
  const byModel = await all('SELECT COALESCE(model, "unknown") AS model, COUNT(*) AS n FROM usage_log GROUP BY model ORDER BY n DESC LIMIT 8')

  // build a dense 14-day series (including zero days)
  const map = new Map(days.map((d: any) => [d.day, d]))
  const series: { day: string; n: number; tokens: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10)
    const row: any = map.get(d)
    series.push({ day: d, n: row?.n || 0, tokens: row?.tokens || 0 })
  }

  return json({
    provider: await providerInfoAsync(),
    total: { requests: total?.n || 0, tokens: total?.tokens || 0 },
    byKind,
    byModel,
    series,
  })
}
