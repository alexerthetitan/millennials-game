// M-130: the three chases of act 1: when each begins, once a round (the bill in act 1, the other two in act 2 as well), and where the two of them are in it. What is said and chosen:
// shared/chases-act1.ts. The Room asks `next` every tick and plays what it gets.
import type { ChaseView, Frame, Part } from '../shared/chases.ts';
import { foldedAt, radiatorAt } from '../shared/act1/blanket.ts';
import { CRIES, leaves, LETS_GO, SEAT, seatAt, STARES, TURNS } from '../shared/act1/bill.ts';
import { ENTERS, FINDS, HIDES, INSIDE, LEAVES, LIGHT, OPENS, PULLS, SHUTS, STORM, SWITCH, TAP } from '../shared/act1/bath.ts';
import { BENDS, GRASP, off, pair, spots, SWAT, UP } from '../shared/act1/slipper.ts';
import { ACT1, ACT1_CHASES, RESTING, type Act1Chase } from '../shared/chases-act1.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { furniture, heaters, landmarks, roomAt, rooms, taps, type Point, type RoomId } from '../shared/level/apartment.ts';
import { blocked, freeNear, pieceRoom } from '../shared/level/motion.ts';
import { doorSide, radiatorStand, reachableNear, route } from './navigation.ts';
import { PACE, type Cue, type Stage, type Take } from './staging.ts';
import { find, leftward, nearer, sees, type Dot } from './takes.ts';

