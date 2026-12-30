/**
 * Jarvis storage layer.
 *
 * Two drivers, one tiny async API:
 *  - Local / self-hosted / this sandbox : better-sqlite3  (file at data/jarvis.db)
 *  - Vercel / serverless (optional)     : Turso / libSQL when TURSO_DATABASE_URL is set
 *
 * Every query goes through `all`, `get`, `run` so the rest of the app never cares
 * which driver is active. Schema is created lazily and is idempotent.
 */
import path from 'path'

export type Row = Record<string, any>

type Driver = {
  all: (sql: string, args?: any[]) => Promise<Row[]>
  get: (sql: string, args?: any[]) => Promise<Row | undefined>
  run: (sql: string, args?: any[]) => Promise<void>
}

let driverPromise: Promise<Driver> | null = null

async function createDriver(): Promise<Driver> {
  const tursoUrl = process.env.TURSO_DATABASE_URL
  if (tursoUrl) {
    // ---------- libSQL (Turso) ----------
    const { createClient } = await import('@libsql/client')
    const client = createClient({ url: tursoUrl, authToken: process.env.TURSO_AUTH_TOKEN })
    return {
      all: async (sql, args = []) => (await client.execute({ sql, args })).rows as Row[],
      get: async (sql, args = []) => (await client.execute({ sql, args })).rows[0] as Row | undefined,
      run: async (sql, args = []) => {
        await client.execute({ sql, args })
      },
    }
  }

  // ---------- better-sqlite3 (local) ----------
  const Database = (await import('better-sqlite3')).default
  const fs = await import('fs')
  const dir = process.env.JARVIS_DATA_DIR || (process.env.VERCEL ? '/tmp/jarvis' : path.join(process.cwd(), 'data'))
  fs.mkdirSync(dir, { recursive: true })
  const db = new Database(path.join(dir, 'jarvis.db'))
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  return {
    all: async (sql, args = []) => db.prepare(sql).all(...args) as Row[],
    get: async (sql, args = []) => db.prepare(sql).get(...args) as Row | undefined,
    run: async (sql, args = []) => {
      db.prepare(sql).run(...args)
    },
  }
}

export function getDriver(): Promise<Driver> {
  if (!driverPromise) driverPromise = createDriver().then(async (d) => { await ensureSchema(d); return d })
  return driverPromise
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, mode TEXT DEFAULT 'chat',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id TEXT NOT NULL,
  role TEXT NOT NULL, content TEXT NOT NULL, agent TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);

CREATE TABLE IF NOT EXISTS connectors (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Other',
  status TEXT NOT NULL DEFAULT 'disconnected', account TEXT, config TEXT,
  connected_at INTEGER
);

CREATE TABLE IF NOT EXISTS workflows (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT,
  trigger TEXT NOT NULL, steps TEXT NOT NULL, schedule TEXT, enabled INTEGER DEFAULT 1,
  last_run INTEGER, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS workflow_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, workflow_id TEXT NOT NULL, status TEXT NOT NULL,
  log TEXT, started_at INTEGER NOT NULL, finished_at INTEGER
);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT DEFAULT 'text/plain',
  size INTEGER DEFAULT 0, content TEXT, summary TEXT, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY, text TEXT NOT NULL, due_at INTEGER, repeat TEXT, done INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT, content TEXT NOT NULL, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, model TEXT, tokens INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, prefix TEXT NOT NULL, key_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL, last_used INTEGER
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, avatar TEXT, provider TEXT,
  created_at INTEGER NOT NULL
);
`

async function ensureSchema(d: Driver) {
  for (const stmt of SCHEMA.split(';').map((s) => s.trim()).filter(Boolean)) {
    await d.run(stmt)
  }
}

/* ------------------------------ helpers ------------------------------ */

export async function all<T = Row>(sql: string, args: any[] = []): Promise<T[]> {
  return (await (await getDriver()).all(sql, args)) as T[]
}
export async function get<T = Row>(sql: string, args: any[] = []): Promise<T | undefined> {
  return (await (await getDriver()).get(sql, args)) as T | undefined
}
export async function run(sql: string, args: any[] = []): Promise<void> {
  await (await getDriver()).run(sql, args)
}

export const uid = (prefix = '') =>
  prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 9)

export async function getSetting<T = any>(key: string, fallback: T): Promise<T> {
  const row = await get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key])
  if (!row) return fallback
  try { return JSON.parse(row.value) as T } catch { return fallback }
}

export async function setSetting(key: string, value: any): Promise<void> {
  const v = JSON.stringify(value)
  const exists = await get('SELECT key FROM settings WHERE key = ?', [key])
  if (exists) await run('UPDATE settings SET value = ? WHERE key = ?', [v, key])
  else await run('INSERT INTO settings (key, value) VALUES (?, ?)', [key, v])
}

/** Default profile shown before anyone signs in (local / demo mode). */
export async function getProfile() {
  return getSetting('profile', {
    name: 'Friend',
    email: '',
    plan: 'Free',
    avatar: '',
    wakeWord: 'Jarvis',
    voiceName: '',
    autoSpeak: true,
  })
}
