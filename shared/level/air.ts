// M-116: how a sound in the flat reaches an ear: through how many doorways, open or shut, and how much of the rooms comes with it. Pure.
import { balconyDoorway, DOOR_ROOMS, doors, FRONT_OPEN, furniture, inRed, LANDING, onStairs, RED, roomAt, windows, type Point } from './apartment.ts';
import { placeAt, type Place } from './earshot.ts';
import { clearLine } from './plush.ts';

/** `top`: what is above it (Hz) stays behind; `wet`: the share of the echo (dB beside the sound itself); `echo`: whose. */
export interface Air { top: number; wet: number; echo: 'hall' | 'room' | 'bathroom' }

const GLASS = new Set<string>(doors.filter((d) => d.glass).map((d) => d.id));
/** Every doorway: what is on both sides, and whether its leaf is shut. */
const ways: { between: readonly [Place, Place]; id: string }[] = [
  ...[...DOOR_ROOMS].flatMap(([id, [a, b]]) => a === b ? [] : [{ id, between: [a, b] as const }]),
  { id: FRONT_OPEN, between: ['hall', 'landing'] },
  { id: RED.door, between: ['hall', 'red'] },
];
const isShut = (id: string, closed: readonly string[]) => id === FRONT_OPEN ? !closed.includes(FRONT_OPEN) : closed.includes(id);
export const echoOf = (place: Place): Air['echo'] => place === 'bath' || place === 'bath2' ? 'bathroom' : place === 'hall' || place === 'landing' ? 'hall' : 'room';

/** Hz past one, two, three doorways; through a shut leaf, and two of them. */
export const PAST = [2600, 1500, 900] as const, SHUT = [620, 420] as const;
/** The way with the fewest shut leaves, then the fewest doorways: how many of each. */
function way(from: Place, to: Place, closed: readonly string[]) {
  const cost = new Map<Place, { open: number; shut: number; glass: boolean }>([[from, { open: 0, shut: 0, glass: false }]]), at = (c: { open: number; shut: number }) => c.open + c.shut * 10;
  for (let turn = 0; turn < 6; turn++) for (const { id, between } of ways) for (const [a, b] of [between, [between[1], between[0]]] as const) {
    const here = cost.get(a);
    if (!here) continue;
    const shut = isShut(id, closed), next = { open: here.open + (shut ? 0 : 1), shut: here.shut + (shut ? 1 : 0), glass: here.glass || shut && GLASS.has(id) };
    if (!cost.has(b) || at(next) < at(cost.get(b)!)) cost.set(b, next);
  }
  return cost.get(to) ?? { open: 0, shut: 2, glass: false };
}

const leaves = [...doors, ...windows.map(({ box }) => ({ id: '', box }))].map(({ id, box }) => ({ id: id as string, box, flat: box.w < box.d }));
/** A door's or a window's own sound comes off the side of it where the ear is, and its leaf is not in the way of itself. */
function offLeaf(from: Point, ear: Point, closed: readonly string[]): [Point, readonly string[]] {
  const leaf = leaves.find(({ box: { x, z, w, d } }) => from.x > x - .1 && from.x < x + w + .1 && from.z > z - .1 && from.z < z + d + .1);
  if (!leaf) return [from, closed];
  const { id, box, flat } = leaf, x = box.x + box.w / 2, z = box.z + box.d / 2;
  return [flat ? { x: x + Math.sign(ear.x - x) * .35, z: from.z } : { x: from.x, z: z + Math.sign(ear.z - z) * .35 }, id ? closed.filter((other) => other !== id) : closed];
}

export function air(at: Point, ear: Point, shutNow: readonly string[]): Air {
  const [from, closed] = offLeaf(at, ear, shutNow);
  const a = placeAt(from), b = placeAt(ear), far = Math.hypot(from.x - ear.x, from.z - ear.z), k = Math.min(1, Math.max(0, (far - 1) / 9));
  // The landing and a bathroom answer more than a room with a carpet.
  const more = b === 'landing' || echoOf(b) === 'bathroom' ? 4 : 0;
  if (a === b || clearLine(from, ear, closed) && inRed(from) === inRed(ear)) {
    const seen = clearLine(from, ear, closed) || onStairs(ear);
    // Every metre of air takes a little off the top; round a corner of the hall, more.
    return { top: Math.min(seen ? 20000 : 3500, 20000 * (5000 / 20000) ** k), wet: -15 + 8 * k + more, echo: echoOf(b) };
  }
  const { open, shut, glass } = way(a, b, closed);
  if (shut) return { top: shut > 1 ? SHUT[1] : glass ? SHUT[0] * 1.5 : SHUT[0], wet: -3, echo: 'hall' };
  const top = PAST[Math.min(PAST.length, Math.max(1, open)) - 1];
  return { top, wet: open > 1 ? -5 : -8 + more / 2, echo: open > 1 ? 'hall' : echoOf(b) };
}

export type Ground = 'wood' | 'tile' | 'carpet' | 'stone' | 'stair';
const rugs = furniture.filter((piece) => piece.kind === 'rug').map((piece) => piece.box);
/** What a foot lands on there. */
export function floorAt(at: Point): Ground {
  if (inRed(at)) return 'wood';
  if (onStairs(at)) return at.x > LANDING.x + LANDING.w ? 'stair' : 'stone';
  if (rugs.some((r) => at.x >= r.x && at.x < r.x + r.w && at.z >= r.z && at.z < r.z + r.d)) return 'carpet';
  const room = roomAt(at);
  if (room === 'sebi' && at.x < balconyDoorway.x + balconyDoorway.w) return 'stone';
  return room === 'kitchen' || room === 'bath' || room === 'bath2' ? 'tile' : 'wood';
}
