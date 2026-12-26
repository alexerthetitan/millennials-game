// M-130: the three chases of act 1: when each begins, once a round (the bill in act 1, the other two in act 2 as well), and where the two of them are in it. What is said and chosen:
// shared/chases-act1.ts. The Room asks `next` every tick and plays what it gets.
import type { ChaseView, Frame } from '../shared/chases.ts';
import { foldedAt, radiatorAt } from '../shared/act1/blanket.ts';
import { OPENS, STORM } from '../shared/act1/bath.ts';
import { BENDS, LANDED, pair, TOSSES, UP } from '../shared/act1/slipper.ts';
import { BUTTON } from '../shared/players/bathing.ts';
import { ACT1, ACT1_CHASES, type Act1Chase } from '../shared/chases-act1.ts';
import type { Character } from '../shared/constants.ts';
import { furniture, heaters, landmarks, roomAt, taps, type Point, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked, freeNear, pieceRoom } from '../shared/level/motion.ts';
import { doorSide, radiatorStand, reachableNear, route } from './navigation.ts';
import { PACE, type Cue, type Stage, type Take } from './staging.ts';
import { find, nearer, sees, type Dot } from './takes.ts';

/** Water runs in `room`. */
export const wet = (room: RoomId, water: readonly string[]) => taps.some((t) => water.includes(t.id) && pieceRoom(t.box) === room);
/** Where they stand: by the tub or the shower. (The washing machine has a chase of its own in act 2.) */
/** Baia 2 has a wooden door and no flush to be seen, and one place for a camera: its scene stays in the other one. */
const BATHS: readonly RoomId[] = ['bath'];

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
  bill: (w) => w.act > 1 || w.now < ACT1.bill ? [] : w.players.map((p) => ({ ...p, room: roomAt(p.at) })).filter((p) => w.open.includes(p.room) && REACHED.has(p.room)),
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
/** Metres on foot. */
const length = (a: Point, b: Point) => [a, ...route(a, b)].reduce((sum, p, i, all) => i ? sum + from(all[i - 1], p) : 0, 0);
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
/** How near he comes with the bill. */
const NEAR = 1.25;
/** The kitchen's radiator is behind the table: nobody gets a blanket over it. Baia 2 has no floor for two and a camera, in the hall no camera sees the radiator and him. */
const REACHED = new Set<RoomId>(heaters.filter((h) => !('reach' in h) && h.room !== 'bath2' && h.room !== 'hall').map((h) => h.room));
const RUN = PACE.run;
const caught: Cue = { who: 'sebi', at: 0, to: 'you', short: .65, pace: RUN, look: 'you' };
const you = (at: number, to?: string, look = 'sebi', pace?: number): Cue => ({ who: 'you', at, to, look, pace });
const he = (at: number, to?: string, look = 'you', pace?: number, short?: number): Cue => ({ who: 'sebi', at, to, look, pace, short });

/** Ticks a part of theirs lasts. */
const long = (id: Act1Chase, part: string) => ACT1_CHASES[id].parts[part].ticks;
const HEAD = 1.68, CHEST = 1.15;
const dot = (p: Point, y: number, w?: number): Dot => ({ x: p.x, z: p.z, y, w });
const between = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
const from = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const shot = (key: string, view: Frame, more: Partial<Take> = {}): Take => ({ at: 0, key, from: view, ...more });

