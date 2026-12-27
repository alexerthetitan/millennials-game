// M-131: the filmed movements of the race (tools/moves/race.mjs, door.mjs), over the run they always have: round the corners, the
// radiator, the dodge; he goes over the table; caught. Worked out by every screen for itself from the snapshot. Where the two stand, and the cameras: stage.ts.
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import { DOOR, RACE, SLIP_CLIP, type Catcher, type SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { CHASES } from '../chases.ts';
import { lostIn } from '../slowmo.ts';
import { DIVE, GRABS, INSIDE, KNOB, VALVE } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds of RacePush: on their way down to it, and so much further while they are at it: they never stand still. */
const BENT = { from: .3, comes: .08, turns: 1.1, pulls: .15, most: 1 } as const;
/** How much of the knob's turn is done when the ring closes, and the seconds of the picture's time until then (most of them pass at a quarter of the speed). */
const TURNS = { by: .3, over: .42 } as const;
/** The hand goes out to the knob from here on (seconds before the ring shows) until the ring closes: that is what the slow motion shows. */
const REACH = { before: .15, till: .44 } as const;
/** Seconds `into` lasts. */
const CAME = CHASES.race.parts.into.do === 'watch' ? CHASES.race.parts.into.ticks / HZ : 1;
/** RaceLeft and RaceRight: two steps from here on, so long, over so many metres; and RaceDodge, once. */
const STRIDE = { from: .12, long: .5, far: 1.32 } as const, DODGE = { long: .96, far: 2.5 } as const;
/** Seconds of RaceDive: over the edge and down again on the other side, sitting, and nearly up; metres he must be higher over the table. */
const OVER = { up: [.2, .42], down: [.8, .98], sits: 1.02, end: 1.4, by: .46 } as const;
/** He is off so many seconds into `leap`, that far into RaceDive: the run-up he has run. */
const FALLS = { at: .33, from: .36 } as const;
/** His legs come down on them so many seconds into `floored`. */
const HITS = .12, KNOCKED = .24;
/** So much further than the filmed man (metres), or his back comes down through its edge. */
const CLEAR = .26;
/** How much of the filmed man's way he goes. */
const FAR = .8;
/** The filmed man got up over soft ground: his left knee was in it. So much higher here (metres), by the seconds of RaceDive. */
const KNEE = [[.8, 0], [.9, .09], [1, .11], [1.05, .15], [1.1, .2], [1.15, .21], [1.2, .14], [1.25, .05], [1.3, .03]] as const;
const lifts = (t: number) => {
  const i = KNEE.findIndex(([at]) => at > t);
  if (i < 1) return i < 0 ? KNEE.at(-1)![1] : 0;
  const [a, from] = KNEE[i - 1], [b, to] = KNEE[i];
  return from + (to - from) * (t - a) / (b - a);
};
/** He sits a moment, comes up on his knee in one go, and stays there getting his breath (`s`: seconds since he sat). */
const rises = (s: number) => OVER.sits + .06 * smooth(s / .35) + .17 * smooth((s - .15) / .55) + (OVER.end - OVER.sits - .23) * smooth((s - .6) / 1.7);
/** The living room's open door stands on his left as he comes in: that arm stays at his side from here to there (metres). */
const LEAF = { from: 5.15, till: 4.9 } as const;
/** Seconds his hand takes to go out for them, at least. */
const NEARS = .22;
/** How far before them and how high (metres) their mouth is in DoorHush. */
const MOUTH = { ahead: .18, high: { alex: 1.49, rada: 1.57, marica: 1.58, klax: 1.41 } as Record<Character, number> } as const;
/** Losing one's balance backwards (SlipFallGetUp): so far into it, and how fast its feet run away from under it. Here they stay, and the
 *  body goes back. A pull at the shirt brings them upright again by so much. */
const REELS = { by: .115, feet: 2, chest: .03, tug: .06 } as const;
/** Seconds of the picture's time from the ring to the press, and that `leap` lasts. */
const { leap } = CHASES.race.parts, MARK = leap.do === 'press' ? leap.marks[0][0] : 0, LEAPT = (MARK - lostIn([{ at: MARK, slow: true }], 0, MARK)) / HZ;
const NONE: SlapPose = { clip: [], t: 0, weight: 0, x: 0, z: 0, turn: 0 };

/** What is left of a pose as it is let go, `u` 0-1. */
const eases = (from: SlapPose | undefined, u: number): SlapPose | undefined => {
  if (!from || u >= 1) return undefined;
  const k = 1 - smooth(u), { work } = from;
  return { ...from, ...(from.over ? { over: eases(from.over, u) } : {}), weight: from.weight * k, x: from.x * k, z: from.z * k, turn: from.turn * k, ...(work ? { work: { ...work, upright: work.upright * k, ...(work.look ? { look: { ...work.look, share: work.look.share * k } } : {}),
    hands: Object.fromEntries(Object.entries(work.hands).map(([side, hand]) => [side, { ...hand, share: hand.share * k, ...(hand.held === undefined ? {} : { held: hand.held * k }) }])) } } : {}) };
};

/** His left arm down at his side, as he faces (x, z). */
const side = (him: { x: number; z: number }, x: number, z: number, held: number) =>
  ({ share: 1, held, grasp: { at: [him.x + z * .29, .92, him.z - x * .29] as const, fingers: [x * .3, -1, z * .3] as const, palm: [-z, 0, x] as const, elbow: [-x, 0, -z] as const } });

export function createRaceBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** `from`: the tick the part began; `since`: when that was here (ms on the round's clock); `nearing`: how far his hand is out. */
  let part = '', from = 0, since = 0, nearing = 0, nearAt = 0, leapt = LEAPT, dodged: number | undefined, bentTo: number = BENT.from + BENT.comes + BENT.turns * TURNS.over, turnedTo: number = TURNS.by, reached = 1, trunk: SlapClip | undefined, there: number | undefined, was: { his?: SlapPose; theirs?: SlapPose } = {}, left = was;
  /** How they run: metres so far, how fast they turn (radians a second), which clip and how much of it. */
  const runs = Object.fromEntries((['you', 'him'] as const).map((who) => [who, { x: 0, z: 0, yaw: 0, at: -1e9, far: 0, turns: 0, weight: 0, side: 'left' as 'left' | 'right' }])) as Record<'you' | 'him', { x: number; z: number; yaw: number; at: number; far: number; turns: number; weight: number; side: 'left' | 'right' }>;
  return Object.assign(function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'race' ? state.moment : undefined;
    const { sebi } = state;
    if (!it || !sebi) { part = ''; was = left = {}; return undefined; }
    const you = at(it.who) ?? state.players.find((p) => p.character === it.who), ago = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (part !== it.part) {
      trunk = undefined;
      // How long the leap was on this page: a missed ring keeps it going longer, an early press makes it shorter.
      leapt = part === 'leap' ? Math.max(0, (ago(it.at) - since) / 1000) : LEAPT;
      part = it.part; left = was; from = it.at; since = ago(it.at); there = dodged = undefined; nearing = 0; nearAt = now;
    } else if (from !== it.at) {
      // The scene waits for somebody (server/chase.ts): so do they.
      const by = (it.at - from) * TICK_MS;
      from = it.at; since += by;
    }
    const t = (now - since) / 1000, name = it.part;
    const pose = (who: Catcher, what: string, when: number, weight = 1, on?: { x: number; z: number; yaw: number }, body?: Intent): SlapPose | undefined => {
      const mine = clip(who, what);
      return mine && weight > 0 ? { clip: mine, t: Math.max(0, when), weight, x: on && body ? (on.x - body.x) * weight : 0, z: on && body ? (on.z - body.z) * weight : 0, turn: on && body ? wrap(on.yaw - body.yaw) * weight : 0, whole: true, eased: true } : undefined;
    };
    let his: SlapPose | undefined, theirs: SlapPose | undefined;
    const sees = you ? { at: [you.x, 1.55, you.z] as const, share: .8 } : undefined;
    /** Round a corner as they run: filmed, by the metres they go (`runs`), and as much of it as they turn. */
    const bends = (who: 'you' | 'him', actor: Catcher, body: { x: number; z: number; yaw: number }): SlapPose | undefined => {
      const r = runs[who], far = Math.hypot(body.x - r.x, body.z - r.z), dt = (now - r.at) / 1000;
      if (dt > .2 || dt < -.2 || far > .8) { r.turns = 0; r.weight = 0; }
      // (The round's clock is set right now and then: a hair back is not another run.)
      else if (dt > 0) {
        r.far += far;
        const k = Math.min(1, dt * 9), fast = smooth((far / dt - 1.6) / .8);
        r.turns += (wrap(body.yaw - r.yaw) / dt - r.turns) * k;
        const want = fast * smooth((Math.abs(r.turns) - .7) / .7);
        if (r.weight < .05) r.side = r.turns > 0 ? 'left' : 'right';
        // The other way round: first out of this one.
        r.weight += Math.max(-dt * 5, Math.min(dt * 5, ((r.turns > 0) === (r.side === 'left') ? want : 0) - r.weight));
      }
      if (dt > 0 || r.weight === 0) Object.assign(r, { x: body.x, z: body.z, yaw: body.yaw, at: now });
      const mine = clip(actor, RACE[r.side]), u = r.far / STRIDE.far % 1, over = smooth((u - .78) / .22);
      if (!mine || r.weight <= 0) return undefined;
      const on = (t: number, weight: number): SlapPose => ({ clip: mine, t, weight, x: 0, z: 0, turn: 0, whole: true, eased: true });
      // Its last steps run over into its first.
      return { ...on(STRIDE.from + u * STRIDE.long, r.weight), ...(over ? { over: on(STRIDE.from + (u - 1) * STRIDE.long, over * r.weight) } : {}) };
    };
    const mine = you && bends('you', it.who, you), him = bends('him', 'sebi', sebi);
    // (Between two snapshots he stands where the page draws him.)
    if (name !== 'taken' && name !== 'floored') {
      theirs = mine; his = him;
      if (his && sees) his.work = { bare: true, upright: 0, look: sees, holds: {}, hands: {} };
    }
    if (you && (name === 'turn' || name === 'turned' || name === 'slips' || name === 'into' || name === 'lap' && t < .3)) {
      // One hand on it for hold, the other turns; and off they run.
      const came = name === 'into' ? t : name === 'turn' ? CAME + t : 9;
      const on = came < 9 ? smooth((came - CAME + REACH.before) / (REACH.before + REACH.till)) : name === 'turned' || name === 'slips' ? reached + (1 - reached) * smooth(t / .2) : name === 'lap' ? 1 - smooth(t / .25) : 1;
      const turns = name === 'lap' ? 1 : name === 'turned' ? turnedTo + (1 - turnedTo) * smooth(t / .45) : name === 'slips' ? turnedTo + (1 - turnedTo) * smooth((t - .35) / .3) : name === 'turn' ? TURNS.by * Math.min(1, Math.max(0, t) / TURNS.over) : 0, slip = name === 'slips' ? Math.sin(Math.min(1, t / .32) * Math.PI) : 0;
      const bend = BENT.from + BENT.comes * Math.min(1, came < 9 ? came / CAME : 1) + (name === 'turn' ? BENT.turns * Math.max(0, t) : 0), bowed = name === 'turned' || name === 'slips' ? Math.min(BENT.most, bentTo + BENT.pulls * t) : name === 'lap' ? Math.min(BENT.most, bentTo + BENT.pulls * .6) : bend;
      // Where the press found them: from there it goes on.
      if (name === 'turn') { bentTo = bend; turnedTo = turns; reached = on; }
      const bent = on > 0 ? pose(it.who, RACE.push, bowed, on, { ...VALVE, yaw: -Math.PI / 2 }, you) : undefined;
      if (bent) {
        bent.work = { upright: 12, look: { at: KNOB, share: .7 * on }, holds: { Right: 'Grip' }, hands: { Left: { share: 1, held: on, grasp: { at: [11.68, .87, 2.68], fingers: [.85, 0, .5], palm: [0, -1, 0], elbow: [-.5, -.3, -.8] } },
          Right: { share: 1, held: on, grasp: { at: [KNOB[0] - .09 * slip, KNOB[1] + .05 * slip, KNOB[2]], fingers: [.9, -.2, .4 - turns * .8], palm: [0, -.6, -.8], elbow: [-.6, -.6, .6] } } } };
        theirs = theirs ? { ...theirs, over: bent } : bent;
      }
    }
    // Seconds since he took off, over the parts that follow.
    const gone = name === 'leap' ? t : name === 'out' || name === 'floored' ? leapt + t : -1;
    if (gone >= FALLS.at) {
      // Over it, a roll, and with both hands off the floor he works himself up: he is on his knee when they are out.
      const s = gone - FALLS.at + FALLS.from, when = s < OVER.sits ? s : rises((s - OVER.sits) * .8), [a, b] = OVER.up, [c, d] = OVER.down;
      his = pose('sebi', RACE.dive, when, smooth((gone - FALLS.at) / .14), DIVE, sebi);
      if (his) {
        his.reach = FAR; his.rise = (OVER.by * smooth((when - a) / (b - a)) * (1 - smooth((when - c) / (d - c))) + lifts(when)) * his.weight;
        const on = CLEAR * smooth((when - .5) / .38);
        his.x -= Math.sin(DIVE.yaw) * on; his.z -= Math.cos(DIVE.yaw) * on;
        his.work = { bare: true, upright: 0, holds: { Left: 'Open', Right: 'Open' }, ...(sees ? { look: { ...sees, share: .8 * Math.max(1 - smooth((gone - FALLS.at) / .1), smooth((gone - FALLS.at - .14) / .15)) * (1 - smooth((when - .6) / .2)) } } : {}), hands: {} };
        // Both hands on the floor beside him; or, if he has them, one on their thigh.
        const hip = his.clip.find((b) => b.bone === 'Hips' && b.what === 'position')?.at(when), held = smooth((s - .86) / .2), [fx, fz] = [-Math.sin(DIVE.yaw), -Math.cos(DIVE.yaw)];
        if (hip && held > 0) {
          // (The clip's x and z are the model's, turned round.)
          const ax = -hip[0] * FAR, az = -hip[2] * FAR, hx = DIVE.x + ax * -fz - az * fx + fx * on, hz = DIVE.z + ax * fx - az * fz + fz * on;
          const down = (side: 1 | -1) => ({ share: 1, held, grasp: { at: (name === 'floored' && you && side > 0 ? [you.x + .02, .31, you.z - .2] : [hx + fz * .3 * side - fx * .05, .04, hz - fx * .3 * side - fz * .05]) as [number, number, number],
            fingers: [fx, -.1, fz] as const, palm: [0, -1, 0] as const, elbow: [fz * .8 * side - fx * .3, .3, -fx * .8 * side - fz * .3] as const } });
          his.work.hands = { Left: down(1), Right: down(-1) };
        }
        // Out of the corner he is still in.
        if (him && his.weight < 1) his = { ...him, x: his.x, z: his.z, turn: his.turn, work: his.work, over: his };
      }
    }
    if (you && name === 'out' && t < .8) {
      // A sharp one to the right, out from under his hands.
      const far = runs.you.far - (dodged ??= runs.you.far), dodge = pose(it.who, RACE.dodge, Math.min(DODGE.long, .1 + far / DODGE.far * DODGE.long), smooth(t / .1) * (1 - smooth((t - .5) / .25)));
      // Head and shoulders down under his arm: the legs run on.
      const all = clip(it.who, RACE.duck), duck = smooth(t / .1) * (1 - smooth((t - .34) / .3));
      if (dodge && all && duck > 0) dodge.over = { ...dodge, clip: (trunk ??= all.filter((b) => !/Hips|Leg|Foot|Toes/.test(b.bone))), t: Math.min(.5, .1 + t * 1.8), weight: duck, over: undefined };
      if (dodge) theirs = theirs ? { ...theirs, over: dodge } : dodge;
    }
    if (you && name === 'floored') {
      // He comes down on them: their feet go, and they sit there with him on their legs.
      const lies = .2 + (t - HITS) * 1.5;
      theirs = pose(it.who, SLIP_CLIP, lies < .95 ? Math.max(.2, lies) : .95 + .145 * (lies - .95), smooth((t - HITS) / KNOCKED), { x: you.x, z: you.z, yaw: DIVE.yaw + Math.PI }, you);
      if (theirs) theirs.work = { upright: 1.5 * (1 - Math.cos(Math.max(0, t - .6) * 5)), look: { at: [DIVE.x - Math.sin(DIVE.yaw) * 2, .6 + .35 * smooth((t - .5) / 1.2), DIVE.z - Math.cos(DIVE.yaw) * 2], share: .7 * smooth((t - HITS) / .3) }, holds: { Left: 'Open', Right: 'Open' }, hands: {} };
      // Until he is on them they run.
      if (mine && t < HITS + KNOCKED) theirs = theirs ? { ...mine, x: theirs.x, z: theirs.z, turn: theirs.turn, work: theirs.work, over: theirs } : mine;
    }
    if (name === 'taken' && you) {
      // He comes right up to them: their hands fly up and they shrink back. His fist closes on their shirt and pulls, twice; they hang back from it.
      const dx = sebi.x - you.x, dz = sebi.z - you.z, far = Math.hypot(dx, dz) || 1, x = dx / far, z = dz / far;
      if (far < GRABS + .1 && (you.z > 4.6 || sebi.z < INSIDE.z + .08)) there ??= now;
      const g = there === undefined ? 0 : Math.max(0, (now - there) / 1000 - Math.max(0, .3 - (there - since) / 1000)), shuts = g > .3, w = smooth((t - .3) / .25);
      const tugs = g > .45 && g < 1.09 ? Math.sin((g - .45) / .32 * Math.PI) ** 2 : 0, reels = REELS.by * (.35 * smooth((t - .3) / .3) + .65 * smooth(g / .32)) - REELS.tug * tugs;
      // Their chest, along the line to him.
      const back = -REELS.feet * reels, chest = back - REELS.chest, y = MOUTH.high[it.who] - .3 - .35 * reels, ahead = chest + .23 - .05 * smooth((g - .2) / .15);
      theirs = pose(it.who, SLIP_CLIP, reels, w);
      if (theirs) {
        theirs.x = x * back * w; theirs.z = z * back * w;
        // Up beside their shoulders, the palms to him: his fist comes in between.
        const wards = (side: 1 | -1) => ({ share: 1, held: w, grasp: { at: [you.x + x * (chest + .32) + z * .27 * side, y + .17 + .02 * tugs, you.z + z * (chest + .32) - x * .27 * side] as const,
          fingers: [x * .25, 1, z * .25] as const, palm: [x, -.1, z] as const, elbow: [z * .6 * side - x * .3, -1, -x * .6 * side - z * .3] as const } });
        theirs.work = { upright: 0, look: { at: [sebi.x, 1.65, sebi.z], share: .8 * smooth(t / .3) }, holds: { Left: 'Open', Right: 'Open' }, hands: { Left: wards(1), Right: wards(-1) } };
      }
      // His right hand goes out for them while he is still running up, open: no fist before him. Not before he
      // has turned to them, or it would go through himself. `by`: he leans in.
      const inside = you.z > 4.6 ? 1 : smooth((INSIDE.z + .08 - sebi.z) / .12), nears = Math.min(nearing + (now - nearAt) / 1000 / NEARS, Math.max(smooth(g / .3), smooth(((you.z > 4 ? 1.35 : 1.95) - far) / .55) * inside * smooth((Math.sin(sebi.yaw) * x + Math.cos(sebi.yaw) * z - .75) / .2) * (you.z > 4 ? smooth((t - .5) / .25) : 1), nearing)), by = .22 * smooth(g / .35);
      // Once out it stays out: it does not swing back with the run. And it takes its time: his chest comes round a little after his look.
      nearing = nears; nearAt = now;
      const tucks = you.z > 4 ? smooth((LEAF.from - sebi.z) / (LEAF.from - LEAF.till)) * smooth((sebi.z - 3.4) / .3) : 0, reach = Math.min(far - by - ahead, .56 + .5 * smooth(g / .3));
      if (nears > 0 || tucks) {
        const grab = there === undefined ? undefined : pose('sebi', DOOR.grab, Math.min(.5, g * 1.1), smooth(g / .25)), gropes = eases(was.his?.over, t / .3);
        his = { ...NONE, weight: 1, x: -x * by, z: -z * by, ...(grab ? { whole: true as const } : {}), ...(grab ?? gropes ? { over: grab ?? gropes } : {}), work: {
          bare: true, upright: 0, look: { at: [you.x, y + .3, you.z], share: .8 * smooth(g / .2) }, holds: shuts ? { Right: 'Fist' } : nears > .2 ? { Right: 'Open' } : {}, hands: {
            Right: { share: 1, held: nears, grasp: { at: [sebi.x - x * (by + reach), y, sebi.z - z * (by + reach)], fingers: [-x, .1, -z], palm: [-z * .7, -.7, x * .7], elbow: [z * .5, -.8, -x * .5] } },
            // The other one hangs at his side.
            Left: side(sebi, -Math.sin(sebi.yaw), -Math.cos(sebi.yaw), Math.max(tucks, smooth(g / .25))) } } };
      }
    }
    // A cut is not a jump: out of what they did in the picture before.
    if (t < .3) { theirs ??= eases(left.theirs, t / .3); his ??= name === 'taken' ? undefined : eases(left.his, t / .3); }
    if (name === 'taken') {
      // Out of what they were doing when he came: hands from the mouth, or up from the table.
      theirs = eases(was.theirs, t / .35) ?? theirs; his ??= eases(was.his, t / .3);
    } else was = { his, theirs };
    return { victim: it.who, sebi: his ?? NONE, caught: theirs };
  }, {
    /** The scene's tick with its part, as the bodies have it: what they push goes with their hands, not 20 times a second. */
    tick: (state: Snapshot, now: number) => part && state.moment?.kind === 'chase' && state.moment.part === part ? from + (now - since) / TICK_MS : state.tick,
  });
}
