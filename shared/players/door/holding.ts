// M-115b: everybody at the door, on every screen the same: who stands, who sits, when each of them pushes, slips, is thrown forward and
// holds their breath. It follows the moment in the snapshots (shared/door.ts) in steps of its own, 30 a second, and hands each rig a
// pose (rig.ts overlay). Loaded when the ending begins (world.ts).
import { HZ, type Character } from '../../constants.ts';
import { doorGap, doorRows, type DoorPlace, type DoorView } from '../../door.ts';
import type { MomentView } from '../../moment.ts';
import type { PlayerRig } from '../rig.ts';
import type { Feeling } from '../moods.ts';
import type { SlapClip } from '../slaps.ts';
import { BONES, createBracer, POSE_SIZE, smooth } from './bracing.ts';
import { createPusher, type Beat } from './pushing.ts';

const FPS = 30, STEP = 1 / FPS;

/** One of them. `i`: which one in the row, for their own rhythm. `knees`: on the floor, whose knees are behind them. */
function createHolder(rig: PlayerRig, { x, seated, who }: DoorPlace, i: number, second: boolean, knees?: readonly { x: number; at(name: string): { x: number; z: number } }[]) {
  const body = createBracer(rig), odd = i % 2 === 1, face = FACES[who] ?? SET;
  // Everybody's own delay: the door hits the back, the head and the arms follow; the row on the floor gets it through the knees.
  const late = [0, .075, .03, .11][i % 4] + (seated ? .05 : 0);
  const poses = [new Float32Array(POSE_SIZE), new Float32Array(POSE_SIZE)], now = new Float32Array(POSE_SIZE);
  let steps = 0;
  const hushed = (t: number, { quiet }: Beat) => Math.max(0, ...quiet.map(([from, to]) => smooth(from, from + .45, t) * (1 - smooth(to - .02, to + .05, t))));

  const push = createPusher(body, x, i, hushed, late, second, knees);
  function step(t: number, it: Beat) {
    push(t, it);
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
    { bone: 'Hips', what: 'position', at: () => now.subarray(BONES.length * 4) },
    // The palms lie flat, on the wood or on the floor.
    ...body.open.map(({ bone, q }) => ({ bone, what: 'quaternion' as const, at: () => q }))];
  return {
    x, at: body.at, clip, step, between,
    feeling(t: number, it: Beat): Feeling {
      const last = it.blows.findLast((b) => t >= b.t + late);
      if (hushed(t, it) > .5) return SCARED;
      if (last && t - last.t - late < .32) return face.hit;
      return odd || t % 3.1 >= 1.3 ? face.strain : WORRIED;
    },
    /** In the quiet they look at each other. */
    gaze(t: number, it: Beat) { if (hushed(t, it) > .5) rig.face.look(odd ? .8 : -.8, .2); else rig.face.look(0, 0); },
  };
}
const SCARED: Feeling = { mood: 'scared', strength: .85 }, WORRIED: Feeling = { mood: 'worried', strength: .85 };
/** Straining and hit. Low on purpose: at full strength the brows and the lids leave no eyes, seen from the TV's camera.
 *  Rada's brow is so light that any frown does it, so theirs is a fright with the teeth showing. */
const SET: Record<'strain' | 'hit', Feeling> = { strain: { mood: 'angry', strength: .3 }, hit: { mood: 'pain', strength: .35 } };
const FACES: Partial<Record<Character, typeof SET>> = { rada: { strain: { mood: 'scared', strength: .5 }, hit: SCARED } };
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
      // No ticks (nobody is there, or the net is slow): it stands and waits for them, never back.
      t = fresh || off > .4 ? Math.max(0, said) : off < -.4 ? t : t + Math.max(0, dt + Math.max(-.004, Math.min(.004, off * .05)));
      it = beats(moment.door, moment.since);
      rows.forEach((row, i) => {
        if (holders.has(row.who)) return;
        const rig = rigOf(row.who), stand = rows.filter((r) => !r.seated).map((r) => holders.get(r.who));
        if (!rig || row.seated && stand.some((h) => !h)) return;
        holders.set(row.who, createHolder(rig, row, i, rows.length > 2, row.seated ? stand as Holder[] : undefined));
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
