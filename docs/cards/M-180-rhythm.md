# M-180: the rhythm of the chases

Every chase is set off by a step of the story. `shared/rhythm.ts` holds the data, `server/rhythm.ts` what has been, `Room.steps()` the starts.

| Step | Chase |
|---|---|
| act 1, somebody at an open radiator (after 45 s) | bill (no warmer than 3 °C until then) |
| from 4 °C somebody in the kitchen, or at its door | slipper (no warmer than 6 °C) |
| from 7 °C somebody in the bathroom, or at its door while water runs | bath (no warmer than 9 °C) |
| act 2, from 11 °C, somebody in the inner hall | race (no warmer than 12 °C until then) |
| from 14 °C Sebi has switched the thermostat off in his room; somebody goes in there | redDoor (no warmer than 15 °C) |
| a minute later Sebi visits (at most 60 s are waited for him), then the key lies in his room; its holder steps into the hall | balcony |
| floor 1, the handle held on the bathroom's door (M-182; the locked red door only says that it wants its key) | bookcase |
| first steps up from floor 1 | stairs |
| floor 3, padlock open, somebody heads for the front door | roachman |
| down from floor 23, whoever carries the thermostat, some steps down | rail, the banister |
| ending, 21 °C, thermostat burns; somebody opens the fridge | fridge |
| 23 °C, the thermostat's holder in the hall or at the wall | ankle |

**How each begins (M-182):** `cued()` in server/room.ts brings Sebi to the scene's `him` mark (`Sebi.comesTo`), its hold (`cue.holds`, `RHYTHM.cue`) fills, and the scene starts only once he stands there. The doer is the one chased.

After each: `quietTicks` (60 s) in which Sebi hunts nobody and no next step comes.

## How to change the pace after a test
All in `RHYTHM` (shared/rhythm.ts): `quietTicks`, `visitTicks`, `campTicks`, `heat` (from which degree, how far it may get), `ending`. How long a degree takes: `PACE` (shared/constants.ts).

## How a later card adds its chase
All of them are in `STORY` and `plays`; the first three have their degrees in `heat`, too.
1. Add the name to `RHYTHM.plays`. Without it the step is skipped whole.
2. At its step ask `this.rhythm.waits(id)`, let `this.cued(id, able, him, you, holds)` bring him, and begin the chase with the player it returns. `Room.chase()` and its end tell the rhythm by themselves.
3. The first three begin in `Room.comedy()` (stages of their own, server/act1.ts), the others in `steps()`, which waits for them.
4. scripts/sim-run.ts prints how often each began.
The struggle on the shoulder comes from ordinary catches and has no step; the ending (M-159) and the red door breaking (M-160, `takesIt()`) are no chases of this table.

## Tests of something else
`room.story = []` before `start()`: no chase of the story, no locked door.

## Counted with the first three (12 bot rounds: 4 each with 1, 2 and 4 players, 28 Dec)
All eleven began in every round, all rounds won, median 28.8 / 28.7 / 28.4 minutes: about four longer than without them.

## Counted before them (18 bot rounds: 6 each with 1, 2 and 4 players, 28 Dec)
All eight began in every round, all rounds won, median 24.3 / 24.9 / 25.9 minutes. A chase came a second time only after a death in it.
