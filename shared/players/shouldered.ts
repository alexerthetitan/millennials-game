// M-128: the short struggle, on his shoulder (as in Dead by Daylight): he takes them up and walks off with them (carrying.ts, M-145), they
// kick, and each press in time throws him off his balance; the last one, and they slide down his front, land on their feet, turn and run,
// while he goes back in quick steps and straightens up. All of it is filmed (tools/moves/struggle.mjs), laid over the carry, and worked out
// from the snapshot alone: every page, a late one too, draws the same picture.
import { TICK_MS, type Character } from '../constants.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { pacing, REELS, told, type Told } from '../level/shoulder.ts';
import type { Catching } from './catching.ts';
import { LOOP } from './carry/table.ts';
import { carriedOn, createCarrying, LIFTED, type CarryStand } from './carrying.ts';
import { KICK_CLIP, OFF_CLIP, SHOULDER_UP, SHOULDER_WALK, shoulderClip, STAGGER_CLIP, SWAY_CLIP, TURN_CLIP, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** Of the kick: how fast they draw back while the ring closes; at the press it lands, and it is over at so many seconds. */
const DRAWN = .65, KICKED = 1.3;
/** Seconds of the lift that are, backwards, their way down: from his shoulder to their feet; and how long that takes. */
const HIGH = 1.45, LOW = .42, DOWN = .5;
/** Backwards and round (seconds of the clip, how fast), then off. */
const TURNS = { from: .15, to: 2, rate: 1.75, in: .14 } as const, RUNS = { in: .16, rate: 1.1 } as const;
/** From when he straightens up, and how long he takes. */
const RISES = [.95, 1.1] as const;
type V3 = readonly [number, number, number];
type Q4 = readonly [number, number, number, number];
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const mul = (a: Q4, b: Q4): Q4 => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const back = (q: Q4): Q4 => [-q[0], -q[1], -q[2], q[3]];
const spin = (q: Q4, v: V3): V3 => { const p = mul(mul(q, [v[0], v[1], v[2], 0]), back(q)); return [p[0], p[1], p[2]]; };
const partly = (q: Q4, k: number): Q4 => { const s = q[3] < 0 ? -1 : 1, w = 1 - k + k * q[3] * s, v = [q[0] * s * k, q[1] * s * k, q[2] * s * k], n = Math.hypot(...v, w); return [v[0] / n, v[1] / n, v[2] / n, w / n]; };
const upright = (turn: number): Q4 => [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)];
const find = (clip: SlapClip, bone: string, what: string) => clip.find((track) => track.bone === bone && track.what === what)!;
const hipsAt = (clip: SlapClip, t: number): V3 => { const v = find(clip, 'Hips', 'position').at(t); return [v[0], v[1], v[2]]; };
const turnAt = (clip: SlapClip, bone: string, t: number): Q4 => { const q = find(clip, bone, 'quaternion').at(t); return [q[0], q[1], q[2], q[3]]; };
/** The way his chest is turned in the clip, from the hips up. */
const trunk = (clip: SlapClip, t: number) => ['Hips', 'Spine', 'Chest', 'UpperChest'].reduce<Q4>((q, bone) => find(clip, bone, 'quaternion') ? mul(q, turnAt(clip, bone, t)) : q, [0, 0, 0, 1]);
/** The whole clip turned and put down so that its hips are at `to` at `t`. */
function laid(clip: SlapClip, turn: number, t: number, to: { x: number; z: number }): SlapClip {
  const q = upright(turn), from = spin(q, hipsAt(clip, t));
  return clip.map((track) => track.bone !== 'Hips' ? track : { ...track, at: (s) => {
    if (track.what === 'position') { const v = spin(q, hipsAt(clip, s)); return [v[0] + to.x - from[0], v[1], v[2] + to.z - from[2]]; }
    return mul(q, turnAt(clip, 'Hips', s));
  } });
}
/** The way the hips look in the clip. */
const faces = (clip: SlapClip, t: number) => { const [x, , z] = spin(turnAt(clip, 'Hips', t), [0, 0, 1]); return Math.atan2(x, z); };

