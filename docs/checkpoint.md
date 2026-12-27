# Run (2026-12-27): M-148 light and shadows · DONE, in local main (27 Dec)
Branch card/m-148 (logs/.wt/m-148) from c5c7397b. Choices: docs/DECISIONS.md, M-148. Off with `?light=none`, or one by one: `?light=-haze,-torch,-window,-screen`.
- DONE: no haze by day; one form for every torch; the windows' light in the shape of the window (cast.ts); a TV that is on lights its room (screens.ts); the rooms' lamp colours in kelvin.
- LEFT OUT: softer shadows with distance (built, no difference to be seen on the TV), capsule shadows (contact discs are there). WAITS for the chase cards: the film scenes' visible lamp.
- DONE: two Opus reviews, all repaired but one rare case (cast.ts, CAST_MAP); pictures logs/m148/f1, h2 and gl1 (WebGL TV). No bots: no rule changed.
- Speed, by turns on one page: TV with four players 60 pictures a second, graphics chip +0.35 ms by day, +0.2 in the dark, main thread +0.15 and +0.05; phone page no difference (p1.out, w1.out, w2.out).
- DONE, found before the merge: by day with Sebi's lamp off the light on his bed glared, with steps in its edge. One blurred lookup now, weaker where the lamps are off; an Opus review, its three small points repaired; pictures logs/m148/r2 (all five rooms, lamp on and off) and r3 (the last code). Speed not measured again: by day one lookup instead of five.
- Open: a real phone.

# Run (2026-12-27): M-162 two small signs in act 1 · DONE, in local main (27 Dec), with Xer's ok to the scratches
Branch card/m-162 (logs/.wt/m-162) from c5c7397b. Choices: docs/DECISIONS.md, M-162.
- 27 Dec, second round, in local main: the line comes in 30 of 30 bot rounds (was 1). server/sebi.ts `parting`, `PARTING`, `tense` in server/room.ts. npm run check passes, looked at on the TV (logs/m162/d).
- DONE: the line O3 (server/sebi.ts `parting`), scratches on the left forearm (shared/sebi/scratches.ts), tests/m162-parting.test.ts.
- LEFT OUT: the pull of the sleeve, no motion fits. Pictures: logs/m162/c in the worktree.

