// M-115b: everybody at the door, on every screen the same: who stands, who sits, when each of them pushes, slips, is thrown forward and
// holds their breath. It follows the moment in the snapshots (shared/door.ts) in steps of its own, 30 a second, and hands each rig a
// pose (rig.ts overlay). Loaded when the ending begins (world.ts).
import { HZ, type Character } from '../../constants.ts';
import { doorGap, doorRows, HINGE, SIDE, type DoorPlace, type DoorView } from '../../door.ts';
import type { MomentView } from '../../moment.ts';
import type { PlayerRig } from '../rig.ts';
import type { Feeling } from '../moods.ts';
import type { SlapClip } from '../slaps.ts';
import { createBracer, POSE_SIZE, SIDES, smooth, type Side } from './bracing.ts';
import { BONES } from './films.ts';

const FPS = 30, STEP = 1 / FPS;
interface Blow { t: number; hard: number }
interface Beat { blows: readonly Blow[]; quiet: readonly (readonly [number, number])[] }
/** Up, there, and back again. */
const pulse = (d: number, up: number, stay: number, down: number) => d < 0 ? 0 : smooth(0, up, d) * (1 - smooth(up + stay, up + stay + down, d));
/** To and fro through a stretch of film, without a stop at the ends that all share. */
const swing = (a: number, b: number, k: number) => a + (b - a) * (.5 - .5 * Math.cos(k));

