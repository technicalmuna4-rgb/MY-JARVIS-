# Jarvis with Docker (free hosts: Render, Koyeb, Fly.io)

```bash
docker compose -f deploy/docker/docker-compose.yml up --build
# → http://localhost:3000
```

Or deploy the image to a free host:
- **Render**: https://render.com/deploy (free web service, sleeps after 15 min)
- **Koyeb**: https://app.koyeb.com/deploy (free always-on instance)
- **Fly.io**: `fly init` + `fly deploy`

Data is stored in `/data` (mount a volume). Set `JARVIS_DATA_DIR=/data`.