const STAGES: Record<Act1Chase, (room: RoomId, at: Point, closed: readonly string[]) => Stage> = {
  // He comes reading the bill, all the way until he stands before them: never waiting for them to choose.
  bill(room, _at, closed) {
    const shut = [...closed], by = freeNear(radiatorStand(room), shut);
    // In a small room the radiator is beside the door: they stand a little further in.
    const theirs = apart(by, freeNear(doorSide(room).inside, shut), room, shut);
    const inside = reachableNear(doorSide(room).inside, theirs);
    const outside = freeNear({ x: doorSide(room).hall.x, z: doorSide(room).hall.z }, shut);
    const start = freeNear(along(outside, landmarks.patrol.hall, 1.2), shut), small = from(inside, theirs) < ROOM - .1;
    const hot = radiatorAt(room, theirs), folded = foldedAt(room, theirs, closed);
    // (Baia has no floor for two: he stays in its doorway.)
    const door = small ? outside : inside, near = small ? outside : along(theirs, start, NEAR);
    const until = long('bill', 'comes') + long('bill', 'pick') + long('bill', 'cover');
    const all = { room, closed, of: theirs, way: [theirs, near, door] };
    // Their face over the radiator, and he behind them: both of them, the blanket and the radiator in one picture.
    const both = find({ ...all, who: [theirs, door], y: 1.5, near: 1.15, far: 2.4, face: hot, apart: [theirs, door], see: [dot(theirs, HEAD, 2), dot(hot, .6), dot(folded, .15, 2), dot(door, HEAD), dot(near, HEAD)] });
    // He begins as far off as he can be seen.
    const begins = [1.2, .8, .4].map((d) => freeNear(along(outside, landmarks.patrol.hall, d), shut)).find((p) => sees(both, dot(p, HEAD), { ...all, who: [theirs] })) ?? outside;
    // Where he is when the blanket goes over it.
    const mid = along(near, begins, length(near, begins) * long('bill', 'cover') / until);
    // Low, along the wall: the hands on the blanket, and his legs that come nearer.
    const low = find({ ...all, who: [theirs, near], y: .85, near: 1.2, far: 2, face: hot, not: both, apart: [theirs, near], see: [dot(hot, .5, 2), dot(theirs, HEAD, 2), dot(near, HEAD), dot(mid, HEAD, 2)] });
    // From the side: nose to nose.
    const side = find({ ...all, who: [theirs, near], y: 1.4, of: between(theirs, near, .5), near: 1.3, far: 2.2, apart: [theirs, near], not: low, see: [dot(theirs, HEAD, 2), dot(near, HEAD, 2), dot(hot, .6, .5)] });
    // Too much the same: no cut for it when they sit down.
    const turned = Math.abs(Math.atan2(both.x - theirs.x, both.z - theirs.z) - Math.atan2(side.x - theirs.x, side.z - theirs.z)), cut = Math.min(turned, 2 * Math.PI - turned) > .6;
    return { room, marks: { you: theirs, door: freeNear(door, shut), far: begins }, sights: { hot }, start: { sebi: 'far', you: 'you' }, parts: {
      comes: [you(0, undefined, 'hot'), { ...he(0, small ? 'door' : 'you', 'you', undefined, NEAR), over: until }],
      pick: [you(6)],
      cover: [you(0, undefined, 'hot'), { ...he(0, small ? 'door' : 'you', 'you', undefined, NEAR), over: long('bill', 'cover') }],
      sit: [you(0), { ...he(0, small ? 'door' : 'you', 'you', undefined, NEAR), over: long('bill', 'sit') }],
      // A step nearer, his nose in the air, and off.
      sniffs: [you(0), { ...he(0, small ? 'door' : 'you', 'you', undefined, .95), over: 22 }, he(26, 'far', 'far')],
      caught: [caught],
    }, takes: {
      comes: [shot('both', both, { to: nearer(both, .25), ticks: long('bill', 'comes') + long('bill', 'pick') })],
      cover: [shot('low', low, { to: nearer(low, .12), ticks: long('bill', 'cover') })],
      // Not before he is near enough for it.
      ...(cut ? { sit: [shot('side', side, { at: 50, to: nearer(side, .15), ticks: long('bill', 'sit') })] } : {}),
      sniffs: [shot('side', side, { to: nearer(side, .15), ticks: long('bill', 'sniffs') })],
    } };
  },
  slipper(room, _at, closed) {
    const shut = [...closed], inside = freeNear(doorSide(room).inside, shut), { x, z, w, d } = furniture.find((f) => f.id === 'kitchenTable')!.box;
    const spot = (px: number, pz: number) => reachableNear({ x: px, z: pz }, inside);
    // Along the counter: the far end, before it, the middle, the corner by the fridge; the bay west of the table.
    const south = z + d + .28, marks = { door: inside, hall: along(freeNear({ x: doorSide(room).hall.x, z: doorSide(room).hall.z }, shut), landmarks.patrol.hall, .3), end: spot(x + w * .6, south), duck: spot(x + w * .25, south), middle: spot(x - .1, south), corner: spot(x - 1.05, south), bay: spot(x - 1.2, z - .1), nearer: spot(x - 1.35, z + .3), shoe: spot(pair().stands.x, pair().stands.z), feint: spot(x + w + .1, south), back: spot(x - 1.5, south), sill: freeNear({ x: 7.75, z: 6.25 }, shut), turn: freeNear({ x: 7.75, z: 6.9 }, shut), flees: freeNear({ x: 7.75, z: 8.5 }, shut) };
    // Where his throw takes him: a long step, to his left (TOSSES in shared/act1/slipper.ts).
    const stepped = (at: Point, to: Point): Point => { const l = from(at, to), fx = (to.x - at.x) / l, fz = (to.z - at.z) / l; return { x: at.x + fx * TOSSES.on + fz * TOSSES.left, z: at.z + fz * TOSSES.on - fx * TOSSES.left }; };
    const { door, end, duck, middle, corner, bay, sill, turn, flees, back } = marks, all = { room, closed };
    // From behind them, down the way out: their face, the way left and the way right, and he at the end of it with the slipper.
    const both = find({ ...all, who: [end, door], y: 1.5, of: end, near: 1, far: 1.8, wish: { x: end.x + 1.2, z: end.z + .1 }, way: [end], apart: [end, door], see: [dot(end, HEAD, 2), dot(door, HEAD, 2), dot(corner, 1), dot(pair().lies, .05, 2)] });
    // Over the table: the two of them from the side, his arm between them.
    const stop = find({ ...all, who: [middle, corner], y: 1.5, of: between(middle, corner, .5), near: 1, far: 1.5, wish: { x: middle.x - .35, z: z - .15 }, way: [middle, corner], not: both, apart: [middle, corner], see: [dot(middle, CHEST, 2), dot(middle, HEAD, 2), dot(duck, HEAD, 2), dot(corner, HEAD, 2), dot(corner, CHEST, 2)] });
    // Over the table, from half behind them: their face, his throw, and the slipper all the way.
    const low = find({ ...all, who: [duck, back], y: 1.25, of: duck, near: 1, far: 1.6, wish: { x: duck.x + .7, z: duck.z - 1.25 }, way: [duck, back], apart: [duck, back], see: [dot(duck, .6, 2), dot(duck, 1.6), dot(back, HEAD, 3), dot(back, CHEST, 2)] });
    // From the door: they come, he looks for them behind the table.
    const run = find({ ...all, who: [middle, bay], y: 1.45, of: between(middle, door, .4), near: 1.2, far: 2.2, wish: { x: door.x + .1, z: door.z + .45 }, way: [middle, corner], apart: [middle, bay], see: [dot(middle, CHEST, 2), dot(bay, HEAD, 2), dot(corner, 1)] });
    // In the hall, from its far end: they run at the camera, and as they go down he is behind them in the kitchen's door.
    const passes = between(turn, flees, .7);
    // (He may be hidden behind them until they duck.)
    const flight = find({ room: 'hall', closed, who: [], y: 1.4, of: passes, near: 1.4, far: 2.2, wish: { x: 8.2, z: 9.95 }, way: [turn, flees, sill], apart: [passes, sill], see: [dot(passes, .6, 2), dot(passes, 1.6, 2), dot(flees, 1.8, 3), dot(sill, HEAD, 3), dot(sill, CHEST, 2)] });
    const hops = long('slipper', 'aims') + long('slipper', 'pick');
    return { room, marks: { ...marks, threw: stepped(back, duck), thrown: stepped(sill, flees) }, start: { sebi: 'hall', you: 'end' }, faces: 'away', sights: { out: { x: flees.x + .15, z: flees.z + 3 }, away: { x: end.x + 2, z: end.z }, aside: { x: end.x - .6, z: end.z - 1 } }, parts: {
      // He takes it up inside the door, then nearer and nearer. They hear it first, then they look.
      aims: [you(0, undefined, 'away'), { ...he(0, 'shoe'), over: BENDS }],
      pick: [you(4, undefined, 'aside'), { ...he(UP - long('slipper', 'aims'), 'corner'), over: hops - UP + 8 }],
      // Right at him; his arm goes up, and back they go.
      cut: [you(5, 'middle', 'sebi', RUN), he(0, 'corner', 'you', RUN), { ...you(0, 'duck', 'sebi', 1.6), on: 0, back: true }, { ...he(41, 'back'), back: true }],
      low: [{ ...you(0, 'duck', 'sebi', 1.6), back: true }, { ...he(0, 'back'), back: true }],
      // He has to do without it.
      over: [{ ...he(LANDED - long('slipper', 'low'), 'threw'), back: true, over: 6 }, he(20, 'hall', 'hall')],
      // He falls for it and runs into the bay; behind his back they run, stop short as he turns, and run again.
      round: [you(0, 'feint', 'sebi', RUN), he(0, 'bay', 'feint', RUN), { ...you(0, 'middle', 'sebi', RUN), on: 0 }, { ...he(12, 'nearer', 'you'), over: 24, on: 0 }, { ...you(0, 'corner', 'door', RUN), on: 1 }],
      // Out into the hall, he after them as far as the door.
      door: [{ ...you(0, 'flees', 'out'), over: 40 }, he(13, 'sill', 'you', RUN)],
      thud: [{ ...he(LANDED + 2 - long('slipper', 'door'), 'thrown'), back: true, over: 6 }, he(20, 'shoe', 'shoe')],
      caught: [caught],
    }, takes: {
      aims: [shot('both', both, { to: nearer(both, .2), ticks: hops })],
      cut: [shot('stop', stop)],
      low: [shot('low', low)],
      round: [shot('run', run)],
      door: [shot('flight', flight, { at: 6, room: 'hall' })],
    } };
  },
  // One picture from over the tub for all of it: their face before the camera, and he behind them in the frosted glass, coming, banging,
  // singing along, and at the end in the open door.
  bath(room, _at, closed) {
    const shut = [...closed], { hall, inside } = doorSide(room), tub = furniture.find((f) => f.kind === 'tub' && pieceRoom(f.box) === room)!.box, wc = furniture.find((f) => f.kind === 'toilet' && pieceRoom(f.box) === room)!;
    const before = freeNear({ x: hall.x, z: hall.z }, shut), far = along(before, landmarks.patrol.hall, 1.8), sit = reachableNear(approach(wc.box, room), inside);
    // At the tub's open end, where no curtain hangs.
    const water = { x: tub.x + tub.w * .16, z: tub.z + tub.d / 2 }, theirs = reachableNear({ x: water.x, z: tub.z + tub.d + .36 }, inside);
    // Up from the water they step back from it: room for a singer's arms, and for an elbow beside the towel rail.
    const back = reachableNear({ x: theirs.x + .26, z: theirs.z + .42 }, inside);
    const leaf = between(inside, before, .5), sill = between(before, inside, .56), brink = between(before, inside, .2), bowl = { x: wc.box.x + wc.box.w / 2, z: wc.box.z + wc.box.d / 2 }, all = { room, closed };
    const both = find({ ...all, who: [back], y: 1.5, of: back, near: 1.35, far: 1.7, face: water, hangs: .48, way: [theirs], apart: [back, leaf], see: [dot(back, HEAD, 3), dot(back, 1.95), dot(leaf, HEAD, 3), dot(leaf, 1.1, 2), dot({ x: leaf.x + .5, z: leaf.z }, HEAD, 3), dot(theirs, 1.1)] });
    // At the toilet: the hand on the button (with room under it), the door beside it.
    const pull = find({ ...all, who: [sit], y: 1.4, of: sit, near: 1, far: 1.8, face: bowl, way: [sit], apart: [sit, leaf], see: [dot(BUTTON, .55, 3), dot(sit, HEAD, 2), dot(leaf, 1.05)] });
// On the last miss from there: him in the open door, them beside the bowl.
    const opens = find({ room, closed: closed.filter((id) => id !== room), who: [sit, sill], y: 1.5, of: sit, near: .7, far: 1.9, wish: { x: sit.x + .8, z: sit.z + .1 }, way: [sit, sill], apart: [sit, sill], see: [dot(sit, HEAD, 2), dot(sill, HEAD, 3), dot(sill, CHEST, 2)] });
    return { room, opens: { part: 'caught', at: OPENS, door: room }, marks: { you: theirs, back, brink, start: { x: back.x - .24, z: back.z - .22 }, wc: sit, outside: along(before, landmarks.patrol.hall, .14), hall: far, sill, at: { x: theirs.x + .6, z: theirs.z + .46 } }, sights: { front: { x: back.x + .7, z: back.z - 1.3 }, leaf, bowl, water, beside: { x: back.x + 1, z: back.z + .3 } }, start: { sebi: 'hall', you: 'you' }, parts: {
      // Bent over the water; the first knock brings them up.
      handle: [you(0, undefined, 'water'), { ...he(0, 'outside', 'leaf'), over: 28 }],
      pick: [{ ...you(15, 'back', 'front'), over: 13, back: true, turn: 2.2 }],
      song: [{ ...you(0, 'back', 'front'), over: 13, back: true, turn: 2.2 }],
      flush: [you(0, 'wc', 'bowl')],
      goes: [he(4, 'hall', 'hall', .8)],
      // They freeze, and only then look round.
      caught: [{ ...you(OPENS + 1, 'start', 'beside'), over: 7, back: true, turn: 3 }, he(OPENS + 2, 'sill', 'you'), he(STORM, 'at', 'you', RUN)],
      // (They stand near the door: he waits behind it, so that there is a way to storm.)
      'caught:flush': [{ ...you(OPENS + 2, undefined, 'leaf'), turn: 3.5 }, he(OPENS + 2, 'brink', 'you'), { who: 'sebi', at: STORM, to: 'you', short: .65, pace: RUN, look: 'you' }],
    }, takes: {
      // One slow way nearer, through the song.
      handle: [shot('both', both, { to: nearer(both, .14), ticks: long('bath', 'handle') + long('bath', 'pick') + long('bath', 'song') })],
      flush: [shot('pull', pull)],
      'caught:flush': [shot('opens', opens)],
      'goes:flush': [shot('pull', pull)],
    } };
  },
};

