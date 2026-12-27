// M-145: the filmed movements of the bookcase's chase, baked from the clip that passed the animation check (tools/moves/bookcase): both bodies
// of a part stand in one place of the world, whatever the walk under them does. The heaves run on through their rings, in slow motion (slowmo.ts):
// nobody ever waits in a pose. The bed and the arm he holds are act 2's (bodies.ts, struggling.ts), put into this room.
// Worked out by every screen for itself from the snapshot. Where the two stand, and the cameras: stage.ts; the case itself: case.ts.
import { HZ, TICK_MS, type Character } from '../constants.ts';
import { createDoorBodies } from '../act2/bodies.ts';
import { DANGER, type ChaseView } from '../chases.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import type { Catcher, SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { createStruggling } from '../players/struggling.ts';
import type { Handwork } from '../characters/arms.ts';
import { DOORWAY, tiltIn } from './film.ts';
import { GRIP, HAULED, UNDERWAY } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a: number, b: number, w: number) => a + (b - a) * w;
const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
type Clip = (who: Catcher, name: string) => SlapClip | undefined;

/** Seconds of the filmed heaves: where each begins, where its press is, where the next begins; the last goes on until the case comes down. */
const HEAVE = { from: [0, 1.05, 1.85], hit: [.75, 1.6, 2.45], to: [1.05, 1.85, 3.22] } as const;
/** How far he has come by then at least, with so many mistakes left; before the case moves for good he is no further than `most`. */
const NEAR = { 1: 2.35, 2: 1.6 } as Record<number, number>, MOST = 2.45;
/** Seconds of a hand that slips; from one filmed piece to the next in the same picture. */
const SLIP = .8, BLEND = .16;
/** Seconds the film of a heave may run on past its ring until the server has said how it went; and all there is of the last one. */
const WAITS = .2, LAST = 3.4;
/** The film of the choice goes on slowly (in the bake already); of the door held, from where the choice is over. */
const WHERE = 1.15, DOOR = .85, HELD = 2.85, UP = 3.4;
/** Where its film goes back to when they let go, and in how many seconds. */
const AJAR = 1.62, TEAR = .2;
/** Where the 0 of each baked piece is. */
const AT = { Hall: [5.9, 6], Out: [5, 10], Shut: [5, 10] } as Record<string, readonly [number, number]>, ROOM = [4, 10] as const;

/** How far the case leans (degrees) in the heaves. */
export const heaved = (t: number) => {
  const f = Math.max(0, t - 2.75);
  return Math.min(45, 5.5 * ramp(t, .75, 1) - 3 * ramp(t, 1.05, 1.4) + 7.5 * ramp(t, 1.6, 1.9) - 1.5 * ramp(t, 1.95, 2.3) + 9 * ramp(t, 2.45, 2.75) + 50 * f * f);
};
/** What the room does in it. `tilt`: degrees the case leans; `mess`: seconds since the books began to fall, `lands`: when the dust comes;
 *  `door`: radians the leaf stands open, as their hands have it. */
export interface Wreck { tilt: number; mess?: number; lands?: number; door?: number }
const DOWN = 86, STILL: Wreck = { tilt: 0 };
/** As it lies ever after (CASE_DOWN in the snapshot): its books beside it, no dust. */
export const LIES: Wreck = { tilt: DOWN, mess: 99 };

