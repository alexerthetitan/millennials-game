# M-166: chase 8, the stairs (a sketch)

He comes up from below between floors 1 and 2. Alex only, the TV only; nothing in a game begins it yet (`Room.flight(player)` does, for the film).

- Data: `shared/act4/chases.ts`: run (he is behind them from the first picture) → LIGHT or RUN, in slow motion → the upper flight, the toe against the landing → UP. Missed: down on the steps, UP once more. `DANGER.stairs`: three steps; RUN costs one, each miss one: the first miss never kills. LIGHT is only a place for it.
- Place, cameras, black: `shared/act4/stage.ts`. Bodies: `shared/act4/stairs.ts`; a press comes when it comes, so the clock of a shot goes on from wherever the part before had got to (`on`).
- The movement: free CMU clips laid on our bodies (`films.mjs`), joined on one clock (`plans.ts`, solver `scene.ts`), baked into `shared/act4/moves/<who>.glb`. To bake again: films first (`logs/m166/films`, not in git), then `GLTF=<tools/gltf> node tools/moves/stairs/bake.ts`.
- Feet: every contact is planned (which shoe, which step, when). The shoe stands on its ball there and does not move; in the air it goes as filmed, lifted only where it would go through an edge. The filmed shoe's angle has to be read past the vertical (`pitchOf`), or the foot whips round in every stride.
- He comes up beside them along the wall, never behind their hips, and never waits: the way he still has to go is the clock of the second UP. One fist on the shirt between the shoulder blades (`SPOT`, on the bone under it; the fist is `holds` on the SlapPose, from `GRAB` on), one jerk, black. Never by the hand or wrist. The shoulder (M-145) comes later.
- `slow` on a `choose` is M-164's, copied word for word.
- Not there: the other players, the phones' pictures, the rule that begins it.
- Sebi is drawn here also while his own rounds have him `away` (`gone` in shared/world.ts): `npcRoom` decides it for every camera, not only `npc.group.visible`.
- `StairsDown` is trip and fall in one; a press in time changes over to `StairsOver` (they part after the toe). `flee` is `StairsFlee`: the fall itself up to the press, then off both palms.
- The scene's clock between two server ticks runs on by itself and is only nudged (`seen` in stairs.ts): begun anew at each tick, the bodies went 4, 8 and 12 cm in turn.
- LIGHT: dark (the button, `BUTTON` in stage.ts) → still (HOLD) → past, or found; the clips `StairsDark` and `StairsFound` (tools/moves/stairs/dark.ts). `stairsLamp`: the timer light waits during this chase; it goes out when the palm is on the button. Sounds: `stairsounds.ts`, on the clips' clock (`clock.ts`).

## For the finished film (start only after Xer has answered both sketches: RUN = film 36, LIGHT = film 39)
- The light on the wall (`SPILL`) in both ways, held and not held: the code does it already, "held" has only not been filmed since.
- The end wall right of the button not pure black: the same soft light there, no hard edge in the corner.
- The hold on the shoulder a little longer than .4 s before the black (`BLACK.found`).
- The thumb behind the shoulder seen, or at least plausible; the fingers now read as one dark patch.
- A photo of a real grab at the shoulder to compare with, if one turns up; two searches found none.
- The other three players and the phones.
