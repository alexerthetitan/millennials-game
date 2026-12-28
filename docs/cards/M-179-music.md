# M-179: background, chase music, choice and heartbeat

- **Acts 1 and 2 on a player's page** (phone, laptop): client/backdrop.ts plays `CALM` (shared/sound.ts, made by tools/sound/calm.py) at `BACKDROP` dBFS. Always the same, so nothing can be told from it. Silent for ghosts, in films, in Proprietara's flat (her own song), and gone at the flip. Act 3 there: client/haunt.ts as before, 3 dB louder. The TV: the act's music, acts 1 and 2 now .3 instead of .22.
- **Music of a filmed chase**: `chaseScore()` in shared/chase.ts reads `chaseOf(state.moment)`, so every chase in shared/chases.ts has it without doing anything, on the TV and on all players' pages. The loop starts at its full part (`CHASE_FULL`), at the same place on every page. Away: 1.6 s to silence; caught: .3 s, so that the catch is heard. `STILL`: parts without it (hiding, his growl). The act's music on the TV steps back meanwhile (`AMBIENCE.under`).
- **Heartbeat and click**: shared/pulse.ts. The heart beats while two words wait (`choose`), and wherever a ring or a hold slows the picture (`slow: true`). It is worked out from `marks[].slow`, `said` and `asks` of the snapshot, and it goes past the house and `muffle()`, or slow motion would take away the overtones a phone needs.

## Joining the other chases
Slow motion (M-128, card/m-139-light) is in. `pulse.frame()` takes the real tick (`state.tick`), never `reel.tick`. What each branch needs:
- All of them conflict in one line of `client/play.ts`: `if (upright() || document.hidden) { eerie.rest(); backdrop.rest(); pulse.rest(); muffle(1); return; }`.
- **M-168 (rail)**: `rail: ['run']` in `STILL` (shared/chase.ts): nothing may say that he is there. In `host/monitor.ts` keep `if (cut) world.cut();`, then the `drawSlow(...)` line.
- **M-130 (bathroom)**: `bath: ['handle', 'dark', 'song']` in `STILL`: before he is seen, in hiding, and while he sings.
- **M-145 / M-128 (bookcase)**: `shared/act3/sounds.ts` has a heartbeat of its own in `where` and `door`; it needs `&& deciding(it, tick) === undefined`, as in shared/cues.ts, or two hearts beat out of step.