/** One of them. `i`: which one in the row, for their own rhythm. `knees`: on the floor, whose knees are behind them. */
function createHolder(rig: PlayerRig, { x, seated }: DoorPlace, i: number, knees?: readonly { x: number; at(name: string): { x: number; z: number } }[]) {
  const body = createBracer(rig), odd = i % 2 === 1;
  const own = (k: number) => { const s = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5; return s - Math.floor(s); }, phase = i * 2.1 + own(12);
  const stance: Record<Side, number> = { Left: .42 + .12 * own(1), Right: .42 + .12 * own(2) };
  if (Math.abs(stance.Left - stance.Right) < .1) stance.Left += .14;
  // Everybody's own delay: the door hits the back, the head and the arms follow; the row on the floor gets it through the knees.
  const late = [0, .075, .03, .11][i % 4] + (seated ? .05 : 0), beat = 6.2 + 1.9 * own(6);
  let strained = 0, floor: number | undefined, plane = 0;
  const poses = [new Float32Array(POSE_SIZE), new Float32Array(POSE_SIZE)], now = new Float32Array(POSE_SIZE);
  let steps = 0;
  const hushed = (t: number, { quiet }: Beat) => Math.max(0, ...quiet.map(([from, to]) => smooth(from, from + .45, t) * (1 - smooth(to - .02, to + .05, t))));

  function step(t: number, it: Beat) {
    const { blows } = it, h = hushed(t, it), strain = 1 - h;
    strained += (1 - .85 * h) * STEP;
    const sum = (fn: (d: number, hard: number) => number) => blows.reduce((a, b) => a + fn(t - b.t, b.hard), 0);
    const last = blows.findLast((b) => t >= b.t + late), since = last ? t - last.t - late : 99;
    // Straining is filmed: a man who is pulled and fights it; the one on the floor, sitting with his hands behind him.
    const f = seated ? swing(8, 196, strained * .55 + phase) : odd ? swing(58, 98, strained * 1.5 + phase) : swing(54, 112, strained * 1.25 + phase);
    const g = seated ? 36 + Math.min(1, since / .85) * 26 : 88 + Math.min(1, since / 1.05) * 30, mix = seated ? .85 * pulse(since, .12, .3, .55) : pulse(since, .06, .7, .6);
    // The push: everybody in their own beat, with all their weight after a blow; it stops when it is quiet.
    const push = strain * Math.max(0, Math.sin(strained * beat + phase)) ** 1.5 * .7 + sum((d, hard) => hard * pulse(d - .3 - late, .16, .25, .4));
    const hit = sum((d, hard) => hard * pulse(d, .12, .04, .4)), bend = sum((d, hard) => hard * pulse(d - .03 - late, .12, .06, .4));
    const snap = sum((d, hard) => hard * (-pulse(d - late, .06, .02, .1) + 1.15 * pulse(d - .1 - late, .11, .05, .42) - .3 * pulse(d - .55 - late, .15, .1, .3)));
    const open = Math.tan(doorGap(t, blows)), wall = Math.max(Math.abs(x) > .1 && !seated ? .018 : 0, open * Math.max(0, Math.min(.82, HINGE - x)));
    // The feet: they creep out under the strain, slip with the blow, and are set back one after the other.
    const away = Math.min(1, Math.max(0, (HINGE - x + .3) / .9)) * .6 + .4;
    const foot = (s: Side, k: number): [number, number, number] => {
      let slip = 0, up = 0;
      for (const b of blows) {
        const d = t - b.t - late * .5;
        if (d < 0) continue;
        const a = .5 + .3 * (k === (i % 2) ? 0 : 1) + .12 * own(13);
        slip += Math.min(1.25, b.hard) * away * (.085 + .05 * own(5 + k)) * smooth(.01, .2, d) * (1 - smooth(a, a + .22, d));
        if (d > a && d < a + .22) up = Math.max(up, .05 * Math.sin(Math.PI * (d - a) / .22));
      }
      const every = 1.7 + .5 * own(14 + k), u = ((strained + own(15 + k) * every + k * every / 2) / every) % 1;
      slip += .065 * (u < .86 ? u / .86 : 1 - smooth(.86, 1, u));
      if (u > .86) up = Math.max(up, .035 * Math.sin(Math.PI * (u - .86) / .14));
      return [(k ? -1 : 1) * (.115 + .035 * own(8 + k)), stance[s] - .03 + slip, up];
    };
    const feet = { Left: foot('Left', 0), Right: foot('Right', 1) };
    let seat: { plane: number; lean: number; hip: number } | undefined;
    if (knees) {
      let near = -9;
      for (const k of knees) for (const s of SIDES) { const p = k.at(s + 'LowerLeg'); near = Math.max(near, p.z - Math.max(0, Math.abs(k.x + p.x - x) - .2) * 1.2); }
      // Shoved by the knees at once, they push themselves back against them slower.
      const want = near + .115;
      if (floor === undefined) floor = plane = want;
      plane = Math.max(want, plane + (want - plane) * .22);
      seat = { plane, lean: .26 - .1 * push + .06 * Math.sin(strained * 1.3 + phase), hip: .135 + .03 * bend + .02 * push };
      SIDES.forEach((s, k) => { const p = feet[s]; feet[s] = [(k ? -1 : 1) * (.13 + .03 * own(8 + k)), floor! + .64 + .08 * own(9 + k) + (p[1] - stance[s]) * .9, p[2] * .8]; });
    }
    const side = odd ? 1 : -1, arm = (k: number) => sum((d, hard) => hard * pulse(d - .02 - late - .05 * k, .1, .05, .26)) * (.6 + .5 * own(16 + k));
    body.pose({
      hold: seated ? '82_05' : odd ? '19_06' : '19_03', blow: seated ? '22_02' : '19_03', f, g, mix, mirrored: odd,
      whip: (seated ? .3 : .4) * bend - .05 * push, own: seated ? .55 : Math.min(.85, .42 + .3 * bend), off: seated ? 0 : .09 * hit, arch: seated ? 0 : .02 + .075 * push + .05 * hit,
      twist: side * ((Math.abs(x) < .1 ? .16 : .07) * bend + .07 * Math.sin(strained * 1.7 + phase)) * (1 - .8 * h), nod: (seated ? .12 : .42) * snap - .16 * push,
      fling: seated ? { Left: side > 0 ? arm(0) : arm(0) * .15, Right: side > 0 ? arm(1) * .15 : arm(1) } : { Left: arm(0), Right: arm(1) },
      wall, drop: .02 + .03 * own(4) + .06 * bend - .03 * push, feet, lane: .23, seat,
      look: [h * (odd ? .55 : -.55) * (.6 + .4 * own(11)) + strain * .22 * Math.sin(strained * 1.1 + phase * 2), -.12 * h + strain * .06 * Math.sin(strained * 1.9 + phase)],
      inner: Math.abs(x) < .1 ? 0 : x < 0 ? 1 : -1, tight: !seated && x > .1, side: SIDE - x, south: seated ? undefined : .52 - x,
      at: (mx) => x + mx < -.38 || x + mx > .4 ? .034 : Math.max(0, open * Math.min(.82, HINGE - x - mx)), breath: Math.sin(t * (h > .5 ? 3.2 : 7) + phase),
    });
    poses.reverse();
    body.write(poses[1]);
    if (!steps++) poses[0].set(poses[1]);
  }
  /** `k` of the way from the step before to the last one. */
  function between(k: number) {
    const [a, b] = poses, last = BONES.length * 4;
    for (let n = 0; n < last; n += 4) {
      const sign = a[n] * b[n] + a[n + 1] * b[n + 1] + a[n + 2] * b[n + 2] + a[n + 3] * b[n + 3] < 0 ? -1 : 1;
      let long = 0;
      for (let j = n; j < n + 4; j++) { now[j] = a[j] * (1 - k) + b[j] * k * sign; long += now[j] ** 2; }
      long = Math.sqrt(long);
      for (let j = n; j < n + 4; j++) now[j] /= long;
    }
    for (let j = last; j < POSE_SIZE; j++) now[j] = a[j] + (b[j] - a[j]) * k;
  }
  const clip: SlapClip = [...BONES.map((bone, n) => { const v = now.subarray(n * 4, n * 4 + 4); return { bone, what: 'quaternion' as const, at: () => v }; }),
    { bone: 'Hips', what: 'position', at: () => now.subarray(BONES.length * 4) }];
  return {
    x, at: body.at, clip, step, between,
    feeling(t: number, it: Beat): Feeling {
      const last = it.blows.findLast((b) => t >= b.t + late);
      if (hushed(t, it) > .5) return SCARED;
      if (last && t - last.t - late < .32) return PAIN;
      return odd || t % 3.1 >= 1.3 ? ANGRY : WORRIED;
    },
    /** In the quiet they look at each other. */
    gaze(t: number, it: Beat) { if (hushed(t, it) > .5) rig.face.look(odd ? .8 : -.8, .2); else rig.face.look(0, 0); },
  };
}
const SCARED: Feeling = { mood: 'scared', strength: .85 }, PAIN: Feeling = { mood: 'pain' }, ANGRY: Feeling = { mood: 'angry', strength: .85 }, WORRIED: Feeling = { mood: 'worried', strength: .85 };
type Holder = ReturnType<typeof createHolder>;

