// M-116: everybody's steps on a player's own page, a foot at a time from the way each of them walks (never from a clock): their own
// sneakers, the friends' shoes, Sebi's slides and Proprietara's hard soles, each on the floor under it. The TV page has none of this.
import type { Character } from '../shared/constants.ts';
import { inRed, onStairs, type Point } from '../shared/level/apartment.ts';
import { floorAt } from '../shared/level/air.ts';
import type { Snapshot } from '../shared/protocol.ts';
import type { Spot } from '../shared/sound.ts';
import type { STEPS } from '../shared/sprites.ts';

/** dBFS in the loudest 100 ms (the clips Xer chose): their own; a friend's beside them and at the edge of `friendRange`; Sebi's beside
 *  them and at the edge of his range (metres; before 16 °C and after); Proprietara's, between the two. */
export const TREAD = { own: -38, friend: [-37.5, -47], friendRange: 10, sebi: [-25, -43], sebiRange: [7, 11], granny: [-29, -44], grannyRange: 9, creak: .3 } as const;
/** Metres from one foot to the next at `speed` m/s: longer when faster, and quicker too. */
export const stride = (speed: number) => .38 + .21 * speed;
export const sebiStride = (speed: number) => .55 + .27 * speed;
/** How loud at `far` metres. */
export const falling = ([near, edge]: readonly [number, number], far: number, range: number) => near + (edge - near) * Math.min(1, Math.max(0, (far - .8) / (range - .8)));
export const SHOES: Record<Character, 'sneaker' | 'leather' | 'boot'> = { alex: 'sneaker', rada: 'leather', marica: 'sneaker', klax: 'boot' };
/** The recording for a shoe on the floor there. */
export function shoeOn(shoe: 'sneaker' | 'leather' | 'boot', at: Point): keyof typeof STEPS {
  const floor = floorAt(at);
  if (floor === 'carpet') return 'carpet';
  if (floor === 'tile') return shoe === 'sneaker' ? 'sneakerStone' : 'tile';
  return `${shoe}${floor === 'wood' ? 'Wood' : floor === 'stair' ? 'Stair' : 'Stone'}`;
}

/** One pair of feet: tells when the next one lands, and when they have stopped after a walk. */
export function createFeet(length: (speed: number) => number, jitter = () => Math.random()) {
  let was: Point | undefined, at = 0, gone = 0, speed = 0, still = 0, steps = 0, next = .5;
  return (now: Point, time: number): 'step' | 'stop' | undefined => {
    const dt = (time - at) / 1000, far = was ? Math.hypot(now.x - was.x, now.z - was.z) : 0;
    const first = !was || dt > .5 || far > .6;
    // Nothing moved in this frame (or the page draws faster than the feet do): wait for the next.
    if (!first && far < .0005) {
      if ((still += dt) < .16) { at = time; return; }
      at = time; speed = 0; gone = 0; next = .35;
      const walked = steps; steps = 0;
      return walked >= 3 ? 'stop' : undefined;
    }
    was = { x: now.x, z: now.z };
    at = time;
    if (first) { gone = 0; steps = 0; still = 0; return; }
    speed += (far / Math.max(.004, dt + still) - speed) * Math.min(1, dt * 8);
    still = 0;
    gone += far;
    const step = length(speed);
    if (gone < step * next) return;
    gone = 0;
    // No two alike.
    next = .94 + jitter() * .12;
    steps++;
    return 'step';
  };
}

interface Out { step(kind: keyof typeof STEPS, db: number, spot: Spot): void; /** Sebi's: `volume` for the common `footstep`. */ sebi(db: number, spot: Spot): void; creak(db: number, spot: Spot): void }
export function createTread(out: Out) {
  const feet = new Map<string, ReturnType<typeof createFeet>>();
  const of = (who: string, length: (speed: number) => number) => { let f = feet.get(who); if (!f) feet.set(who, f = createFeet(length)); return f; };
  /** Every frame. `state`: what is drawn; `own`: where this player is drawn, `walks`: on their own feet. `ears`: they can hear (not a ghost). */
  return (state: Snapshot, me: Character, own: Point, walks: boolean, ears: boolean, now: number) => {
    if (state.phase !== 'playing' || state.paused || !ears) { feet.clear(); return; }
    if (!walks) feet.delete('own');
    else if (of('own', stride)(own, now) === 'step') out.step(shoeOn('sneaker', own), TREAD.own, { x: own.x, z: own.z, own: true });
    for (const p of state.players) {
      if (p.character === me) continue;
      if (!p.connected || p.ghost || p.hidden || p.seat || inRed(p) !== inRed(own)) { feet.delete(p.character); continue; }
      if (of(p.character, stride)(p, now) !== 'step') continue;
      const far = Math.hypot(p.x - own.x, p.z - own.z);
      if (far < TREAD.friendRange) out.step(shoeOn(SHOES[p.character], p), falling(TREAD.friend, far, TREAD.friendRange), { x: p.x, z: p.z });
    }
    // Up from her chair, after them, back, and with one of them by the throat: from the way she goes, whatever she does.
    const puzzle = state.stairs?.puzzle, her = puzzle?.kind === 'adverts' && !state.stairs?.lift ? puzzle.granny : undefined;
    if (!her) feet.delete('granny');
    else if (of('granny', stride)(her, now) === 'step') {
      const far = Math.hypot(her.x - own.x, her.z - own.z);
      if (far < TREAD.grannyRange) out.step(shoeOn('leather', her), falling(TREAD.granny, far, TREAD.grannyRange), { x: her.x, z: her.z });
    }
    const sebi = state.sebi, range = TREAD.sebiRange[state.act === 3 ? 1 : 0];
    // On the stairs he is heard through the cues (shared/cues.ts), in every flat.
    if (!sebi || sebi.away || sebi.ceiling || sebi.state === 'Stairs' || inRed(sebi) !== inRed(own)) { feet.delete('sebi'); return; }
    const foot = of('sebi', sebiStride)(sebi, now), far = Math.hypot(sebi.x - own.x, sebi.z - own.z);
    if (!foot || far >= range) return;
    if (foot === 'step') out.sebi(falling(TREAD.sebi, far, range), { x: sebi.x, z: sebi.z });
    // He stops and listens: now and then the floor says so.
    else if (state.act === 3 && !onStairs(sebi) && floorAt(sebi) === 'wood' && Math.random() < TREAD.creak) out.creak(falling([-27, -36], far, range), { x: sebi.x, z: sebi.z });
  };
}
