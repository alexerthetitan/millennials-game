# M-180: the rhythm of the chases

Every chase is set off by a step of the story. `shared/rhythm.ts` holds the data, `server/rhythm.ts` what has been, `Room.steps()` the starts.

| Step | Chase |
|---|---|
| act 2, from 11 °C, somebody in the inner hall | race (no warmer than 12 °C until then) |
| from 14 °C Sebi has switched the thermostat off in his room; somebody goes in there | redDoor (no warmer than 15 °C) |
| act 3, first USE of the locked red door | bookcase |
| a minute later Sebi visits (at most 60 s are waited for him), then the key lies in his room; its holder steps into the hall | balcony |
| first steps up from floor 1 | stairs |
| floor 3, padlock open, somebody heads for the front door | roachman |
| down from floor 23, whoever carries the thermostat, some steps down | rail, the banister |
| ending, 21 °C, thermostat burns; somebody opens the fridge | fridge |
| 23 °C, the thermostat's holder in the hall or at the wall | ankle |

After each: `quietTicks` (60 s) in which Sebi hunts nobody and no next step comes.

## How to change the pace after a test
All in `RHYTHM` (shared/rhythm.ts): `quietTicks`, `visitTicks`, `campTicks`, `heat` (from which degree, how far it may get), `ending`. How long a degree takes: `PACE` (shared/constants.ts).

## How a later card adds its chase
`bill`, `slipper`, `bath` have their names in `STORY`; their degrees in `heat` (proposals, 0/3, 4/6, 7/9), too.
1. Add the name to `RHYTHM.plays`. Without it the step is skipped whole.
2. At its step ask `this.rhythm.waits(id)`, pick the player with `this.chosen(doer)` (never twice running), begin the chase. `Room.chase()` and its end tell the rhythm by themselves.
3. Acts 1 and 2: `steps()` returns before act 2; bill, slipper and bath need their branch there.
4. scripts/sim-run.ts prints how often each began.
The struggle on the shoulder comes from ordinary catches and has no step; the ending (M-159) and the red door breaking (M-160, `takesIt()`) are no chases of this table.

## Tests of something else
`room.story = []` before `start()`: no chase of the story, no locked door.

## Counted (18 bot rounds: 6 each with 1, 2 and 4 players, 28 Dec)
All eight began in every round, all rounds won, median 24.3 / 24.9 / 25.9 minutes. A chase came a second time only after a death in it.
