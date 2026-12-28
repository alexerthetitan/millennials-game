# M-179: background, chase music, choice and heartbeat

- **Acts 1 and 2 on a player's page** (phone, laptop): client/backdrop.ts plays `CALM` (shared/sound.ts, made by tools/sound/calm.py) at `BACKDROP` dBFS. Always the same, so nothing can be told from it. Silent for ghosts, in films, in Proprietara's flat (her own song), and gone at the flip. Act 3 there: client/haunt.ts as before, 3 dB louder. The TV: the act's music, acts 1 and 2 now .3 instead of .22.
- **Music of a filmed chase**: `chaseScore()` in shared/chase.ts reads `chaseOf(state.moment)`, so every chase in shared/chases.ts has it without doing anything, on the TV and on all players' pages. The loop starts at its full part (`CHASE_FULL`), at the same place on every page. Away: 1.6 s to silence; caught: .3 s, so that the catch is heard. `STILL`: parts without it (hiding, his growl). The act's music on the TV steps back meanwhile (`AMBIENCE.under`).
- **Heartbeat and click**: shared/pulse.ts. The heart beats while two words wait (`choose`), and wherever a ring or a hold slows the picture (`slow: true`). It is worked out from `marks[].slow`, `said` and `asks` of the snapshot, and it goes past the house and `muffle()`, or slow motion would take away the overtones a phone needs.

## When slow motion (card/m-128, card/m-139-light) is joined
Nothing has to be written for it. `shared/sound.ts`, `client/play.ts` and `host/monitor.ts` are touched by both; keep both sides. `pulse.frame()` takes the real tick (`state.tick`), never `reel.tick`.
A chase with a part in hiding (M-130's bathroom) needs a line in `STILL`.