/** The ticks of the moment as seconds since it began. */
export function beats(it: DoorView, since: number): Beat {
  const at = (tick: number) => (tick - since) / HZ;
  return { blows: it.blows.map(({ tick, hard }) => ({ t: at(tick), hard })), quiet: it.quiet.map(({ from, to }) => [at(from), to === undefined ? 1e6 : at(to)]) };
}

/** `rigOf`: a body once its model is in. */
export function createHolding(rigOf: (who: Character) => PlayerRig | undefined) {
  let since: number | undefined, t = 0, stepped = -1, was = 0, it: Beat = { blows: [], quiet: [] };
  const holders = new Map<Character, Holder>();
  let rows: DoorPlace[] = [];
  function begin(moment: MomentView) {
    since = moment.since;
    holders.clear();
    rows = doorRows(moment.door!.who);
    t = 0;
    stepped = -1;
  }
  return {
    /** Once a frame. `now`: the round's clock. */
    update(moment: MomentView | undefined, tick: number, now: number) {
      if (!moment?.door) { for (const who of holders.keys()) rigOf(who)?.face.look(0, 0); holders.clear(); since = undefined; return; }
      const fresh = since !== moment.since, said = (tick - moment.since) / HZ;
      if (fresh) begin(moment);
      // The snapshots' ticks are steps: this clock runs between them, a little behind, and is only nudged.
      const dt = Math.min(.25, Math.max(0, (now - was) / 1000)), off = said + .5 / HZ - t - dt;
      was = now;
      t = fresh || Math.abs(off) > .4 ? Math.max(0, said) : t + Math.max(0, dt + Math.max(-.004, Math.min(.004, off * .05)));
      it = beats(moment.door, moment.since);
      rows.forEach((row, i) => {
        if (holders.has(row.who)) return;
        const rig = rigOf(row.who), stand = rows.filter((r) => !r.seated).map((r) => holders.get(r.who));
        if (!rig || row.seated && stand.some((h) => !h)) return;
        holders.set(row.who, createHolder(rig, row, i, row.seated ? stand as Holder[] : undefined));
        // Whoever comes later begins where the others are.
        stepped = Math.min(stepped, Math.ceil(t * FPS) - 2);
      });
      const to = Math.ceil(t * FPS - 1e-3);
      // A page that slept does not go through all of it again.
      for (let n = Math.max(0, stepped + 1, to - 8); n <= to; n++) { for (const { who } of rows) holders.get(who)?.step(n * STEP, it); stepped = n; }
      for (const holder of holders.values()) holder.between(1 - Math.max(0, Math.min(1, to - t * FPS)));
    },
    place: (who: Character) => holders.has(who) ? rows.find((r) => r.who === who) : undefined,
    clip: (who: Character) => holders.get(who)?.clip,
    feeling: (who: Character) => holders.get(who)?.feeling(t, it),
    gaze: (who: Character) => holders.get(who)?.gaze(t, it),
    /** How far the leaf stands open, radians, and the clock of it, seconds. */
    get gap() { return since === undefined ? 0 : doorGap(t, it.blows); },
    /** The tick between two snapshots, for the camera. */
    get tick() { return since === undefined ? undefined : since + t * HZ; },
  };
}
export type Holding = ReturnType<typeof createHolding>;
