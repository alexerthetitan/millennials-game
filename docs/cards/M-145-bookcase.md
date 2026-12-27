# M-145: the bookcase, chase 6 (act 3)
Goes into main after card/m-131. Xer said yes to the clip with two changes (26 Dec), both in here. Choices and why: docs/DECISIONS.md, M-145.

## The scene
Hall, into the gaming room. SHELF or BED. SHELF: three PULLs, the case comes down on him; out; DOOR (HOLD it shut) or RUN (two presses). BED: under it, dragged out, two PULLs loose, then the case all the same. Three steps; at none left he has them.

## What is where
- `shared/act3/chases.ts`: the script: parts, words, rings, lengths, when it may begin (ACT3). `shared/act3/stage.ts`: places, ways, cameras, where the pairs stand.
- `shared/act3/bookcase.ts`: both bodies and the film clock of a part. `film.ts`, `tracks.ts`: the lean of the case and of the door. `case.ts`: the case that falls, the books, the dust. `sounds.ts`.
- `shared/act3/moves/*.glb`: the movement, read off the clip that passed: `tools/moves/bookcase/` (`pack.mjs` refuses a body through the floor).
- When it begins: `Sebi.prowls`, `Room.act2Begins`, `server/act2.ts`. After a death: `caseDeath` in server/room.ts.
- The case on the floor afterwards: `caseFalls`, `caseDown` in server/room.ts, `CASE_DOWN` in the `closed` list, `onCase`, `besideCase`, `caseLies` in shared/level/motion.ts, `LIES` in bookcase.ts.
- His catch, first shot (`dragged`): tools/moves/bookcase/catch.ts.txt, put in the place of the clip's by scene.mjs; bake and pack again after a change. Second shot (`hauls`, in the hall `grabbed`, `torn`): M-128's struggle, played at `HAULED` in stage.ts; nothing to bake. The cut: `CAUGHT` (`then`: the shot from behind; how far they are torn round there is `Drag` in tools/moves/bookcase/items.ts, baked), `OPENS` (the hold, then the camera opens; by player), `UNDERWAY` (seconds the pull is already going) in stage.ts.

## A small change
Words: `chaseWords` in shared/strings.ro.ts. Rings and lengths: chases.ts. A camera: stage.ts. How far the door opens on a slip: AJAR in bookcase.ts. Colours of the books: COLOURS in case.ts.
