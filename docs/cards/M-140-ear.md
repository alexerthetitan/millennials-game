# M-140: the ear catch

Status: DONE (2026-12-26), animation checker's PASS in round 6, not in main yet: waits for Xer's yes to the film. Choices and why: docs/DECISIONS.md, M-140.

Before 16 °C Sebi takes a caught player by the ear, pulls at it, scolds, and walks them off. After 16 °C the catch is as it was; only the fingers and the phone's arm of the walk by the ear are the same new ones. His coming in (`startChase`, `catch`) is not touched.

## What happens
1. **The server** (server/grab.ts) moves him or the player up to 1 m, so that the ear is in his right hand, and looks for a place for the film camera (server/takes.ts). No place for the pair: the old catch. No place for the camera: no film. Times: `GRAB` in shared/level/ear.ts; `pulling` in server/sebi.ts.
2. **The TV** shows it on the whole page at the first catch of a round, about 2 s (`shotOf` in shared/moment.ts). Later catches stay on the small pictures.
3. **The caught phone** turns its view to him, tilts and is tugged (`drag` in client/play.ts); his hand goes past the face to the ear and stays (shared/players/earhold.ts). As he sets off the view goes with him, then it is theirs again.
4. **They cry out over his sentence** (`say.off`), his own line comes after theirs.

## The pair
- shared/players/earwalk.ts: the filmed walk of both, as every screen shows it. `LIFT`: their back taken up while he pulls, and where the ear is then. `ELBOW`: his elbow for each player. `offWall` (shared/level/ear.ts): clear of walls.
- shared/players/catching.ts, `createAside`: he is drawn clear of open doors.
- shared/sebi/cuff.ts: the skin under his right cuff is not drawn in the film (`CUFF.on`).
- **Three pictures of one arm.** Every screen: the clip, fingers closed. The caught one's own phone: stretched back, the hand under the eye (`lower`). A mirror on that phone: on the ear (`mirrored` in shared/characters/arms.ts, shared/sebi/sides.ts), worked out only while the mirror is drawn. A change to one of them has to be looked at in all three.

## Traps
- Every `work` for his arms while he leads needs `bare: true`, or the hammer is in his hand.
- The glass of a mirror has to stay the first thing drawn (`renderOrder`), or the picture around it gets the mirror's arm.
- `createEarHold.update` comes before `lower`, every frame, also when it returns nothing.
- Models (faces, necks, hands, Sebi) are locked.

## Checks
- Tests: tests/m140-ear.test.ts, tests/m140-aside.test.ts.
- Real pages, from the card's worktree (the tools are not in git): `SPOT=living|kitchen|hall|bath WHO=alex logs/m140/film.sh`, `SOUND=1` for the sound, `COST=135,215` for the time per frame with a mirror.
- Not seen on real pages: a laptop player's own mirror (WebGPU), and Baia 2 since the joins with main. Speed was measured on a slowed Mac, not on a phone.
- Known and left: he bends them down fast at the hall mirror; the gap in the bracelet; Marica's big free hand at the picture's edge.
- Reports: vault, Codex/Reports/M-140 - report.md.
