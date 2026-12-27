# Slow motion in the chases (M-128)

While a ring closes, the picture runs down to a quarter of its speed and never stops; at the press (or the miss) it is back at full speed within 0.15 s. Bodies, cloth, hair, camera, dust and lamps all go slow together, the sound goes dull. The ring, the rules, the server and the length of the scene stay in real time, so it is as hard as before.

## Turn it on
In the script (`shared/chases.ts` or your act's `chases.ts`), on a `press` part:

    grip: { do: 'press', ticks: 82, word: 'pull', marks: [[26, 50, 74]], next: 'loose', slow: true },

That is all. The pages do the rest (`onFilm` and `drawSlow` in `host/monitor.ts` and `client/play.ts`): what is drawn gets a snapshot whose `tick`, `at`, `marks`, `before` and `end` are on the picture's time, and inside `world.update()` `roundNow()` is behind by as much. `shotOf()` gets that snapshot too. Rings and sounds (`chasebar.ts`, `cues.ts`) get the real one.

## What your scene has to bring
1. **Motion to run on in.** One pose held while the ring closes is now one pose held in slow motion. Let the clip go on through the whole ring: with rings 24 ticks apart about 12 to 14 ticks of film pass from one to the next, so a second of clip lasts nearly two. Take a stretch of a found or filmed clip in which something really happens (weight goes over, a foot slips), and wind it on by the picture's time, not only at a hit or a miss.
2. **Film ticks, not real ones.** A slow part of 82 ticks with three rings has about 45 ticks of film. Time everything after `it.at` and `mark.said` from the snapshot you are given and it fits. Never read the real snapshot, `performance.now()` or a tick from elsewhere beside it.
3. **Everything from the snapshot.** Pose and camera are functions of `state.tick` and the marks. A page that comes late then shows the same.
4. **The effort at the press.** `mark.said` is the moment time is back: put the heave there. It is seen at full speed.
5. **Ways through the room.** `players[].x` and `sebi.x` come from the server, in real time. Act 2's scenes are walked by the picture's time already (`act2Plays` in `server/room.ts` gives `place()` the view through `onFilm`), so a way in a slow part has to be short enough for its film ticks. If your scene moves bodies on the server elsewhere, do the same there. What happens at a fixed moment (`now - view.at === TURNED.on`) still counts real ticks: move it, or take the film's tick.
6. **Parts.** `watch` after a slow part runs at full speed. The next part begins on the picture's time without a jump. If you build a moment of your own for another scene's bodies, start from the one you are given and leave its marks as they are.

## Limits
- `choose` parts do not slow down. A `watch` part without a ring may name a stretch of its own ticks: `slow: [7, 26]` (M-131: Sebi's flight over the table). End it 3 ticks before the part does, or the picture jumps back to full speed.
- A `hold` part with `slow: true` is slow as long as they are asked to hold and do not. Finger down: full speed within 0.15 s, and the hold runs in real time. Let go: slow again, until they hold. A miss (8 ticks without a hold) brings full speed back for a moment, so that what it does is seen. The part lasts as long as ever, so there is less film the later they hold. Bodies go by `it.held`; the times it was slow (`asks`) are only for the slow motion itself.
- It slows the page that shows the scene. In a chase that is every page, because the game stands still; a page that shows something else is not touched.
- No spoken line with his mouth in the picture during a ring: the voice runs in real time, the mouth would not.
- `SLOW` in `shared/slowmo.ts` has the numbers, for all scenes at once.
- Tests: `tests/m128-slowmo.test.ts`.

## A part on the film's ticks (M-130)
`film: true` beside `slow: true`: `ticks`, `marks`, `from` and `lands` are then the film's. A scene timed at full speed keeps its timing: every ring comes as much later as the picture has fallen behind by then (`retime` in `server/chase.ts`), and the part ends once all of its film has been shown. It lasts longer in real time (about half a second for each ring). Act 1's stages walk, turn doors and speak by the picture's time as well (`direct` in `server/room.ts`, `server/staging.ts`), and its sounds are heard when their picture is seen (`shared/cues.ts`). A `hold` part asks, and is slow, only from `CHASE.lead` ticks before `from`.
