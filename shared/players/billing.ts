// M-130: the bill's chase on both bodies: he comes in reading it, shakes it at them when something goes wrong, has a sniff and goes; they throw the
// blanket over the hot radiator and pat it straight, or sit on it until it burns. Filmed people (tools/moves/act1.mjs), worked out by every
// screen for itself from the snapshot; who walks where is the server's (server/act1.ts), and when what happens is in shared/act1/bill.ts.
import { BROADER, CARRIED, jumps, leaves, LETS_GO, lifted, PATS, SEAT, seatAt, STOOPS, TAKES, TURNS, UPRIGHT } from '../act1/bill.ts';
import { FOLDED, radiatorAt } from '../act1/blanket.ts';
import type { ChaseView } from '../chases.ts';
import { ACT1_CHASES } from '../chases-act1.ts';
import { HZ, type Character } from '../constants.ts';
import { windows } from '../level/apartment.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from './catching.ts';
import { mix, pose, smooth, swell, type Act } from './layers.ts';
import { catchClip, type Catcher, type SlapClip } from './slaps.ts';
import { PLAYER_MODELS } from './models.ts';
import type { SlapPose } from './slapping.ts';

export const BILL_HIS = ['Lift', 'Fume'], BILL_THEIRS = ['Flush', 'Spread', 'Perch', 'Reel', 'Scared', 'MxShrug'];
/** Seconds of `Flush`: upright, hand at the floor, upright. Of `Spread`: hands before the chest, out over it, back; again; back. Of `Perch`: standing, against the sill's edge, more of their weight on it; from there up again, and standing. (Not down on the seat it was filmed on: the sill stands out over the radiator, and went through whoever sat that far back.) */
const STOOP = { from: 0, low: 1.15, up: 2.3 }, SPREAD = { warm: .3, held: .56, out: .96, back: 1.42, pat: 2.24, end: 2.4 }, PERCH = { from: .2, down: .58, to: .8, rises: 4.95, stands: 5.6 };
/** Of `Lift`: his hand up before him with the paper; bent forward a little, for a sniff. */
const READS = 2.8, SNIFF = .5;
/** Metres the hands are lower than in the film: the radiator is lower than what that person was at. */
const LOWER = -.2;
/** Their hands beside and before the hips as they sit, not in them: the one filmed was narrower. */
const LAP = { Left: { share: 1, own: true as const, shift: [.1, .03, .1] as [number, number, number] }, Right: { share: 1, own: true as const, shift: [-.1, .03, .1] as [number, number, number] } };
/** Their hands on the window sill's edge as they sit against it: metres its edge stands before the radiator's front, the palms behind that edge and to each side; degrees they sit up. */
const SILL = { out: .124, behind: .045, side: .27 } as const, SITS_UP = 10;
/** Palms on the blanket: metres before the radiator's front, over the floor and to each side, before and after it is patted; degrees they bend for it. */
const RESTS = { out: .095, y: [.63, .54], side: [.15, .24] } as const, LEANS = -48;
/** Out of his sight, both palms on what is burnt: metres behind them and to each side, its height as a share of theirs; seconds after they are up until they let go of it. */
const BURNT = { back: .15, side: .1, high: .49, till: 1.15 } as const;
/** Up from the hot radiator: how fast, how long until they sit down again, and until they sit (seconds): before that nothing has them up anew. */
const UPS = 1.6, STANDS = .85, SEATED = 1.6, RISEN = (PERCH.stands - PERCH.rises) / UPS;
/** How fast they sit down; degrees he bends over the paper: the film's hips do, his walk. */
const SITS = .9, STOOPED = -14, /** Metres his hands are further from him than in the film. */ OFF = .17;

