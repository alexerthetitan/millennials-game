// M-128: the short struggle, on his shoulder (as in Dead by Daylight): he takes them up and walks off with them (carrying.ts, M-145), they
// kick, and each press in time throws him off his balance; the last one, and they slide down his front, land on their feet, turn and run,
// while he goes back in quick steps and straightens up. All of it is filmed (tools/moves/struggle.mjs), laid over the carry, and worked out
// from the snapshot alone: every page, a late one too, draws the same picture.
import { TICK_MS, type Character } from '../constants.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { BEGINS, LANDS, pacing, REELS, told, type Told } from '../level/shoulder.ts';
import type { Catching } from './catching.ts';
import { LOOP } from './carry/table.ts';
import { carriedOn, createCarrying, LIFTED, type CarryStand } from './carrying.ts';
import { DROP_CLIP, GUT_CLIP, KICK_CLIP, OFF_CLIP, SHOULDER_UP, SHOULDER_WALK, shoulderClip, STAGGER_CLIP, SWAY_CLIP, TURN_CLIP, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** Of the kick's clip: the leg goes out behind them from `from` to `drawn` (a second of it in how many), and the knee lands at `lands`
 *  (on the front of his chest: further on in the clip it goes through him). How long it
 *  stays there, and how long the leg takes to hang again. `out`: how much of the clip is in the leg before the press (his arm
 *  is round both thighs: with less the leg hardly comes out from under it; the one in the film stood, all of it is too high). */
const KICK = { from: .05, drawn: .38, rate: .8, lands: .49, stays: .02, hangs: .28, out: .85 } as const;
/** How their pelvis is turned on his shoulder in the carry the kick was fitted to (degrees, back from upright). Folded further forward in
 *  theirs (LIFT.pelvis, tools/moves/shoulder), the film's leg is turned back by as much, or the knee comes down inside his belly. */
const FITTED = -82.2;
/** How much of his tipping over their near leg does not take part in (more of it, and the thigh comes up through his forearm). */
const HOLDS = .4;
/** And over the far one: he folds onto it, and with less the shin comes out through his belly. */
const GIVES = 1.5;
/** He folds over it: how fast, how much of it, and from which second to which he comes up again. */
const GUT = { rate: 1.7, weight: .7, in: .1, up: [.42, .95] } as const;
/** Standing with them: so much of the filmed sway, over and over (seconds of it). */
const SWAYS = { long: 1.3, weight: .6 } as const;
/** The way down is a filmed jump backwards off a ledge: over so many seconds they come off his shoulder into it, `ahead` metres clear of him. */
const DROPS = { from: .05, to: .92, rate: 1.05, in: .24, ahead: .3 } as const;
/** Round, low, on one foot (seconds of the clip, how fast), then off. */
const TURNS = { from: .1, to: .92, rate: 1.25, in: .16, starts: .62 } as const, RUNS = { from: .3, in: .18, rate: 1.05 } as const;
/** From when he goes after them, how long he takes into it, and where in the clip that is: the same drunk, a few unsure steps on. */
const AFTER = { at: .62, in: .4, from: 1.3, to: 2.85 } as const;
type V3 = readonly [number, number, number];
type Q4 = readonly [number, number, number, number];
function about(degrees: number): Q4 { const a = degrees * Math.PI / 360, v = [.99, .06, .14]; return [v[0] * Math.sin(a), v[1] * Math.sin(a), v[2] * Math.sin(a), Math.cos(a)]; }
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

/** The leg of the kick as it is in the room, whatever way the carry folds their pelvis. */
function unfolded(kick: SlapClip, walk: SlapClip): SlapClip {
  const [, y, z] = spin(turnAt(walk, 'Hips', 0), [0, 1, 0]), back = about(Math.atan2(z, y) * 180 / Math.PI - FITTED);
  return kick.filter((track) => LEG.test(track.bone)).map((track) => track.bone === 'RightUpperLeg' ? { ...track, at: (t) => mul(back, turnAt(kick, 'RightUpperLeg', t)) } : track);
}

const REEL = [STAGGER_CLIP, SWAY_CLIP];
type Reel = { clip: SlapClip; s: number; weight: number };
/** Where he is with them: the second of the carry, the floor under it (his steps in a stagger are the clip's), and the staggers he is in. */
export function wrestled(on: CarryStand & { tight?: true }, story: Told, sebi: (name: string) => SlapClip | undefined) {
  const { c, reels } = pacing(story, on.tight), sin = Math.sin(on.yaw - Math.PI), cos = Math.cos(on.yaw - Math.PI), now: Reel[] = [];
  let { x, z } = on;
  for (const { kind, since, weight } of reels) {
    const clip = sebi(REEL[kind]), s = Math.min(REELS[kind].long, since * REELS[kind].rate);
    if (!clip) continue;
    const [x0, , z0] = hipsAt(clip, 0), [x1, , z1] = hipsAt(clip, s), gx = x1 - x0, gz = z1 - z0;
    x += gx * cos + gz * sin; z += gz * cos - gx * sin;
    if (weight > 0) now.push({ clip, s, weight });
  }
  const after = story.loose === undefined ? -1 : story.t - story.loose - AFTER.at, steps = after > 0 ? sebi(GUT_CLIP) : undefined;
  if (steps) {
    const s = Math.min(AFTER.to, AFTER.from + after), weight = smooth(after / AFTER.in), [x0, , z0] = hipsAt(steps, AFTER.from), [x1, , z1] = hipsAt(steps, s);
    x += (x1 - x0) * cos + (z1 - z0) * sin; z += (z1 - z0) * cos - (x1 - x0) * sin;
    now.push({ clip: steps, s, weight });
  }
  return { c, on: { x, z, yaw: on.yaw }, reels: now };
}

export function createShouldered(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  const carrying = createCarrying(clip), kept = new WeakMap<SlapClip, { x: number; z: number; down: SlapClip; turn: SlapClip; run: SlapClip }>();
  let since = 0, key = '';
  const seen = new Map<number, number>();
  /** Off his shoulder backwards, round, and away: one after the other, each from where the one before has them. `from`: where they hung. */
  const escape = (drop: SlapClip, turn: SlapClip, run: SlapClip, from: { x: number; z: number }) => {
    let it = kept.get(drop);
    if (!it || Math.abs(it.x - from.x) + Math.abs(it.z - from.z) > .001) {
      // They look at him: in the film of the carry he goes along z.
      const down = laid(drop, Math.PI - faces(drop, DROPS.from), DROPS.from, { x: from.x, z: from.z + DROPS.ahead }), lands = DROPS.from + TURNS.starts * DROPS.rate;
      const [x, , z] = hipsAt(down, lands), round = laid(turn, faces(down, lands) - faces(turn, TURNS.from), TURNS.from, { x, z }), [ex, , ez] = hipsAt(round, TURNS.to);
      kept.set(drop, it = { ...from, down, turn: round, run: laid(run, 0 - faces(run, RUNS.from), RUNS.from, { x: ex, z: ez }) });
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
      if (ring.sure) return ring;
      const comes = ring.hit ? LANDS : 0;
      if (!seen.has(i)) seen.set(i, story.t + comes - ring.at < .3 ? Math.max(story.t + comes, ring.at) : ring.at);
      return { ...ring, at: seen.get(i)! };
    });
    const last = rings.findLast((ring) => ring.hit)?.at;
    return struggled({ who, stand: it.stand, story: { ...story, rings, loose: story.loose === undefined ? undefined : last ?? story.loose }, sebi, you, calm: !!state.calm });
  };
  function struggled({ who, stand, story, sebi, you, calm }: { who: Character; stand: CarryStand & { tight?: true }; story: Told; sebi: Intent; you: Intent; calm: boolean }): Catching | undefined {
    const { t, rings, loose } = story, { c, on, reels } = wrestled(stand, story, (name) => clip('sebi', name));
    const up = c < LIFTED, name = up ? SHOULDER_UP : SHOULDER_WALK, when = up ? c : (c - LIFTED) % LOOP, his = clip('sebi', shoulderClip(name, who)), theirs = clip(who, name), kick = clip(who, KICK_CLIP), drop = clip(who, DROP_CLIP), turn = clip(who, TURN_CLIP), run = clip(who, OFF_CLIP);
    if (!his || !theirs || !kick || !drop || !turn || !run) return undefined;
    const leg = unfolded(kick, up ? clip(who, SHOULDER_WALK) ?? theirs : theirs), hips = hipsAt(his, when), body = hipsAt(theirs, when), e = loose === undefined ? -1 : t - loose;
    const flat = { x: 0, z: 0, turn: 0 };
    let over: SlapPose | undefined, caught: SlapPose | undefined, lean: Q4 = [0, 0, 0, 1];
    // The place a clip goes to is the carry's already: of its hips only the height is his here.
    const still = (move: SlapClip, holds: boolean) => move.filter((track) => !(holds && ARM.test(track.bone))).map((track) => track.bone === 'Hips' && track.what === 'position' ? { ...track, at: (v: number) => [hips[0], hipsAt(move, v)[1], hips[2]] } : track);
    // His right arm stays round them as long as he has them.
    for (const { clip: move, s, weight } of [...reels].reverse()) over = { ...flat, clip: still(move, e < 0), t: s, weight, over };
    // Each knee folds him over, on top of the rest.
    const gut = clip('sebi', GUT_CLIP)?.filter((track) => TRUNK.test(track.bone)), folds: Reel[] = [];
    if (gut) for (const { hit, at } of rings) {
      const s = hit && at !== undefined ? t - at : -1, weight = s < 0 ? 0 : smooth(s / GUT.in) * (1 - smooth((s - GUT.up[0]) / (GUT.up[1] - GUT.up[0]))) * GUT.weight;
      if (weight > 0) { folds.push({ clip: gut, s: Math.min(1.25, s * GUT.rate), weight }); }
    }
    // M-199: he stands with them: the load sways him, from the hips up.
    const sway = stand.tight && e < 0 ? clip('sebi', SWAY_CLIP)?.filter((track) => TRUNK.test(track.bone)) : undefined, swings = t + BEGINS - LIFTED;
    if (sway && swings > 0) { const s = swings % SWAYS.long; folds.unshift({ clip: sway, s, weight: Math.sin(Math.PI * s / SWAYS.long) ** 2 * SWAYS.weight }); }
    for (const { clip: move, s, weight } of folds) { const last = (it?: SlapPose): SlapPose | undefined => it?.over ? last(it.over) : it, top = last(over), next = { ...flat, clip: move, t: s, weight }; if (top) top.over = next; else over = next; }
    // The way his trunk is turned with all that on it, against the carry's own: it takes them along.
    const layers: Reel[] = [...reels, ...folds];
    let chest: Q4 = [0, 0, 0, 1];
    for (const bone of ['Hips', 'Spine', 'Chest', 'UpperChest']) if (find(his, bone, 'quaternion')) chest = mul(chest, layers.reduce<Q4>((q, { clip: move, s, weight }) => find(move, bone, 'quaternion') ? mul(partly(mul(turnAt(move, bone, s), back(q)), weight), q) : q, turnAt(his, bone, when)));
    lean = partly(mul(chest, back(trunk(his, when))), .85);
    // They hang on his shoulder: as his back goes, they go with it, round it.
    const shoulder: V3 = [body[0], body[1] + .1, body[2] - .1];
    // One leg is drawn back as each ring closes, never still; at the press the knee comes down into him, and hangs again.
    let kicks: SlapPose | undefined;
    for (const { from, hit, at } of rings) {
      if (t < from) continue;
      const press = at === undefined ? Infinity : at - (hit ? LANDS : 0), pulled = Math.min(KICK.drawn + .05, KICK.from + (Math.min(t, press) - from) * KICK.rate), lands = at === undefined ? -1 : t - at, s = hit && t > press ? Math.min(KICK.lands, pulled + (KICK.lands - pulled) * (t - press) / LANDS) : pulled;
      const weight = smooth((t - from) / .24) * (hit && t > press ? KICK.out + (1 - KICK.out) * Math.min(1, (t - press) / LANDS) : KICK.out) * (at === undefined ? 1 : 1 - smooth((lands - (hit ? KICK.stays : 0)) / KICK.hangs)) * (calm ? .6 : 1) * (e < 0 ? 1 : 1 - smooth(e / .22));
      if (weight > 0) kicks = { ...flat, clip: kick.filter((track) => BACK.test(track.bone)), t: s, weight: weight * .35, over: { ...flat, clip: leg, t: s, weight, over: kicks } };
    }
    if (e < 0) {
      const arm = spin(lean, [body[0] - shoulder[0], body[1] - shoulder[1], body[2] - shoulder[2]]);
      // (The near leg is the one in his arm: it stays where he holds it, and does not swing out through his sleeve as they tip; the far one gives way to him.)
      const hung = turnAt(theirs, 'Hips', when), swings = (bone: string, holds: number) => { const q = mul(mul(back(mul(lean, hung)), partly(lean, 1 - holds)), mul(hung, turnAt(theirs, bone, when))); return { bone, what: 'quaternion' as const, at: () => q }; };
      const swung: SlapClip = [swings(NEAR, HOLDS), swings(FAR, GIVES), { bone: 'Hips', what: 'quaternion', at: () => mul(lean, hung) }, { bone: 'Hips', what: 'position', at: () => [shoulder[0] + arm[0], shoulder[1] + arm[1], shoulder[2] + arm[2]] }];
      caught = { ...flat, clip: swung, t: 0, weight: 1, over: kicks };
    } else {
      const go = escape(drop, turn, run, { x: body[0], z: body[2] }), long = (TURNS.to - TURNS.from) / TURNS.rate, off = TURNS.starts + long - RUNS.in;
      // (Their arms come up later than the rest: they were hanging. And of a player's hands, up for the ball, next to nothing.)
      const arms = (move: SlapClip, theirs: boolean) => move.filter((track) => ARMS.test(track.bone) === theirs), spins = { t: Math.min(TURNS.to + .1, TURNS.from + Math.max(0, e - TURNS.starts) * TURNS.rate), weight: smooth((e - TURNS.starts + TURNS.in / 2) / TURNS.in) };
      const falls: SlapPose = { ...flat, clip: arms(go.down, false), t: Math.min(DROPS.to, DROPS.from + e * DROPS.rate), weight: smooth(e / DROPS.in) };
      const runs: SlapPose = { ...flat, clip: go.run, t: Math.min(1, RUNS.from + Math.max(0, e - off) * RUNS.rate), weight: smooth((e - off) / RUNS.in), over: kicks };
      caught = { ...falls, over: { ...falls, clip: arms(go.down, true), weight: smooth((e - .1) / .4) * .8, over: { ...flat, ...spins, clip: arms(go.turn, false), over: { ...flat, ...spins, clip: arms(go.turn, true), weight: spins.weight * .15, over: runs } } } };
    }
    // (Free, his place goes back with his steps: theirs stays where they came down.)
    const free = e < 0 ? undefined : wrestled(stand, { ...story, t: loose! }, (n) => clip('sebi', n)), theirOn = free ? { ...free.on } : on;
    const pair = carrying.at(who, c, on, sebi, you, { ...(over ? { over: { sebi: over, caught } } : { over: { caught } }), held: e < 0 ? 1 : 1 - smooth(e / .15) });
    if (!pair || !free) return pair;
    const a = carriedOn(theirOn, c), b = carriedOn(on, c);
    return { ...pair, caught: { ...pair.caught!, x: pair.caught!.x + a.x - b.x, z: pair.caught!.z + a.z - b.z } };
  }
}
const NEAR = 'LeftUpperLeg', FAR = 'RightUpperLeg', ARMS = /^(Left|Right)(Shoulder|UpperArm|LowerArm|Hand)$/, ARM = /^Right(Shoulder|UpperArm|LowerArm|Hand)/, BACK = /^(Spine|Chest|UpperChest)$/, LEG = /^Right(UpperLeg|LowerLeg|Foot|Toes)$/, TRUNK = /^(Spine|Chest|UpperChest)$/;
