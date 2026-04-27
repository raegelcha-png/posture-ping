#!/bin/bash
# Sends a ping via the posture-ping relay.
# Usage: send.sh <recipient-name> <message>
set -u

CFG="$HOME/.posture-widget/config.sh"
[ -f "$CFG" ] || { echo "missing config.sh" >&2; exit 1; }
# shellcheck disable=SC1090
source "$CFG"

TO="${1:-}"
MSG="${2:-Posture}"

if [ -z "$TO" ]; then
  echo "usage: send.sh <recipient> <message>" >&2
  exit 1
fi
if [ -z "${ENDPOINT:-}" ] || [ -z "${SECRET:-}" ] || [ -z "${ME:-}" ]; then
  echo "missing ENDPOINT/SECRET/ME in config.sh" >&2
  exit 1
fi

LOG="$HOME/.posture-widget/widget.log"

PAYLOAD=$(jq -n --arg from "$ME" --arg to "$TO" --arg msg "$MSG" --arg secret "$SECRET" \
  '{from:$from, to:$to, msg:$msg, secret:$secret}')

curl -s --max-time 4 \
  -X POST \
  -H "Content-Type: application/json" \
  --data "$PAYLOAD" \
  "${ENDPOINT}/api/ping" >>"$LOG" 2>&1

echo "$(date -u +%FT%TZ) sent to=$TO msg=$MSG" >>"$LOG"