/** Water runs in `room`. */
export const wet = (room: RoomId, water: readonly string[]) => taps.some((t) => water.includes(t.id) && pieceRoom(t.box) === room);
/** Where they stand: by the tub or the shower. (The washing machine has a chase of its own in act 2.) */
/** Baia 2 has a light of its own by the hall and one place for a camera: its scene stays in the other one. */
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
  /** `rests`: those that never begin (a test may want them all). */
  readonly done: Set<Act1Chase>;
  constructor(rests: readonly Act1Chase[] = RESTING) { this.done = new Set(rests); }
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
/** Not only at the corners of the way: so far along it. */
function onWay(a: Point, b: Point, d: number): Point {
  let at = a;
  for (const next of route(a, b)) { const far = from(at, next); if (far >= d) return between(at, next, d / (far || 1)); d -= far; at = next; }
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
/** Ticks after the throw's mark at which the picture is back on them: it lies (the bodies are drawn a little late), and the next ring has not begun. */
const BACK = 18, AWAY = LETS_GO - 3;
/** Ticks into `over` at which he turns to go: from there on the picture is on them, not on his back. */
const LEFT = 14;
/** How near he comes with the bill. */
const NEAR = 1.25, /** Not nearer to their back than about this with the bill: an arm's length for the paper. */ STOPS = 1;
/** The kitchen's radiator is behind the table: nobody gets a blanket over it. Baia 2 has no floor for two and a camera, Baia's is a ladder to the ceiling nobody sits on (and it has a chase of its own), in the hall no camera sees the radiator and him. */
const REACHED = new Set<RoomId>(heaters.filter((h) => !('reach' in h) && h.room !== 'bath2' && h.room !== 'bath' && h.room !== 'hall').map((h) => h.room));
/** The lamps are on where it is played, whatever he turned off on his rounds: behind the cut to its picture. */
const lit = (part: string, ...ids: RoomId[]) => ids.map((id) => ({ part, at: 0, what: 'light' as const, id, on: true }));
const RUN = PACE.run, /** As fast as he goes off with the bill: a walk, never a run. */ BRISK = 1.75;
const caught: Cue = { who: 'sebi', at: 0, to: 'you', short: .8, pace: RUN, look: 'you' };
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
    const seat = freeNear(seatAt(hot, SEAT.feet), shut), far = from(theirs, hot), over = far <= SEAT.throws && far > SEAT.throws - .1 ? theirs : freeNear(seatAt(hot, SEAT.throws), shut), door = small ? outside : inside, near = small ? outside : along(theirs, start, NEAR);
    const until = long('bill', 'comes') + long('bill', 'pick') + long('bill', 'cover');
    const all = { room, closed, of: theirs, way: [theirs, near, door] };
    // Their face over the radiator, and he behind them: both of them, the blanket and the radiator in one picture.
    const both = find({ ...all, who: [theirs, door], y: 1.5, near: 1.15, far: 2.4, face: hot, apart: [theirs, door], see: [dot(theirs, HEAD, 2), dot(hot, .6), dot(folded, .15, 2), dot(door, HEAD), dot(near, HEAD)] });
    // He begins as far off as he can be seen.
    const begins = [1.2, .8, .4].map((d) => freeNear(along(outside, landmarks.patrol.hall, d), shut)).find((p) => sees(both, dot(p, HEAD), { ...all, who: [theirs] })) ?? outside;
    // Where he is when the blanket goes over it.
    const mid = along(near, begins, length(near, begins) * long('bill', 'cover') / until);
    // Low, along the wall: the hands on the blanket, and his legs that come nearer.
    const low = find({ ...all, who: [theirs, near], y: .85, near: 1.2, far: 2, face: hot, not: both, apart: [theirs, near], see: [dot(hot, .5, 2), dot(theirs, HEAD, 2), dot(over, HEAD), dot(folded, .3), dot(near, HEAD), dot(mid, HEAD, 2)] });
    // While the blanket falls: he, reading, with the bill. (Folded cloth that opens over a window sill cannot be shown without going through it.)
    const left = long('bill', 'cover') - (ACT1_CHASES.bill.parts.cover as Extract<Part, { do: 'press' }>).marks[0][0] - AWAY, chosen = long('bill', 'comes') + long('bill', 'pick') / 2;
    const falls = onWay(near, begins, length(near, begins) * (1 - chosen / until) * left / long('bill', 'cover'));
    const reads = find({ ...all, who: [falls], y: 1.5, of: falls, near: 1.3, far: 2, face: theirs, see: [dot(falls, HEAD, 3), dot(falls, CHEST, 2)] });
    // From the side: nose to nose, and what they sit on, or have covered, under them.
    const side = find({ ...all, who: [theirs, near], y: 1.1, of: between(seat, near, .4), near: 1.3, far: 1.9, apart: [seat, near], not: both, see: [dot(seat, 1.5, 2), dot(near, HEAD + .1, 2), dot(hot, .3, 2), dot(seat, .3)] });
    // Their face alone, as he goes: beside his way out.
    const face = { x: seat.x + Math.sin(hot.yaw) * .1, z: seat.z + Math.cos(hot.yaw) * .1 }, holds = find({ ...all, who: [face], y: 1.2, of: face, near: .8, far: 1.15, face: { x: seat.x + Math.sin(hot.yaw), z: seat.z + Math.cos(hot.yaw) }, way: [near, along(near, begins, .7)], see: [dot(face, 1.86, 3), dot(face, 1.2, 2)] });
    // And up they go, nobody else there: further back on the same side, a hat and all, their hands behind them.
    const cry = find({ ...all, who: [seat], y: 1.3, of: seat, near: 1.6, far: 2.2, face: holds, see: [dot(seat, 1.98, 3), dot(seatAt(hot, SEAT.feet + .3), 1.9, 2), dot(seat, .75, 3)] });
    // Too much the same: no cut for it when they sit down.
    const turned = Math.abs(Math.atan2(both.x - theirs.x, both.z - theirs.z) - Math.atan2(side.x - theirs.x, side.z - theirs.z)), cut = Math.min(turned, 2 * Math.PI - turned) > .6;
    // Out of the room before whoever sat on it cries out: from the far end of a big one a little quicker.
    const brisk = Math.min(BRISK, Math.max(PACE.walk, (length(near, inside) + .5) / ((CRIES - 4) / HZ)));
    return { room, turns: lit('comes', room), marks: { you: theirs, seat, over, door: freeNear(door, shut), far: begins }, sights: { hot, pile: folded, away: seatAt(hot, 3) }, start: { sebi: 'far', you: 'you' }, parts: {
      comes: [you(0, undefined, 'hot'), { ...he(0, small ? 'door' : 'you', 'you', undefined, NEAR), over: until }],
      pick: [you(6)],
      // To the blanket on the floor, and round with it. (Room to bend over it: a step back, if they stood close to its warmth.)
      cover: [you(0, undefined, 'pile'), { ...you(TURNS, 'over', 'hot'), ...(far < SEAT.throws ? { back: true as const } : {}) }, { ...he(0, small ? 'door' : 'you', 'you', undefined, NEAR), over: long('bill', 'cover'), least: STOPS }],
      sit: [{ ...you(0, 'seat', 'away'), back: true }, { ...he(0, small ? 'door' : 'you', 'you', undefined, NEAR), over: long('bill', 'sit'), least: STOPS }],
      // A step nearer, his nose in the air, and off.
      sniffs: [you(0), { ...he(0, small ? 'door' : 'you', 'you', undefined, 1.25), over: 22, least: STOPS }, { ...he(leaves({ closer: 0 }), 'far', 'far', brisk), late: STARES }],
      caught: [caught],
    }, takes: {
      comes: [shot('both', both, { to: nearer(both, .25), ticks: long('bill', 'comes') + long('bill', 'pick') })],
      // Off them just before it leaves their hands, and back before the second ring begins.
      cover: [shot('low', low, { to: nearer(low, .12), ticks: long('bill', 'cover') }), shot('reads', reads, { ring: 0, at: AWAY, on: 'sebi', ticks: BACK - AWAY }), shot('low', low, { ring: 0, at: BACK, to: nearer(low, .12), ticks: long('bill', 'cover') })],
      // Not before he is near enough for it.
      ...(cut ? { sit: [shot('side', side, { at: 50, to: nearer(side, .15), ticks: long('bill', 'sit') })] } : {}),
      sniffs: [shot('side', side, { to: nearer(side, .15), ticks: long('bill', 'sniffs') })],
      // He is on his way out: how red they are. And back for the leap.
      'sniffs:sit': [shot('side', side, { to: nearer(side, .15), ticks: long('bill', 'sniffs') }), shot('holds', holds, { at: leaves({ closer: 0 }) + 14, late: STARES, to: nearer(holds, .1), ticks: CRIES - 16 }), shot('leap', cry, { at: leaves({ closer: 0 }) + CRIES - 3, late: STARES })],
    } };
  },
  slipper(room, _at, closed) {
    const shut = [...closed], inside = freeNear(doorSide(room).inside, shut), { x, z, w, d } = furniture.find((f) => f.id === 'kitchenTable')!.box;
    const spot = (px: number, pz: number) => reachableNear({ x: px, z: pz }, inside);
    // The filmed bodies go their own ways (shared/act1/slipper.ts): their server's places begin and end where those do.
    const at = spots(), stands = (p: Point) => spot(p.x, p.z), south = z + d + .28;
    const marks = { door: inside, hall: along(freeNear({ x: doorSide(room).hall.x, z: doorSide(room).hall.z }, shut), landmarks.patrol.hall, .3), end: spot(x + w * .6, south), shoe: stands(pair().stands),
      /** (With the slippers up again: out of the doorway first, clear of the open leaf on his left, then on.) */ steps: spot(x - 1.85, south - .12), waits: spot(x - 1.6, south - .2),
      // LEFT: where they run into him, where his step begins and takes him, how far they jump back, where he throws from and is then.
      meets: stands(at.meets), comes: stands(off(at.swat, .17, .4)), struck: stands(off(at.swat, .35, 1.05)), duck: stands(at.corner), hurls: stands(at.hurl), threw: stands(off(at.hurl, .3, 1)),
      // RIGHT: he before them, in the bay beside the table, and where his arm has taken him; they at the far end, and past him.
      front: spot(x - 1.05, south - .25), feint: stands(at.fake), bay: stands(off(at.late, .17, .4)), nearer: stands(off(at.late, .35, 1.05)), slips: spot(x - 1.9, south), past: spot(x - 1.4, south - .1),
      /** (Beside their way, to be seen past them.) */ sill: freeNear(off(at.hall, .2, .2), shut), thrown: freeNear(off(at.hall, .25, 1), shut), /** (An arm's swing from the shoe cabinets on their right.) */ turn: freeNear({ x: 7.97, z: 6.9 }, shut), flees: freeNear({ x: 7.97, z: 8.7 }, shut), on: freeNear({ x: 7.97, z: 9.7 }, shut), gone: freeNear({ x: 7.97, z: 10 }, shut) };
    const { door, end, duck, meets, comes, bay, sill, turn, flees, hurls } = marks, middle = meets, corner = comes, back = hurls, all = { room, closed };
    // From behind them, down the way out: their face, the way left and the way right, and he at the end of it with the slipper.
    const both = find({ ...all, who: [end, door], y: 1.5, of: end, near: 1, far: 1.8, wish: { x: end.x + 1.2, z: end.z + .1 }, way: [end], apart: [end, door], see: [dot(end, HEAD, 2), dot(door, HEAD, 2), dot(corner, 1), dot(pair().lies, .05, 2)] });
    // (So low that the lamp over the table is clear of their heads.)
    // Over the table: the two of them from the side, his step, his arm between them, and how far they jump.
    const stop = find({ ...all, who: [comes, middle], y: 1.2, of: between(comes, middle, .6), near: 1.1, far: 1.6, wish: { x: x + .02, z: z - .42 }, face: { x: x + .02, z: z - .42 }, way: [middle, comes, duck], apart: [comes, middle], see: [dot(comes, HEAD, 2), dot(comes, CHEST, 2), dot(middle, HEAD, 2), dot(middle, CHEST, 2), dot(duck, HEAD, 2)] });
    // Over the table, from half behind them: their face, his throw, and the slipper all the way.
    const low = find({ ...all, who: [duck, back], y: 1.25, of: duck, near: 1, far: 1.6, wish: { x: duck.x + .7, z: duck.z - 1.25 }, way: [duck, back], apart: [duck, back], see: [dot(duck, .6, 2), dot(duck, 1.72, 2), dot(back, HEAD, 3), dot(back, CHEST, 2)] });
    // As he turns to go: their face.
    const alone = find({ ...all, who: [duck], y: 1.3, of: duck, near: 1.1, far: 1.7, face: back, way: [duck, marks.threw, back, door], not: low, see: [dot(duck, HEAD, 3), dot(duck, CHEST, 2)] });
    // Over the table, from behind them: they lean over to one side, his face as he falls for it, and off they go past him.
    const run = find({ ...all, who: [marks.feint, bay], y: 1.2, of: marks.feint, near: 1.1, far: 1.7, wish: { x: x + w - .02, z: z - .28 }, way: [marks.feint, middle], apart: [marks.feint, bay], see: [dot(marks.feint, HEAD, 2), dot(bay, HEAD, 3), dot(bay, .9), dot(marks.nearer, CHEST, 2), dot(marks.slips, HEAD, 2)] });
    // In the hall, from its far end: they run at the camera, and as they go down he is behind them in the kitchen's door.
    const passes = between(turn, flees, .7);
    // (He may be hidden behind them until they duck.)
    const flight = find({ room: 'hall', closed, who: [], y: 1.1, of: passes, near: 1.4, far: 2.2, wish: { x: 8.2, z: 9.95 }, way: [turn, flees, sill], apart: [passes, sill], see: [dot(passes, .6, 2), dot(passes, 1.6, 2), dot(flees, 1.8, 3), dot(flees, .5, 2), dot(sill, HEAD, 3), dot(sill, CHEST, 2)] });
    // What is left of him: in the door, without it.
    const fist = find({ room: 'hall', closed, who: [marks.thrown], y: 1.45, of: marks.thrown, near: 1.6, far: 2.2, wish: { x: marks.thrown.x + .2, z: marks.thrown.z + 2 }, way: [marks.thrown], see: [dot(marks.thrown, .8, 2), dot(marks.thrown, HEAD, 3), dot(marks.thrown, CHEST, 2)] });
    const hops = long('slipper', 'aims') + long('slipper', 'pick');
    return { room, turns: lit('aims', room, 'hall'), marks, start: { sebi: 'hall', you: 'end' }, faces: 'away', sights: { out: { x: flees.x + .15, z: flees.z + 3 }, away: { x: end.x + 2, z: end.z }, aside: { x: end.x - .6, z: end.z - 1 } }, parts: {
      // He takes it up inside the door, then nearer and nearer. They hear it first, then they look.
      aims: [you(0, undefined, 'away'), { ...he(0, 'shoe'), over: BENDS }],
      pick: [you(4, undefined, 'aside'), { ...he(UP - long('slipper', 'aims'), 'steps'), over: 12 }, { ...he(UP - long('slipper', 'aims') + 12, 'waits'), over: hops - UP - 4 }],
      // They run right at him; he comes with his arm up, and back they go. It carries him on, and he backs off to throw it.
      cut: [you(8, 'meets', 'sebi', RUN), { ...he(0, 'comes'), over: 20 }, { ...you(0, 'duck', 'sebi', 2.4), on: 0, if: 'hit', back: true }, { ...he(SWAT - 6, 'struck'), ring: 0, over: 12 }, { ...you(SWAT, 'duck', 'sebi', 2.4), ring: 0, if: 'miss', back: true }, { ...he(SWAT + 19, 'hurls'), ring: 0, back: true, over: 12 }],
      low: [{ ...you(0, 'duck', 'sebi', 2.4), back: true }, { ...he(0, 'hurls'), back: true }, { ...he(14, 'threw'), over: 20 }],
      // He has to do without it.
      over: [he(LEFT, 'hall', 'hall')],
      // They start round the table's far end, he falls for it and runs into the bay; behind his back they are off along the worktop.
      round: [you(0, 'feint', 'sebi', RUN), { ...he(0, 'front'), over: 14 }, { ...he(3, 'bay', 'feint', RUN), on: 0 }, { ...you(0, 'slips', 'door', RUN), on: 1 }, { ...he(GRASP - 4, 'nearer', 'you'), ring: 1, over: 12 }],
      // Out into the hall, he after them as far as the door. (Round the open leaf's edge, not through it.)
      door: [{ ...you(0, 'flees', 'out'), over: 32 }, { ...you(32, 'on', 'out'), over: 16 }, he(5, 'past', 'you', RUN), he(9, 'sill', 'you', RUN), { ...he(24, 'thrown', 'you'), over: 14 }],
      // And on, without looking back.
      thud: [you(0, 'gone', 'out', RUN), he(26, 'shoe', 'shoe')],
      // (So near already: his fist first, then he.)
      caught: [{ who: 'sebi', at: 2, to: 'you', over: 9, short: 1, look: 'you' }],
    }, takes: {
      aims: [shot('both', both, { to: nearer(both, .2), ticks: hops })],
      cut: [shot('stop', stop)],
      low: [shot('low', low)],
      over: [shot('low', low), shot('alone', alone, { at: LEFT, to: nearer(alone, .12), ticks: long('slipper', 'over') - LEFT })],
      round: [shot('run', run)],
      door: [shot('flight', flight, { room: 'hall' })],
      // (They have run out of the picture, past the camera.)
      thud: [shot('fist', fist, { room: 'hall' })],
    } };
  },
  // One picture from over the tub for all of it: their face before the camera, and he behind them in the frosted glass, coming, banging,
  // singing along, and at the end in the open door.
  bath(room, _at, closed) {
    const shut = [...closed], { hall, inside } = doorSide(room), tub = furniture.find((f) => f.kind === 'tub' && pieceRoom(f.box) === room)!, lamp = rooms.find((r) => r.id === room)!.switch;
    const before = freeNear({ x: hall.x, z: hall.z }, shut), far = along(before, landmarks.patrol.hall, 1.8), leaf = between(inside, before, .5);
    // At the tub's open end, where no curtain hangs.
    const water = { x: tub.box.x + tub.box.w * .16, z: tub.box.z + tub.box.d / 2 }, theirs = reachableNear({ x: water.x, z: tub.box.z + tub.box.d + .36 }, inside);
    // Up from the water they step back from it: room for a singer's arms, and for an elbow beside the towel rail.
    const back = reachableNear({ x: theirs.x + .26, z: theirs.z + .42 }, inside), plate = reachableNear({ x: lamp.x - .06, z: lamp.z - .42 }, inside);
    const sill = between(before, inside, .56), outside = along(before, landmarks.patrol.hall, .14), aside = freeNear({ x: outside.x - .2, z: outside.z + .03 }, shut), all = { room, closed };
    const both = find({ ...all, who: [back], y: 1.5, of: back, near: 1.35, far: 1.7, face: water, hangs: .48, way: [theirs], apart: [back, leaf], see: [dot(back, HEAD, 3), dot(back, 1.95), dot(leaf, HEAD, 3), dot(leaf, 1.1, 2), dot({ x: leaf.x + .5, z: leaf.z }, HEAD, 3), dot(theirs, 1.1)] });
    // Their hand on the switch, beside the door.
    const click = find({ ...all, who: [plate], y: 1.45, of: plate, near: 1, far: 1.7, wish: { x: plate.x + 1.05, z: plate.z - .55 }, way: [plate, back], see: [dot(lamp, SWITCH, 3), dot(lamp, SWITCH - .3, 3), dot(plate, HEAD, 3), dot(leaf, 1.2, 2)] });
    // The tub first: the hot water, and their hand in it.
    const tap = { x: tub.box.x + .11, z: tub.box.z + .34 }, bends = { x: theirs.x, z: theirs.z - .3 };
    const run = find({ ...all, who: [theirs], y: 1.35, of: tap, near: 1.6, far: 2.1, hangs: .48, wish: { x: theirs.x + .95, z: theirs.z + .5 }, way: [theirs], apart: [tap, bends], see: [dot(tap, .7, 3), dot(tap, .3, 2), dot(tap, 1.2), dot(bends, 1.35, 3)] });
    // From the hall: his face at the door from the side; and from low, his feet and the light under it.
    const out = { room: 'hall' as const, closed }, nose = between(outside, leaf, .35), slit = { x: leaf.x - .12, z: leaf.z + .16 };
    const front = find({ ...out, who: [outside], y: 1.68, of: outside, near: 1.15, far: 1.6, wish: { x: outside.x - 1.25, z: outside.z + .25 }, not: { x: outside.x + 1, z: outside.z }, see: [dot(outside, HEAD, 3), dot(outside, 2), dot(nose, HEAD, 3), dot(outside, 1.2, 2), dot(leaf, 1.5, 2)] });
    // He sings to the hall, not to the door.
    const sings = { x: outside.x, z: outside.z + .24 }, choir = find({ ...out, who: [sings], y: 1.45, of: sings, near: 1.3, far: 1.9, face: { x: sings.x + .5, z: sings.z + 1.5 }, way: [sings, along(outside, landmarks.patrol.hall, 1)], see: [dot(sings, HEAD, 3), dot(sings, 1.05, 3), dot(sings, 1.95), dot({ x: leaf.x, z: leaf.z + .1 }, 1.4)] });
    const feet = find({ ...out, who: [], y: .4, of: slit, near: .9, far: 1.5, wish: { x: outside.x - .9, z: outside.z + .1 }, see: [dot({ x: leaf.x - .4, z: slit.z }, .02, 3), dot({ x: leaf.x + .2, z: slit.z }, .02, 3), dot(outside, .05, 3), dot(outside, .5)] });
    // Behind the door: the leaf from its edge, they on one side of it, he on the other in the light from the hall; and their face.
    const hide = { x: 5.19, z: 3.2 }, mid = { x: 5.95, z: 3.1 }, pulls = { x: 5.95, z: 2.42 };
    const cut = find({ ...all, who: [hide], y: 1.5, of: { x: 5.55, z: 3 }, near: 1.1, far: 1.75, hangs: .48, wish: { x: 5.5, z: 1.5 }, way: [plate], apart: [hide, mid], see: [dot(hide, HEAD, 3), dot(hide, 1.1, 2), dot(mid, HEAD, 3), dot(mid, 1.1), dot(leaf, HEAD, 2)] });
    // (Beside the button, which would lie on the hand over their mouth.)
    const breath = leftward(find({ ...all, who: [hide], y: 1.6, of: hide, near: .6, far: 1, hangs: .48, wish: { x: 5.32, z: 2.45 }, way: [hide], see: [dot(hide, HEAD, 3), dot(hide, HEAD + .14, 2), dot(hide, 1.35, 2)] }), .18);
    const close = nearer(both, .14), here = { x: back.x - .24, z: back.z - .22 };
    return { room, opens: { part: 'caught', at: OPENS, door: room }, finds: room, turns: [
      ...lit('handle', room, 'hall'), { part: 'handle', at: 0, what: 'water', id: tub.id, on: true },
      { part: 'dark', at: TAP, what: 'water', id: tub.id, on: false }, { part: 'dark', at: LIGHT, what: 'light', id: room, on: false }, { part: 'dark', at: ENTERS, what: 'door', id: room, on: true }, { part: 'dark', at: SHUTS + 9, what: 'door', id: room, on: false },
      // (The hall's light falls in at the open door; the switch he finds after the film: server/room.ts.)
      { part: 'goes', at: 50, what: 'water', id: tub.id, on: false }, { part: 'caught', at: STORM, what: 'water', id: tub.id, on: false },
    ], marks: { you: theirs, back, plate, hide, mid, pulls, start: here, outside, aside, hall: far, sill, at: { x: theirs.x + .6, z: theirs.z + .46 } }, sights: { gap: { x: hide.x + .35, z: hide.z - 1 }, tub: { x: mid.x - .1, z: mid.z - 1.6 }, edge: { x: 5.55, z: 2.85 }, front: { x: back.x + .7, z: back.z - 1.3 }, leaf, water, lamp, beside: { x: back.x + 1, z: back.z + .3 } }, start: { sebi: 'hall', you: 'you' }, faces: 'water', parts: {
      // Bent over the water; his fists bring them up.
      handle: [you(0, undefined, 'water'), { ...he(0, 'outside', 'leaf'), over: 28 }],
      pick: [{ ...you(8, 'back', 'front'), over: 13, back: true, turn: 2.2 }],
      song: [{ ...you(0, 'back', 'front'), over: 13, back: true, turn: 2.2 }],
      // The water off, over to the switch, and back on their toes; he goes up and down before the door.
      dark: [{ ...you(0, 'you', 'water'), over: 7 }, { ...you(TAP + 3, 'plate', 'lamp'), over: LIGHT - TAP - 15 }, { ...you(HIDES, 'hide', 'gap'), over: 11, back: true, turn: 3 }, { ...he(ENTERS + 8, 'mid', 'tub'), over: INSIDE - ENTERS - 8 }, { ...he(LEAVES, 'outside', 'hall'), over: SHUTS - LEAVES }],
      found: [he(0, 'pulls', 'edge', 1.2), { who: 'sebi', at: FINDS, to: 'you', pace: RUN, short: 1.05, least: 1, look: 'you' }],
      goes: [he(4, 'hall', 'hall', .8)],
      // They freeze, and only then look round.
      caught: [{ ...you(OPENS + 1, 'start', 'beside'), over: 7, back: true, turn: 3 }, he(OPENS + 2, 'sill', 'you'), he(STORM, 'at', 'you', RUN)],
    }, takes: {
      handle: [shot('run', run, { to: nearer(run, .08), ticks: 24 }), shot('front', front, { at: 20, room: 'hall' }), shot('back', both, { at: 46, to: close, ticks: 18 + long('bath', 'pick') + 60 })],
      // His nose at the door while the long note is over: he sings along.
      song: [shot('back', close), shot('choir', choir, { at: 90, room: 'hall', to: nearer(choir, .12), ticks: 60 })],
      dark: [shot('back', close), shot('click', click, { at: 20 }), shot('feet', feet, { at: LIGHT - 4, room: 'hall' }), shot('behind', cut, { at: LIGHT + 9, to: nearer(cut, .08), ticks: 54 }), shot('breath', breath, { at: INSIDE + 14, to: nearer(breath, .05), ticks: 30 }), shot('behind2', nearer(cut, .08), { at: INSIDE + 40 })],
      found: [shot('behind3', nearer(cut, .08))],
      // The shadows leave the light; only then their face.
      'goes:dark': [shot('breath2', breath, { to: nearer(breath, .06), ticks: 50 })],
      'goes:song': [shot('choir', choir, { room: 'hall' }), shot('last', close, { at: 24 })],
      caught: [shot('opens', close)],
    } };
  },
};

