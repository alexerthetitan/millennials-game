# M-021 · Graphics quality pass · IN PROGRESS

STATUS: IN PROGRESS (card M-021 only; M-019 is in "Review (Xer)")

## Plan (one commit per step, `npm run check` before each)
- Step 0a: hide/unhide at every bed and wardrobe exits to a free walkable spot, visible on the cameras (+ regression test)
- Step 0b: TV camera-wall stutter: frame-time profile with phones connected, p95 <= 20 ms (+ regression test)
- Step 1: artifact hunt (subagent e) + mesh fixes + M-019 polish list
- Step 2: full PBR materials on every object
- Step 3: Cycles bake v2 (OIDN, higher wall/floor res, light probes)
- Step 4: per-room box-projected reflection probes (+ SSR on TV)
- Step 5: WebGPU/TSL TV renderer (GTAO/SSGI, SSR, bloom, grading, TAA/SMAA), WebGL 2 fallback, presets kept
- Step 6: phones: bake v2 + PBR-lite + probes
- Step 7: report, second artifact hunt, Board -> Review (Xer)

## Done
- de214bc step 0a: hiding exits to free floor on camera, dropped phones stay on the TV (greyed), fast reconnect. Reviewer + tester (38/39, the dim fixed) done.

## In progress (resume here)
- a6ccd99 step 0b: batching, per-feed culling, prepare() for the feed target, p95 auto preset, half-rate medium/low. High 120 fps p95 9.6 ms; 4x CPU p95 16.3 (before: 28 fps p95 42.7). Reviewer fixes applied, tester 5/5.
- Step 1 committed (see git log): shell weld/dedupe/thresholds/linings/sills/switches, 8 rooms' overlap fixes, kitchen camera NE, audit.py; re-baked + packed (TV 36.1 MB, phone 12.5 MB). Audit 3.6k overlap faces → 4. Tester: A1–A4, A11, A31, A34, A35, A48 fixed; still open → step 3 (bake/encoding): corner hairlines A12–A14 (likely lightmap mip bleed between islands), A21, A22 Sebi threshold, A47; living switch plate under the bookshelf end → living agent in step 2.
- Step 2 committed: full PBR (406/410 TV materials with base+normal+roughness; 3 mirrors + window glass flat). Shared detail sets (tools/textures/detail.py, lib.pbr kind=), tile grout maps, bath2 area light (scale 3.2 → 1.27), loader roughnessOf, pack keepSolidTextures + kind BLEND, budgets test → phone ≤ 20 MB / TV ≤ 60 MB (now 14.1 / 42.7). Open for later steps: TV plate stack silvery and A23/A25/A47 reflections → step 4; A7, A26, A55, corner hairlines A12–A14 → step 3 bake v2.
- Step 3 next: bake v2 (logs/m021/bake_v2_patch.py + bake_v2_todo.txt): OIDN, 2048 atlas, ARCH_SHARE up, margin scaled, probe fixes; then pack, audit, tester, reviewer, commit.