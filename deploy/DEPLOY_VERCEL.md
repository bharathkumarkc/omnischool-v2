# Deploying the admin UI to Vercel

The admin UI is a Vite + React SPA living in a pnpm + Turborepo monorepo.
Vercel hosts the static bundle for free; it talks to the NestJS API running
on your Hostinger VPS via `VITE_API_URL`.

```
                Vercel CDN                           Hostinger VPS
   ┌─────────────────────────────┐         ┌─────────────────────────────┐
   │  apps/admin (static SPA)    │ ──────► │  erp.example.com  (API)     │
   │  omnischool-admin.vercel… │ HTTPS    │   + /rt (Socket.IO)         │
   └─────────────────────────────┘         └─────────────────────────────┘
```

## Step 1 — push the repo to GitHub

```bash
cd omnischool-v2
git init && git add . && git commit -m "OmniSchool v2"
git branch -M main
git remote add origin https://github.com/<you>/omnischool-v2.git
git push -u origin main
```

## Step 2 — create the Vercel project

From your laptop:

```bash
# One-time install if you don't have it
npm i -g vercel

# Inside the repo, point Vercel at apps/admin
cd apps/admin
vercel link            # interactive: select scope, name "omnischool-admin"
```

Or from the dashboard:

1. Vercel → **Add New → Project**
2. Import the `omnischool-v2` GitHub repo
3. **Root Directory**: `apps/admin`
4. **Framework Preset**: Vite (auto-detected)
5. Leave Build/Install commands blank — `vercel.json` overrides them so the
   monorepo install + filtered build run correctly

## Step 3 — set environment variables

The SPA only needs one variable.

```bash
# CLI
vercel env add VITE_API_URL production
# paste: https://erp.example.com
vercel env add VITE_API_URL preview
vercel env add VITE_API_URL development
```

Or dashboard: **Project → Settings → Environment Variables**, add
`VITE_API_URL` for all three environments.

## Step 4 — deploy

```bash
# Preview deploy (unique URL per push)
vercel

# Production deploy (omnischool-admin.vercel.app + any custom domain)
vercel --prod
```

Or just `git push origin main` — Vercel auto-builds on every push to the
default branch.

## Step 5 — allow the Vercel origin in the API

The NestJS API enforces a CORS allow-list. Add your Vercel domain on the
Hostinger VPS:

```bash
ssh root@<vps-ip>
cd /opt/omnischool
nano .env
#   API_CORS_ORIGINS=https://omnischool-admin.vercel.app,https://*.vercel.app
docker compose -p omnischool-v2 restart api
```

The same `API_CORS_ORIGINS` value is read by:

- The Express CORS middleware (REST endpoints)
- The Socket.IO gateway (WebSocket handshake)

Both pick it up on container restart.

## Step 6 — verify

Open `https://omnischool-admin.vercel.app/login`, sign in, and:

| Check | What confirms it's working |
|---|---|
| Login | `POST /api/auth/login` returns 200 in the browser network tab |
| Dashboard loads | 4 stat cards populate without CORS errors |
| Live Map | Network panel shows a `wss://erp.example.com/rt` upgrade and `vehicle:ping` frames |
| Kanban DnD | Drag a card; the API call is `POST /api/admissions/leads/:id/transition` |

## Custom domain

```bash
vercel domains add admin.yourschool.com
vercel alias set omnischool-admin.vercel.app admin.yourschool.com
```

Update DNS at your registrar:

```
admin.yourschool.com   CNAME   cname.vercel-dns.com.
```

Vercel issues the SSL cert automatically.

## Pricing

- **Hobby plan**: $0/month. 100 GB bandwidth + unlimited preview deploys.
  Enough for a small school. Hard limits: no team members, no commercial
  use technically — fine for a personal project / pilot.
- **Pro plan**: $20/month per seat. Required when you have paying customers
  on the deployment.

## Why not deploy the API to Vercel too?

The API needs:
- A long-lived Socket.IO server (WebSocket gateway runs continuously)
- BullMQ workers (persistent processes, not request-scoped)
- Schedulers (`@nestjs/schedule` cron jobs)

None of those fit serverless functions. Keep the API on your Hostinger VPS
where the existing Docker setup handles all three. Vercel hosts the front
door; Hostinger does the work.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Build fails on Vercel: "Cannot find module @omnischool/database" | The `buildCommand` in `vercel.json` runs `pnpm install` from the repo root — make sure the file is committed. |
| `404 on /leads` after refresh | Vercel rewrites are configured in `vercel.json`; rerun `vercel --prod` if it deployed before that file existed. |
| `CORS error` in browser console | API hasn't picked up the new origin. SSH in, edit `.env`, restart api container. |
| Socket.IO won't connect | API_CORS_ORIGINS must include your Vercel URL **without** a trailing slash; also confirm the Caddyfile passes `/rt` through (it already does — Caddy forwards everything under the domain). |
| `VITE_API_URL is undefined` | Forgot to set the env var, or set it only for "Production" and you're looking at a preview deploy. Set it for all three environments. |
