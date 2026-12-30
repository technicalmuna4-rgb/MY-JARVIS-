/**
 * Free tools the agents can call. No API keys required for any of them.
 *
 *  - webSearch()   : DuckDuckGo Instant Answer + Wikipedia search (fallback chain)
 *  - wikiSummary() : Wikipedia REST summary
 *  - readPage()    : fetch a URL and strip it to readable text
 *  - generateImage(): Pollinations.ai free text-to-image (returns a URL)
 *  - getWeather()  : Open-Meteo (free, no key), geocoding included
 *  - getNews()     : Google News RSS
 *  - getMarket()   : CoinGecko free ticker
 */

const UA = 'JarvisAssistant/1.0 (personal AI assistant; https://github.com/)'

/* ------------------------------ web search ------------------------------ */

export type SearchResult = { title: string; url: string; snippet: string }

function stripHtml(s: string) {
  return s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim()
}

/** Wikipedia full-text search (always available, no key). */
export async function wikiSearch(query: string, limit = 5): Promise<SearchResult[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=${limit}`
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw new Error('wikipedia search failed')
  const data = await res.json()
  return (data?.query?.search || []).map((r: any) => ({
    title: r.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, '_'))}`,
    snippet: stripHtml(r.snippet || ''),
  }))
}

/** DuckDuckGo Instant Answer API (no key, structured). */
export async function ddgInstant(query: string): Promise<SearchResult[]> {
  const res = await fetch(
    `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
    { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) },
  )
  if (!res.ok) return []
  const data = await res.json()
  const out: SearchResult[] = []
  if (data.AbstractText) out.push({ title: data.Heading || query, url: data.AbstractURL || '', snippet: data.AbstractText })
  for (const t of data.RelatedTopics || []) {
    if (t.Text && t.FirstURL) out.push({ title: t.Text.split(' - ')[0], url: t.FirstURL, snippet: t.Text })
  }
  return out.slice(0, 6)
}

/** Google News RSS — free, no key. */
export async function getNews(query: string, limit = 6) {
  const res = await fetch(
    `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`,
    { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) },
  )
  if (!res.ok) return []
  const xml = await res.text()
  const items: { title: string; link: string; date: string }[] = []
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1]
    const title = stripHtml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '')
    const link = ((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '').trim()
    const date = ((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '').trim()
    if (title) items.push({ title, link, date })
    if (items.length >= limit) break
  }
  return items
}

/** Combined search: DDG + Wikipedia + News, deduped. */
export async function webSearch(query: string): Promise<SearchResult[]> {
  const results: SearchResult[] = []
  const seen = new Set<string>()
  const add = (r: SearchResult) => {
    const key = (r.title || r.url).toLowerCase()
    if (!seen.has(key) && (r.title || r.snippet)) { seen.add(key); results.push(r) }
  }
  try { (await ddgInstant(query)).forEach(add) } catch { /* ignore */ }
  try { (await wikiSearch(query, 4)).forEach(add) } catch { /* ignore */ }
  try { (await getNews(query, 4)).forEach((n) => add({ title: n.title, url: n.link, snippet: n.date })) } catch { /* ignore */ }
  return results.slice(0, 8)
}

export async function wikiSummary(title: string) {
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
    { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) },
  )
  if (!res.ok) return null
  const d = await res.json()
  return { title: d.title, extract: d.extract, url: d.content_urls?.desktop?.page }
}

/* ------------------------------ read a page ------------------------------ */

export async function readPage(url: string): Promise<{ title: string; text: string }> {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  const title = stripHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || url)
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  const text = stripHtml(cleaned).replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim()
  return { title, text: text.slice(0, 8000) }
}

/* ------------------------------ image generation ------------------------------ */

/**
 * Pollinations.ai — 100% free, no key. Returns the public image URL.
 * (The URL itself generates the image on first request.)
 */
export function imageUrl(prompt: string, opts: { width?: number; height?: number; seed?: number } = {}) {
  const w = opts.width || 1024
  const h = opts.height || 1024
  const seed = opts.seed ?? Math.floor(Math.random() * 1e6)
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true`
}

export const generateImage = imageUrl

/* ------------------------------ weather ------------------------------ */

export async function geocode(place: string) {
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1&language=en&format=json`,
    { signal: AbortSignal.timeout(12000) },
  )
  if (!res.ok) return null
  const d = await res.json()
  const r = d?.results?.[0]
  return r ? { name: r.name, country: r.country, latitude: r.latitude, longitude: r.longitude } : null
}

const WMO: Record<number, string> = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Rain showers', 81: 'Rain showers', 82: 'Violent showers',
  95: 'Thunderstorm', 96: 'Thunderstorm + hail', 99: 'Heavy thunderstorm',
}

export async function getWeather(place: string) {
  const geo = await geocode(place)
  if (!geo) return null
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2`,
    { signal: AbortSignal.timeout(12000) },
  )
  if (!res.ok) return null
  const d = await res.json()
  const cur = d.current || {}
  return {
    place: `${geo.name}, ${geo.country}`,
    temperature: cur.temperature_2m,
    feelsLike: cur.apparent_temperature,
    humidity: cur.relative_humidity_2m,
    wind: cur.wind_speed_10m,
    condition: WMO[cur.weather_code as number] || 'Unknown',
    todayMax: d.daily?.temperature_2m_max?.[0],
    todayMin: d.daily?.temperature_2m_min?.[0],
  }
}

/* ------------------------------ markets ------------------------------ */

export async function getCrypto(pairs: string[] = ['bitcoin', 'ethereum', 'solana']) {
  const res = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${pairs.join(',')}&vs_currencies=usd&include_24hr_change=true`,
    { signal: AbortSignal.timeout(12000) },
  )
  if (!res.ok) return null
  return res.json()
}

/* ------------------------------ time ------------------------------ */

export function getTime(tz?: string) {
  const now = new Date()
  return {
    iso: now.toISOString(),
    local: now.toLocaleString('en-US', tz ? { timeZone: tz } : { timeZone: 'UTC' }),
    timezone: tz || 'UTC',
    time: now.toLocaleTimeString('en-US', tz ? { timeZone: tz } : { timeZone: 'UTC' }),
    date: now.toLocaleDateString('en-US', tz ? { timeZone: tz } : { timeZone: 'UTC' }),
  }
}
