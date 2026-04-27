# PIP — Setup for a New Teammate

PIP = Posture Improvement Plan. A tiny desktop widget for two teammates to ping each other to fix their posture, drink water, take a toilet break, or coffee break.

When you click a button, your teammate gets a native macOS notification. That's it.

## What you need

1. **Übersicht** — free macOS desktop widget tool. Install from <https://tracesof.net/uebersicht/>
2. **Homebrew** — most likely already installed (run `brew --version` to check; if not, see <https://brew.sh>)
3. **The shared SECRET** — Raegel will send this to you privately via Lark. Don't paste it anywhere public.

## Setup (5 minutes)

Open Claude Code in any folder and paste this prompt:

```
Set up PIP on my Mac. Clone https://github.com/raegelcha-png/posture-ping
into ~/Vibecoding/StoreHub/posture-ping, then run client/setup.sh.
The script will ask for my name, the endpoint, and the SECRET — Raegel
sent me the SECRET separately via Lark.
```

The setup script will:

1. Install `terminal-notifier` and `jq` via brew if missing
2. Ask for your name (e.g., "Su Wen")
3. Ask for the endpoint (default: `https://posture-ping-rs.vercel.app`)
4. Ask for the SECRET (paste from Lark)
5. Ask which teammates you want to ping (default: `Raegel`)
6. Write `~/.posture-widget/config.sh` with all of the above
7. Copy `poll.sh` and `send.sh` into `~/.posture-widget/`
8. Copy the widget into `~/Library/Application Support/Übersicht/widgets/pip.jsx`
9. Run a smoke test
10. Refresh Übersicht so the widget appears

## After setup

The PIP widget will appear in the top-right of your screen.

- Click **Posture / Water / Toilet / Coffee** to ping the selected teammate.
- When someone pings you, you'll get a native macOS notification: "PIP · Raegel — Drink water — Raegel has put you on a Posture Improvement Plan".
- Drag the widget header to reposition.

## Troubleshooting

- **No notification appears when pinged** — Open System Settings → Notifications → find `terminal-notifier` and make sure it's enabled.
- **Widget doesn't appear** — Make sure Übersicht is running (Applications → Übersicht). Cmd+Click the menu bar icon → "Refresh All Widgets".
- **`bash: jq: command not found`** — Run `brew install jq`.
- **Logs** — `~/.posture-widget/widget.log` for any send/poll errors.

## What's actually running

- Frontend: Übersicht widget (single .jsx file) that polls every 4 seconds
- Backend: tiny Vercel app + Upstash Redis (free tier)
- Auth: shared `POSTURE_SECRET` env var in Vercel + same value on each client
- Notifications: `terminal-notifier` for native macOS notification

The widget is at `~/Library/Application Support/Übersicht/widgets/pip.jsx`. The relay code is in this repo's `api/` folder.
