# M-019 · Apartment 1 to 1 rebuild · IN PROGRESS

STATUS: IN PROGRESS (card M-019 only; Run 4 is checked)

## Done
- ef09eb9: steps 1+2 (plan v3.5, gameplay re-wire, 8 cameras), no reticle, nearest-in-front USE target, stencil silhouette outline with 1 Hz pulse, contextual USE label, bath 2 as filmed, Blender pipeline in tools/.
- Rooms (Xer's quality bar + Apartment - Inventory.md, all 75 items ticked): c9ccf4f bath + bath 2, c8bcbed gaming + living, 7acaa66 kitchen, 5142278 hall, 3ab2e45 Andrei, ef39458 Sebi + balcony. e1e17d7 shell windows/doors/arch + bake/pack fixes.
- cfa2020: runtime (model.ts loader, lightmap swap, door light, outline from real meshes, loading bar + blockout fallback, TV presets + SSAO/bloom, phone light profile), lightmap atlas budget in bake.py, TV data maps 512 px in pack.mjs.
- 562ebdf: Xer's mid-run additions 7 (living room) and the ceiling-light check: blue TV wall full width, SE pilaster + riser pipe (TV-unit collider trimmed to x 11.0), shelves + box shelf + books and the 3-arm tulip lamp rebuilt to the photos, hall globe lamp at the bath-2 end; hall and bath 2 photos show no ceiling fixture (none invented). Sims (c) 20/20 / 7 alerts / 0 stuck, intruders 57/57; reviewer (b) fixes applied.

## In progress (resume here)
- Committed: edd0137 (clean lightmaps: 97th-percentile scale + chroma filter + one-value probes; TV lights-off via no env diffuse on baked surfaces, exposure 1; phone mirrors/chrome grey, lamps follow the switch; tub re-baked; daylight background; kitchen camera off the fridge + test), 6e0fd95 (re-baked + packed assets: TV 36.2 MB, phone 12.6 MB).
- Reviewer (b) on edd0137: commit; its perf finding (phone lamps re-flagging needsUpdate) and two bake nits fixed before the commit. The bake nits (mask copy, no wrap in the chroma filter) are in bake.py but the committed maps predate them (effect negligible; next re-bake picks them up).
- My own browser re-run (logs/m019-tester-look.ts): lights on/off phone 106 → 57, TV living feed 86 → 46; 0 page errors; sims 20/20, intruders 57/57 ejects, 0 stuck.
- Tester (a) final re-check running (logs/m019-tester-final.log).

## Next
1. Tester result → fix anything it finds (commit with review), else go on.
2. Report Codex/Reports/M-019 - report.md (images in Codex/Reports/M-019/ from logs/m019-tester-*), Board → Review (Xer), final message.

## Open issues
iPhone checks stay with Xer. Original assets, package-lock.json and scripts/codex-loop.sh stay untracked and untouched. Browser checks: headed Chrome on the DELL U2414H (top-left -192,-1080) via logs/harness.ts. Restart `npm run dev` before playing.

On resume read Codex/PROGRESS.md and git status first. Never redo a committed step. Do not push.
