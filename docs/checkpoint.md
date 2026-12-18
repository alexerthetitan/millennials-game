# M-019 · Apartment 1 to 1 rebuild · IN PROGRESS

STATUS: IN PROGRESS (card M-019 only; Run 4 is checked)

## Done
- ef09eb9: steps 1+2 (plan v3.5, gameplay re-wire, 8 cameras), no reticle, nearest-in-front USE target, stencil silhouette outline with 1 Hz pulse, contextual USE label, bath 2 as filmed, Blender pipeline in tools/.
- Rooms (Xer's quality bar + Apartment - Inventory.md, all 75 items ticked): c9ccf4f bath + bath 2, c8bcbed gaming + living, 7acaa66 kitchen, 5142278 hall, 3ab2e45 Andrei, ef39458 Sebi + balcony. e1e17d7 shell windows/doors/arch + bake/pack fixes.
- cfa2020: runtime (model.ts loader, lightmap swap, door light, outline from real meshes, loading bar + blockout fallback, TV presets + SSAO/bloom, phone light profile), lightmap atlas budget in bake.py, TV data maps 512 px in pack.mjs.
- 562ebdf: Xer's mid-run additions 7 (living room) and the ceiling-light check: blue TV wall full width, SE pilaster + riser pipe (TV-unit collider trimmed to x 11.0), shelves + box shelf + books and the 3-arm tulip lamp rebuilt to the photos, hall globe lamp at the bath-2 end; hall and bath 2 photos show no ceiling fixture (none invented). Sims (c) 20/20 / 7 alerts / 0 stuck, intruders 57/57; reviewer (b) fixes applied.

## In progress (resume here)
- Final bake DONE (tools/out, 192 samples, 1024 px, new atlas). Packed: TV 35.9 MB, phone 14.1 MB + 0.6 MB transcoder (targets ≤40 / ≤15).
- Uncommitted fixes found after the bake (reviewer (b) running on them): pack kept no TEXCOORD_1 (lightmaps never showed) → prune keepAttributes; phone pack drops normals + data maps, simplify 30 %/5 mm; model.ts roomOf() (walls had no room → no lightmap); living camera was inside the new pilaster → z 4.3 + test; 'high' preset drew only the last feed (render-target viewport/scissor) → fixed; ACES exposure .6; bloom threshold 2.4, AO .6/16 samples.

## Next
1. Commit the fixes after the review; then commit the packed assets (shared/apartment, client|host/public/basis) as "M-019: packed apartment assets".
2. Tester (a) headed check on the DELL (TV + 2 phones): render-vs-game per room (first view of tools/rooms/<room>/views.json), 8 cameras (high + medium), phone shots, phone-vs-TV same room, outline close-ups (switch, thermostat, door), light switch swaps the lightmap, loading bar, FPS TV (?fps=1 high/medium) and phone page in the busiest room, download sizes, no console errors.
3. Report Codex/Reports/M-019 - report.md (see the list in the previous checkpoint: subagent blocks, trade-offs, questions), README, Board → Review (Xer), final message.

## Open issues
iPhone checks stay with Xer. Original assets, package-lock.json and scripts/codex-loop.sh stay untracked and untouched. Browser checks: headed Chrome on the DELL U2414H (top-left -192,-1080) via logs/harness.ts. Restart `npm run dev` before playing.

On resume read Codex/PROGRESS.md and git status first. Never redo a committed step. Do not push.
