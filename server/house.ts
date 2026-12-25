// M-112: the house's own events. The game is a story, played once (Xer, 2026-12-25): each event has its own moment, comes once a round,
// and every page shows the same one. Nothing announces it. It changes nothing in the game, and it lives in the round's own state.
// - The eyes: from 16 °C on, the first time the players are alone (Sebi has gone out), in a dark room somebody can look into.
import { HZ, SHADES, type Character } from '../shared/constants.ts';
import { roomAt, type Point } from '../shared/level/apartment.ts';
import { EYES, EYE_SPOTS, RISEN, type HouseView } from '../shared/level/house.ts';
import { clearLine } from '../shared/level/plush.ts';
import { offMiddle, type ShadeSpot } from '../shared/level/shades.ts';

export interface HouseStage {
  now: number;
  act: number;
  flipTick?: number;
  /** At home, he is out, and nothing else is going on. */
  alone: boolean;
  dark: readonly string[];
  closed: readonly string[];
  eyes: readonly (Point & { yaw: number; who: Character; hidden?: string })[];
}

/** After the flip the players first find their feet. */
export const FIRST = 20 * HZ;
/** This long it waits for a place more than one of them can see. */
const PATIENCE = 20 * HZ;

export class House {
  private eyes?: { spot: ShadeSpot; since: number; out?: number };
  private waits?: number;

  /** Something of its own is on: the scares and the silhouettes wait. */
  get on() { return !!this.eyes && this.eyes.out === undefined; }
  view(): HouseView | undefined {
    return this.eyes && { eyes: { spot: this.eyes.spot.id, since: this.eyes.since, ...(this.eyes.out === undefined ? {} : { out: this.eyes.out }) } };
  }

  tick(stage: HouseStage) {
    const { now } = stage;
    if (this.eyes) {
      if (this.eyes.out !== undefined) return;
      const { spot, since } = this.eyes, up = now - since >= RISEN;
      const near = stage.eyes.some((p) => Math.hypot(p.x - spot.x, p.z - spot.z) < EYES.near && clearLine(p, spot, stage.closed));
      // He comes, a door shuts, a light goes on: not there any more. Near them they go at once, too.
      if (!stage.alone || !stage.dark.includes(spot.room) || near || up && now - since >= EYES.stay * HZ) this.eyes.out = now;
      return;
    }
    if (stage.act !== 3 || stage.flipTick === undefined || now < stage.flipTick + FIRST || !stage.alone) { this.waits = undefined; return; }
    if (now % SHADES.every) return;
    this.waits ??= now;
    const awake = stage.eyes.filter((p) => !p.hidden);
    const found = EYE_SPOTS.flatMap((spot) => {
      if (!stage.dark.includes(spot.room) || stage.eyes.some((p) => roomAt(p) === spot.room)) return [];
      const see = awake.filter((p) => { const far = Math.hypot(p.x - spot.x, p.z - spot.z); return far > EYES.from && far < EYES.far && clearLine(p, spot, stage.closed); });
      const off = see.map((p) => offMiddle(p, spot));
      // Before nobody's eyes, at the edge of somebody's.
      return off.some((a) => a < EYES.aside) || !off.some((a) => a < EYES.edge) ? [] : [{ spot, n: see.length }];
    }).sort((a, b) => b.n - a.n);
    const best = found[0];
    if (!best || best.n < Math.min(2, awake.length) && now - this.waits < PATIENCE) return;
    this.eyes = { spot: best.spot, since: now };
  }
}
