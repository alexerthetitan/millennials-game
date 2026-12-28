# Chases with choices (M-128)

A full-screen scene on every phone, laptop and the TV. One player is chased: only they choose and press, the others watch. The game stands still meanwhile. The machine is built; the first scene that uses it is the short struggle.

## Where things are
- `shared/chases.ts`: everything that is data. `DANGER` is the one place for how deadly each chase is (does it kill, how many steps he is behind, what a miss or no answer costs, how exact a press must be). `CHASES` holds the scripts, `CHASE` the timing of rings and choices.
- `server/chase.ts`: the rules (`act`, `tick`, `dead`, `view`). `server/room.ts`: `chase(id, player, stand?)` begins one, `chasing()` plays it and says what the end means, `stopped` is true while the game stands still.
- `server/moments.ts`: M-112's minute of quiet. A chase notes itself when it is over. Whoever begins one asks `this.moments.free(now)` first (the struggle does not: it answers a catch).
- `shared/chasebar.ts`, `shared/chase.css`: the two words, the closing ring, the hold. `shared/moment.ts`: the cameras. `client/play.ts` and `host/monitor.ts` draw any chase.
- `scripts/sim-run.ts`, `chased()`: bots choose and press (env CHASE: how often in time, .85).

## Parts of a script
- `watch`: nothing to do. `choose`: two words, left and right, each leads to a part and may cost steps; no answer in time takes `silent`. `press`: rings at fixed ticks; several lists mean another one the next time, never chance. `hold`: from a tick to the end.
- `next: 'away'` ends it: they got away. At no steps left the part named in `caught` plays, then it is over.

## How to add one
1. `shared/chases.ts`: the id, its line in `DANGER`, its script. A word: `ChaseWord`, and `chaseWords` in `shared/strings.ro.ts`.
2. Its start: one line at the story place in `server/room.ts`: if `this.moments.free(now)`, `this.chase('id', player)`. False means not now (vote, lecture, stairs, another scene): ask again next tick. What a lost one that does not kill means goes into `chasing()`.
3. Bodies: beside `shared/players/struggling.ts`, called in `shared/world.ts` (`smack`). Everything comes from the snapshot's part and tick, so every screen shows the same. Cameras: `shotOf()` in `shared/moment.ts`.
4. Sounds: `shared/cues.ts`. Music, heartbeat and the click of a choice come by themselves (M-179, docs/cards/M-179-music.md); name the parts in hiding in `STILL` (`shared/chase.ts`).
5. Tests as in `tests/m128-chase.test.ts`: every way through ends, cameras stand in the room.
6. Look at the bodies from the front, both sides and close to the hands, for all four players.

## With a place of its own (M-130)
- `server/staging.ts`, for any act: a `Stage` names marks on the floor and says per part who goes to which mark, from which tick, how fast and looking where (`Cue`). `Staging` moves both poses every tick; every screen draws the ordinary walk and run. `to: 'you'` with `short` keeps that distance, less for each step closer.
- In `server/room.ts`: `staged(id, player, stage)` begins it, `direct()` plays it, `chasing()` says what the end means (`sebi.played`). `Stage.takes`: the shots of each part (`Take`: from which tick, where from, creeping where to, in which room); `server/takes.ts` finds the places, `Stand.eye` carries the one of this tick. `Cue.over`: so many ticks for the whole way, so that nobody arrives early and waits. Act 1's stages, starts and lines: `server/act1.ts`; its scripts, words and danger: `shared/chases-act1.ts`.

## The short struggle
- When: from 16 °C he catches somebody who has had their time in Baia 2 (`doomed` in `server/sebi.ts`). `World.struggle(who)` begins it, `sebi.struggled(loose)` gets the answer. It waits while a vote is open; he holds on to them.
- Three presses in about four seconds, one miss allowed. Loose: he falls, and leaves them alone for 20 s. Lost: `lose([who])`, a ghost, as before. M-123 puts its own death there.
- It is played on the nearest floor with room for both and the camera (`struggleAt`, `shared/level/struggle.ts`).

## Slow motion
While a ring closes the picture can run in slow motion, without ever stopping: `slow: true` on the part. How, and what the scene has to bring: [M-128-slow-motion.md](M-128-slow-motion.md).