// The bed here is Sebi's bed turned half round (shared/act2): a place of his room, in this one, and back.
const TURNED = { x: 5.811, z: 13.727 } as const;
const there = <T extends { x: number; z: number; yaw: number }>(at: T): T => ({ ...at, x: TURNED.x - at.x, z: TURNED.z - at.z, yaw: wrap(at.yaw + Math.PI) });
type Vec = readonly [number, number, number];
const back = ([x, y, z]: Vec): Vec => [-x, y, -z], place = ([x, y, z]: Vec): Vec => [TURNED.x - x, y, TURNED.z - z];
function works(work: Handwork): Handwork {
  return { ...work, ...(work.look ? { look: { ...work.look, at: place(work.look.at as Vec) } } : {}), hands: Object.fromEntries(Object.entries(work.hands).map(([side, hand]) => [side, { ...hand, ...(hand.shift ? { shift: back(hand.shift as Vec) } : {}),
    ...(hand.grasp ? { grasp: { ...hand.grasp, at: place(hand.grasp.at as Vec), fingers: back(hand.grasp.fingers as Vec), palm: back(hand.grasp.palm as Vec), ...(hand.grasp.elbow ? { elbow: back(hand.grasp.elbow as Vec) } : {}) } } : {}) }])) } as Handwork;
}
const turned = (pose: SlapPose): SlapPose => ({ ...pose, x: -pose.x, z: -pose.z, ...(pose.work ? { work: works(pose.work) } : {}) });
/** The parts that act 2 has already. */
/** (Those of `HAULED` have a place of their own.) */
const LOWS: Record<string, string> = { dive: 'dive', under: 'foundUnder' }, ARMS: Record<string, string> = { gripped: 'held', loose: 'loose', hauled: 'taken', hauls: 'taken', grabbed: 'taken', torn: 'taken' };

