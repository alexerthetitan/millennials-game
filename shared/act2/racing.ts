// M-131: the filmed movements of the race (tools/moves/race.mjs, door.mjs), over the run and the walk they always have: they look about at
// the door, push the table, turn the radiator on, put out the light and hold their breath; he goes over the table, gropes about in the
// dark. Worked out by every screen for itself from the snapshot. Where the two stand, and the cameras: stage.ts.
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import { DOOR, RACE, SLIP_CLIP, type Catcher, type SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { LIGHT_OFF } from './chases.ts';
import { BEHIND, DIVE, GRABS, INSIDE, KNOB, SWITCH, tableAt, tableEdge, VALVE, WALL } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds of RacePush: standing, both hands on it, and leaning after it. */
const PUSH = { from: .1, on: .75, after: 1.5 } as const;
/** Seconds of RaceDive: over the edge and down again on the other side, sitting, and nearly up; metres he must be higher over the table. */
const OVER = { up: [.2, .42], down: [.8, .98], sits: 1.02, end: 1.4, by: .46 } as const;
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
  /** `from`: the tick the part began; `since`: when that was here (ms on the round's clock); `dived`: when he went off; `nearing`: how far his hand is out. */
  let part = '', from = 0, since = 0, dived = 0, nearing = 0, nearAt = 0, there: number | undefined, was: { his?: SlapPose; theirs?: SlapPose } = {}, left = was;
  return Object.assign(function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'race' ? state.moment : undefined;
    const { sebi } = state;
    if (!it || !sebi) { part = ''; was = left = {}; return undefined; }
    const you = at(it.who) ?? state.players.find((p) => p.character === it.who), ago = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (part !== it.part) {
      part = it.part; left = was; from = it.at; since = ago(it.at); there = undefined; nearing = 0; nearAt = now;
      if (part === 'falls') dived = since;
      else if (part === 'valve') dived ||= since - 1.4 * 1000;
      else dived = 0;
    } else if (from !== it.at) {
      // The scene waits for somebody (server/chase.ts): so do they.
      const by = (it.at - from) * TICK_MS;
      from = it.at; since += by; if (dived) dived += by;
    }
    const t = (now - since) / 1000, name = it.part;
    const pose = (who: Catcher, what: string, when: number, weight = 1, on?: { x: number; z: number; yaw: number }, body?: Intent): SlapPose | undefined => {
      const mine = clip(who, what);
      return mine && weight > 0 ? { clip: mine, t: Math.max(0, when), weight, x: on && body ? (on.x - body.x) * weight : 0, z: on && body ? (on.z - body.z) * weight : 0, turn: on && body ? wrap(on.yaw - body.yaw) * weight : 0, whole: true, eased: true } : undefined;
    };
    let his: SlapPose | undefined, theirs: SlapPose | undefined;
    if (name === 'door') {
      // Out of breath; their eyes go to the switch, to the table and back.
      theirs = pose(it.who, 'Scared', (t * 1.15) % 7, smooth((t - .7) / .35));
      const table = smooth((t - 1.35) / .25) * (1 - smooth((t - 2.35) / .25)), to = (a: number, b: number) => a + (b - a) * table;
      if (theirs) theirs.work = { upright: 0, look: { at: [to(SWITCH[0], 10), to(1.2, .5), to(SWITCH[2], 2)], share: .85 * smooth((t - .75) / .25) }, holds: {}, hands: {} };
    }
    else if (name === 'table' || name === 'falls' && t < .35) {
      // Both hands on the edge of the table, and with it as far as the arms go.
      const edge = tableEdge(), { x, z } = tableAt(it, it.at + t * HZ), k = z / .72, lets = name === 'falls' ? 1 - smooth(t / .15) : 1, w = smooth((t - .95) / .25) * lets || lets * +(name === 'falls');
      theirs = pose(it.who, RACE.push, PUSH.from + (PUSH.on - PUSH.from) * smooth((t - .95) / .42) + (PUSH.after - PUSH.on) * k, w, { x: BEHIND.x, z: BEHIND.z - .09 + .39 * k, yaw: Math.PI }, you);
      const holds = smooth((t - 1.05) / .3) * lets;
      // `Left` is on the picture's far side: they look along +z.
      const on = (side: 1 | -1) => ({ share: 1, held: holds, grasp: { at: [BEHIND.x + .24 * side + x, edge.y, edge.z + .07 * (1 - k) + z] as const, fingers: [0, -.5, .87] as const, palm: [0, -.87, -.5] as const, elbow: [.6 * side, .5, -.6] as const } });
      if (theirs) theirs.work = { upright: 0, look: { at: [sebi.x, 1.5, sebi.z], share: .7 * w }, holds: {}, hands: { Left: on(1), Right: on(-1) } };
    } else if (name === 'valve') {
      const w = smooth((t - .2) / .3), turns = smooth((t - .6) / .8);
      theirs = pose(it.who, RACE.push, PUSH.on - .25, w, { ...VALVE, yaw: -Math.PI / 2 }, you);
      if (theirs) theirs.work = { upright: 12, holds: { Right: 'Grip' }, hands: { Left: { share: 1, held: smooth((t - .25) / .35), grasp: { at: [11.68, .87, 2.68], fingers: [.85, 0, .5], palm: [0, -1, 0], elbow: [-.5, -.3, -.8] } }, Right: { share: 1, held: smooth((t - .25) / .35), grasp: { at: KNOB, fingers: [.9, -.2, .4 - turns * .8], palm: [0, -.6, -.8], elbow: [-.6, -.6, .6] } } } };
    } else if (name === 'dark' || name === 'past') {
      // First to the switch, then back against the wall with both hands before the mouth.
      const s = name === 'past' ? 9 : t, off = LIGHT_OFF / HZ, back = smooth((s - off - .1) / .4), up = Math.max(0, s - off - .35);
      theirs = pose(it.who, DOOR.hush, Math.min(.7, .05 + up) + .012 * Math.sin(now / 420), smooth((s - .2) / .2), { ...WALL, yaw: Math.PI * .8 * (1 - back) }, you);
      // They look into the room (-z) by then: round the belly, not through it, and over the mouth.
      const him = Math.max(-1.2, Math.min(1.2, Math.atan2(sebi.x - WALL.x, WALL.z - sebi.z))), looks = .35 * smooth((s - off - .5) / .4), c = Math.cos(him * looks), n = Math.sin(him * looks);
      const high = smooth((s - off - .2) / .45), faces = Math.PI * .8 * (1 - back), clear = (it.who === 'marica' ? .12 : .22) * smooth((s - off - .12) / .12), y = MOUTH.high[it.who];
      const ahead = (side: 1 | -1) => MOUTH.ahead + .025 * looks / .35 + (side < 0 ? .06 : 0);
      // Before the mouth, wherever their head turns after him.
      const covers = (side: 1 | -1) => ({ share: 1, shift: [-Math.sin(faces) * clear, 0, -Math.cos(faces) * clear] as const, held: high, grasp: { at: [WALL.x + n * ahead(side), y - (side < 0 ? .03 : 0), WALL.z - c * ahead(side)] as const, fingers: [-.6 * side * c, .8, -.6 * side * n] as const, palm: [-n, 0, c] as const, elbow: [.45 * side, -1, .7] as const } });
      if (theirs) theirs.work = { upright: 0, holds: s < off + .1 ? { Right: 'Press' } : {}, hands: s < off + .12 ? { Right: { share: 1, held: smooth((s - .3) / .3) * (1 - smooth((s - off - .02) / .1)), grasp: { at: SWITCH, fingers: [-.3, .5, .8], palm: [-.2, -.3, .9], elbow: [-.8, -.7, -.2] } } } : { Left: covers(-1), Right: covers(1) },
        look: { at: [sebi.x, 1.6, sebi.z], share: looks } };
      // Out of the light he comes in fast; then his arms go before him, to one side and the other.
      const gropes = name === 'past' ? 1 - smooth((t - 1.4) / .4) : smooth((t - 1.1) / .4), sweep = .3 + .22 * Math.sin((name === 'past' ? t + 4 : t) * 2.6);
      his = pose('sebi', RACE.grope, sweep, gropes);
      if (his) { delete his.whole; his.work = { bare: true, upright: 0, holds: {}, hands: {} }; }
      const tucks = name === 'dark' ? smooth((LEAF.from - sebi.z) / (LEAF.from - LEAF.till)) * (1 - smooth((t - 1.3) / .35)) : 0;
      if (tucks > 0) his = { ...NONE, weight: 1, ...(his ? { over: his } : {}), work: { bare: true, upright: 0, holds: {}, hands: { Left: side(sebi, -Math.sin(sebi.yaw), -Math.cos(sebi.yaw), tucks) } } };
      const shuts = smooth((t - 1.8) / .35);
      if (name === 'past' && shuts > 0) {
        // He has bumped into it: down to the knob, and shut.
        const turns = smooth((t - 2.25) / .5);
        his = pose('sebi', DOOR.bend, .62 * shuts, shuts, { ...VALVE, yaw: -Math.PI / 2 }, sebi);
        if (his) his.work = { bare: true, upright: 0, look: { at: KNOB, share: .7 * shuts }, holds: { Right: 'Grip' }, hands: { Left: { share: 1, shift: [0, 0, -.1 * shuts] }, Right: { share: 1, held: shuts, grasp: { at: KNOB, fingers: [.9, -.2, .4 - turns * .8], palm: [0, -.6, -.8], elbow: [-.6, -.6, .6] } } } };
      }
    }
    if (dived && (name === 'falls' || name === 'valve')) {
      // He runs into it, goes over it and rolls; sitting on the other side, he takes his time.
      const s = (now - dived) / 1000, when = s < OVER.sits ? s : rises(s - OVER.sits), [a, b] = OVER.up, [c, d] = OVER.down;
      his = pose('sebi', RACE.dive, when, smooth(s / .1), DIVE, sebi);
      if (his) {
        his.reach = FAR; his.rise = OVER.by * smooth((when - a) / (b - a)) * (1 - smooth((when - c) / (d - c))) + lifts(when);
        const on = CLEAR * smooth((when - .5) / .38);
        his.x -= Math.sin(DIVE.yaw) * on; his.z -= Math.cos(DIVE.yaw) * on;
        const face = you ? { at: [you.x, 1.4, you.z] as const, share: .7 * smooth((s - 1.7) / .5) } : undefined;
        his.work = { bare: true, upright: 0, holds: { Left: 'Open', Right: 'Open' }, ...(face ? { look: face } : {}), hands: {} };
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
    if ((name === 'table' || name === 'dark') && t < .3) theirs ??= eases(left.theirs, t / .3);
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
