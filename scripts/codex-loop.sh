#!/bin/bash
# Auto-resume Codex after the 5h usage limit.
# Usage (from repo root):
#   ./scripts/codex-loop.sh              -> resume the last Codex session
#   ./scripts/codex-loop.sh "task..."    -> start a new task
# Keep the Mac awake: caffeinate -i ./scripts/codex-loop.sh
cd "$(dirname "$0")/.." || exit 1
PROGRESS="Codex/PROGRESS.md"
LOG="logs/codex-loop.log"
WAIT=1200   # seconds between retries after a limit hit
mkdir -p Codex logs
RESUME_MSG="Resume. Read $PROGRESS and git status first, never redo committed work, then continue from the next step. Work in small steps, commit and update $PROGRESS after each one. When everything is done, write STATUS: ALL_DONE in $PROGRESS."

FIRST=1
while true; do
  if [ $FIRST -eq 1 ] && [ -n "$1" ]; then
    codex exec --full-auto "$1 

$RESUME_MSG" 2>&1 | tee "$LOG"
  else
    codex exec --full-auto resume --last "$RESUME_MSG" 2>&1 | tee "$LOG"
  fi
  FIRST=0
  if grep -q "STATUS: ALL_DONE" "$PROGRESS" 2>/dev/null; then
    echo "[codex-loop] Done at $(date)."; break
  fi
  if grep -qiE "usage limit|rate limit|try again" "$LOG"; then
    echo "[codex-loop] Limit hit at $(date). Retrying in $((WAIT/60)) min..."
    sleep $WAIT
  else
    echo "[codex-loop] Codex stopped for another reason. See $LOG."; break
  fi
done
