# Jarvis — Personal AI Assistant (free to run)

> The assistant that talks, thinks and gets work done.

A full-stack personal AI assistant: **voice + text**, 6 specialist agents, no-code workflows,
**150+ app connectors**, long-term memory, files, and full **PWA install** on phone & desktop.
Built with **Next.js 14 (App Router) + TailwindCSS + Framer Motion + React Flow + SQLite**.
Every dependency is free and open-source; every external API has a free tier (and most need **no key at all**).

---

## Features (all implemented)

| Module | Route | What it does |
|---|---|---|
| Landing | `/` | Hero, animated neural orb, feature grid, install button |
| Dashboard | `/dashboard` | Greeting, stats, agent cards, reminders, recent activity |
| Talk | `/talk` | Live speech-to-text (Web Speech API), spoken replies (SpeechSynthesis), wake word, animated waveform |
| Chat | `/chat` | Streaming markdown chat, conversation history, per-agent routing, read-aloud |
| Network | `/network` | Animated React Flow graph — Jarvis core + 20 app nodes, "N of 20 links active", LIVE badge |
| Connections | `/connections` | 160+ apps, search + categories, connect/disconnect, Google Workspace OAuth, API-key modal |
| Workflows | `/workflows` | No-code builder (trigger → agent/tool/action → …), 5 templates, run now, cron schedule field |
| Assistant | `/agents` | Research (web search), Image (Pollinations), Copywriter, Coder, Planner, Assistant |
| Files | `/files` | Create/search/open/download markdown notes, AI summary on save |
| Account | `/account` | Profile, wake word, voice picker, auto-speak, long-term memory, usage chart, PWA install guide |

---

## Free stack (no paid keys required)

| Layer | Choice | Cost |
|---|---|---|
| AI brain | **Groq** free tier (Llama 3.3 70B) → optional Gemini / OpenAI-compatible / Ollama → **keyless Pollinations fallback** | $0 |
| Voice STT | Browser Web Speech API | $0 |
| Voice TTS | Browser SpeechSynthesis | $0 |
| Web search | DuckDuckGo Instant Answer + Wikipedia API + Google News RSS | $0 |
| Images | Pollinations.ai (text-to-image) | $0 |
| Weather | Open-Meteo (no key) | $0 |
| Database | SQLite (better-sqlite3) locally / Turso free tier on serverless | $0 |
| Hosting | Vercel free tier (or any Node host) | $0 |
| PWA | manifest + service worker + generated icons | $0 |

The AI provider is behind an **adapter** (`lib/ai.ts`): set `GROQ_API_KEY` and it switches automatically.
With **zero env vars** the app still works using the free keyless endpoint.

---

## Quick start (copy-paste)

```bash
# 1. Install Node.js 20+ (https://nodejs.org)

# 2. Go to the project folder
cd webapp

# 3. Install dependencies
npm install

# 4. (Optional) add keys — everything works without them
cp .env.example .env.local
#   → paste GROQ_API_KEY from https://console.groq.com/keys (free)
#   → paste GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET for Gmail/Calendar/Drive/Docs/Sheets

# 5. Run
npm run dev          # → http://localhost:3000

# 6. Production build + run
npm run build && npm start
```

The SQLite database is created automatically at `./data/jarvis.db` on first request — no migrations to run.

---

## Environment variables

See **`.env.example`** for full instructions. Summary:

| Variable | Needed? | Where to get it |
|---|---|---|
| `GROQ_API_KEY` | optional (recommended) | https://console.groq.com/keys — free |
| `GEMINI_API_KEY` | optional | https://aistudio.google.com/apikey |
| `OPENAI_API_KEY` + `OPENAI_BASE_URL` | optional | any OpenAI-compatible API (OpenRouter, Together, LM Studio…) |
| `OLLAMA_URL` | optional | local Ollama on your machine |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | optional | Google Cloud Console → OAuth client (free) |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | only on Vercel | https://turso.tech — free tier |

Nothing above is required for the app to boot. First configured AI provider wins.

---

## Deploy to Vercel (free) — step by step

1. Push this folder to a GitHub repo.
2. Go to https://vercel.com → **Add New → Project** → import the repo.
3. Framework preset: **Next.js** (auto-detected). Build `npm run build`, start `npm start`.
4. Add Environment Variables (Project → Settings → Environment Variables):
   - `GROQ_API_KEY` (free)
   - `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` (free) — **required on Vercel** because local disk is ephemeral.
     ```bash
     turso db create jarvis
     turso db show jarvis --url          # → TURSO_DATABASE_URL
     turso db tokens create jarvis       # → TURSO_AUTH_TOKEN
     ```
   - optional `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
5. Deploy. Then in Google Cloud Console add the production redirect URI:
   `https://YOUR-APP.vercel.app/api/connectors/callback/google`
