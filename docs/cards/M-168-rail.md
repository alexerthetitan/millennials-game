# M-168: chase 10, the hand through the banister (a sketch)

On the way down from 23 his hand comes out between the bars of the last flight before home and has them by the left lower leg. Alex only, the TV only; nothing in a game begins it yet (`Room.rail(player)` does, for the film).

- Data: `shared/act4/chases.ts`: run → JUMP or PULL → one ring in slow motion → loose, or down on the steps with a second ring (PULL) → loose, or he hauls the leg through the bars. `DANGER.rail`: the first miss does not kill, the second does. Saying nothing at the choice pulls and costs nothing.
- Place and cameras: `shared/act4/stage.ts` (the scene's own metres: z the way they run, x over the banister, y up from the landing). Bodies, thermostat, how the hand lies: `shared/act4/rail.ts`.
- On the server both stand on the landing (`PLACES`), whose floor the clips count from; the hips in the clips carry them up the steps.
- The movement is one filmed scene for both bodies (`tools/moves/rail`): free CMU clips laid on our bodies (`films.mjs`), joined on one clock and fitted to the real steps, bars and rail (`scene.ts`), baked into `shared/act4/moves/<who>.glb` (`bake.ts`). To bake again: `GLTF=<tools/gltf> node tools/moves/rail/bake.ts`.
- `bake` spreads any turn of more than 19° a picture over its neighbours, never over the cut between the two flights.
- The grip is M-165's (`characters/clasp.ts`, `characters/gather.ts`), taken over word for word: whichever card is joined second finds them there.
- Not filmed yet: PULL that works and the second ring that works use the leap of JUMP.
- Sounds: `shared/act4/sounds.ts` (`railSounds`), called from `shared/cues.ts`.
