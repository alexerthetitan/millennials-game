// M-130: the bathroom's chase on both bodies: he bangs on the frosted glass and then sings along behind it, they come up from the water,
// sing or lean on the flush, and on the last miss he stands in the open door. Filmed people (tools/moves/act1.mjs), worked out by every
// screen for itself from the snapshot; who walks where is the server's (server/act1.ts).
import { AGAIN, KNOCK, knockAt, LOOP, OPENS, STORM } from '../act1/bath.ts';
import type { ChaseView } from '../chases.ts';
import { HZ, type Character } from '../constants.ts';
import { doors, furniture, type Point } from '../level/apartment.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from './catching.ts';
import { catchClip, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

export const HIS_CLIPS = ['Knock', 'Croon', 'Fume'], THEIR_CLIPS = ['Sing', 'Bathe', 'Flush', 'MxShrug', 'Scared'];
/** Metres from the leaf's face to his hips: his fists are on it; and singing, his arms free of it. */
const FISTS = .68, SINGS = .92;
/** Half a leaf. */
const LEAF = .03;
/** Seconds of his clip at which each way through the song begins: its beats lie on the marks (shared/chases-act1.ts). */
const SONG = [.1, 2.32];
/** They sing it in a hurry: arms open on the first mark, a hand on the hip at the second, the spout at the third (seconds of the clip). */
const HURRY = 1.4, GESTURES = [1.33, 3.01, 4.34];
/** Where in the clip they are at `t`, whichever way through the song it is: each gesture on its mark. */
function sings(t: number, marks: readonly number[]) {
  let from = 0, at = 0;
  for (const [i, mark] of marks.entries()) {
    const to = GESTURES[i];
    if (to === undefined || mark <= from) break;
    if (t < mark) return at + (to - at) * Math.max(0, t - from) / (mark - from);
    from = mark; at = to;
  }
  return Math.min(6.95, at + (t - from) * HURRY);
}
/** The flush: they stand here seen from its button, and where in the clip they lean on it. */
export const BUTTON = { x: 6.625, y: .795, z: 3.305 }, STANDS = { x: 6.08, z: 2.86 }, LEANT = .35;
/** Seconds of `Bathe` they are at while they wash: bent, their face still to be seen. */
const LOW = .34;
/** Seconds into `caught`. */
const SHRUGS = .95, STORMS = 2.05, TURNS = .35;
/** The mouth for `la, la, laa` (songLow in shared/sound.ts), by the seconds since it began. */
const la = (s: number) => s < 0 ? s > -.3 ? 'C' : 'A' : s < .19 ? 'D' : s < .24 ? 'B' : s < .43 ? 'D' : s < .48 ? 'B' : s < .8 ? 'D' : s < 1.02 ? 'E' : 'A';
/** Fists, for the banging: the take has them, the fingers have a layer of their own. */
const FIST: SlapPose['work'] = { upright: 0, hands: {}, holds: { Left: 'Fist', Right: 'Fist' } };
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** One clip for a body: where in the world it stands and looks (without: where the server has it), how much of it. */
interface Act { clip?: SlapClip; t: number; weight: number; on?: Point & { yaw: number }; work?: SlapPose['work']; mouth?: SlapPose['mouth']; /** Chest, arms and head only: the legs walk. */ top?: true }
const upper = new WeakMap<SlapClip, SlapClip>();
function halved(clip: SlapClip) {
  let half = upper.get(clip);
  if (!half) upper.set(clip, half = clip.filter(({ bone }) => !/^Hips$|Leg$|Foot$|Toes$/.test(bone)));
  return half;
}
/** Several on top of each other, the last one uppermost. */
function pose(acts: Act[], body: Intent): SlapPose | undefined {
  let out: SlapPose | undefined, x = 0, z = 0, turn = 0;
  for (const act of acts) if (act.weight > .001) {
    x = mix(x, act.on ? act.on.x - body.x : 0, act.weight); z = mix(z, act.on ? act.on.z - body.z : 0, act.weight);
    turn += wrap((act.on ? wrap(act.on.yaw - body.yaw) : 0) - turn) * act.weight;
  }
  for (const act of [...acts].reverse()) if (act.clip && act.weight > .001) out = { clip: act.top ? halved(act.clip) : act.clip, t: act.t, weight: act.weight, x, z, turn, ...(act.top ? {} : { whole: true as const }), ...(act.work ? { work: act.work } : {}), ...(act.mouth ?? out?.mouth ? { mouth: act.mouth ?? out?.mouth } : {}), ...(out ? { over: out } : {}) };
  return out;
}

/** Seconds since each press that went wrong. */
const missed = (it: ChaseView, t: number) => (it.marks ?? []).flatMap((mark) => { const s = t - ((mark.said ?? mark.at) - it.at) / HZ; return mark.hit === false && s >= 0 ? [s] : []; });
/** In within `into` seconds, out again over `out` from `until` on. */
const swell = (s: number, into: number, until: number, out: number) => smooth(s / into) * (1 - smooth((s - until) / out));

export function createBathing(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** What the part before this one ended in, so that nothing jumps. */
  let key = '', before: { his: Act[]; theirs: Act[]; t: number } | undefined, was: { part: string; t: number; song: number; it: ChaseView } | undefined, press = 0, lastT = 0;
  function his(part: string, t: number, it: ChaseView, sebi: Intent, you: Intent, song: number): Act[] {
    const door = doors.find((d) => d.id === it.stand!.room)!.box, middle = { x: door.x + door.w / 2, z: door.z + door.d / 2 }, side = Math.sign(sebi.z - middle.z) || 1;
    const at = (far: number) => { const on = { x: middle.x, z: middle.z + side * (LEAF + far) }; return { ...on, yaw: facing(on, middle) }; };
    const knock = clip('sebi', 'Knock'), croon = clip('sebi', 'Croon'), fume = clip('sebi', 'Fume');
    const bang = (weight: number): Act[] => {
      const s = knockAt(part, t), begun = (KNOCK[part] ?? 0) + t > LOOP.to;
      // Over the join of the loop: the end of it under its start.
      const join = begun ? smooth((s - LOOP.from) / .25) : 1;
      return [...(join < 1 ? [{ clip: knock, t: LOOP.to - .01, weight, on: at(FISTS), work: FIST }] : []), { clip: knock, t: s, weight: weight * join, on: at(FISTS), work: FIST }];
    };
    if (part === 'handle') return bang(smooth((t - 1.2) / .35));
    if (part === 'pick' || part === 'flush') return bang(1);
    if (part === 'song') {
      const wrong = missed(it, t), marks = it.marks ?? [], second = marks[1] ? (marks[1].at - it.at) / HZ : 2, bangs = wrong.map((s) => swell(s, .3, AGAIN.for, .3));
      // Both hands on the glass, his nose at it: he listens; and from the second beat on he sings along. Each wrong note has him bang again.
      const joins = smooth((t - second + .35) / .5) * (1 - Math.max(0, ...bangs));
      // (His rig reads the fingers of the uppermost one only: they close with the first bang.)
      return [{ clip: knock, t: .3 + t * .35, weight: 1, on: at(FISTS), ...(wrong.some((s) => s < AGAIN.for + .2) ? { work: FIST } : {}) }, { clip: croon, t: Math.min(6.95, song + t), weight: joins, on: at(SINGS) },
        ...wrong.map((s, i) => ({ clip: knock, t: AGAIN.from + Math.min(s, AGAIN.for), weight: bangs[i], on: at(FISTS), work: FIST }))];
    }
    // He walks off, his arms still at it.
    if (part === 'goes') return song < 0 ? [] : [{ clip: croon, t: Math.min(6.95, song + 4.3 + t * .7), weight: 1 - smooth((t - .9) / .7), top: true,
      // (Not nearer to the door than his hands reach.)
      on: { x: sebi.x, z: middle.z + side * Math.max(Math.abs(sebi.z - middle.z), LEAF + SINGS), yaw: sebi.yaw } }];
    if (part === 'caught') {
      const open = OPENS / HZ;
      // One more bang, a hand down to the handle, and it flies open. He walks in: only chest and arms are the clip's.
      return [...bang(1 - smooth((t - .16) / .32)), { clip: fume, top: true, t: Math.max(0, Math.min(1.96, t - open)), weight: smooth((t - open - .05) / .35), on: { x: sebi.x, z: sebi.z, yaw: sebi.yaw },
        // (The take hangs its head at first: his eyes are on them.)
        work: { upright: 0, look: { at: [you.x, 1.6, you.z], share: .8 }, hands: {}, holds: {} } },
        // As he comes at them his arm goes up already, as in the slap that follows.
        { clip: clip('sebi', catchClip(it.who)), t: Math.max(0, t - STORM / HZ) * .7, weight: smooth((t - STORM / HZ + .1) / .25), top: true }];
    }
    return [];
  }
  function theirs(who: Character, part: string, t: number, it: ChaseView, you: Intent, sebi: Intent): Act[] {
    const tub = furniture.find((f) => f.id === 'bathtub')!.box;
    if (part === 'handle' || part === 'pick') {
      // Bent over the water, a hand in it; the first knock brings them up.
      const s = part === 'pick' ? t + 2.8 : t, up = s - 1.95, dips = LOW + .07 * Math.sin(s * 2.6);
      const from = LOW + .07 * Math.sin(1.95 * 2.6);
      return [{ clip: clip(who, 'Bathe'), t: up < 0 ? dips : Math.min(1.16, from + up * .9), weight: 1 - smooth((up - 1.2) / .35), on: { x: you.x, z: you.z, yaw: facing(you, { x: you.x, z: tub.z + tub.d / 2 }) } }];
    }
    if (part === 'song') {
      // A wrong note: the arms drop, they hold their breath.
      const wrong = missed(it, t), still = Math.max(0, ...wrong.map((s) => swell(s, .62, .9, .65))), stops = wrong.findLast((s) => s < .7) ?? 0;
      // (The arms fall from where they were: singing on in the falling, they would whip round.) To every line a look over the shoulder at the door.
      const door = doors.find((d) => d.id === it.stand!.room)!.box, hits = (it.marks ?? []).flatMap((mark) => mark.hit ? [t - ((mark.said ?? mark.at) - it.at) / HZ] : []), next = (it.marks ?? []).find((mark) => mark.hit === undefined);
      const sung = hits.findLast((s) => s >= 0 && s < 1.1) ?? (next ? t - (next.at - it.at) / HZ : -1), peeks = Math.max(0, ...hits.map((s) => swell(s - .62, .22, .5, .25)), ...wrong.map((s) => swell(s, .2, .9, .4)));
      const look = (weight: number): SlapPose['work'] => ({ upright: 0, look: { at: [door.x + door.w / 2, 1.55, door.z], share: Math.min(1, .5 * peeks / Math.max(.1, weight)) }, hands: {}, holds: {} });
      return [{ clip: clip(who, 'Sing'), t: sings(t - stops, (it.marks ?? []).map((mark) => (mark.at - it.at) / HZ)), weight: smooth(t / .35) * (1 - still) * (1 - smooth((t - 4) / .35)), mouth: still < .3 ? la(sung) : 'A',
        // (The look goes by the weight of the clip it hangs on: past the middle of a wrong note it is the flinch that has it.)
        ...(still < .5 ? { work: look(1 - still) } : {}) },
        ...wrong.map((s) => { const weight = .85 * swell(s, .55, .8, .6); return { clip: clip(who, 'Scared'), t: .25 + Math.min(s, 1.4), weight, top: true as const, ...(still < .5 ? {} : { work: look(weight) }) }; })];
    }
    if (part === 'flush') {
      const down = smooth((t - .85) / .4), up = smooth((t - 3.35) / .5), on = { ...STANDS, yaw: facing(STANDS, BUTTON) }, dx = BUTTON.x - STANDS.x, dz = BUTTON.z - STANDS.z, far = Math.hypot(dx, dz), way = { x: dx / far, z: dz / far };
      const lifted = .05 * (1 - press) + .1 * (1 - down);
      return [{ clip: clip(who, 'Flush'), t: mix(.05, LEANT, down * (1 - up)) + .03 * Math.sin(t * 1.9) * down * (1 - up), weight: smooth((t - .7) / .35) * (1 - smooth((t - 3.65) / .25)), on,
        work: { upright: 0, look: { at: [5.9, 1.5, 3.7], share: .6 * down * (1 - up) }, holds: { Left: 'Press' },
          // (The left: the clip leads with that shoulder, the right one never gets there; and it is on the camera's side.)
          hands: { Left: { share: down * (1 - up), grasp: { at: [BUTTON.x - way.x * .075, BUTTON.y + .035 + lifted, BUTTON.z - way.z * .075], fingers: [way.x, -.12, way.z], palm: [0, -1, 0] } } } } }];
    }
    // They start back, look round, and shrug: who, me? Then he comes in at them.
    // (Beside the toilet the camera is behind them: the take, still, has them from the turn on, or they looked into the corner for a moment.)
    if (part === 'caught') return [{ clip: clip(who, 'MxShrug'), t: Math.max(0, t - SHRUGS), weight: smooth((t - (it.stand!.chose === 'flush' ? TURNS : SHRUGS)) / .3) * (1 - smooth((t - STORMS) / .25)),
      work: { upright: 0, look: { at: [sebi.x, 1.6, sebi.z], share: .7 }, hands: {}, holds: {} } },
      { clip: clip(who, 'Scared'), t: Math.max(0, t - STORMS + .1), weight: smooth((t - STORMS) / .25), top: true }];
    return [];
  }
  /** `at`: where somebody is drawn, undefined when they are not. `beat`: the tick with the part between two (the timeline's `at`). */
  return function update(state: Snapshot, at: (who: Character) => Intent | undefined, beat = state.tick): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'bath' ? state.moment : undefined, { sebi } = state, you = it && at(it.who);
    if (!it?.stand || !sebi || !you || !HIS_CLIPS.every((name) => clip('sebi', name)) || !THEIR_CLIPS.every((name) => clip(it.who, name))) { key = ''; was = before = undefined; return undefined; }
    const t = Math.max(0, (beat - it.at) / HZ), now = it.part + it.at, song = it.part === 'song' ? SONG[(it.marks?.[1]?.at ?? 0) - it.at > 46 ? 1 : 0] : was?.song ?? (it.stand.chose === 'song' ? SONG[0] : -1);
    if (now !== key) { before = was && { his: his(was.part, was.t, was.it, sebi, you, was.song), theirs: theirs(it.who, was.part, was.t, was.it, you, sebi), t: 0 }; key = now; lastT = t; }
    press += ((it.held ? 1 : 0) - press) * Math.min(1, Math.max(0, t - lastT) * 9);
    lastT = t;
    was = { part: it.part, t, song, it };
    // The last part's ending goes on under this one until this one is there.
    const left = before ? 1 - smooth(t / (it.part === 'goes' ? .6 : .3)) : 0, under = (acts: Act[] | undefined, over: Act[]) => left > 0 && acts ? [...acts, ...(over.length ? over.map((act) => ({ ...act, weight: act.weight * (1 - left) })) : [])].map((act, i) => i < acts.length ? { ...act, weight: act.weight * (over.some((o) => o.weight > .9 && !o.top) ? 1 : left) } : act) : over;
    const mine = pose(under(before?.his, his(it.part, t, it, sebi, you, song)), sebi), caught = pose(under(before?.theirs, theirs(it.who, it.part, t, it, you, sebi)), you);
    if (!mine && !caught) return undefined;
    // Nothing for one of them: they are as they are.
    const idle = (who: Catcher): SlapPose => ({ clip: clip(who, who === 'sebi' ? 'Knock' : 'Sing')!, t: 0, weight: 0, x: 0, z: 0, turn: 0 });
    return { victim: it.who, sebi: mine ?? idle('sebi'), caught: caught ?? idle(it.who) };
  };
}
