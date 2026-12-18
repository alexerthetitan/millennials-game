# Run 3 · R3-0b

STATUS: IN_PROGRESS

## Done
Install, M-014, M-013, M-015 and M-016 committed. M-016 (2998840): 7 s TV win cutscene, Enter/click skip, replay, phone confetti; real-browser flow 12/12 in logs/m016-flow.log, 120 fps at 1920x1080; report in the vault.

## Next
R3-0b: compressed webp copies of assets/brand/logo-*-transparent.png, use them in both lobbies (shared/lobby.ts) and the level card (shared/levels.ts), drop the dark card and pink offset behind the logo (sticker on cream, at most drop-shadow(6px 6px 0 #162435)). Screenshot both lobbies, check, commit. Then stop.

## Open issues
iPhone checks stay with Xer. Original assets, package-lock.json and scripts/codex-loop.sh remain untracked and untouched. The TV laptop's FPS is unmeasured (Mac: 120 fps). A dev server started 12:56 on 3000/5173/5174 runs pre-M-016 server code; restart it before playing.

On resume read Codex/PROGRESS.md and git status first. Never redo a committed step. Do not retry iPhone checks. Stop after R3-0b; do not start Run 4, do not push.
