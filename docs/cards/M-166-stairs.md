# M-166: chase 8, the stairs

He comes up from below between floors 1 and 2, once in a climb: on the way up (M-102's walk), before the floor turns, for the first of them who is `FLIGHT_FROM` past the first step, when no other scare has just been (`Room.flightBegins`). All four players, TV and phones; only the chased one presses. The floor turns under the cut to the upper flight (`flightPlays`), and that player leaves the walk's `under` with it: else the screens draw them a storey below. Caught, they are dead, and the return is to floor 1 with its way up already free (`Mark.searched`). Xer, 28 Dec: the run stays, the other way (LIGHT) is out.

- Data: `shared/act4/chases.ts`: run (he is behind them from the first picture; no choice) → the upper flight, the toe against the landing → KICK (M-193). Missed: down on the steps, UP once more. `DANGER.stairs`: two steps, each miss one: the first miss never kills.
- Place, cameras, black: `shared/act4/stage.ts`. Bodies: `shared/act4/stairs.ts`; a press comes when it comes, so the clock of a shot goes on from wherever the part before had got to (`on`).
- The movement: free CMU clips laid on our bodies (`films.mjs`), joined on one clock (`plans.ts`, solver `scene.ts`), baked into `shared/act4/moves/<who>.glb`. To bake again: films first (`logs/m166/films`, not in git), then `GLTF=<tools/gltf> node tools/moves/stairs/bake.ts`.
- Feet: every contact is planned (which shoe, which step, when). The shoe stands on its ball there and does not move; in the air it goes as filmed, lifted only where it would go through an edge. The filmed shoe's angle has to be read past the vertical (`pitchOf`), or the foot whips round in every stride.
- He comes up beside them along the wall, never behind their hips, and never waits: the way he still has to go is the clock of the second UP. One fist on the shirt between the shoulder blades (`SPOT`, on the bone under it; the fist is `holds` on the SlapPose, from `GRAB` on), one jerk, black. Never by the hand or wrist. The shoulder (M-145) comes later.
- The other three bodies: the same plans, fitted by `WHO` (legs `TALL`; `ROOM`, `HIGH`, `ASIDE`, `CHEST`, `AIR` in plans.ts). Sebi has a `StairsDown` and `StairsFlee` for each of them (`StairsDown_rada`), because his hand has to be on each back where it is.
- Adiță, the drunk, is not drawn during the chase: he would lie where they run.
- Sebi is drawn here also while his own rounds have him `away` (`gone` in shared/world.ts): `npcRoom` decides it for every camera, not only `npc.group.visible`.
- `StairsDown` is trip and fall in one; a press in time changes over to `StairsKick` (they part after the toe; M-193: `kick` holds the sole's hit at 1.24 s, `falls` the way down, `fall.ts`). Afterwards he lies in the clip's last picture (`stairs.fell`, `FELLED`). `flee` is `StairsFlee`: the fall itself up to the press, then off both palms.
- The scene's clock between two server ticks runs on by itself and is only nudged (`seen` in stairs.ts): begun anew at each tick, the bodies went 4, 8 and 12 cm in turn.
- `stairsLamp`: the timer light waits during this chase. Sounds: `stairsounds.ts`, on the clips' clock (`clock.ts`).
- Not here: scared faces and necks (M-178), chase music, the sound of a press, the heartbeat (M-179).