/** What he says, at which tick of a part: lines he has recorded. */
const LINES: Record<Act1Chase, Record<string, { at: number; ids: readonly string[] }>> = {
  bill: { comes: { at: 6, ids: ['R3', 'L06'] }, sniffs: { at: 4, ids: ['P1', 'P2'] } },
  slipper: { aims: { at: 2, ids: ['C1', 'C5', 'N6'] }, over: { at: 6, ids: ['U2', 'C4'] }, thud: { at: 6, ids: ['U2', 'C2'] } },
  bath: { handle: { at: 20, ids: ['W01', 'D3'] }, dark: { at: INSIDE + 2, ids: ['D2'] }, found: { at: PULLS + 4, ids: ['C6', 'C1'] }, goes: { at: 6, ids: ['D2'] }, caught: { at: OPENS + 3, ids: ['C6', 'C1'] } },
};
/** In a bathroom where no water runs: nothing about water, nor what he says before a hunt or after one. */
const DRY: (typeof LINES)[Act1Chase] = { handle: { at: 20, ids: ['B2'] }, dark: { at: INSIDE + 2, ids: ['D2'] }, found: { at: PULLS + 4, ids: ['C6', 'C1'] }, goes: { at: 6, ids: ['D1'] }, caught: { at: OPENS + 3, ids: ['C6', 'C1'] } };
/** `dry`: no tap runs where they are. */
export function linesAt(it: Pick<ChaseView, 'id' | 'part' | 'waits' | 'stand'>, comes: (at: number) => boolean, dry = false) {
  // (He has said it inside.)
  const say = it.waits || it.id === 'bath' && it.part === 'goes' && it.stand?.chose === 'dark' ? undefined : (dry && it.id === 'bath' ? DRY : LINES[it.id as Act1Chase])?.[it.part];
  return say && comes(say.at) ? say.ids : undefined;
}
