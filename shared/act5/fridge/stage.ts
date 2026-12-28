// M-169: where chase 11 is, its cameras, and which second of the film (fall.ts) it is at.
import { HZ, type Character } from '../../constants.ts';
import type { ChaseView } from '../../chases.ts';
import type { RoomId } from '../../level/apartment.ts';
import { FILM } from './fall.ts';

export const atFridge = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: 'fridge' } => it.id === 'fridge';
/** Where the server has them meanwhile. */
export const PLACES = { you: { x: 8.85, z: 6.08, yaw: 0 }, him: { x: 10.6, z: 6.35, yaw: Math.PI / 2 }, /** Saved: as far down the hall as the last picture has them. */ runs: { x: 7.86, z: 9.6 } } as const;
/** When a game begins it, in the ending: whoever stands in the kitchen with the thermostat from so many degrees on. */
export const TIPS_FROM = 21;

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; room?: RoomId; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** Beside the food: their face in its light, and the open door hides whoever comes from the table. */
const SHELF: Eye = { key: 'shelf', at: [8.56, 1.5, 5.64], to: [9.02, 1.38, 6.2], fov: 62 };
/** Rada leans right into it, hat and all: from further back, wider. */
const BRIM: Eye = { key: 'brim', at: [8.62, 1.5, 5.5], to: [8.98, 1.76, 6.2], fov: 78 };
/** DOOR: from beside him, past the fridge's door: them, their hand and the kitchen door's handle. */
const GLANCE: Eye = { key: 'glance', at: [9.78, 1.42, 6.54], to: [8.92, 1.3, 6.16], fov: 62 };
/** Up to this share of the way to the first ring it stays there: then both hands are on their way back. */
const GLANCES = .72;
/** From the counter: the door edge on, one of them on each side of it. */
const SIDE: Eye = { key: 'side', at: [9.34, 1.32, 7.04], to: [9.3, 1.16, 5.9], fov: 62 };
/** Both heads in it, whatever the door does. */
const PUSHING: Eye = { ...SIDE, at: [9.33, 1.34, 6.95], to: [9.3, 1.24, 5.9] };
const EYES: Record<string, Eye> = {
  meets: SIDE,
  // It creeps in on them as long as they think.
  what: { ...SIDE, end: { over: 3.4, at: [9.33, 1.34, 6.95], to: [9.3, 1.24, 5.9] } },
  push: PUSHING,
  // From the table: it comes down towards the picture.
  over: { key: 'table', at: [11.3, 1.5, 6.55], to: [9.7, 1.1, 5.85], fov: 58, end: { after: .4, over: .7, to: [9.8, .96, 5.85] } },
  // From the front door: they run at the picture, and it is over as they reach it.
  out: { key: 'hall', room: 'hall', at: [7.52, 1.35, 10.2], to: [7.95, 1, 6.6], fov: 48 },
  // The same picture goes on and widens: he comes round the door into it, both of his hands on them.
  under: { ...PUSHING, end: { after: .4, over: .55, at: [9.31, 1.36, 6.95], to: [9.27, 1.28, 5.9], fov: 78 } },
};
/** Beside the door, both heads in the picture. The lens is under the wall cupboards (their board at 1.45 m, z 6.87): it looks up, it never goes up. */
const HEADS: Record<Character, readonly [number, number]> = { alex: [0, .05], klax: [0, 0], marica: [-.04, .25], rada: [-.04, .2] };
/** The first camera is in the fridge with their face right before it: so much up or down for each of them, itself and where it looks (Rada has one of their own: BRIM). */
const TALLER: Record<Character, readonly [number, number]> = { alex: [0, 0], klax: [-.03, -.1], marica: [.06, .19], rada: [0, 0] };
/** Seconds the first camera stays: he is at the door then, and both palms lie on it. */
const CUT = FILM.shove + .17;
/** The picture is black: he has them. */
export const fridgeBlack = (it: ChaseView | undefined, tick: number) => it?.id === 'fridge' && it.part === 'under' && tick - it.at >= (FILM.black - FILM.second) * HZ;
function glancing(it: ChaseView, sec: number) { const ring = it.marks?.[0]; return it.part === 'push' && it.chose === 1 && !!ring && sec < (ring.at - it.at) / HZ * GLANCES; }
export function fridgeEye(it: ChaseView, tick = it.at) {
  const sec = (tick - it.at) / HZ, { key, room = 'kitchen', at, to, fov, end } = it.part === 'meets' && sec < CUT ? it.who === 'rada' ? BRIM : SHELF : glancing(it, sec) ? GLANCE : EYES[it.part] ?? SIDE;
  const u = end ? Math.max(0, Math.min(1, (sec - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [up, high] = !it.who ? [0, 0] : key === 'shelf' ? TALLER[it.who] : key === 'side' ? HEADS[it.who] : key === 'glance' ? [0, HEADS[it.who][1] / 2] : [0, 0], [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  return { feed: room, key: 'fridge:' + key, x, y: y + up, z, tx, ty: ty + high, tz, fov: mix(fov, end?.fov) };
}

/** The film's speed while they choose: it never stands. */
const CREEPS = .25;
/** M-169: the clips have him down faster than anything falls: the fall takes this much longer, the fridge and both of them alike. */
export const FALLS_LONGER = .2;
/** Seconds of the film that are over, `sec` seconds after the second ring. */
const fallen = (sec: number) => { const u = Math.max(0, Math.min(1, (sec - .55) / .6)); return sec - FALLS_LONGER * u * u * (3 - 2 * u); };
/** The second of the film a part is at, by itself (`from`: where it was as the part began). */
export function secondOf(it: ChaseView, tick: number, from: number) {
  const sec = Math.max(0, (tick - it.at) / HZ);
  if (it.part === 'meets') return sec;
  if (it.part === 'what') return from + CREEPS * sec;
  if (it.part === 'push') {
    // From where the choice left it to the first ring, to the second, and on.
    const [one, two] = (it.marks ?? []).map((mark) => (mark.at - it.at) / HZ), leg = (a: number, b: number, A: number, B: number) => A + (B - A) * (sec - a) / Math.max(.05, b - a);
    return one === undefined || two === undefined ? from + sec : sec < one ? leg(0, one, from, FILM.first) : sec < two ? leg(one, two, FILM.first, FILM.second) : FILM.second + sec - two;
  }
  if (it.part === 'over') return FILM.second + fallen(sec);
  return Math.max(from, FILM.second) + sec + (it.part === 'out' ? 34 / HZ : 0);
}
