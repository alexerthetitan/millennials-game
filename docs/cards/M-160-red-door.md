# M-160 · The red door breaks

In the game since 28 Dec, live on every screen (no film file). Chase id `burst`: one part, nothing to press, nobody dies.

**One start, for M-180:** `takesIt()` in server/room.ts, asked in `leave()`: somebody has come out of the red room with the thermostat. Nothing else starts
it. Whatever M-180 puts before that (the key, the hammer, the ice) only has to end with the thermostat in somebody's hands behind the red door.
If something else has the screens at that moment, the scene is left out and he has it all the same (`snatch()`).

**The quiet before it:** `World.hush` = act 3, no climb, somebody in the red room. Sebi goes if he is on a visit and free; no visit, no sign, no far sound.
The order of the last chases and the lock on the red door are M-180's.

**What is where**
- shared/reddoor/scene.ts: the seconds, places, cameras. bodies.ts: who plays which clip. door.ts: the flat's own leaf cut in two. sounds.ts: the sounds.
- shared/reddoor/moves, box.json: baked by tools/reddoor/bake.ts (Carry for whoever has the thermostat, First to Third for the others, one Sebi each).
- After it: `snatch()` as before (climb, front door open, everybody on the floor), minus the film: `SNATCH.filmTicks` is 0. The mp4 files are still there.
- `RED_BROKEN` in `closed` (and `Room.fallen`): the halves hang ajar for good, nobody gets past them. Back at the mark `dark` the door is whole.

**Under the sheet** lies Sebi (M-182): it slides off him all the time (`BED.slides` in shared/possessed.ts, `slidTo`), sooner with blows and searches; he sits up and looks, and never gets up in there. `WAKES = true` brings M-117's friend back. `burst` takes only who is in the hall.

Music (M-179): this chase alone has none until the blow that splits the door (`chaseScore`), or it would tell.
