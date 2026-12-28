# M-167: chase 9, the tall man made of cockroaches (all four players)

Floor 3, after the padlock, on the way out. `shared/roachman/`: `chases.ts` (the parts), `stage.ts` (places, cameras), `man.ts` (him), `bodies.ts` (the player's clips, his clock, what loads). Begun by `Room.roachBegins`.

- When: floor 3 with its padlock open. The first one who walks towards the front door in the hall meets him: from 6 s after the padlock if the last scare is a minute old, or from 1 s after it if they are at the door already and the last scare is 20 s old (`STARTS`). Once per visit of the floor. All screens show it, only the chased one chooses.
- The front door is shut in the scene, whatever it was, gives at the last ring, and afterwards is as it was before. The winner stands on the landing; the dead lie in the hall and begin floor 3 again like every death there.
- After him the floor has no cockroaches on the face and no rat any more.

- run: to the front door; they come out of the walls and from under the cabinets and pile up. LIGHT / RUN. light: he falls apart in the beam; through: he bursts as they run into him. brush: at the door, TAP three times, while he stands up again behind. out / taken.
- `DANGER.roachman`: steps 2, miss 1: the first miss only lets him come nearer, the second is death. No answer is RUN and costs a step.
- His joints are a filmed walk (CMU 120_22 on Sebi's bones, `joints.json`) at 1.36 times the size. Each cockroach has a place on a piece of him; where it is follows from the scene's clock alone. A dark body inside, or one looks through him.
- Budget: `COUNT` in bodies.ts, 1700 on the TV and 950 on phones, both with the phones' cockroach (774 triangles).
- The players' clips: `tools/moves/roachman` (films.mjs, then scene.ts), one file for each player; ways, falls and skulls by player in `joints.json`. Marica's brushing is his own clip, made nearer by closer.ts. How the fall is pulled away from the furniture: `PULLED` in bodies.ts, fitted for each.
- Cost of him, same page with and without (27 Dec, this Mac under load, floor 3): TV page 1280x720 14.2 and 11.7 ms a picture, phone page 844x390 10.5 and 9.3. No real phone measured.

## For the merge
- **M-128's slow motion and its rule of light come with this card** (three commits, not in main before): shared/slowmo.ts, `muffle` in sound.ts, `roundNow` that lags in pause.ts, `slow` in chases.ts and server/chase.ts, and the fill of the whole person only in the dark (rig.ts, actor.ts, characters/person.ts, gpu/person.ts; tests/m115-fill.test.ts is gone with the old face fill). Scenes that were lit by hand with `LIFT.face` need `LIFT.fill`.
- Shared files changed by the chase itself: world.ts (`shine` takes a scene's torch, the man, the players' clips), moment.ts (one line in the camera), cues.ts (sounds by part, no door sound at the cut), stairwell.ts (the front door does not swing at the cut), players/handlamp.ts (`to`: held in the fist, pointed at a spot), players/slaps.ts (`createRoachClips`), host/overlay.ts (Sebi's last line not across a chase), client/crawl.ts (`tall`: no cockroach or rat after him), strings.ro.ts, chases.ts, server/room.ts (`roachBegins`, `roachPlays`, `roachEnds`; `tall` on the climb).
- No limit was raised: no file budget, no time limit of a test.
- For other cards: a chase in the hall must shut the front door itself and give it back (`frontWas`); whoever adds a chase to the floors must leave Sebi's next warning 15 s after it (`ROACH_STARTS.sebi`).
