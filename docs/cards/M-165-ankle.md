# M-165: chase 12, held by the ankle (a sketch)

He throws himself after them in the hall outside the bathroom and has them by the right ankle. Alex only, the TV only; nothing in a game begins it yet (`Room.ankle(player)` does, for the film).

- Data: `shared/act5/chases.ts`: run → THROW or KEEP (the thermostat) → KICK, one ring in slow motion → free, or he drags them off. `DANGER.ankle`: the first miss kills. Saying nothing at the choice keeps it and costs nothing.
- Place and cameras: `shared/act5/stage.ts`. Bodies, thermostat, how the hand lies: `shared/act5/ankle.ts`.
- The movement is one filmed scene for both bodies (`tools/moves/ankle`): free CMU clips laid on our bodies (`films.mjs`), joined on one clock (`scene.ts`), baked into `shared/act5/moves/<who>.glb` (`bake.ts`). To bake again: films first (their folder `logs/m165/films` is not in git), then `GLTF=<tools/gltf> node tools/moves/ankle/bake.ts`.
- The grip: `characters/clasp.ts` (from M-128, now for any limb: `limb`) closes his fingers on the real skin. `characters/gather.ts` takes the trouser leg together in his fist first: it is a wide tube with no leg inside, no hand closes round it.
- What makes it a grip and not a hand laid on a leg: his forearm must come ACROSS the shin (105 to 135 degrees). Not by bending the elbow up and inward (it reads as broken): by where the leg and his shoulder lie (`SWINGS`, `SIDE`, `DIST` in scene.ts), the arm nearly straight, elbow down. Lying along it (160 and more) the fingers touch and stay straight. Measure how far each finger goes round the leg, not how near it is.
- While they choose, both go on pulling, slowed (`loops` in ankle.ts): a `choose` has no slow motion of its own in shared/slowmo.ts.
