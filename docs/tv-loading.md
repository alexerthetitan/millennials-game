# Why the TV needs 35 s from START to the flat (2026-12-26, main 350ea6d)

**Repaired in M-144:** repairs 1 and 2 below, and the warm-up now has the same pictures as the feeds (it had one instead of four, so none
of its work could be used again). Four players, built version, preset high, everybody READY 6 s after the loading screen came:

| Seconds after START | Before | After |
|---|---|---|
| Flat ready, Chrome used before | 33.0 and 33.6 | 8.6 to 9.7 (seven runs) |
| Opening scene ready | 34.7 and 35.2 | 9.8 to 10.8 in six runs, 17.2 in one |
| Flat ready, shaders this Mac has never seen | 89.0 | 25.3 |
| Opening scene ready, never seen | 98.6 | 38.0 |
| Material builds | 7,684 | 1,593 |
| Main thread per frame in play, ms | 19.6 and 18.6 | 17.7 to 19.2, once 23.5 |

The opening scene now plays with that early READY (six of seven; before never, the TV showed the video instead). In the seventh the scene's
preparation took 8.7 s instead of 1.1; not explained, it did not come again in five runs. On a never-seen start the video still comes.
Nothing more is compiled in play than before (from ready to the end of a test with act 3 and a film: 7 pipelines, before 108).
The picture was compared with two equal old walls beside the new one, same server, same moments: it differs from the old no more than the two old
ones from each other. The rest of this note is how it was found, with the old numbers.


**Cause.** The TV's eight cameras each make their own `sceneOutputs()` (`shared/gpu/wall.ts`: once per feed, once more in `warm()`).
three.js keeps finished materials by the id of that object, so nothing is reused between cameras, nor from the warm-up:
about 7,000 material builds on the main thread instead of about 3,000. The download is not the problem.

## How it was measured
A real Chrome window, M3 Max, WebGPU, preset high, window 1728×875, other cards' runs at the same time (load 5 to 16), screen locked.
Players were bare connections without a picture, so phones cost this Mac nothing. Seconds after START.

| Part | Now | Repair 1 | Repairs 1 + 2 |
|---|---|---|---|
| Download from this Mac, unpacking the flat | 1.1 | 1.0 | 0.8 |
| The rooms' reflections | 2.1 | 2.0 | 1.9 |
| People's models (the wall already draws meanwhile) | 6.8 | 4.2 | 1.1 |
| Textures to the card | 0.4 | 0.3 | 0.3 |
| Materials and shaders, warm-up | 5.0 | 4.0 | 4.3 |
| First picture of all eight cameras | 19.7 | 4.0 | 3.8 |
| **Flat ready** | **35.2** | **15.5** | **12.4** |
| Opening scene ready | 36.9 | 16.7 | 13.5 |
| Material builds | 7,666 | 3,123 | 2,476 |

Four players, built version, Chrome used once before, one run each. With one player: now 31.0 to 36.5 (four runs), repair 1 14.1 (one run).

## What a player gets on this Mac today
- **Chrome used before:** 31 to 36 s. Built version and dev server are alike (dev 31.0), so are window and headless (32.5).
- **Empty Chrome cache:** 32 to 42 s when macOS still knew the shaders, 75 to 83 s when it did not. I do not know its rule for keeping them.
- **Shaders this Mac has never seen** (forced: a number in most shaders changed): 83.1 and 84.7 s. Expect this on a new computer, and after a
  merge that changes the materials.
- About 110 MB are fetched after START with an empty cache, about 1 MB with a full one. Over a slow network the download would count.

## Repairs, best first
1. **One shared `sceneOutputs()` for the wall** (3 changed lines in `wall.ts`). Saves about 20 s on a normal start, 7 s on a never-seen one (77 s).
   The pictures I compared look the same. Danger: small to medium. The cameras then share three's render state, so before a merge look
   at moving people (smear from the motion vectors), the key light per room, act 3, and a drop to medium and low.
2. **The wall does not draw before it is prepared** (1 line, `host/monitor.ts`, the first `setAnimationLoop(loop)`). About 3 s more on a normal
   start, about 11 s on a never-seen one (66 s). Danger: small; check a wall rebuilt mid-round after a lost graphics card, whose loading bar would stand on black.
3. **Prepare the wall in the lobby, while people join.** Not tried. It would hide most of what is left, and is the only one here that
   helps the never-seen start enough: there about 450 effect shaders are built one after another. Danger: medium to high. The page would
   freeze for seconds at a time in the lobby, and the characters are not chosen yet. Do 1 and 2 first and measure again.

The opening scene waits 8 s after READY (`PATIENCE`, `host/opening/flow.ts`). Today everybody must press READY later than about 29 s after START
to see it; with 1 + 2, later than about 6 s. This comes from the times above; I did not watch it with real phones.

Not measured: a quiet Mac, another computer, Safari, WebGL. Script and raw numbers: `logs/m139/load/` in this card's worktree.
