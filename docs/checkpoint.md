# M-021 · Graphics quality pass · IN REVIEW (PARTLY DONE)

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
- Commits: de214bc 0a, a6ccd99 0b, 87ff50b 1, 86dbc82 2, 38a1883 3, bf0b6df 4, 620520a 5, 6b5eb75 6.
- de214bc step 0a: hiding exits to free floor on camera, dropped phones stay on the TV (greyed), fast reconnect. Reviewer + tester (38/39, the dim fixed) done.
- a6ccd99 step 0b: batching, per-feed culling, prepare() for the feed target, p95 auto preset, half-rate medium/low. High 120 fps p95 9.6 ms; 4x CPU p95 16.3 (before: 28 fps p95 42.7). Reviewer fixes applied, tester 5/5.
- Step 1 committed (see git log): shell weld/dedupe/thresholds/linings/sills/switches, 8 rooms' overlap fixes, kitchen camera NE, audit.py; re-baked + packed (TV 36.1 MB, phone 12.5 MB). Audit 3.6k overlap faces → 4. Tester: A1–A4, A11, A31, A34, A35, A48 fixed; still open → step 3 (bake/encoding): corner hairlines A12–A14 (likely lightmap mip bleed between islands), A21, A22 Sebi threshold, A47; living switch plate under the bookshelf end → living agent in step 2.
- Step 2 committed: full PBR (406/410 TV materials with base+normal+roughness; 3 mirrors + window glass flat). Shared detail sets (tools/textures/detail.py, lib.pbr kind=), tile grout maps, bath2 area light (scale 3.2 → 1.27), loader roughnessOf, pack keepSolidTextures + kind BLEND, budgets test → phone ≤ 20 MB / TV ≤ 60 MB (now 14.1 / 42.7). Open for later steps: TV plate stack silvery and A23/A25/A47 reflections → step 4; A7, A26, A55, corner hairlines A12–A14 → step 3 bake v2.
- Step 3 committed (bake v2): 2048 px, 160 samples, OIDN with white island-mask albedo + normal guides, margins refilled after OIDN, islands 10 texels apart, ETC1S q255 sRGB lightmaps, Andrei brick column rebuilt as a textured box. TV 47.1 MB, phone 15.6 MB, 406 materials. Tester re-check (logs/m021/tester3b/results.md, tester3c/ for the column): step 3 seams fixed, A27/A30 fixed, A5/A6/A16 better; still open A18, A28, A12–A14, bath2 corner line, gaming duvet slightly dark. Perf 117.8 fps, p95 9.7 ms; load TV 1.04 s, phone 0.53 s.
- Step 4 committed (bf0b6df, probes): shared/level/probes.ts, model.ts (useProbes, unbaked probe lighting, box projection), loading.ts. Tester logs/m021/tester4/results.md: 118.9 fps p95 9.4, load +0.3 s.
- Step 5 committed (WebGPU TV): host/gpu/kit.ts, host/gpu/wall.ts, host/monitor.ts (pickBackend + cpuProbe, warm-up under the loading bar, 2-window step-down), host/quality.ts, shared TvKit injection, tests/m021-webgpu.test.ts. Tester re-check logs/m021/tester5b/results.md: auto → WebGPU high 80–81 fps p95 ~17 ms with 4 phones; slow CPU → WebGL 59–61 fps; step-down 0.1 s; TV ready 5.4 s (WebGL 2.7 s). Reviewer: commit. Known: kitchen sink warmer on WebGPU, chrome dull, plate stack silvery, bath2 mirror tan when lit, Andrei bulbs bloom less → report.
- 6b5eb75 step 6 (phones): shared/level/probes.ts (optional PMREM in ProbeTools, PHONE_PROBE_TOOLS 64 px mipmapped sRGB cubes, phoneReflect MeshBasic patch: per-fragment box-projected reflection, mip blur, clamped Schlick), shared/level/model.ts (phoneGloss, phoneGlossy, useProbes on phones, setDark envMap swap), loading.ts (useProbes both profiles, prepare callback), client/play.ts (world.prepare before the bar goes), tests/m021-phone-gloss.test.ts. Fixed on the way: NaN black planes (pow of a negative base); reviewer finding 1: the phone GLB has no normals, so phoneReflect now uses the face normal from dFdx/dFdy (this was the fridge "doubled photos"); captures show only the room + rooms behind its doors, probes only for rooms with gloss. Tester pass with notes (logs/m021/tester6/results.md: phone 83–99 fps, load 0.85 s / 1.6 s at CPU 4x, 15.6 MB, 0 errors); its dark-bath ghosts fixed after (unbaked gloss parts now take the dark door level with the switch, also in the 'off' capture; dark bath mirror 219 → 65 vs wall 31). Reviewer: commit.

## Finished
- Step 7 committed (hunt-2, Cycles refs, sims PASS, hall nook re-bake, report Codex/Reports/M-021 - report.md, board → Review (Xer) as PARTLY DONE: 24 artifacts left, 0 high). M-021 is waiting for Xer's review; nothing to resume.
