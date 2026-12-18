# M-019 · Apartment 1 to 1 rebuild · IN PROGRESS

STATUS: IN PROGRESS (card M-019 only; Run 4 is checked)

## Done
- ef09eb9: steps 1+2 (plan v3.5, gameplay re-wire, 8 cameras), no reticle, nearest-in-front USE target, stencil silhouette outline with 1 Hz pulse, contextual USE label, bath 2 as filmed, Blender pipeline in tools/.
- Rooms (Xer's quality bar + Apartment - Inventory.md, all 75 items ticked): c9ccf4f bath + bath 2, c8bcbed gaming + living, 7acaa66 kitchen, 5142278 hall, 3ab2e45 Andrei, ef39458 Sebi + balcony. e1e17d7 shell windows/doors/arch + bake/pack fixes.
- cfa2020: runtime (model.ts loader, lightmap swap, door light, outline from real meshes, loading bar + blockout fallback, TV presets + SSAO/bloom, phone light profile), lightmap atlas budget in bake.py, TV data maps 512 px in pack.mjs.
- 562ebdf: Xer's mid-run additions 7 (living room) and the ceiling-light check: blue TV wall full width, SE pilaster + riser pipe (TV-unit collider trimmed to x 11.0), shelves + box shelf + books and the 3-arm tulip lamp rebuilt to the photos, hall globe lamp at the bath-2 end; hall and bath 2 photos show no ceiling fixture (none invented). Sims (c) 20/20 / 7 alerts / 0 stuck, intruders 57/57; reviewer (b) fixes applied.

## In progress (resume here)
- Nothing is running. The final bake was started and stopped by me before Xer left (it had only begun); no new lightmaps exist yet. `shared/apartment/` still holds the OLD pack (first bake, before the atlas fix and the living fixes): do not judge the look from it.

## Next
1. Full bake alone on the GPU (~30–40 min; plug in the Mac, lid open):
   `/Volumes/Blender/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/bake.py -- --samples 192 --size 1024 > logs/m019-bake.log 2>&1`
   then `TV_DATA_MAX=512 node tools/gltf/pack.mjs > logs/m019-pack.log 2>&1`. Check the "lightmap atlas" lines and look at a few `tools/out/lightmaps/*-on.png`.
2. Sizes vs targets (phone ≤15 MB, TV ≤40 MB; first pack was TV 42.8 / phone 13.3 before the 512 px data cap). Decide and commit shared/apartment + client|host/public/basis ("M-019: packed apartment assets").
3. Mid-run addition 8 (phone look): phone already uses the baked lightmaps in code (model.ts, MeshBasic + lightMap); confirm with `node logs/m019-living-look.ts after` and a phone-vs-TV shot of the same room for the report.
4. Tester (a) headed check on the DELL: TV + 2 phones, render-vs-game per room (camera = first view in tools/rooms/<room>/views.json), 8 cameras, phone shots, outline close-ups (switch, thermostat, door), light switch swaps the lightmap, loading bar, ?quality= presets, FPS TV (?fps=1 high + medium) and phone page in the busiest room, download size, no console errors. Then reviewer (b) on anything changed.
5. Report Codex/Reports/M-019 - report.md (render-vs-game per room, 8 cameras, phone vs TV, outline close-ups, Subagents blocks incl. today's: living (d), hall+bath2 ceiling (d), sims (c) pilaster, reviewer (b) living fixes; trade-offs; questions: hall lamp above the lavender shelf seen in some frames only, bath-2 ceiling centre never in frame, living lamp metal bronze vs chrome), README, move M-019 to Review (Xer), final message.

## Open issues
iPhone checks stay with Xer. Original assets, package-lock.json and scripts/codex-loop.sh stay untracked and untouched. Browser checks: headed Chrome on the DELL U2414H (top-left -192,-1080) via logs/harness.ts. Restart `npm run dev` before playing.

On resume read Codex/PROGRESS.md and git status first. Never redo a committed step. Do not push.
