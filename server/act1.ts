// M-130: the three chases of act 1: when each begins, once a round (the bill in act 1, the other two in act 2 as well), and where the two of them are in it. What is said and chosen:
// shared/chases-act1.ts. The Room asks `next` every tick and plays what it gets.
import type { ChaseView } from '../shared/chases.ts';
import { ACT1, type Act1Chase } from '../shared/chases-act1.ts';
import type { Character } from '../shared/constants.ts';
import { furniture, landmarks, roomAt, taps, type Point, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked, freeNear, pieceRoom } from '../shared/level/motion.ts';
import { doorSide, radiatorStand, reachableNear, route } from './navigation.ts';
import { PACE, type Cue, type Stage } from './staging.ts';

/** Water runs in `room`. */
export const wet = (room: RoomId, water: readonly string[]) => taps.some((t) => water.includes(t.id) && pieceRoom(t.box) === room);
/** Where they stand: by the tub or the shower. (The washing machine has a chase of its own in act 2.) */
const TUBS = ['bathtub', 'bath2Shower'];
const BATHS: readonly RoomId[] = ['bath', 'bath2'];

export interface Act1World {
  now: number; act: number; temperature: number;
  /** Alive, on their phone, not hidden, nothing in their arms, no page open. */
  players: readonly { who: Character; at: Point }[];
  /** Everybody alive. */
  living: number;
  /** Open radiators, running taps, shut doors, rooms he cannot get into. */
  open: readonly RoomId[]; water: readonly string[]; closed: readonly string[]; barred: readonly string[];
  /** Rooms where somebody is, hidden or not. */
  used: readonly RoomId[];
}
export interface Act1Start { id: Act1Chase; who: Character; stage: Stage }

export class Act1 {
  readonly done = new Set<Act1Chase>();
  private last?: Character;
  private since = new Map<Act1Chase, number>();

  private rests = -Infinity;

  /** He has just let go of somebody, or put a sweater on them: everyday business, no big moment, but nothing right on top of it. */
  breathe(now: number) { this.rests = now + ACT1.breath; }
  /** What could begin now. It counts only once `began` says so. */
  next(w: Act1World): Act1Start | undefined {
    if (w.now < this.rests) return undefined;
    for (const id of ['bill', 'slipper', 'bath'] as const) {
      if (this.done.has(id)) continue;
      const found = FIND[id](w).filter((f) => !w.barred.includes(f.room));
      if (!found.length) continue;
      if (!this.since.has(id)) this.since.set(id, w.now);
      // Somebody else first, for about a minute.
      const it = found.find((f) => f.who !== this.last) ?? (w.living < 2 || w.now - this.since.get(id)! >= ACT1.turnTicks ? found[0] : undefined);
      if (it) return { id, who: it.who, stage: STAGES[id](it.room, it.at, [...w.closed.filter((door) => door !== it.room), ...(id === 'bath' ? [it.room] : [])]) };
    }
    return undefined;
  }
  began({ id, who }: Act1Start) { this.done.add(id); this.last = who; }
}

interface Found { who: Character; at: Point; room: RoomId }
/** In the hall by the door of `room`: they are inside at the cut (if nobody is there already, whose place it might be). */
const by = (at: Point, room: RoomId) => { const { hall } = doorSide(room); return roomAt(at) === 'hall' && Math.hypot(at.x - hall.x, at.z - hall.z) < ACT1.near; };
const FIND: Record<Act1Chase, (w: Act1World) => Found[]> = {
  // Whoever is where a radiator is open.
  bill: (w) => w.act > 1 || w.now < ACT1.bill ? [] : w.players.map((p) => ({ ...p, room: roomAt(p.at) })).filter((p) => w.open.includes(p.room)),
  slipper: (w) => w.temperature < ACT1.slipper ? [] : w.players.filter((p) => roomAt(p.at) === 'kitchen' || by(p.at, 'kitchen') && !w.used.includes('kitchen')).map((p) => ({ ...p, room: 'kitchen' as const })),
  bath: (w) => {
    if (w.temperature < ACT1.bath) return [];
    // In there, or by its door in the hall while water runs in it.
    return w.players.flatMap((p) => BATHS.filter((room) => roomAt(p.at) === room || by(p.at, room) && !w.used.includes(room) && wet(room, w.water)).map((room) => ({ ...p, room })));
  },
};

/** `d` metres back along the way from `a` to `b`. */
function along(a: Point, b: Point, d: number): Point {
  const path = route(a, b);
  let at = a;
  for (const next of path) { d -= Math.hypot(next.x - at.x, next.z - at.z); at = next; if (d <= 0) break; }
  return { x: at.x, z: at.z };
}
/** The free spot nearest to `at` that leaves him room at the door. */
function apart(at: Point, door: Point, room: RoomId, closed: string[]): Point {
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z);
  if (far(at, door) >= ROOM) return at;
  let best = at, least = Infinity;
  for (let x = -2; x <= 2; x += .1) for (let z = -2; z <= 2; z += .1) {
    const p = { x: at.x + x, z: at.z + z };
    if (far(p, at) < least && far(p, door) >= ROOM && roomAt(p) === room && !blocked(p, closed) && route(door, p).length) { best = p; least = far(p, at); }
  }
  return best;
}
/** Metres between the two at least. */
const ROOM = 1.35;
const RUN = PACE.run;
const caught: Cue = { who: 'sebi', at: 0, to: 'you', short: .65, pace: RUN, look: 'you' };
const you = (at: number, to?: string, look = 'sebi', pace?: number): Cue => ({ who: 'you', at, to, look, pace });
const he = (at: number, to?: string, look = 'you', pace?: number, short?: number): Cue => ({ who: 'sebi', at, to, look, pace, short });

