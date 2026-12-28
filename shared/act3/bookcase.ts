// M-145: the filmed movements of the bookcase's chase, baked from the clip that passed the animation check (tools/moves/bookcase): both bodies
// of a part stand in one place of the world, whatever the walk under them does. The heaves run on through their rings, in slow motion (slowmo.ts):
// nobody ever waits in a pose. The bed is act 2's (bodies.ts), put into this room, the struggle on his shoulder M-128's (players/shouldered.ts);
// his catch is the one onto the shoulder (players/carrying.ts).
// Worked out by every screen for itself from the snapshot. Where the two stand, and the cameras: stage.ts; the case itself: case.ts.
import { HZ, TICK_MS, type Character } from '../constants.ts';
import { createDoorBodies } from '../act2/bodies.ts';
import { DANGER, type ChaseView } from '../chases.ts';
import { CASE_DOWN } from '../level/apartment.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import type { Catcher, SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { createCarrying } from '../players/carrying.ts';
import { createShouldered } from '../players/shouldered.ts';
import type { Handwork } from '../characters/arms.ts';
import { AJAR, HELD, LATE, SLAM, TEAR } from './chases.ts';
import { DOORWAY, tiltIn } from './film.ts';
import { asStruggle, TAKEN } from './stage.ts';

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
const WHERE = 1.15, DOOR = .85, UP = 3.4, /** The door's film with the leaf as far open as he has it when they lose it; from there back to wide open. */ WIDE = .57;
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
const LOWS: Record<string, string> = { dive: 'dive', under: 'foundUnder' };

/** He goes as he always does: none of the film. */
const onFoot = (clip: Clip): SlapPose | undefined => { const any = clip('sebi', 'BookShut'); return any && { clip: any, t: 0, weight: 0, x: 0, z: 0, turn: 0 }; };

export function createBookcase(clip: Clip) {
  const low = createDoorBodies(clip), arm = createShouldered(clip), carry = createCarrying(clip);
  let key = '', from = 0, since = 0, last = 0, wreck = STILL, before = 0;
  /** The heave: when its press was known here and how it went; his own film; how many steps were gone when the door was held. */
  let said: { at: number; hit: boolean; film?: number } | undefined, his = 0, start = 0;
  /** Where the door's film was when he tore it open. */
  let torn = AJAR;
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
      if (it.part === 'again' || it.part === 'burst') torn = left.you?.[0] === 'Shut' ? left.you[1] : AJAR;
      if (!it.part.startsWith('slip')) said = undefined;
    } else if (from !== it.at) {
      // The scene waits for somebody (server/chase.ts): so do they.
      const by = (it.at - from) * TICK_MS;
      from = it.at; since += by; last += by;
      if (said) said.at += by;
    }
    const t = (now - since) / 1000, dt = Math.max(0, Math.min(.2, (now - last) / 1000)), you = at(it.who) ?? state.players.find((p) => p.character === it.who);
    last = now;
    // ── M-128's and act 2's
    const hung = asStruggle(it);
    if (hung) { drawn = {}; wreck = STILL; return arm({ ...state, moment: hung }, now, at); }
    if (LOWS[it.part]) {
      drawn = {}; wreck = STILL;
      const got = low({ ...state, moment: { ...it, id: 'redDoor', part: LOWS[it.part] }, sebi: there(sebi), players: state.players.map(there) }, now, (who) => { const p = at(who); return p && there(p); });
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
    // Out of BED nothing fell: the case stands, and he with it, until he is at the door.
    const down = state.closed?.includes(CASE_DOWN), lies = (tilt: number, mess: number): Wreck => down ? { tilt, mess } : STILL;
    const plain = (piece: string, when: number) => { drawn = { you: [piece, when], him: [piece, when] }; return both(pose(it.who, piece, when, you), pose('sebi', piece, when, sebi)); };
    switch (it.part) {
      case 'hall': wreck = STILL; return plain('Hall', t);
      case 'in': wreck = STILL; return plain('In', t);
      case 'where': return plain('In', WHERE + t);
      case 'falls': wreck = { tilt: tiltIn('Falls', t), mess: t + .5, lands: .72 }; return plain('Falls', t);
      case 'out': case 'door': { const s = t + (it.part === 'door' ? DOOR : 0); wreck = { tilt: tiltIn('Out', s), mess: 3 + s }; return plain('Out', s); }
      case 'free': case 'stands': { const s = t + (it.part === 'stands' ? DOOR : 0); wreck = STILL; drawn = { you: ['Out', s] }; return both(pose(it.who, 'Out', s, you), onFoot(clip)); }
      case 'slam': {
        wreck = { ...lies(tiltIn('Shut', t), 6 + t), door: DOORWAY(t) };
        const got = plain('Shut', t);
        // (In the film he gets up from under the case behind the leaf.)
        return got && !down ? { ...got, sebi: onFoot(clip)! } : got;
      }
      case 'shut': case 'again': case 'closed': {
        // Not held (`again`): he tears it open, and they have to pull it shut once more.
        const shut = Math.min(UP, it.part === 'shut' ? SLAM / HZ + t : it.part === 'closed' ? HELD + t : t < TEAR ? mix(torn, AJAR, smooth(t / TEAR)) : AJAR + t - TEAR);
        wreck = { ...lies(tiltIn('Shut', shut), 6 + shut), door: DOORWAY(shut) };
        return plain('Shut', shut);
      }
      case 'burst': {
        // Where they pulled it shut, the other way round: the handle takes them along. From how they stood into that as it comes loose.
        const back = Math.max(.08, WIDE - t), w = 1 - smooth(t / .15), of = { you: pose(it.who, 'Shut', torn, you), him: pose('sebi', 'Shut', torn, sebi) }, on = both(pose(it.who, 'Shut', back, you), pose('sebi', 'Shut', back, sebi));
        wreck = { ...lies(tiltIn('Shut', torn), 6 + torn), door: mix(DOORWAY(back), DOORWAY(torn), w) };
        drawn = {};
        return on && of.you && of.him && w > 0 ? { ...on, sebi: { ...on.sebi, over: { ...of.him, weight: w } }, ...(on.caught ? { caught: { ...on.caught, over: { ...of.you, weight: w } } } : {}) } : on;
      }
      case 'lifted': case 'borne': {
        // (The case rocks back; in the hall it is down already.)
        wreck = it.part === 'borne' ? lies(DOWN, 9) : { tilt: before * (1 - ramp(t + LATE / HZ, 0, .4)) };
        drawn = {};
        return carry.at(it.who, t + LATE / HZ, TAKEN[it.part], sebi, you);
      }
      // Down the hall they run as they always do.
      default: wreck = lies(DOWN, 9); drawn = {}; return undefined;
    }
  }, { /** What the room does. */ wreck: () => wreck });
}
