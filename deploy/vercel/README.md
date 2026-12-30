# Jarvis on Vercel (free)

1. Push this repo to GitHub.
2. Go to https://vercel.com/new and import the repo.
3. Framework is auto-detected as **Next.js**. Click **Deploy**.
4. (Optional) Add environment variables in *Settings → Environment Variables* (see `.env.example`):
   - `GROQ_API_KEY` — free at https://console.groq.com/keys
   - `GEMINI_API_KEY` — free at https://aistudio.google.com/apikey
   - `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` — free at https://turso.tech (recommended: Vercel's filesystem is read-only)
   - `JARVIS_DATA_DIR=/tmp/jarvis` — keeps SQLite working without Turso (data resets on redeploy)

CLI alternative:

```bash
npm i -g vercel
vercel login
vercel --prod
```

`vercel.json` in this folder is optional – copy it to the repo root if you want the 60s API timeout config.
