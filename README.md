# posture-ping

Tiny relay for posture pings between teammates. Receives a POST, stores in Redis, returns to pollers.

## Endpoints

- `POST /api/ping` — body `{ from, to, msg, secret }`
- `GET  /api/poll?me=NAME&secret=...&since=<ts>` — returns messages where `to == me` newer than `since`

Secret is shared across clients via env (`POSTURE_SECRET`). Storage is Upstash Redis (provisioned via Vercel Marketplace).

## Deploy

1. `vercel link` (creates the project)
2. In Vercel dashboard → Storage → Marketplace → install Upstash Redis on this project. Auto-injects `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. `vercel env add POSTURE_SECRET` (pick a 32+ char random string; share with all clients)
4. `vercel deploy --prod`

## Client config

Each Mac running the Übersicht widget reads `~/.posture-widget/config.sh`:
```
ENDPOINT="https://posture-ping-XXXX.vercel.app"
SECRET="<same as POSTURE_SECRET>"
ME="Raegel"
USERS="Su Wen,Yanlin"
```
