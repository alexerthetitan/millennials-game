# Moments: one full-screen scene where everybody taps (M-115a)

While `Snapshot.moment` is there, every phone, laptop and the TV show the same film camera, with a bar; the phones have one button (the whole page is it, laptop: E). The door of the ending (M-115b) is one. The hammer in the kitchen was the first; it has a choice now, below.

## Where things are
- `shared/moment.ts`: the numbers (`MOMENT`), the kinds, `shotOf()` (which camera now, for phones and for the TV) and `aim()`.
- `server/moment.ts`: `new Moment(kind, since, who?, strength)`. `tap(who, now)`, `tick(now)` (true once, when it is decided; then read `end.won`), `over(now)` (the picture may go), `view()`.
- `server/room.ts`: `this.moment`. While it is set nobody walks, USE does nothing and the hand does not heat or burn. `tap(socket)` takes everybody's taps. `beginEnding()` and a new round clear it.
- `shared/momentbar.ts`, `shared/moment.css`: bands, bar, button. `client/play.ts` and `host/monitor.ts` already draw any moment; for a new kind only the word on the button is added in play.ts (`words`).
- `scripts/sim-run.ts`: every bot taps (`SKILL.tapRate`, env TAPS, 4.5 a second).

## The hammer (new on 26 Dec): a choice, no bar
Whoever comes for the thermostat chooses: ÎMPINGE-L or IA TERMOSTATUL. It is a chase (`shared/chases.ts`, `CHASES.hammer`; files as in M-128) inside a moment: `server/hammer.ts`
runs it, `MomentView.chase` shows it, `shared/chasebar.ts` draws the two words and the ring, and the bar stays away. A hand on it, a missed press or no
answer is one blow of the hammer (`MomentView.how`), and he keeps it; each time he does, the press may be a little further off (`CHASE.eased`). Pushed in time, he falls: `finale.fell`, the thermostat is in their
hand after `FINALE.snatchTicks`, the picture stays `FINALE.lieTicks`. `Moment`, `MOMENT` and the bar are for the other kinds; no kind of this card uses them any more.

## A new kind (the door)
1. `MomentKind`: add `'door'`. In `shotOf()` add its camera: a `Shot` with the feed (room) it belongs to, a point inside the room and off the walls (the test in tests/m115-finale.test.ts checks the kitchen's; do the same), what it looks at, and the angle for 16:9.
2. One function in room.ts that begins it (as `grapple()` does): put the people in their places, `this.moment = new Moment('door', now, who, strength)`. It must be callable again: a lost door is retried from the moment the door falls shut (M-123).
3. One place that reads its end (as `wrestling()` does): won, or lost.
   `wrestling()` leaves every other kind alone, so the door needs its own, called every tick: `tick()`, the meaning of the end, and `this.moment = undefined` once `over()`.
4. The word on the button: `shared/strings.ro.ts`, and `words` in `play.ts` (the types ask for it). Its sounds: beside the hammer's in `shared/cues.ts`, from the door.
5. How hard he pulls is `strength`, a number (1 as in `MOMENT`, less is easier). No difficulty levels.

## Rules
- On the TV nothing of the security cameras may show during it: no grid, labels, clock or grey (Xer, 2026-12-25). `host/style.css`, `.monitor.film`.
- Nothing announces it, and no explanation is on the screen: only the button and the bar.
- The camera also shows the player's own body: `world.update()` gets no own player during a shot.

## Bodies in a moment

`shared/players/wrestling.ts` gives both bodies a filmed clip and, as `work`, where their hands are (`shared/characters/arms.ts`: `Grasp`
is the middle of the palm, the way the fingers point and the way the palm faces, in the world). For the door: a clip for whoever holds it,
their palms as grasps on the leaf, and the same function called from `shared/world.ts`. Look at it from the side and measure every frame
that no arm is inside the other body, for all four players, before showing it.