6. Open the site → Chrome/Edge will offer **Install app** (or use the Install button).

### Google Workspace OAuth setup (5 minutes, free)
1. https://console.cloud.google.com → new project.
2. **APIs & Services → Enable APIs**: Gmail API, Google Calendar API, Google Drive API, Google Docs API, Google Sheets API.
3. **OAuth consent screen → External** → add your own email as a *test user*.
4. **Credentials → Create credentials → OAuth client ID → Web application**.
5. Authorized redirect URIs:
   - `http://localhost:3000/api/connectors/callback/google`
   - `https://YOUR-APP.vercel.app/api/connectors/callback/google`
6. Copy Client ID + Secret into `.env.local`, restart, then **Connections → Connect Google Workspace**.

---

## Install as an app (PWA)

- **Android / Chrome**: ⋮ menu → **Install app** (or Add to Home screen).
- **Windows / macOS (Chrome or Edge)**: install icon in the address bar → **Install**.
- **iPhone / iPad (Safari)**: Share → **Add to Home Screen**.

The manifest (`public/manifest.webmanifest`), service worker (`public/sw.js`) and icons (`public/icons/`) are included.

---

## API surface

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/bootstrap` | profile, provider, connectors, counts, memories |
| POST | `/api/chat` | stream reply (SSE) or `{json:true}`; creates conversation |
| GET | `/api/conversations` · `/api/conversations/[id]` | list / fetch / rename / delete |
| GET, POST | `/api/connectors` | catalog + status / connect–disconnect |
| GET | `/api/connectors/google/start` · `/callback/google` | Google OAuth flow |
| GET, POST | `/api/agents` · `/api/agents/run` | agent catalog / run one agent |
| GET, POST | `/api/workflows` · `/api/workflows/[id]` · `/api/workflows/run` | CRUD + execute |
| GET, POST | `/api/files` · `/api/files/[id]` | notes (create/list/search/open/delete) |
| GET | `/api/dashboard` · `/api/usage` | overview stats / usage chart |
| GET, PATCH | `/api/profile` | user settings |
| GET, POST, DELETE | `/api/memories` · `/api/memories/[id]` | long-term memory |
| GET, POST, PATCH, DELETE | `/api/reminders` · `/api/reminders/[id]` | reminders |

---

## Project structure

```
app/
  page.tsx                  Landing
  dashboard|talk|chat|network|connections|workflows|agents|files|account/page.tsx
  api/…                     21 route handlers (see table above)
  layout.tsx  globals.css
components/
  AppShell.tsx              sidebar + mobile nav + bottom bar
  AppProvider.tsx           global state, toasts, install prompt
  Orb.tsx                   canvas particle-sphere neural core
  Markdown.tsx  Logo.tsx  ServiceWorkerRegister.tsx
lib/
  ai.ts                     provider adapter (groq/openai/gemini/ollama/pollinations/offline)
  agents.ts                 agent personas + research/image helpers + direct tools
  tools.ts                  free tools (search, wiki, news, page reader, image, weather, crypto)
  workflows.ts              workflow runner + templates
  connectors.ts             160+ app catalog + scopes
  db.ts                     SQLite (better-sqlite3) / Turso driver + schema
  memory.ts                 profile, long-term memory, system prompt
  useVoice.ts               speech recognition + synthesis hooks
  client.ts  http.ts
public/
  manifest.webmanifest  sw.js  offline.html  icons/
data/jarvis.db              created at runtime (git-ignored)
```

---

## Notes & limits

- Voice recognition works best in **Chrome / Edge / Safari** (Web Speech API). Where unsupported, the UI falls back to typing + spoken replies.
- Connectors marked *API key* store only metadata locally in this build; wiring a specific app's live API is a per-connector extension point (see `lib/connectors.ts`).
- Google OAuth is a real flow (token exchange + Gmail/Calendar/Drive/Docs/Sheets marked connected).
- Cron schedules are stored (`schedule` field) and executed manually via Run; add a Vercel Cron / external scheduler hitting `POST /api/workflows/run` for automatic runs.
- On serverless (Vercel) use Turso — local SQLite resets with the function instance.

## Next steps (ideas)

- Sync memories/conversations per signed-in user (Supabase Auth / NextAuth Google).
- Real Gmail/Calendar actions using the stored Google token.
- Workflow triggers via webhook endpoint + Vercel Cron for scheduled runs.
- File uploads (PDF/DOCX) to Supabase Storage with text extraction.

---

**Status:** ✅ Working, built and smoke-tested locally (Next.js 14, Node 22).