/** What he says, at which tick of a part: lines he has recorded. */
const LINES: Record<Act1Chase, Record<string, { at: number; ids: readonly string[] }>> = {
  bill: { comes: { at: 6, ids: ['R3', 'P1', 'L06'] }, sniffs: { at: 4, ids: ['R5', 'P1'] } },
  slipper: { aims: { at: 2, ids: ['C1', 'C5', 'N6'] }, over: { at: 6, ids: ['U2', 'C4'] }, thud: { at: 6, ids: ['U2', 'C2'] } },
  bath: { handle: { at: 14, ids: ['W01', 'D3'] }, goes: { at: 6, ids: ['D2'] }, caught: { at: OPENS + 3, ids: ['C6', 'C1'] } },
};
/** In a bathroom where no water runs: nothing about water, nor what he says before a hunt or after one. */
const DRY: (typeof LINES)[Act1Chase] = { handle: { at: 14, ids: ['B2'] }, goes: { at: 6, ids: ['D1'] }, caught: { at: OPENS + 3, ids: ['C6', 'C1'] } };
/** `dry`: no tap runs where they are. */
export function linesAt(it: Pick<ChaseView, 'id' | 'part' | 'at' | 'waits'>, now: number, dry = false) {
  const say = it.waits ? undefined : (dry && it.id === 'bath' ? DRY : LINES[it.id as Act1Chase])?.[it.part];
  return say && now - it.at === say.at ? say.ids : undefined;
}
