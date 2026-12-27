// M-131: the filmed movements of the race (tools/moves/race.mjs, door.mjs), over the run and the walk they always have: they look about at
// the door, push the table, turn the radiator on, put out the light and hold their breath; he goes over the table, gropes about in the
// dark. Worked out by every screen for itself from the snapshot. Where the two stand, and the cameras: stage.ts.
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import { DOOR, RACE, SLIP_CLIP, type Catcher, type SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { CHASES } from '../chases.ts';
import { lostIn, stretch } from '../slowmo.ts';
import { DIVE, GRABS, INSIDE, KNOB, NORTH, SOUTH, tableEdge, VALVE } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds of RacePush: standing, and both hands on it. */
const PUSH = { from: .1, on: .75 } as const;
/** Seconds of RaceDive: over the edge and down again on the other side, sitting, and nearly up; metres he must be higher over the table. */
const OVER = { up: [.2, .42], down: [.8, .98], sits: 1.02, end: 1.4, by: .46 } as const;
/** He falls for it so many seconds after the press, and is that far into RaceDive: there is no room for a run between sofa and table. */
const FALLS = { at: .24, from: .42 } as const;
/** So much further than the filmed man (metres), or his back comes down through its edge. */
const CLEAR = .26;
/** How much of the filmed man's way he goes: there is a sofa behind the table. */
const FAR = .7;
/** The filmed man got up over soft ground: his left knee was in it. So much higher here (metres), by the seconds of RaceDive. */
const KNEE = [[.8, 0], [.9, .09], [1, .11], [1.05, .15], [1.1, .2], [1.15, .21], [1.2, .14], [1.25, .05], [1.3, .03]] as const;
const lifts = (t: number) => {
  const i = KNEE.findIndex(([at]) => at > t);
  if (i < 1) return i < 0 ? KNEE.at(-1)![1] : 0;
  const [a, from] = KNEE[i - 1], [b, to] = KNEE[i];
  return from + (to - from) * (t - a) / (b - a);
};
/** He sits a moment, comes up on his knee in one go, and stays there getting his breath (`s`: seconds since he sat). */
const rises = (s: number) => OVER.sits + .03 * smooth(s / .35) + .2 * smooth((s - .25) / .55) + (OVER.end - OVER.sits - .23) * smooth((s - .6) / 1.7);
/** The living room's open door stands on his left as he comes in: that arm stays at his side from here to there (metres). */
const LEAF = { from: 5.15, till: 4.9 } as const;
/** Seconds his hand takes to go out for them, at least. */
const NEARS = .22;
/** How far before them and how high (metres) their mouth is in DoorHush. */
const MOUTH = { ahead: .18, high: { alex: 1.49, rada: 1.57, marica: 1.58, klax: 1.41 } as Record<Character, number> } as const;
/** Losing one's balance backwards (SlipFallGetUp): so far into it, and how fast its feet run away from under it. Here they stay, and the
 *  body goes back. A pull at the shirt brings them upright again by so much. */
const REELS = { by: .115, feet: 2, chest: .03, tug: .06 } as const;
/** Seconds of the picture's time that `leap` lasts (the press before it is still on its way back to full speed), and `flee` until the press. */
const { leap, flee } = CHASES.race.parts, LEAPT = (leap.ticks - lostIn([{ at: 0, said: 0, slow: true }, ...stretch(leap, 0)], 0, leap.ticks)) / HZ;
const FLED = flee.do === 'press' ? (flee.marks[0][0] - lostIn([{ at: flee.marks[0][0], slow: true }], 0, flee.marks[0][0])) / HZ : 0;
const NONE: SlapPose = { clip: [], t: 0, weight: 0, x: 0, z: 0, turn: 0 };

/** What is left of a pose as it is let go, `u` 0-1. */
const eases = (from: SlapPose | undefined, u: number): SlapPose | undefined => {
  if (!from || u >= 1) return undefined;
  const k = 1 - smooth(u), { work } = from;
  return { ...from, weight: from.weight * k, x: from.x * k, z: from.z * k, turn: from.turn * k, ...(work ? { work: { ...work, upright: work.upright * k, ...(work.look ? { look: { ...work.look, share: work.look.share * k } } : {}),
    hands: Object.fromEntries(Object.entries(work.hands).map(([side, hand]) => [side, { ...hand, share: hand.share * k, ...(hand.held === undefined ? {} : { held: hand.held * k }) }])) } } : {}) };
};

/** His left arm down at his side, as he faces (x, z). */
const side = (him: { x: number; z: number }, x: number, z: number, held: number) =>
  ({ share: 1, held, grasp: { at: [him.x + z * .29, .92, him.z - x * .29] as const, fingers: [x * .3, -1, z * .3] as const, palm: [-z, 0, x] as const, elbow: [-x, 0, -z] as const } });

export function createRaceBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** `from`: the tick the part began; `since`: when that was here (ms on the round's clock); `nearing`: how far his hand is out. */
  let part = '', from = 0, since = 0, nearing = 0, nearAt = 0, there: number | undefined, was: { his?: SlapPose; theirs?: SlapPose } = {}, left = was;
  return Object.assign(function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'race' ? state.moment : undefined;
    const { sebi } = state;
    if (!it || !sebi) { part = ''; was = left = {}; return undefined; }
    const you = at(it.who) ?? state.players.find((p) => p.character === it.who), ago = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (part !== it.part) {
      part = it.part; left = was; from = it.at; since = ago(it.at); there = undefined; nearing = 0; nearAt = now;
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
    // Ready on both feet, now to one side, now to the other.
    const phase = (who: Catcher) => t * 6 + (who === 'sebi' ? 0 : 1.4);
    const ready = (who: Catcher, weight: number, on: { x: number; z: number }, yaw: number, body?: Intent) => pose(who, RACE.feint, .55 + .2 * Math.sin(phase(who)), weight, { x: on.x + .06 * Math.sin(phase(who) / 2), z: on.z, yaw }, body);
    const eye = you ? { at: [you.x, 1.55, you.z] as const, share: .8 } : undefined, his2 = { at: [sebi.x, 1.6, sebi.z] as const, share: .8 };
    if (name === 'circle' || name === 'fake') {
      // He goes for one side, then for the other, and stays there.
      const darts = name === 'circle' ? smooth((t - .45) / .12) * (1 - smooth((t - .85) / .1)) + smooth((t - 1.25) / .15) : smooth(t / .2), w = smooth(t / .2), up = name === 'circle' ? 0 : Math.PI;
      his = ready('sebi', darts, sebi, up, sebi); theirs = you && ready(it.who, w, you, Math.PI - up, you);
      if (his) his.work = { bare: true, upright: 0, ...(eye ? { look: eye } : {}), holds: {}, hands: {} };
      if (theirs) theirs.work = { upright: 0, look: his2, holds: {}, hands: {} };
    } else if ((name === 'leap' || name === 'round') && t < .8) {
      // Down to its edge with both hands, a jolt, and up again.
      const edge = tableEdge(), down = smooth(t / .16) * (1 - smooth((t - .22) / .16));
      theirs = pose(it.who, RACE.push, PUSH.from + (PUSH.on - PUSH.from) * smooth(t / .2), smooth(t / .1) * (1 - smooth((t - .24) / .24)), { x: SOUTH.x, z: SOUTH.z + .05, yaw: 0 }, you);
      const on = (side: 1 | -1) => ({ share: 1, held: down, grasp: { at: [SOUTH.x - .24 * side, edge.y, edge.z] as const, fingers: [0, -.5, -.87] as const, palm: [0, -.87, .5] as const, elbow: [-.6 * side, .5, .6] as const } });
      if (theirs) theirs.work = { upright: 0, look: his2, holds: {}, hands: { Left: on(1), Right: on(-1) } };
      if (name === 'round') { his = ready('sebi', 1 - smooth((t - .55) / .25), NORTH, Math.PI, sebi); if (his) his.work = { bare: true, upright: 0, ...(eye ? { look: eye } : {}), holds: {}, hands: {} }; }
    } else if (name === 'valve' || name === 'flee') {
      const last = name === 'flee', w = last ? 1 - smooth(t / .3) : smooth((t - .15) / .3), turns = last ? 1 : smooth((t - .6) / .8), held = last ? w : smooth((t - .2) / .35);
      theirs = pose(it.who, RACE.push, PUSH.on - .25, w, { ...VALVE, yaw: -Math.PI / 2 }, you);
      if (theirs) theirs.work = { upright: 12, holds: { Right: 'Grip' }, hands: { Left: { share: 1, held, grasp: { at: [11.68, .87, 2.68], fingers: [.85, 0, .5], palm: [0, -1, 0], elbow: [-.5, -.3, -.8] } }, Right: { share: 1, held, grasp: { at: KNOB, fingers: [.9, -.2, .4 - turns * .8], palm: [0, -.6, -.8], elbow: [-.6, -.6, .6] } } } };
    }
    // Seconds since he fell for it, over the parts that follow.
    const gone = name === 'leap' ? t : name === 'valve' ? LEAPT + t : name === 'flee' ? LEAPT + 2.2 + t : name === 'out' ? LEAPT + 2.2 + FLED + t : -1;
    if (gone >= 0) {
      // Over it, a roll; sitting on the other side he looks for what he jumped over, and then for them.
      const s = gone - FALLS.at + FALLS.from, when = s < OVER.sits ? s : rises(s - OVER.sits), [a, b] = OVER.up, [c, d] = OVER.down;
      if (gone < FALLS.at) his = ready('sebi', 1, NORTH, Math.PI, sebi);
      else his = pose('sebi', RACE.dive, when, smooth((gone - FALLS.at) / .16), DIVE, sebi);
      if (his && gone >= FALLS.at) {
        his.reach = FAR; his.rise = OVER.by * smooth((when - a) / (b - a)) * (1 - smooth((when - c) / (d - c))) + lifts(when);
        const on = CLEAR * smooth((when - .5) / .38);
        his.x -= Math.sin(DIVE.yaw) * on; his.z -= Math.cos(DIVE.yaw) * on;
        const them = smooth((s - 2.7) / .35), at = you ? [10.08 + (you.x - 10.08) * them, .45 + 1.05 * them, 1.97 + (you.z - 1.97) * them] as const : undefined;
        his.work = { bare: true, upright: 0, holds: { Left: 'Open', Right: 'Open' }, ...(at ? { look: { at, share: .8 * smooth((s - 1.35) / .35) } } : {}), hands: {} };
      }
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