export function createBilling(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** `slip`: when the last thing went wrong, in ticks of the scene (`since` waits with it when a phone is gone). */
  let key = '', before: { his: Act[]; theirs: Act[] } | undefined, was: { t: number; it: ChaseView } | undefined, closer = 0, slip = -999, /** Since when he shakes it at them, and since when they are up. */ cross = -999, rose = -999, halfway = false;

  function his(t: number, it: ChaseView, you: Intent, sebi: Intent, tick: number): Act[] {
    const fume = clip('sebi', 'Fume'), lift = clip('sebi', 'Lift'), ahead = (d: number, y: number): [number, number, number] => [sebi.x - Math.sin(sebi.yaw) * d, y, sebi.z - Math.cos(sebi.yaw) * d];
    // At them, shaking it; the film ends before he has them, and the game's own catch follows.
    if (it.part === 'caught') return [{ clip: fume, t: Math.min(1.96, t + .15), weight: smooth(t / .25), top: true, work: { upright: 0, look: { at: [you.x, 1.6, you.z], share: .8 }, /* (As he runs his thigh comes up to it.) */ hands: { Right: { share: 1, shift: [-.04, .14, .1], own: true } }, holds: { Right: 'Grip' } } }];
    // The paper up before his eyes, his hand never quite still; every few lines a look at them.
    const since = (tick - it.since) / HZ, peek = it.part === 'comes' ? 0 : swell((since + 1.2) % 2.6, .3, .8, .3) * (it.part === 'sniffs' ? 1 - smooth(t / .3) : 1);
    // (The film's hands are so near the chest that his forearms would be in it.)
    const off = { share: 1, shift: [0, -.05, OFF] as [number, number, number], own: true as const };
    // (Something else goes wrong meanwhile: he goes on, and does not begin anew.)
    const s = (tick - it.since - cross) / HZ, angry = it.part === 'sniffs' ? 0 : smooth(s / .25) * (1 - smooth(((tick - it.since - slip) / HZ - 1.3) / .4));
    const reads: Act = { clip: lift, t: READS + .1 * Math.sin(since * 1.7), weight: 1, top: true, work: { upright: STOOPED, look: peek > .5 ? { at: [you.x, 1.5, you.z], share: .7 * (peek * 2 - 1) } : { at: ahead(.5, 1.1), share: .7 * (1 - peek * 2) }, hands: { Left: off, /* (Held at them lower down, it comes near his knee.) */ Right: { ...off, shift: [-.03 * angry, -.05 + .16 * angry, OFF] } }, holds: { Right: 'Grip' } } };
    const shakes: Act = { clip: fume, t: s < 1.5 ? Math.max(0, s) : 1.5 + .4 * Math.sin((s - 1.5) * 3), weight: angry, top: true, work: { upright: 16, look: { at: [you.x, 1.5, you.z], share: .7 }, hands: {}, holds: { Right: 'Grip' } } };
    if (it.part !== 'sniffs') return [reads, shakes];
    // His nose over it, down and up; a look at them, a long one after something went wrong; then off, reading again. (His head is his own again before he turns.)
    const away = leaves(it) / HZ, dips = swell(t - .1, .45, .7, .4), hot = radiatorAt(it.stand!.room, it.stand!), them = t > .95;
    return [reads, { clip: lift, t: SNIFF * dips, weight: smooth(t / .3) * (1 - smooth((t - away + .2) / .3)), top: true, work: { upright: 0, look: { at: them ? [you.x, 1.55, you.z] : [hot.x, .7, hot.z], share: them ? .8 * smooth((t - .95) / .25) * (1 - smooth((t - away + .3) / .25)) : .7 * (1 - smooth((t - .7) / .25)) }, hands: {}, holds: { Right: 'Grip' } } }];
  }

  function theirs(who: Character, t: number, it: ChaseView, sebi: Intent, tick: number, you: Intent): Act[] {
    const hot = radiatorAt(it.stand!.room, it.stand!), s = t * HZ, spread = clip(who, 'Spread'), at: SlapPose['work'] = { upright: 0, look: { at: [sebi.x, 1.6, sebi.z], share: .6 }, hands: {}, holds: {} };
    const over = (down: number): SlapPose['work'] => ({ upright: 0, look: { at: [hot.x, .7, hot.z], share: .6 }, hands: { Left: { share: 1, own: true, shift: [.1, down, .03] }, Right: { share: 1, own: true, shift: [-.1, down, .03] } }, holds: {} });
    // Bent over it, the palms flat on its front below the edge (the window sill stands out over the radiator): `down`: smoothed down and out, `off`: lifted from it (and away from the sill before the arms fall).
    const rests = (held: number, down: number, off: number): SlapPose['work'] => {
      const out = { x: Math.sin(hot.yaw), z: Math.cos(hot.yaw) }, side = mix(...RESTS.side, down), y = mix(...RESTS.y, down) + off * .1, near = Math.min(1, Math.hypot(you.x - hot.x, you.z - hot.z) / SEAT.throws), far = RESTS.out + off + .2 * (1 - near);
      const flat = (way: 1 | -1) => ({ share: 1, held, grasp: { at: [hot.x + out.x * far - out.z * side * way, y, hot.z + out.z * far + out.x * side * way] as [number, number, number], fingers: [-out.x * .4, -1, -out.z * .4] as [number, number, number], palm: [-out.x, 0, -out.z] as [number, number, number] } });
      return { upright: LEANS * held * near, look: { at: [hot.x, .7, hot.z], share: .6 }, hands: { Left: flat(1), Right: flat(-1) }, holds: {} };
    };
    // The folded blanket: taken by its two short sides, and as they come up it lies on their hands. (props.ts has it where the hands are.) `lets`: when they let go.
    const carries = (weight: number, lets: number): SlapPose['work'] => {
      const { up, under } = lifted(s), swings = smooth((s - lets + 7) / 7), high = CARRIED.high * PLAYER_MODELS[who].height / 1.76, y = mix(FOLDED.h * .45, 0, under) + high * up + .04 * swings + .006 * Math.sin(t * 5) * up, out = mix(CARRIED.floor, CARRIED.out, up) + .14 * swings;
      // (Down beside their knees, not through them.)
      const wide = 1 - smooth((s - TAKES + 5) / 5);
      const flat = (way: 1 | -1) => ({ share: 1 / weight, own: true as const, held: smooth((s - TAKES + 9) / 8) * (1 - smooth((s - lets - 1) / 4)), grasp: { at: [way * (mix(FOLDED.w / 2, .15, under) + .1 * wide), y, out + .03] as [number, number, number], fingers: [-way * .3 * under, mix(-.7, .05, under), mix(.7, 1, under)] as [number, number, number], palm: [-way * mix(1, .3, under), under, 0] as [number, number, number], ...(under < 1 ? { elbow: [way, .3 - 1.3 * under, -.2] as [number, number, number] } : {}) } });
      return { upright: 0, look: { at: [hot.x, .7, hot.z], share: .6 * smooth((s - TURNS) / 8) / weight }, hands: { Left: flat(1), Right: flat(-1) }, holds: { Left: 'Open', Right: 'Open' } };
    };
    // Warming their hands over it; then he is there.
    if (it.part === 'comes') return [{ clip: spread, t: SPREAD.warm + .12 * Math.sin(t * 2.2), weight: 1 - smooth((t - 1) / .35), top: true, work: over(LOWER) }, { clip: clip(who, 'Scared'), t: .25 + Math.max(0, Math.min(1.4, t - .9)), weight: .7 * swell(t - .9, .2, .8, .5), top: true, work: at }];
    if (it.part === 'cover') {
      const [first, second] = (it.marks ?? []).map((mark) => mark.at - it.at), bends = (s - STOOPS) / HZ, rate = (STOOP.low - STOOP.from) / ((TAKES - STOOPS) / HZ), rise = (STOOP.up - STOOP.low) / ((UPRIGHT - TAKES) / HZ);
      const down = s < TAKES ? STOOP.from + Math.max(0, bends) * rate : STOOP.low + (s - TAKES) / HZ * rise;
      // Up to the throw their arms weigh it; out with the mark, and in again.
      const waits = .05 * Math.sin(t * 5), lets = first + LETS_GO, pats = second + PATS, held = SPREAD.held + waits;
      const arms = s < lets - 7 ? held : s < lets ? mix(held, SPREAD.out, (s - lets + 7) / 7) : s < pats - 8 ? Math.min(SPREAD.back + waits * smooth((s - lets - 10) / 6), SPREAD.out + (s - lets) / HZ) : s < pats ? mix(SPREAD.back + waits, SPREAD.pat, (s - pats + 8) / 8) : Math.min(SPREAD.end, SPREAD.pat + Math.max(0, s - pats - 8) / HZ);
      // (While the picture is on him: server/act1.ts.)
      const leant = smooth((s - lets - 4) / 7);
      const bent = smooth((s - STOOPS) / 6) * (1 - smooth((s - UPRIGHT + 6) / 8)), stands = smooth((s - TURNS) / 9);
      return [{ clip: clip(who, 'Flush'), t: Math.min(STOOP.up, down), weight: bent, work: carries(Math.max(.02, bent), lets) },
        { clip: spread, t: arms, weight: stands * (1 - smooth((s - pats - 12) / 8)), top: true, work: leant > 0 ? rests(leant, smooth((s - pats) / 9), .05 * swell((s - pats + 7) / HZ, .2, .3, .15) + .14 * smooth((s - pats - 8) / 6) + .004 * (1 + Math.sin(t * 5))) : carries(Math.max(.02, stands), lets) }];
    }
    const chose = it.stand!.chose, seated = (on: number): Act['on'] => ({ ...seatAt(hot, mix(SEAT.feet, SEAT.hips + (BROADER[who] ?? 0), on)), yaw: hot.yaw + Math.PI });
    // Down on it with both hands, fingers over the edge: `held` 0 to 1.
    const leans = (held: number): SlapPose['work'] => {
      const far = SILL.out - SILL.behind - SEAT.hips - (BROADER[who] ?? 0), top = windows.find((one) => one.room === it.stand!.room)?.sill ?? .85;
      // (In the body's own frame, as `LAP` is.)
      const flat = (way: 1 | -1) => ({ ...LAP[way > 0 ? 'Left' : 'Right'], held, grasp: { at: [way * SILL.side, top, far] as [number, number, number], fingers: [way * .5, -.12, .8] as [number, number, number], palm: [0, -1, 0] as [number, number, number] } });
      return { ...at, upright: SITS_UP * held, hands: { Left: flat(1), Right: flat(-1) } };
    };
    const perch = (seconds: number, weight: number): Act => {
      // Down, and then from one side to the other, the longer the quicker.
      const sits = seconds - (PERCH.down - PERCH.from) / SITS, k = .5 - .5 * Math.cos(sits < 4 ? sits * (2 + .5 * sits) : 16 + (sits - 4) * 6);
      return { clip: clip(who, 'Perch'), t: sits < 0 ? PERCH.from + seconds * SITS : mix(PERCH.down, PERCH.to, k), weight, on: seated(1), work: leans(smooth((seconds - .35) / .3)) };
    };
    if (chose === 'sit' && (it.part === 'sit' || it.part === 'sniffs' || it.part === 'caught')) {
      // Too hot, or he has turned away: up as somebody gets up from there, and down again as they sit down, each to its end.
      const now = tick - it.since, up = (now - rose) / HZ, sits = it.part === 'sit' ? t : it.part === 'sniffs' ? t + ACT1_CHASES.bill.parts.sit.ticks / HZ : 9, stays = it.part === 'caught' || it.part === 'sniffs' && s >= jumps(it);
      // Straight from the sill to what hurts, and off it at the end.
      const burnt = (weight: number): SlapPose['work'] => {
        const to = smooth(up / .4), from = SILL.out - SILL.behind - SEAT.hips - (BROADER[who] ?? 0), top = windows.find((one) => one.room === it.stand!.room)?.sill ?? .85;
        const flat = (way: 1 | -1) => ({ share: up < .2 ? 1 : 1 / Math.max(.05, weight), own: true as const, held: 1 - smooth((up - BURNT.till) / .35), grasp: {
          at: [way * mix(SILL.side, BURNT.side, to), mix(top, PLAYER_MODELS[who].height * BURNT.high + .02 * Math.sin(up * 15 + way), to), mix(from, -BURNT.back - (BROADER[who] ?? 0), to)] as [number, number, number],
          fingers: [way * mix(.5, -.25, to), mix(-.12, -1, to), mix(.8, .1, to)] as [number, number, number], palm: [0, mix(-1, 0, to), mix(0, 1, to)] as [number, number, number], elbow: [way, .1, -.7] as [number, number, number] } });
        return { ...at, upright: SITS_UP * (1 - to), look: undefined, hands: { Left: flat(1), Right: flat(-1) } };
      };
      const cries = it.part === 'sniffs' && stays, rises = (weight: number): Act => ({ clip: clip(who, 'Perch'), t: Math.min(PERCH.stands, PERCH.rises + Math.max(0, up) * UPS), weight, on: seated(1), work: cries ? burnt(weight) : leans(stays ? 1 - smooth(up / .3) : 1 - smooth(up / .3) + smooth((up - STANDS - .35) / .3)) });
      const out = it.part === 'sniffs' && stays ? 1 - smooth((up - .6) / .35) : 1, gets = smooth(up / .12), starts = it.part === 'caught' ? smooth(t / .25) : it.part === 'sniffs' && stays ? swell(up, .2, BURNT.till, .35) : 0;
      const acts = up < STANDS || stays ? [...(gets < 1 ? [perch(sits, 1)] : []), rises(gets * out)] : up < sits ? [rises(1), perch(up - STANDS, smooth((up - STANDS) / .3))] : [perch(sits, smooth(sits / .35))];
      return [...acts, { clip: clip(who, 'Scared'), t: .25 + Math.max(0, Math.min(1.4, it.part === 'caught' ? t : up)), weight: starts, top: true, work: cries ? burnt(starts) : at, ...(cries ? { mouth: up < .55 ? 'D' : up < .95 ? 'E' : up < 1.2 ? 'F' : 'B' } : {}) }];
    }
    if (it.part === 'sniffs') { const after = t - jumps(it) / HZ; return [{ clip: clip(who, 'MxShrug'), t: Math.max(0, after), weight: swell(after, .25, .8, .3), top: true, work: at }]; }
    if (it.part === 'caught') return [{ clip: clip(who, 'Scared'), t: .25 + Math.min(1.4, t), weight: smooth(t / .25), top: true, work: at }];
    return [];
  }

  /** `at`: where somebody is drawn, undefined when they are not. `beat`: the tick with the part between two (the timeline's `at`). */
  return function update(state: Snapshot, at: (who: Character) => Intent | undefined, beat = state.tick): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'bill' ? state.moment : undefined, { sebi } = state, you = it && at(it.who);
    if (!it?.stand || !sebi || !you || ![...BILL_HIS, catchClip(it.who)].every((name) => clip('sebi', name)) || !BILL_THEIRS.every((name) => clip(it.who, name))) { key = ''; was = before = undefined; slip = cross = rose = -999; closer = 0; halfway = false; return undefined; }
    const t = Math.max(0, (beat - it.at) / HZ);
    if (it.part !== key) { before = was && { his: his(was.t, was.it, you, sebi, beat), theirs: theirs(it.who, was.t, was.it, sebi, beat, you) }; key = it.part; }
    // (A page that has just come does not know when.)
    const now = beat - it.since;
    if (was && it.closer > closer) { if (now - slip > 1.7 * HZ) cross = now; slip = now; if (it.part === 'sit' && now - rose > SEATED * HZ) rose = now; }
    // Up for good.
    if (it.stand.chose === 'sit' && now - rose > STANDS * HZ && (it.part === 'caught' && !(was?.it.part === 'caught') || it.part === 'sniffs' && beat - it.at >= jumps(it) && !(was?.it.part === 'sniffs' && was.t * HZ >= jumps(it)))) {
      // Caught halfway down again: up from there, out of what they were in. (A page that comes in later has them up already.)
      const down = Math.min(1, ((now - rose) / HZ - STANDS) / (SEATED - STANDS));
      halfway = down < 1;
      rose = !was && it.part === 'sniffs' ? now - 3 * HZ : now - (1 - down) * RISEN * HZ;
    }
    closer = it.closer;
    was = { t, it };
    const left = before ? 1 - smooth(t / .3) : 0, under = (acts: Act[] | undefined, over: Act[]) => {
      if (!(left > 0) || !acts) return over;
      // He reads on: the same film before and after is not faded through itself (its hands would let go of the bill's place and jump back).
      if (acts[0]?.clip && acts[0].clip === over[0]?.clip && acts[0].weight === 1 && over[0].weight === 1 && Math.abs(acts[0].t - over[0].t) < .2)
        return [over[0], ...acts.slice(1).map((act) => ({ ...act, weight: act.weight * left })), ...over.slice(1).map((act) => ({ ...act, weight: act.weight * (1 - left) }))];
      const whole = Math.max(0, ...over.map((act) => act.top ? 0 : act.weight)), stays = left + (1 - left) * whole ** 3;
      return [...acts.map((act) => ({ ...act, weight: act.weight * stays })), ...over.map((act) => ({ ...act, weight: act.weight * (1 - left) }))];
    };
    const mine = pose(under(before?.his, his(t, it, you, sebi, beat)), sebi), sat = it.stand.chose === 'sit' && it.part !== 'sit' && !(halfway && it.part === 'caught'), caught = pose(under(sat ? undefined : before?.theirs, theirs(it.who, t, it, sebi, beat, you)), you);
    if (!mine && !caught) return undefined;
    const idle = (who: Catcher): SlapPose => ({ clip: clip(who, who === 'sebi' ? 'Lift' : 'Spread')!, t: 0, weight: 0, x: 0, z: 0, turn: 0 });
    return { victim: it.who, sebi: mine ?? idle('sebi'), caught: caught ?? idle(it.who) };
  };
}