const REEL = [STAGGER_CLIP, SWAY_CLIP];
type Reel = { clip: SlapClip; s: number; weight: number };
/** Where he is with them: the second of the carry, the floor under it (his steps in a stagger are the clip's), and the staggers he is in. */
export function wrestled(on: CarryStand, story: Told, sebi: (name: string) => SlapClip | undefined) {
  const { c, reels } = pacing(story), sin = Math.sin(on.yaw - Math.PI), cos = Math.cos(on.yaw - Math.PI), now: Reel[] = [];
  let { x, z } = on;
  for (const { kind, since, weight } of reels) {
    const clip = sebi(REEL[kind]), s = Math.min(REELS[kind].long, since * REELS[kind].rate);
    if (!clip) continue;
    const [x0, , z0] = hipsAt(clip, 0), [x1, , z1] = hipsAt(clip, s), gx = x1 - x0, gz = z1 - z0;
    x += gx * cos + gz * sin; z += gz * cos - gx * sin;
    if (weight > 0) now.push({ clip, s, weight });
  }
  return { c, on: { x, z, yaw: on.yaw }, reels: now };
}

export function createShouldered(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  const carrying = createCarrying(clip), kept = new WeakMap<SlapClip, { down: SlapClip; turn: SlapClip; run: SlapClip }>();
  let since = 0, key = '';
  const seen = new Map<number, number>();
  /** Down his front, back and round, and off: one after the other from where the lift had them standing. (The feet as they come down on
   *  the floor: the lift flicks them, and backwards at this speed that was a snap.) */
  const escape = (up: SlapClip, turn: SlapClip, run: SlapClip) => {
    let it = kept.get(up);
    if (!it) {
      const [x, , z] = hipsAt(up, LOW), round = laid(turn, faces(up, LOW) - faces(turn, TURNS.from), TURNS.from, { x, z }), [ex, , ez] = hipsAt(round, TURNS.to);
      kept.set(up, it = { down: up.map((track) => /^(Left|Right)(Foot|Toes)$/.test(track.bone) ? { ...track, at: () => track.at(LOW) } : track), turn: round, run: laid(run, faces(round, TURNS.to) - faces(run, 0), 0, { x: ex, z: ez }) });
    }
    return it;
  };
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'struggle' ? state.moment : undefined, { sebi } = state, you = it && at(it.who);
    if (!it?.stand || !sebi || !you) { key = ''; return undefined; }
    const { who } = it, mine = who + it.since;
    // (`since` goes on while the chase waits for a phone that is away.)
    if (key !== mine) { if (!key.startsWith(who)) seen.clear(); key = mine; since = now - (state.tick - it.since) * TICK_MS; }
    const story = told(it, (now - since) / 1000);
    // A press is drawn from its beginning, however late the word of it comes.
    const rings = story.rings.map((ring, i) => {
      if (ring.at === undefined) { seen.delete(i); return ring; }
      if (!seen.has(i)) seen.set(i, story.t - ring.at < .3 ? Math.max(story.t, ring.at) : ring.at);
      return { ...ring, at: seen.get(i)! };
    });
    const last = rings.findLast((ring) => ring.hit)?.at;
    return struggled({ who, stand: it.stand, story: { ...story, rings, loose: story.loose === undefined ? undefined : last ?? story.loose }, sebi, you, calm: !!state.calm });
  };
  function struggled({ who, stand, story, sebi, you, calm }: { who: Character; stand: CarryStand; story: Told; sebi: Intent; you: Intent; calm: boolean }): Catching | undefined {
    const { t, rings, loose } = story, { c, on, reels } = wrestled(stand, story, (name) => clip('sebi', name));
    const up = c < LIFTED, name = up ? SHOULDER_UP : SHOULDER_WALK, when = up ? c : (c - LIFTED) % LOOP, his = clip('sebi', shoulderClip(name, who)), theirs = clip(who, name), kick = clip(who, KICK_CLIP), first = clip(who, SHOULDER_UP), turn = clip(who, TURN_CLIP), run = clip(who, OFF_CLIP), stands = clip('sebi', shoulderClip(SHOULDER_UP, who));
    if (!his || !theirs || !kick || !first || !turn || !run || !stands) return undefined;
    const hips = hipsAt(his, when), body = hipsAt(theirs, when), e = loose === undefined ? -1 : t - loose;
    const flat = { x: 0, z: 0, turn: 0 };
    let over: SlapPose | undefined, caught: SlapPose | undefined, lean: Q4 = [0, 0, 0, 1];
    // The place a clip goes to is the carry's already: of its hips only the height is his here.
    const still = (move: SlapClip, holds: boolean) => move.filter((track) => !(holds && ARM.test(track.bone))).map((track) => track.bone === 'Hips' && track.what === 'position' ? { ...track, at: (v: number) => [hips[0], hipsAt(move, v)[1], hips[2]] } : track);
    // (Free, he goes back in his steps and straightens up.)
    const rises = e < 0 ? 0 : smooth((e - RISES[0]) / RISES[1]);
    if (rises > 0) over = { ...flat, clip: still(stands, false), t: 0, weight: rises };
    for (const [i, { clip: move, s, weight }] of [...reels.entries()].reverse()) {
      // His right arm stays round them as long as he has them.
      over = { ...flat, clip: still(move, e < 0 || i < reels.length - 1), t: s, weight, over };
    }
    for (const { clip: move, s, weight } of reels) lean = mul(partly(mul(trunk(move, s), back(mul(lean, trunk(his, when)))), weight * .85), lean);
    // They hang on his shoulder: as his back goes, they go with it, round it.
    const shoulder: V3 = [body[0], body[1] + .1, body[2] - .1];
    // Drawn back as each ring closes, never still; the kick itself is the press.
    let kicks: SlapPose | undefined;
    for (const { from, hit, at } of rings) {
      const lands = at === undefined ? 0 : t - at, s = Math.min(KICKED, (Math.min(t, at ?? t) - from) * DRAWN + (hit ? lands * 1.25 : 0)), gone = at === undefined ? 0 : hit ? smooth((lands - .55) / .4) : smooth(lands / .35), weight = t < from ? 0 : smooth((t - from) / .3) * (1 - gone) * (calm ? .6 : 1) * (e < 0 ? 1 : 1 - smooth(e / .22));
      if (weight > 0) kicks = { ...flat, clip: kick.filter((track) => BACK.test(track.bone)), t: s, weight: weight * .55, over: { ...flat, clip: kick.filter((track) => LEGS.test(track.bone)), t: s, weight: weight * .5, over: kicks } };
    }
    if (e < 0) {
      const arm = spin(lean, [body[0] - shoulder[0], body[1] - shoulder[1], body[2] - shoulder[2]]);
      const swung: SlapClip = [{ bone: 'Hips', what: 'quaternion', at: () => mul(lean, turnAt(theirs, 'Hips', when)) }, { bone: 'Hips', what: 'position', at: () => [shoulder[0] + arm[0], shoulder[1] + arm[1], shoulder[2] + arm[2]] }];
      caught = { ...flat, clip: swung, t: 0, weight: 1, over: kicks };
    } else {
      const go = escape(first, turn, run), k = Math.min(1, Math.max(0, e - .06) / (DOWN - .06)), fell = HIGH + (LOW - HIGH) * (.35 * k + .65 * k * k), turning = TURNS.from + Math.max(0, e - DOWN) * TURNS.rate, off = DOWN + (TURNS.to - TURNS.from) / TURNS.rate - RUNS.in;
      caught = { ...flat, clip: go.down, t: fell, weight: smooth(e / .2), over: { ...flat, clip: go.turn, t: Math.min(TURNS.to, turning), weight: smooth((e - DOWN + TURNS.in / 2) / TURNS.in), over: { ...flat, clip: go.run, t: Math.min(1, Math.max(0, e - off) * RUNS.rate), weight: smooth((e - off) / RUNS.in), over: kicks } } };
    }
    // (Free, his place goes back with his steps: theirs stays where they came down.)
    const free = e < 0 ? undefined : wrestled(stand, { ...story, t: loose! }, (n) => clip('sebi', n)), theirOn = free ? { ...free.on } : on;
    const pair = carrying.at(who, c, on, sebi, you, { ...(over ? { over: { sebi: over, caught } } : { over: { caught } }), held: e < 0 ? 1 : 1 - smooth(e / .15) });
    if (!pair || !free) return pair;
    const a = carriedOn(theirOn, c), b = carriedOn(on, c);
    return { ...pair, caught: { ...pair.caught!, x: pair.caught!.x + a.x - b.x, z: pair.caught!.z + a.z - b.z } };
  }
}
const ARM = /^Right(Shoulder|UpperArm|LowerArm|Hand)/, BACK = /^(Spine|Chest|UpperChest)$/, LEGS = /^(Left|Right)(UpperLeg|LowerLeg|Foot|Toes)$/;
