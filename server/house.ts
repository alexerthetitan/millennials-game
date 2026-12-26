// M-112: the house's own events. The game is a story, played once (Xer, 2026-12-25): each event has its own moment, comes once a round,
// and every page shows the same one. Nothing announces it, it changes nothing in the game, and it lives in the round's own state.
// - `peek`, act 2 from 13 °C: somebody looks round the living room's door frame, with Sebi elsewhere in the flat.
// - `eyes`, 20 s after the flip, with Sebi out or in another room: somebody stands far back in the dark living room.
// - `crawl`, as they come home from floor 23, all of them together through the front door: he already hangs at the hall's far end, in its
//   upper corner, whoever walks under him, and is off over the ceiling and out by the front door once somebody looks up at him. The real
//   one is still on his way up the stairs then, and takes a good while more (room.ts). Never once the thermostat hangs: that is the ending.
import { HZ } from '../shared/constants.ts';
import { onStairs, roomAt, type Point } from '../shared/level/apartment.ts';
import { goneTicks, HOUSE, looksUp, type HouseEvent, type HouseView } from '../shared/level/house.ts';
import { clearLine } from '../shared/level/plush.ts';
import { offMiddle } from '../shared/level/shades.ts';

export interface HouseStage {
  now: number;
  act: number;
  temperature: number;
  flipTick?: number;
  /** At home, nobody hunted, and no scare or silhouette is on. */
  calm: boolean;
  /** Less than a minute after the flip: only the eyes may come. */
  turned?: boolean;
  /** Back home from floor 23. */
  home?: boolean;
  /** Just back, the thermostat still in their hands, the real Sebi far down the stairs, and nothing else on. */
  back?: boolean;
  /** Sebi has left the flat. */
  out: boolean;
  sebi: Point;
  dark: readonly string[];
  closed: readonly string[];
  /** Everybody alive who can look. */
  eyes: readonly (Point & { yaw: number; /** How far up. */ pitch?: number; hidden?: string })[];
}
const PEEK_FROM = 13;
/** After the flip the players first find their feet. */
export const FIRST = 20 * HZ;
/** Radians off the middle: the edge of a wide phone's picture. */
const EDGE = 1;
/** Ticks until one nobody saw comes again. */
const AGAIN = 15 * HZ;
/** Less than so many ticks before somebody's eyes: they have not seen it, and it comes again the next time. */
const GLIMPSE = 5;

export class House {
  private readonly events: Partial<Record<HouseEvent, { since: number; out?: number; seen: number; looked: number; /** Nobody saw it: it comes again. */ missed?: true }>> = {};
  /** The tick the last one went, seen, for the minute after it; and the tick the eyes did: a quiet sight, nothing has to wait for it. */
  went?: number;
  eyes?: number;

  /** `before`: M-123, on from a death: what somebody has seen does not come again. */
  constructor(before?: House) {
    if (!before) return;
    for (const [id, it] of Object.entries(before.events)) if (it.out !== undefined && !it.missed) this.events[id as HouseEvent] = it;
    this.eyes = before.eyes;
  }

  /** One is in somebody's picture, or on its way out: the scares and the silhouettes wait. One nobody has seen yet gives way to them, but for
   *  the one on the ceiling: he has only the short while until the thermostat hangs. */
  on(now: number) { return (Object.keys(this.events) as HouseEvent[]).some((id) => { const { out, seen } = this.events[id]!; return out === undefined ? seen > 0 || id === 'crawl' : now < out + goneTicks(id); }); }
  view(): HouseView | undefined {
    const list = Object.entries(this.events);
    return list.length ? Object.fromEntries(list.map(([id, { since, out }]) => [id, { since, ...(out === undefined ? {} : { out }) }])) : undefined;
  }

  /** How far off the middle of the picture it is, for each who could see it. */
  private looks(id: HouseEvent, stage: HouseStage) {
    const at = HOUSE[id];
    return stage.eyes.filter((p) => !p.hidden).flatMap((p) => { const far = Math.hypot(p.x - at.x, p.z - at.z); return far <= at.far && clearLine(p, at, stage.closed) ? [{ far, off: offMiddle(p, at), up: looksUp(p) }] : []; });
  }
  private moment(id: HouseEvent, stage: HouseStage) {
    if (id === 'crawl') return !!stage.back;
    const elsewhere = stage.out || !['living', 'hall'].includes(roomAt(stage.sebi) ?? '');
    if (!stage.calm || !elsewhere || stage.turned && id !== 'eyes' && !this.on(stage.now)) return false;
    if (id === 'peek') return stage.act === 2 && stage.temperature >= PEEK_FROM && !stage.out;
    if (stage.act !== 3 || stage.flipTick === undefined || stage.now < stage.flipTick + FIRST) return false;
    // In the last act they stand in every doorway as it is (`packAt`).
    return !stage.home && stage.dark.includes('living');
  }

  tick(stage: HouseStage) {
    const { now } = stage;
    for (const id of ['peek', 'eyes', 'crawl'] as const) {
      const it = this.events[id], at = HOUSE[id];
      const above = id === 'crawl';
      if (it?.out !== undefined) {
        if (it.missed && now >= it.out + goneTicks(id) + AGAIN) delete this.events[id];
        continue;
      }
      if (!it) {
        if (this.on(now) || !this.moment(id, stage) || !above && stage.eyes.some((p) => roomAt(p) === at.room)) continue;
        const looks = this.looks(id, stage);
        // It is there when they come or turn, never popping up before their eyes. It waits for whoever comes.
        // (He is, before anybody is up the last flight: they see him first through the open door.)
        if (!(above && stage.eyes.every((p) => onStairs(p))) && looks.some(({ off, far }) => off < EDGE || far < at.near + .4)) continue;
        this.events[id] = { since: now, seen: 0, looked: 0 };
        return;
      }
      const looks = this.looks(id, stage), best = Math.min(Infinity, ...looks.map(({ off }) => off));
      if (best < EDGE) it.seen++;
      if (above ? looks.some(({ up }) => up) : best < at.cone) it.looked++;
      const over = !this.moment(id, stage), late = now - it.since > at.stay * HZ && best > EDGE;
      if (it.looked >= at.look * HZ || !above && looks.some(({ far }) => far < at.near) || over || late) {
        // It always goes the way it goes: a camera of the TV may show it.
        it.out = now;
        // Somebody he hung over all the while without their looking up has not found him.
        if (above ? it.looked < at.look * HZ : it.seen < GLIMPSE) it.missed = true;
        else if (id === 'eyes') this.eyes = now; else this.went = now;
      }
      return;
    }
  }
}