const STAGES: Record<Act1Chase, (room: RoomId, at: Point, closed: readonly string[]) => Stage> = {
  bill(room, _at, closed) {
    const shut = [...closed], by = freeNear(radiatorStand(room), shut);
    // In a small room the radiator is beside the door: they stand a little further in.
    const theirs = room === 'hall' ? by : apart(by, freeNear(doorSide(room).inside, shut), room, shut);
    // The hall's radiator has no door: he comes along the hall.
    // (Baia 2 has no floor for two: he stays in its doorway.)
    const inside = room === 'hall' ? along(theirs, landmarks.patrol.hall, 3) : reachableNear(doorSide(room).inside, theirs);
    const door = room === 'hall' || Math.hypot(inside.x - theirs.x, inside.z - theirs.z) >= ROOM - .1 ? inside : { x: doorSide(room).hall.x, z: doorSide(room).hall.z };
    return { room, marks: { you: theirs, door: freeNear(door, shut) }, start: { sebi: 'door', you: 'you' }, parts: {
      comes: [you(0), he(0, 'you', 'you', PACE.walk, 1.7)],
      sniffs: [he(0, 'you', 'you', .6, 1.3), he(30, 'door', 'door')],
      caught: [caught],
    } };
  },
  slipper(room, _at, closed) {
    const shut = [...closed], inside = freeNear(doorSide(room).inside, shut), { x, z, w, d } = furniture.find((f) => f.id === 'kitchenTable')!.box;
    const spot = (px: number, pz: number) => reachableNear({ x: px, z: pz }, inside);
    // Along the counter: the far end, the middle, the corner by the fridge; the bay west of the table.
    const south = z + d + .28, marks = { door: inside, end: spot(x + w * .6, south), middle: spot(x - .1, south), corner: spot(x - 1.05, south), bay: spot(x - 1.2, z - .1), gate: along(inside, spot(x - 1.05, south), .5) };
    return { room, marks, start: { sebi: 'door', you: 'end' }, parts: {
      aims: [you(0), he(0, 'gate')],
      cut: [you(0, 'middle', 'sebi', RUN), he(6, 'corner', 'you', RUN), you(30, 'end', 'sebi', RUN)],
      low: [you(0, 'end', 'sebi', RUN)],
      over: [he(6, 'door', 'door')],
      // He falls for it and runs into the bay; the way to the door is free.
      round: [he(0, 'bay', 'you', RUN), you(4, 'middle', 'sebi', 1.6), you(24, 'door', 'sebi', RUN)],
      door: [you(0, 'door', 'sebi', RUN)],
      thud: [he(8, 'bay', 'bay')],
      caught: [caught],
    } };
  },
  bath(room, _at, closed) {
    const shut = [...closed], { hall, inside } = doorSide(room), tub = furniture.find((f) => TUBS.includes(f.id) && pieceRoom(f.box) === room)!;
    const before = freeNear({ x: hall.x, z: hall.z }, shut);
    return { room, marks: { you: reachableNear(approach(tub.box, room), inside), leaf: inside, outside: before, hall: along(before, landmarks.patrol.hall, 1.8) }, start: { sebi: 'hall', you: 'you' }, parts: {
      handle: [you(0, undefined, 'leaf'), he(0, 'outside', 'leaf')],
      goes: [he(8, 'hall', 'hall')],
    } };
  },
};

/** What he says, at which tick of a part: lines he has recorded. */
const LINES: Record<Act1Chase, Record<string, { at: number; ids: readonly string[] }>> = {
  bill: { comes: { at: 6, ids: ['R3', 'P1', 'L06'] }, sniffs: { at: 4, ids: ['R5', 'P1'] } },
  slipper: { aims: { at: 2, ids: ['C1', 'C5', 'N6'] }, over: { at: 6, ids: ['U2', 'C4'] }, thud: { at: 6, ids: ['U2', 'C2'] } },
  bath: { handle: { at: 14, ids: ['W01', 'D3'] }, goes: { at: 2, ids: ['D2', 'L09'] } },
};
/** In a bathroom where no water runs: nothing about water, nor what he says before a hunt or after one. */
const DRY: (typeof LINES)[Act1Chase] = { handle: { at: 14, ids: ['B2'] }, goes: { at: 2, ids: ['L09'] } };
/** `dry`: no tap runs where they are. */
export function linesAt(it: Pick<ChaseView, 'id' | 'part' | 'at' | 'waits'>, now: number, dry = false) {
  const say = it.waits ? undefined : (dry && it.id === 'bath' ? DRY : LINES[it.id as Act1Chase])?.[it.part];
  return say && now - it.at === say.at ? say.ids : undefined;
}
