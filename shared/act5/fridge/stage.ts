// M-169: where chase 11 is, its cameras, and which second of the film (fall.ts) it is at.
import { HZ, type Character } from '../../constants.ts';
import type { ChaseView } from '../../chases.ts';
import type { RoomId } from '../../level/apartment.ts';
import { FILM } from './fall.ts';
import { lastEye, lastOne } from '../../last/scene.ts';

export const atFridge = (it: Pick<ChaseView, 'id'>): it is ChaseView & { id: 'fridge' } => it.id === 'fridge';
/** Where the server has them meanwhile. */
export const PLACES = { you: { x: 8.95, z: 6.05, yaw: 0 }, /** M-197: in the hall, at the kitchen's door: he is never beside them. */ him: { x: 7.7, z: 6.2, yaw: -Math.PI / 2 }, /** Once he is in there. */ inside: { x: 10.6, z: 6.35, yaw: Math.PI / 2 }, /** Saved: as far down the hall as the last picture has them. */ runs: { x: 7.93, z: 8.06 }, /** He gets up beside it, turned like this. */ lies: { x: 10.48, z: 5.94, yaw: Math.PI / 2 } } as const;
/** When a game begins it, in the ending: whoever stands in the kitchen with the thermostat from so many degrees on. */
export const TIPS_FROM = 21;

type Spot = readonly [x: number, y: number, z: number];
interface Eye { key: string; room?: RoomId; at: Spot; to: Spot; fov: number; end?: { after?: number; over: number; at?: Spot; to?: Spot; fov?: number } }
/** From the counter: the door edge on, one of them on each side of it. */
const SIDE: Eye = { key: 'side', at: [9.34, 1.32, 7.04], to: [9.3, 1.16, 5.9], fov: 62 };
/** Both heads in it, whatever the door does. */
const PUSHING: Eye = { ...SIDE, at: [9.33, 1.34, 6.95], to: [9.3, 1.24, 5.9] };
const EYES: Record<string, Eye> = {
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
/** The picture is black: he has them. */
export const fridgeBlack = (it: ChaseView | undefined, tick: number) => it?.id === 'fridge' && it.part === 'under' && tick - it.at >= (FILM.black - FILM.second) * HZ;
export function fridgeEye(it: ChaseView, tick = it.at): { feed: RoomId; key: string; x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number } {
  // (M-197: their hand is on its door: from there on it is the push's own picture.)
  const last = lastOne(it) ? lastEye(it, tick) : undefined;
  if (last && last.key !== 'last:open') return last;
  const part = last ? 'push' : it.part, sec = last ? 0 : (tick - it.at) / HZ, { key, room = 'kitchen', at, to, fov, end } = EYES[part] ?? SIDE;
  const u = end ? Math.max(0, Math.min(1, (sec - (end.after ?? 0)) / end.over)) : 0, k = u * u * (3 - 2 * u), mix = (a: number, b = a) => a + (b - a) * k;
  const [up, high] = !it.who ? [0, 0] : key === 'side' ? HEADS[it.who] : [0, 0], [x, y, z] = at.map((v, i) => mix(v, end?.at?.[i])), [tx, ty, tz] = to.map((v, i) => mix(v, end?.to?.[i]));
  // (M-197: two of them at the door: a wider picture, a little further to their side.)
  const two = key === 'side' && it.cast?.[1] ? 1 : 0;
  return { feed: room, key: 'fridge:' + key, x: x + .06 * two, y: y + up, z, tx: tx - .12 * two, ty: ty + high, tz, fov: mix(fov, end?.fov) + 8 * two };
}

/** M-169: the clips have him down faster than anything falls: the fall takes this much longer, the fridge and both of them alike. */
export const FALLS_LONGER = .2;
/** Seconds of the film that are over, `sec` seconds after the second ring. */
const fallen = (sec: number) => { const u = Math.max(0, Math.min(1, (sec - .55) / .6)); return sec - FALLS_LONGER * u * u * (3 - 2 * u); };
/** M-197: the push begins as he has thrown himself against the fridge's door. */
export const SHOVES_AT = 1.4;
/** The second of the film a part is at, by itself (`from`: where it was as the part began). */
export function secondOf(it: ChaseView, tick: number, from: number) {
  const sec = Math.max(0, (tick - it.at) / HZ);
  if (it.part === 'push') {
    // From where he is at the door to the first ring, to the second, and on.
    const [one, two] = (it.marks ?? []).map((mark) => (mark.at - it.at) / HZ), leg = (a: number, b: number, A: number, B: number) => A + (B - A) * (sec - a) / Math.max(.05, b - a);
    return one === undefined || two === undefined ? from + sec : sec < one ? leg(0, one, from, FILM.first) : sec < two ? leg(one, two, FILM.first, FILM.second) : FILM.second + sec - two;
  }
  if (it.part === 'over') return FILM.second + fallen(sec);
  return Math.max(from, FILM.second) + sec + (it.part === 'out' ? 34 / HZ : 0);
}
