# What a frame of the TV costs (M-147)

The TV draws 60 pictures a second, so one frame has 16.7 ms on the main thread and 16.7 ms on the graphics chip. The card's target is
13 ms, because the TV is an ordinary laptop, slower than the Mac these numbers come from. If a card makes the TV slower, measure again
and add a row.

Measured on 27 Dec 2026: four players and Sebi in the living room, all eight cameras on, preset `high`, 1920x1080, WebGPU, headless Chrome,
in milliseconds a frame. Each range is the lowest and the highest of three averages. The Mac was busy with other threads, and a little more
so in the "before" run: its load was 11 to 15 before and 8 to 9 after.

| | act 1, before | act 1, after | act 3, before | act 3, after |
|---|---|---|---|---|
| Main thread | 17.1 to 21.6 | 8.6 to 9.4 | 22.2 to 22.8 | 7.5 to 8.6 |
| Graphics chip | 6.9 | 5.2 | 7.7 | 5.9 |
| Time between two pictures | 17.6 to 21.3 | 16.7 | 22.9 to 23.4 | 16.7 |
| The same, slowest 5 % | 33.3 | 16.8 | 33.4 | 16.8 |
| Draw calls | 824 to 1021 | 194 to 205 | 835 to 1050 | 225 to 239 |

Chrome's profiler, main thread only (a separate run; the "before" one had a load near 50, so read the shares, not the totals):

| Part | act 1, before | act 1, after | act 3, before | act 3, after |
|---|---|---|---|---|
| All of the frame | 25.7 | 9.7 | 25.6 | 8.1 |
| Drawing the eight cameras | 23.5 | 7.8 | 23.3 | 6.3 |
| of it: things that stand still, from the recording | none | 2.4 | none | 1.1 |
| of it: checking that the recording still holds | none | 0.9 | none | 0.8 |
| of it: the lamps' shadows | 2.0 | 1.8 | 0.8 | 0.7 |
| of it: glass, blood, beams of light | 1.6 | 1.2 | 2.2 | 1.4 |

## What was done
1. **Recordings** (`shared/gpu/still.ts`). three.js goes through every object again for every camera in every frame. Now each camera keeps
   a recording (a WebGPU render bundle) of the solid things that stand still and plays it back. It is recorded again when something in it
   changes: a thing moves, appears or leaves, a lamp, a material, a picture on a material, the lens, the camera. People, doors, glass, blood
   and beams are drawn as before.
2. **Small steps of resolution** (`stepDown` in `shared/quality.ts`). When the graphics chip is too slow, the picture first goes to 90 % and
   80 % of its size with every effect kept. Only then does it drop to `medium`, which loses contact shadows and reflections. If the main
   thread is the slow one, fewer pixels do not help and it goes straight to `medium`, as before.

Each can be switched off alone: `?speed=none`, `?speed=bundles`, `?speed=steps`. In development also on a running page: `__speed('none')`,
`__speed('all')`; `__still.counts()` tells how often each camera was recorded again and why.

## Rules for new things on the TV
- A number in a material that changes by itself (`onRenderUpdate`, `onFrameUpdate`) must be made with `live`, `shared` or `sharedBy` from
  `shared/gpu/still.ts`. Otherwise its meshes are drawn the old, slow way, and the console says so in development.
- An `onObjectUpdate` may read only the mesh's material. If it reads anything else, set `mesh.userData.noRecord = true`, or the picture
  stays as it was when recorded.
- Do not set a uniform's `.value` by hand on a still thing, unless it was made with `live`, `shared` or `sharedBy`.
- See-through materials are never recorded and need nothing.
- `still.ts` hooks into the inside of three.js 0.187. Read its header before three.js is updated.

## What was not done, and why
- **Joining small things into bigger ones, lighter people far away:** not needed to reach the target. Lighter people could also be seen.
- **three.js 0.188** (21 Dec 2026): its reflections, contact shadows and smoothing are rewritten, so the picture would change, and so are the
  parts `still.ts` and our smoothing hook into. It needs a card of its own.
- **Cheaper checks inside three.js without recordings:** built, measured, no gain, removed.
- **The WebGL wall** gets nothing from this. A laptop about 1.5 times slower than this Mac or worse gets that wall (`GPU_PROBE_MS`).

## Not measured
- A real slower laptop. Everything here is from one Mac.
