#!/bin/bash
# Polls the posture-ping relay for new pings. Fires native macOS notification
# when a new message arrives. Outputs JSON state for the widget.
set -u

CFG="$HOME/.posture-widget/config.sh"
[ -f "$CFG" ] || { echo '{"error":"missing config.sh"}'; exit 0; }
# shellcheck disable=SC1090
source "$CFG"

LAST_FILE="$HOME/.posture-widget/last-ts"
LOG="$HOME/.posture-widget/widget.log"
LAST_TS=$(cat "$LAST_FILE" 2>/dev/null || echo "0")

if [ -z "${ENDPOINT:-}" ] || [ -z "${SECRET:-}" ] || [ -z "${ME:-}" ]; then
  echo '{"error":"missing ENDPOINT/SECRET/ME in config.sh"}'
  exit 0
fi

URL="${ENDPOINT}/api/poll?me=$(printf '%s' "$ME" | jq -sRr @uri)&secret=$(printf '%s' "$SECRET" | jq -sRr @uri)&since=${LAST_TS}"

RESPONSE=$(curl -s --max-time 4 "$URL" 2>>"$LOG")
HTTP_OK=$?

LAST_TITLE=""
LAST_MSG=""
LAST_TIME=""
NEW_COUNT=0
MAX_TS="$LAST_TS"

if [ "$HTTP_OK" = "0" ] && [ -n "$RESPONSE" ]; then
  COUNT=$(jq '.messages | length // 0' <<<"$RESPONSE" 2>/dev/null)
  COUNT="${COUNT:-0}"
  if [ "$COUNT" -gt 0 ]; then
    while IFS=$'\t' read -r ID FROM MSG TS; do
      [ -z "$TS" ] && continue
      LAST_TITLE="$FROM"
      LAST_MSG="$MSG"
      LAST_TIME="$TS"
      if [ "$TS" -gt "$MAX_TS" ]; then MAX_TS="$TS"; fi
      NEW_COUNT=$((NEW_COUNT + 1))

      if command -v terminal-notifier >/dev/null 2>&1; then
        terminal-notifier \
          -title "PIP · $FROM" \
          -subtitle "$MSG" \
          -message "$FROM has put you on a Posture Improvement Plan" \
          -sound Glass \
          -group "pip-widget" \
          >/dev/null 2>>"$LOG" &
      else
        ESC_MSG=$(printf '%s' "$MSG" | sed 's/\\/\\\\/g; s/"/\\"/g')
        ESC_FROM=$(printf '%s' "$FROM" | sed 's/\\/\\\\/g; s/"/\\"/g')
        osascript -e "display notification \"$ESC_FROM has put you on a Posture Improvement Plan\" with title \"PIP · $ESC_FROM\" subtitle \"$ESC_MSG\" sound name \"Glass\"" 2>>"$LOG" &
      fi
    done < <(jq -r '.messages[] | [.id, .from, .msg, .ts] | @tsv' <<<"$RESPONSE" 2>/dev/null)
  fi
fi

if [ "$MAX_TS" != "$LAST_TS" ]; then
  echo "$MAX_TS" > "$LAST_FILE"
fi

USERS_JSON=$(printf '%s' "${USERS:-}" | jq -R 'split(",") | map(gsub("^\\s+|\\s+$"; "")) | map(select(length > 0))')

jq -n \
  --arg me "$ME" \
  --arg endpoint "$ENDPOINT" \
  --arg lastTitle "$LAST_TITLE" \
  --arg lastMsg "$LAST_MSG" \
  --arg lastTime "$LAST_TIME" \
  --argjson newCount "$NEW_COUNT" \
  --argjson users "${USERS_JSON:-[]}" \
  '{me:$me, endpoint:$endpoint, lastTitle:$lastTitle, lastMsg:$lastMsg, lastTime:$lastTime, newCount:$newCount, users:$users}'
