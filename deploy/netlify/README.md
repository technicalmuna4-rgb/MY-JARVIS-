# Jarvis on Netlify (free)

1. Push this repo to GitHub.
2. Go to https://app.netlify.com/start → **Import from Git**.
3. Build command: `npm run build` · Publish directory: `.next`.
4. Deploy. `@netlify/plugin-nextjs` is enabled by `netlify.toml`.

CLI alternative:

```bash
npm i -g netlify-cli
netlify login
cd deploy/netlify
netlify deploy --prod
```

Environment variables (Site settings → Environment variables): same as `.env.example`.
For persistent storage use Turso (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`).