export function createBookcase(clip: Clip) {
  const low = createDoorBodies(clip), arm = createStruggling(clip);
  let key = '', from = 0, since = 0, last = 0, wreck = STILL, before = 0;
  /** The heave: when its press was known here and how it went; his own film; how many steps were gone when the door was held. */
  let said: { at: number; hit: boolean; film?: number } | undefined, his = 0, start = 0;
  /** The door held: where its film is, how many steps were gone, where it is torn back from. */
  let shut = 0, steps0 = 0, torn: { at: number; from: number } | undefined;
  /** What was drawn in the part before, to go on from there. */
  let drawn: { you?: [string, number]; him?: [string, number] } = {}, left = drawn;

  return Object.assign(function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'bookcase' ? state.moment : undefined, { sebi } = state;
    if (!it || !sebi) { if (key) { key = ''; wreck = STILL; drawn = left = {}; his = 0; said = undefined; low(state, now, at); arm(state, now, at); } return undefined; }
    const ago = (tick: number) => now - (state.tick - tick) * TICK_MS, name = it.part + (it.at - it.since);
    if (key !== name) {
      key = name; from = it.at; since = ago(it.at); left = drawn; before = wreck.tilt;
      // A press known late leaves the heave short of its end: the next goes on from there.
      start = left.you?.[0] === 'Pull' ? left.you[1] : 0;
      if (it.part === 'shut') { shut = Math.max(0, (now - since) / 1000); steps0 = it.closer; torn = undefined; } else if (it.part === 'closed') { if (!left.you) shut = HELD; torn = undefined; }
      if (!it.part.startsWith('slip')) said = undefined;
      // (Act 2's arm forgets what it held before.)
      if (!ARMS[it.part]) arm(state, now, at);
    } else if (from !== it.at) {
      // The scene waits for somebody (server/chase.ts): so do they.
      const by = (it.at - from) * TICK_MS;
      from = it.at; since += by; last += by;
      if (said) said.at += by;
      if (torn) torn.at += by;
    }
    const t = (now - since) / 1000, dt = Math.max(0, Math.min(.2, (now - last) / 1000)), you = at(it.who) ?? state.players.find((p) => p.character === it.who);
    last = now;
    // ── act 2's
    if (LOWS[it.part] || ARMS[it.part]) {
      drawn = {}; wreck = it.part === 'grabbed' || it.part === 'torn' ? { tilt: DOWN, mess: 9 } : STILL;
      const same = LOWS[it.part], on = it.part in HAULED ? HAULED[it.part as keyof typeof HAULED] : undefined;
      if (!same) {
        // Dragged off (`on`): the film begins as far back as it goes, with their whole weight against him. In front of the bed two presses do
        // what takes three elsewhere (one is given), and they stay where they tear loose: behind them is the window, and the next is the case.
        const given = { at: it.at - 2 * HZ, hit: true }, short = !on && it.part !== 'hauled', marks = short && it.marks ? [given, ...it.marks] : it.marks;
        const torn = it.part === 'loose' && (it.before ?? []).every((mark) => mark.hit) ? it.before! : [{ at: it.at, hit: true }];
        const got = arm({ ...state, moment: { ...it, id: 'struggle', part: ARMS[it.part], stand: on ?? (short ? { ...GRIP, short } : GRIP), marks,
          ...on ? { at: it.at - UNDERWAY * HZ, before: [given] } : it.part === 'loose' ? { before: [given, ...torn] } : it.before ? { before: [given, ...it.before] } : {} } }, now, at);
        // (On Rada's arm one finger stood up; with the knuckles 2 cm further over it all of them close.)
        return got && { ...got, clasp: { ...got.clasp!, ...on && it.who === 'rada' ? { past: .065 } : {} } };
      }
      const got = low({ ...state, moment: { ...it, id: 'redDoor', part: same }, sebi: there(sebi), players: state.players.map(there) }, now, (who) => { const p = at(who); return p && there(p); });
      return got && { ...got, sebi: turned(got.sebi), ...(got.caught ? { caught: turned(got.caught) } : {}) };
    }
    const pose = (who: Catcher, piece: string, when: number, body: { x: number; z: number; yaw: number }): SlapPose | undefined => {
      const mine = clip(who, 'Book' + piece), [x, z] = AT[piece.split('_')[0]] ?? ROOM;
      return mine && { clip: mine, t: Math.max(0, when), weight: 1, x: x - body.x, z: z - body.z, turn: wrap(Math.PI - body.yaw), whole: true };
    };
    /** Out of what was drawn before, in the same picture: that one on top until it has faded. */
    const onward = (now: SlapPose | undefined, who: Catcher, old: [string, number] | undefined, over = BLEND): SlapPose | undefined => {
      const was = old && t < over ? clip(who, 'Book' + old[0]) : undefined;
      return now && was ? { ...now, over: { clip: was, t: old![1], weight: 1 - smooth(t / over), x: 0, z: 0, turn: 0, whole: true } } : now;
    };
    const both = (you2: SlapPose | undefined, him: SlapPose | undefined): Catching | undefined => him && you2 && { victim: it.who, sebi: him, caught: you2 };
    if (!you) return undefined;

    const n = Number(/^(?:pull|slip)([123])$/.exec(it.part)?.[1] ?? 0) - 1;
    if (n >= 0) {
      const mark = it.marks?.[0], steps = DANGER.bookcase.steps + (it.eased ? 1 : 0), slips = it.part.startsWith('slip');
      // (A page that comes in only now: it was pressed when the server says.)
      if (mark?.hit !== undefined && !said) said = { at: Math.max(ago(mark.said ?? mark.at), since, now - 150), hit: mark.hit };
      if (slips && !said) said = { at: since, hit: false };
      const known = said && now >= said.at ? said : undefined, gone = known ? (now - known.at) / 1000 : 0, begins = start ? Math.min(start, HEAVE.hit[n] - .3) : HEAVE.from[n];
      // The film runs on by the picture's time; one that began further on goes a little slower, to be at the ring with it.
      const pace = (HEAVE.hit[n] - begins) / (HEAVE.hit[n] - HEAVE.from[n]), upTo = HEAVE.hit[n] - HEAVE.from[n], runs = t < upTo ? begins + t * pace : HEAVE.hit[n] + t - upTo;
      let film: number, piece = 'Pull', when: number;
      if (known && !known.hit) {
        known.film ??= slips ? HEAVE.hit[n] : Math.min(runs, HEAVE.hit[n] + WAITS);
        piece = 'Slip' + (n + 1); film = HEAVE.from[n]; when = Math.min(SLIP, gone);
        wreck = { tilt: mix(heaved(known.film), heaved(HEAVE.from[n]), ramp(gone, .05, .3)) };
      } else {
        film = when = known ? Math.min(n === 2 ? LAST : HEAVE.to[n] + WAITS, runs) : Math.min(HEAVE.hit[n] + WAITS, runs);
        wreck = { tilt: heaved(film), ...(film > 2.6 ? { mess: film - 2.6, lands: 9 } : {}) };
      }
      // He comes on by himself, never back, and nearer with every mistake; the case takes him with it.
      const spare = NEAR[steps - it.closer] ?? 0, falls = n === 2 && known?.hit, goal = falls ? HEAVE.to[2] : Math.min(MOST, Math.max(spare, slips || known && !known.hit ? HEAVE.hit[n] + .2 : HEAVE.to[n]));
      if (!his) his = Math.max(HEAVE.from[n], Math.min(MOST, spare));
      his = falls ? Math.max(his, Math.min(film, LAST, his + dt * 3)) : Math.min(Math.max(his, goal), his + dt * (his < spare ? 1 : .8));
      drawn = { you: [piece, when], him: ['Pull', his] };
      // Their hands come off it in the middle of the heave: out of that very picture.
      const off = known?.film !== undefined && !slips && gone < BLEND ? clip(it.who, 'BookPull') : undefined, mine = pose(it.who, piece, when, you);
      if (off && mine) return both({ ...mine, over: { clip: off, t: known!.film!, weight: 1 - smooth(gone / BLEND), x: 0, z: 0, turn: 0, whole: true } }, pose('sebi', 'Pull', his, sebi));
      return both(onward(mine, it.who, left.you?.[0] === 'Pull' || left.you?.[0].startsWith('Slip') ? left.you[0] === piece ? undefined : left.you : undefined), pose('sebi', 'Pull', his, sebi));
    }
    his = 0;
    const plain = (piece: string, when: number) => { drawn = { you: [piece, when], him: [piece, when] }; return both(pose(it.who, piece, when, you), pose('sebi', piece, when, sebi)); };
    switch (it.part) {
      case 'hall': wreck = STILL; return plain('Hall', t);
      case 'in': wreck = STILL; return plain('In', t);
      case 'where': return plain('In', WHERE + t);
      case 'falls': wreck = { tilt: tiltIn('Falls', t), mess: t + .5, lands: .72 }; return plain('Falls', t);
      case 'out': case 'door': { const s = t + (it.part === 'door' ? DOOR : 0); wreck = { tilt: tiltIn('Out', s), mess: 3 + s }; return plain('Out', s); }
      case 'shut': case 'closed': {
        // Let go: he tears it open again as far as it was, and they have to pull it shut once more.
        if (it.part === 'shut' && it.closer > steps0) { steps0 = it.closer; if (shut > AJAR) torn = { at: now, from: shut }; }
        const back = torn ? (now - torn.at) / 1000 / TEAR : 1;
        if (torn && back < 1) shut = mix(torn.from, AJAR, smooth(back));
        else { if (torn) { shut = AJAR; torn = undefined; } const left = (it.part === 'shut' ? UP : UP - HELD) - t; shut = Math.min(UP, shut + dt * Math.max(1, Math.min(2, (UP - shut) / Math.max(.05, left)))); }
        wreck = { tilt: tiltIn('Shut', shut), mess: 6 + shut, door: DOORWAY(shut) };
        return plain('Shut', shut);
      }
      case 'dragged': {
        wreck = { tilt: before * (1 - ramp(t, 0, .4)) };
        return both(onward(pose(it.who, 'Drag', t, you), it.who, left.you), onward(pose('sebi', 'Drag_' + it.who, t, sebi), 'sebi', left.him, .3));
      }
      // Down the hall they run as they always do.
      default: wreck = { tilt: DOWN, mess: 9 }; drawn = {}; return undefined;
    }
  }, { /** What the room does. */ wreck: () => wreck });
}
