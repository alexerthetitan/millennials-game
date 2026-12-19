# M-024 · Gameplay v2 (+ M-023 laptop players) · IN PROGRESS

STATUS: IN PROGRESS (unattended run, 2026-12-19: M-024 + M-023 by the lead, then M-025 by one subagent)

## Plan (Task 24's 11 steps, one commit each, `npm run check` before each)
1 acts + flip · 2 Sebi per phase · 3 lures · 4 lectures · 5 ghosts · 6 red door · 7 apartment changes ·
8 horror UI · 9 Sebi's voice · 10 sound placeholders · 11 M-023 laptop players. Then reports, then M-025.

## Done
- Step 1 (acts, hold-to-heat, the 16 °C flip): `server/thermal.ts` (hold-to-heat, acts latched on the highest
  temperature, floor 16 after the flip, 15 min clock), `server/room.ts` (holders() from the held USE in the input
  stream, flip(): all dark, switches dead, sting), `server/sebi.ts` (World object, Stare), `shared/static.ts`
  (1 s shader static), `shared/sound.ts` (placeholder synth), phone torch + fog (`shared/level/model.ts`,
  `shared/world.ts`), TV night look, GPU context-loss recovery on phone and TV. Tester (logs/m024/tester-1/):
  static spread 0–3 ms over TV + 2 phones, hold 6.0 s/°C (2 holders 4.0 s), win after 15.2 s hold, 3 context
  restores without reload, reload after 4.08 s without restore, phone 72–120 fps. Reviewer: 3 fixes applied.

- Step 2 (Sebi per phase): `server/routines.ts` (anime, letters, cooking, gas bill = 10 s safe window, air = opens a
  window, clothes, mirror; lights off when he leaves), `server/sebi.ts` (act 2: skips/returns early, hears running,
  checks one hiding spot per room with the hold-your-breath check; act 3: Hunt, every spot, faster in the hall,
  4 s spare after a release), `server/room.ts` (windows, breath, burned spots, sweater), phone breath circle and
  chips, TV watch row + Sebi subtitles. Tester (logs/m024/tester-2/): 13 new tests, sims 20/20 rounds no stuck
  (checks per act 0/51/133), browser checks a–e pass, phone 120 fps. Reviewer: 5 fixes applied.

- Step 3 (lures): clothes from Sebi's dresser, running water in both bathrooms, a light he sees; `Distracted` state,
  30 s per-kind cooldown from the pull, 8 s gap, lures still work in the act 3 hunt. Tester (logs/m024/tester-3/):
  13 new tests, sims 20/20 no stuck (74 lures fixed, 33 dropped for an alert or the flip, none left open), browser
  21/21, phone 94–120 fps. Reviewer: 4 fixes applied.

- Step 4 (lectures): every catch = chase → ear → walk to the kitchen → lecture there; "Ia-l la vorbă" (USE on Sebi);
  before 16 °C time + sweater only; from 16 °C the midnight lecture (3 takes from the 20-topic deck, 8 s each;
  3/3 Sebi stuck 15 s, 2/3 free, 0–1 ghost; all ghosts = lost). Tester (logs/m024/tester-4/): 19 new tests, sim
  20/20 (99 grabs, none unended, longest ear walk 7.5 s), browser a/c/d pass, phone 108–120 fps. Reviewer: 6 fixes;
  tester's 3 bugs fixed (captive jump after the grab, "time ran out" text on an all-ghost loss, TV hint while stuck).

- Step 5 (ghosts): a ghost's phone shows the room cameras with two jobs (knock on a radiator, show a red-room clue);
  ghosts are no bodies; any living win is everyone's. Tester (logs/m024/tester-5/): 12 new tests, sim 20/20 with
  scripted knocks (52, 8 followed, never stuck), browser 17/17, ghost view 68–112 fps. Reviewer: 2 fixes here, 3 more
  land with step 6 (they need the red door).

- Step 6 (red door): Sebi's errand (rip, carry, ice), the red room (copy of his room 30 m east, 5 differences +
  3 ordinary objects, his looks every 40/34/28/22 s, hide + breath, exit hold 3 s), carry back, hang, heat.
  Tester (logs/m024/tester-6/): 17 new tests, sim 20/20 (67 timed looks all on time, never stuck), browser pass
  with screenshots of every part; phone 68–74 fps in the red room; flip hitch up to 317 ms on the TV. Reviewer: 8
  fixes; tester's 8 bugs fixed. Known weak: thermostat in Sebi's hands is tiny on the TV, clock plate floats.

- Step 7 (apartment): hall divider about 0.6 m thick (`WIDEN` in the level data, `widenModel` + `sliceAt` on the
  loaded GLB), black murk in that passage in horror, real mirror reflections in both bathrooms on phones (own body
  shown). Tester (logs/m024/tester-78/): 9 new tests, collision along the wall exact, 8 TV feeds framed as before,
  sim 20/20; mirror costs about 20 fps facing it on the emulated phone (120 → 100), nothing elsewhere.
  Known weak: the divider's end face and the cube shelf's baked shadow are smeared (needs Blender + re-bake).
- Step 8 (horror UI): `.horror` skin for the phone HUD, the midnight lecture sheet and the TV wall (paper centre
  panel, torn tags). Tester: HUD boxes equal to the normal ones within 2 px (paper tilt aside), lecture sheets fit
  844×390 and 667×375 in every stage, horror CSS costs ≤ 3 fps. Gaps against the locked pictures are in the report.

## Next
- Steps 9–11 and the pacing change are drafted and already reviewed in the scratch worktree; per-step patches and
  fix scripts are in `logs/m024/drafts/` (step5…step11.patch, step12-pacing.patch, fix6a/6b….py). For each step:
  `git apply --3way` the patch, run its fix scripts, tester (unit tests + browser), `npm run check`, commit.
  Then the full run, both reports, then M-025.

---

# Earlier: M-021 (finished, in review)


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
- fcf89f8 step 7 (hunt-2, Cycles refs, sims PASS, hall nook re-bake, report Codex/Reports/M-021 - report.md, board → Review (Xer) as PARTLY DONE: 24 artifacts left, 0 high). M-021 is waiting for Xer's review; nothing to resume.
