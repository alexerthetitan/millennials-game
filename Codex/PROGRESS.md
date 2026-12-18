# M-019 · Apartment 1 to 1 rebuild · IN PROGRESS

STATUS: IN PROGRESS (card M-019 only; Run 4 is checked)

## Done
- ef09eb9: steps 1+2 (plan v3.5, gameplay re-wire, 8 cameras), no reticle, nearest-in-front USE target, stencil silhouette outline with 1 Hz pulse, contextual USE label, bath 2 as filmed, Blender pipeline in tools/.
- Rooms (Xer's quality bar + Apartment - Inventory.md, all 75 items ticked): c9ccf4f bath + bath 2, c8bcbed gaming + living, 7acaa66 kitchen, 5142278 hall, 3ab2e45 Andrei, ef39458 Sebi + balcony. e1e17d7 shell windows/doors/arch + bake/pack fixes.
- cfa2020: runtime (model.ts loader, lightmap swap, door light, outline from real meshes, loading bar + blockout fallback, TV presets + SSAO/bloom, phone light profile). Reviewer (b) passes on every step; sims 20/20 + intruders 57/57 after the collider changes.

## In progress
- Final bake (tools/blender/bake.py --samples 192 --size 1024, log logs/m019-bake.log) then pack (node tools/gltf/pack.mjs → shared/apartment/, client|host/public/basis/). First pack measured TV 42.8 MB / phone 13.3 MB; TV normal/roughness now capped at 512 px.

## Next
1. Check the packed sizes vs targets (phone ≤15 MB, TV ≤40 MB); commit shared/apartment + public/basis ("M-019: packed apartment assets").
2. Tester (a) headed check on the DELL: TV + 2 phones, render-vs-game per room, 8 cameras, phone shots, outline close-ups on real meshes (switch, thermostat, door), light switch swaps the lightmap, FPS TV (?fps=1, high + medium) and phone pages, download size.
3. Report Codex/Reports/M-019 - report.md, README/DECISIONS, move M-019 to Review (Xer).

## Open issues
iPhone checks stay with Xer. Original assets, package-lock.json and scripts/codex-loop.sh stay untracked and untouched. Browser checks: headed Chrome on the DELL U2414H (top-left -192,-1080) via logs/harness.ts. Restart `npm run dev` before playing.

On resume read Codex/PROGRESS.md and git status first. Never redo a committed step. Do not push.
