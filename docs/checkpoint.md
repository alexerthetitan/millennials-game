# M-019 · Apartment 1 to 1 rebuild · IN PROGRESS

STATUS: IN PROGRESS (card M-019 only; Run 4 is checked)

## Done
- ef09eb9: steps 1+2 (plan v3.5, gameplay re-wire, 8 cameras), no reticle, nearest-in-front USE target, stencil silhouette outline with 1 Hz pulse, contextual USE label, bath 2 as filmed, Blender pipeline in tools/.
- Rooms (Xer's quality bar + Apartment - Inventory.md, all 75 items ticked): c9ccf4f bath + bath 2, c8bcbed gaming + living, 7acaa66 kitchen, 5142278 hall, 3ab2e45 Andrei, ef39458 Sebi + balcony. e1e17d7 shell windows/doors/arch + bake/pack fixes.
- cfa2020: runtime (model.ts loader, lightmap swap, door light, outline from real meshes, loading bar + blockout fallback, TV presets + SSAO/bloom, phone light profile), lightmap atlas budget in bake.py, TV data maps 512 px in pack.mjs.
- 562ebdf: Xer's mid-run additions 7 (living room) and the ceiling-light check: blue TV wall full width, SE pilaster + riser pipe (TV-unit collider trimmed to x 11.0), shelves + box shelf + books and the 3-arm tulip lamp rebuilt to the photos, hall globe lamp at the bath-2 end; hall and bath 2 photos show no ceiling fixture (none invented). Sims (c) 20/20 / 7 alerts / 0 stuck, intruders 57/57; reviewer (b) fixes applied.

## In progress (resume here)
- Committed: 52d8ba4 (lightmaps on every mesh, TV 'high' all feeds), 4ed10fa (packed assets, first bake).
- Tester (a) final check PARTLY PASSED: pink/green mottling in dim rooms (bath2, hall; scale 11-12), black mirrors/tub and olive sink on the phone (probe squares + MeshBasic metal), TV lights-off barely visible (environment diffuse floor), kitchen camera on top of the fridge, lamps not glowing on the phone.
- Uncommitted fixes for those: bake.py (scale = 97th percentile, chroma-only bilateral filter, 16-texel probes filled with one value, raw .npy maps saved), model.ts (env only on glossy/metal, phone metal light grey, lamps follow the switch on both profiles), cameras.ts (kitchen camera SW corner) + tests (no tall furniture under a camera), tests/m019-tester.test.ts (tester's), README apartment section, docs/DECISIONS.md.
- Re-bake running (logs/m019-bake.log) then pack. If it was interrupted: rerun the two commands below.

## Next
1. After bake + pack: check sizes, look at bath2/hall/living phone + TV (node logs/m019-living-look.ts after; logs/m019-tester-look.ts), the light switch on the TV feed darkens clearly.
2. Reviewer (b) on the diff, commit code, commit re-packed assets.
3. Tester (a) re-check of the failed items (lights on TV, mottling, mirrors, kitchen camera) + render-vs-game shots.
4. Report Codex/Reports/M-019 - report.md, Board → Review (Xer), final message.
Bake: `caffeinate -i /Volumes/Blender/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/bake.py -- --samples 192 --size 1024 > logs/m019-bake.log 2>&1` · Pack: `TV_DATA_MAX=512 node tools/gltf/pack.mjs > logs/m019-pack.log 2>&1`

## Open issues
iPhone checks stay with Xer. Original assets, package-lock.json and scripts/codex-loop.sh stay untracked and untouched. Browser checks: headed Chrome on the DELL U2414H (top-left -192,-1080) via logs/harness.ts. Restart `npm run dev` before playing.

On resume read Codex/PROGRESS.md and git status first. Never redo a committed step. Do not push.
