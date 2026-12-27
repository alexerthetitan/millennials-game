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

## Open: Sebi is further off after BED than he was (the coordinator, 27 Dec; NOT built, waits for Xer)
Torn loose in front of the bed he is about 1.3 m from them; .3 s later, in the shot of the case, about 2 m, at the door (hips, from the films; the wide lens makes it look like 3).
- A. He staggers back before the cut. His filmed `Stagger` is there already. `loose` gets about a second longer, he goes from the empty hand into it, the camera stays. Cost: code in bookcase.ts and chases.ts, room for his steps to be checked (case, door), BED filmed again with all four, one round with the checker. No new film. The better one: it says why they have time for three heaves.
- B. He stands nearer in the first shot of the case (his film begins at 2.35 s instead of 1.6: about 1.5 m). Cost: one number, BED filmed once, a short look by the checker. But he may come no further than 2.45 s before the case falls: he would stand nearly still for three heaves, and one more mistake would no longer show.
