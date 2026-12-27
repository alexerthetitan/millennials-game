// M-169: where chase 11 is, its cameras, and which second of the film (fall.ts) it is at.
import { HZ } from '../../constants.ts';
import type { ChaseView } from '../../chases.ts';
import type { RoomId } from '../../level/apartment.ts';
import { FILM } from './fall.ts';

export const atFridge = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: 'fridge' } => it.id === 'fridge';
/** Where the server has them meanwhile. */
export const PLACES = { you: { x: 8.85, z: 6.08, yaw: 0 }, him: { x: 10.6, z: 6.35, yaw: Math.PI / 2 } } as const;

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; room?: RoomId; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** Beside the food: their face in its light, and the open door hides whoever comes from the table. */
const SHELF: Eye = { key: 'shelf', at: [8.56, 1.5, 5.64], to: [9.02, 1.38, 6.2], fov: 62 };
/** From the counter: the door edge on, one of them on each side of it. */
const SIDE: Eye = { key: 'side', at: [9.34, 1.32, 7.04], to: [9.3, 1.16, 5.9], fov: 62 };
const EYES: Record<string, Eye> = {
  meets: SIDE,
  // It creeps in on them as long as they think.
  what: { ...SIDE, end: { over: 3.4, at: [9.33, 1.34, 6.92], fov: 57 } },
  push: { ...SIDE, at: [9.33, 1.34, 6.92], fov: 57, end: { after: .4, over: 1.6, fov: 62 } },
  // From the table: it comes down towards the picture.
  over: { key: 'table', at: [11.5, 1.12, 6.5], to: [9.7, .8, 5.85], fov: 46, end: { after: .35, over: .6, to: [9.75, .55, 5.85] } },
  out: { key: 'hall', room: 'hall', at: [7.78, 1.2, 10.05], to: [7.92, 1, 6.3], fov: 44 },
  under: { key: 'floor', at: [8.62, .72, 6.62], to: [9.85, .5, 5.85], fov: 58, end: { after: .9, over: 2, at: [8.7, .5, 6.58], to: [9.95, .5, 5.95], fov: 52 } },
};
/** Seconds the first camera stays: he is at the door then. */
const CUT = FILM.shove + .06;
export function fridgeEye(it: ChaseView, tick = it.at) {
  const sec = (tick - it.at) / HZ, { key, room = 'kitchen', at, to, fov, end } = it.part === 'meets' && sec < CUT ? SHELF : EYES[it.part] ?? SIDE;
  const u = end ? Math.max(0, Math.min(1, (sec - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  return { feed: room, key: 'fridge:' + key, x, y, z, tx, ty, tz, fov: mix(fov, end?.fov) };
}

/** The film's speed while they choose: it never stands. */
const CREEPS = .25;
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
  return Math.max(from, FILM.second) + sec + (it.part === 'out' ? 40 / HZ : 0);
}
