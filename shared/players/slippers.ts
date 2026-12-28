// M-130: the slipper's chase on both bodies: he takes it up from the floor and shakes it at them, strikes and throws; they start back, duck, and
// run bent under it. Filmed people (tools/moves/act1.mjs), worked out by every screen for itself from the snapshot; who walks where is the
// server's (server/act1.ts), and when what happens is in shared/act1/slipper.ts.
import { BENDS, FLIES, GRABS, GRASP, PICKS, REACH, reaches, SWAT, throws, UP } from '../act1/slipper.ts';
import type { ChaseView } from '../chases.ts';
import { HZ, type Character } from '../constants.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { facing, handed, leads, missed, mix, pose, smooth, swell, type Act } from './layers.ts';
import type { Catching } from './catching.ts';
import { CATCH_CLIP } from './catch/table.ts';
import { CAUGHT_CLIP, catchClip, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** Seconds of `Lift`: his hand is at the floor at 1.65, up again at the end; of `Toss`: it leaves his hand. */
const LIFT = { from: .3, to: 2.75 }, LETS = .86, WINDS = .38, TOSSED = 1.95;
/** Seconds of his slap at which the arm is furthest back, and how long it takes to get there. */
const BACK = .17, DRAWS = .7;
/** Seconds of `Duck`: standing, down, still down, up again; of `DuckRun`: upright, lowest, upright. */
const DUCK = { from: .22, down: .62, up: 1.6, to: 2.15 }, BENT = { from: .12, low: .74, to: 1.42 };
/** Seconds into the last part. */
const SHRUGS = 1.05;
/** Metres to the hall's middle while they are down. */
const ASIDE = .13;
/** `DuckRun` covers 2.9 m a second, the server moves them at 2.1 or a little more. */
const PACED = .76;
/** The clip's hand stops above a thing as low as a slipper: he bends so many degrees more, and the hand goes so many metres further, down to it. */
const DEEPER = -18, FURTHER = -.16;
/** Metres his hands stay from his trunk where the film's man is thinner than he is: before it and to the side. */
const OFF = { on: .09, side: .05 };
/** Metres his fist goes out to the side and up as he winds up: at his ear the slipper would be in his neck. */
const COCKS = { side: .21, up: .1 };
/** Metres his fist stays further out before him as the slap's arm comes round, and as it goes back: the toe of the slipper would be at his mouth. */
const SPARES = { side: .05, on: .13 };
/** Metres his fist stops short with the sole on their head; radians he looks past them on his right as they run by: the sole is to meet them, not the fist. */
const SHORT = .06, PAST = .32;

export function createSlippers(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** What the part before this one ended in, so that nothing jumps; `ducked`: since which tick they are down, `threw`: the tick he let go. */
  let key = '', before: { his: Act[]; theirs: Act[] } | undefined, was: { t: number; it: ChaseView } | undefined, ducked: number | undefined, threw: number | undefined, since = 0;
  /** The tick, without those they waited in this part for a phone that was gone: `ducked` and `threw` may lie before it. */
  const clock = (it: ChaseView, t: number) => t * HZ + (it.part === 'over' || it.part === 'thud' ? since : it.at);
  const looks = (at: Intent, share: number): SlapPose['work'] => ({ upright: 0, look: { at: [at.x, 1.55, at.z], share }, hands: {}, holds: { Right: 'Grip' } });

  function his(t: number, it: ChaseView, you: Intent, sebi: Intent): Act[] {
    const mark = it.marks?.[it.part === 'round' ? 1 : 0], fume = clip('sebi', 'Fume'), at = clock(it, t);
    // Shaken at them while he comes: from the moment he is up.
    const shakes = (s: number, weight: number, work = looks(you, .7)): Act => ({ clip: fume, t: Math.max(0, Math.min(1.96, s)), weight, top: true, work });
    // Off his trunk, once the throw is `s` seconds from his hand: the left one from the start, the right one as it comes down.
    const thrown = (s: number, share: number): SlapPose['work'] => {
      const falls = smooth((s - .3) / .3), clear = (side: number, k: number) => ({ share: smooth(k * 3), shift: [side * OFF.side * 1.4 * k, 0, OFF.on * .6 * k] as [number, number, number], own: true as const });
      const cocks = smooth((s + LETS - WINDS + .12) / .28) * (1 - smooth((s - .05) / .3)), down = clear(-1, falls);
      const right = { ...down, share: smooth((falls + cocks) * 3), shift: [down.shift[0] - COCKS.side * cocks, COCKS.up * cocks, down.shift[2]] as [number, number, number] };
      return { ...looks(you, share)!, hands: { Left: clear(1, smooth((s + LETS - WINDS) / .25)), Right: right } };
    };
    if (it.part === 'aims' || it.part === 'pick') {
      const s = (it.part === 'pick' ? t + PICKS / HZ : t) - BENDS / HZ, up = (UP - BENDS) / HZ, grabs = (GRABS - BENDS) / HZ;
      // (Up again his forearms would be in his belly.)
      const rises = smooth((s - grabs - .45) / .3);
      const dips = smooth((s - grabs + .75) / .65) * (1 - smooth((s - grabs - .1) / .5));
      // (Until he bends the arms are the clip's too: those of his line reach through the open door's leaf.)
      return [{ clip: clip('sebi', 'Lift'), t: LIFT.from, weight: s < .2 ? 1 : 0, top: true }, { clip: clip('sebi', 'Lift'), t: mix(LIFT.from, LIFT.to, Math.max(0, Math.min(1, s / up))), weight: smooth((s + .1) / .3) * (1 - smooth((s - up + .15) / .35)), work: { holds: { Right: 'Grip' }, upright: DEEPER * dips, hands: { Left: { share: smooth(rises * 3), shift: [OFF.side * rises, 0, OFF.on * rises], own: true }, Right: { share: smooth((dips + rises) * 3), shift: [-OFF.side * rises, FURTHER * dips, OFF.on * rises], own: true } } } }, shakes(s - up, smooth((s - up) / .35) * (1 - smooth((s - up - 1.7) / .3)))];
    }
    // The flat of it, from the side, `s` seconds after it is at their head: the arm goes back slowly, and comes round as in the film.
    const flat = (s: number): Act => {
      const { hit, end } = CATCH_CLIP, out = swell(s + .42, .2, .27, .12) + swell(s - .06, .08, .16, .35), on = swell(s + .1, .1, .16, .12);
      return { clip: clip('sebi', catchClip(it.who)), t: s < BACK - hit ? BACK * Math.max(0, 1 + (s - BACK + hit) / DRAWS) : Math.min(end, hit + s), weight: smooth((s - BACK + hit + DRAWS) / .35) * (1 - smooth((s - .35) / .4)), top: true, work: { ...looks(you, .5)!, hands: { Right: { share: smooth((out + on) * 3), shift: [-SPARES.side * out, 0, SPARES.on * out - SHORT * on], own: true } } } };
    };
    if (it.part === 'cut' && mark) return [flat(t - (mark.at - it.at + SWAT) / HZ)];
    // After them as they run past, and he turns with them.
    if (it.part === 'round' && mark) return [{ ...flat(t - (mark.at - it.at + GRASP) / HZ), on: { x: sebi.x, z: sebi.z, yaw: facing(sebi, you) - PAST } }];
    if (throws(it.part) && mark) {
      // (Shaken before him as he runs after them, too: the arm of the run swings behind him into the door's frame.)
      const s = t - (mark.at - it.at + REACH - FLIES) / HZ;
      return [...(it.part === 'low' ? [shakes(t + .2, smooth(t / .25), thrown(s, .7))] : it.part === 'door' ? [shakes(t - .45, smooth((t - .45) / .3), thrown(s, .7))] : []), { clip: clip('sebi', 'Toss'), t: Math.max(0, Math.min(TOSSED, LETS + s)), weight: smooth((s + LETS - WINDS) / .25) * (1 - smooth((s - TOSSED + LETS) / .3)), work: thrown(s, .6) }];
    }
    // It missed: his empty hand after it.
    if (it.part === 'over' || it.part === 'thud') { const s = threw === undefined ? t : (at - threw) / HZ - 1.1; return [shakes(s, smooth((t - .05) / .3) * (1 - smooth((t - 1.1) / .4)))]; }
    // At them, shaking his fist; the film ends before he has them, and the game's own catch follows.
    if (it.part === 'caught') return [shakes(t + .15, smooth(t / .25))];
    return [];
  }
  /** He has gone: a shrug after him. */
  const shrugs = (who: Character, t: number): Act => ({ clip: clip(who, 'MxShrug'), t: Math.max(0, t - SHRUGS), weight: smooth((t - SHRUGS) / .3) * (1 - smooth((t - SHRUGS - 1.2) / .3)), top: true });
  function theirs(who: Character, t: number, it: ChaseView, sebi: Intent, you: Intent): Act[] {
    const scared = clip(who, 'Scared'), struck = clip(who, CAUGHT_CLIP), at = clock(it, t), mark = it.marks?.[it.part === 'round' ? 1 : 0], flinch = (s: number, weight: number, long = .7): Act => ({ clip: scared, t: .25 + Math.max(0, Math.min(1.4, s)), weight: weight * swell(s, .18, long, .4), top: true, work: { upright: 0, look: { at: [sebi.x, 1.6, sebi.z], share: .6 }, hands: {}, holds: {} } });
    const wrong = missed(it, t);
    // The head goes with the blow, a hand up to it, then the look at him.
    const blow = (s: number, into = .1): Act => ({ clip: struck, t: Math.max(CATCH_CLIP.hit - .06, Math.min(CATCH_CLIP.end, CATCH_CLIP.hit + s)), weight: smooth((s + .01) / into) * (1 - smooth((s - .7) / .4)), top: true });
    // It has them on the forehead: the head goes back.
    const bonk = (s: number): Act => ({ clip: clip(who, 'Reel'), t: Math.max(0, Math.min(1.05, s * 1.4)), weight: swell(s + .05, .1, .75, .5), top: true, work: { upright: 6, look: { at: [sebi.x, 1.6, sebi.z], share: smooth((s - .3) / .3) }, hands: {}, holds: {} } });
    // From behind: head and shoulders go forward.
    const thump = (s: number): Act => ({ clip: scared, t: .25 + Math.max(0, Math.min(1.4, s)), weight: swell(s + .05, .1, .3, .5), top: true, work: { upright: -30, hands: {}, holds: {} } });
    if (it.part === 'caught') return [flinch(t, .8, 1.5)];
    if (it.part === 'cut') {
      // A start back from his arm, hands up; too late: it has them on the shoulder.
      const mine = mark?.hit && mark.said !== undefined ? t - (mark.said - it.at) / HZ : -1;
      return [...(mine >= 0 ? [{ clip: clip(who, 'Reel'), t: Math.min(1.05, mine), weight: swell(mine, .15, .75, .4), top: true as const, work: { upright: -8, look: { at: [sebi.x, 1.6, sebi.z] as [number, number, number], share: 1 }, hands: {}, holds: {} } }] : []), ...(wrong.length ? [blow(t - ((mark!.at - it.at) + SWAT) / HZ)].map((act) => ({ ...act, weight: act.weight * smooth((wrong[0] - .03) / .08) })) : [])];
    }
    // Too late the first time: a start. The second time: it has them on the head as they run past.
    if (it.part === 'round') return [...(it.marks?.[0]?.hit === false ? [flinch(t - ((it.marks[0].said ?? it.marks[0].at) - it.at) / HZ, .8, .45)] : []), ...(mark?.hit === false ? [blow(t - (mark.at - it.at + GRASP) / HZ, .16)] : [])];
    const hits = reaches(it);
    if (it.part === 'door' && mark && hits !== undefined) {
      if (mark.hit && mark.said !== undefined) {
        // Lowest as it passes; one who was late goes down faster.
        const lands = hits / HZ, need = (BENT.low - BENT.from) / PACED, from = Math.max((mark.said - it.at) / HZ, lands - need), rate = (BENT.low - BENT.from) / Math.max(.1, lands - from);
        const s = t < lands ? BENT.from + Math.max(0, t - from) * rate : BENT.low + (t - lands) * PACED;
        return [{ clip: clip(who, 'DuckRun'), t: Math.min(BENT.to, s), weight: smooth((t - from + .02) / .14) * (1 - smooth((s - BENT.to + .14) / .14)),
          // Bent down an arm swings wide: clear of the hall's radiator.
          on: { x: you.x - ASIDE * smooth((t - from) / .3) * (1 - smooth((s - BENT.to + .6) / .5)), z: you.z, yaw: you.yaw } }];
      }
      return wrong.length ? [thump(t - hits / HZ)] : [];
    }
    if (it.part === 'low' && wrong.length && hits !== undefined) return [bonk(t - hits / HZ)];
    if ((it.part === 'low' || it.part === 'over') && ducked !== undefined) {
      const s = (at - ducked) / HZ + DUCK.from;
      return [...(it.part === 'over' ? [shrugs(who, t)] : []), { clip: clip(who, 'Duck'), t: Math.min(DUCK.to, s), weight: smooth((s - DUCK.from) / .15) * (1 - smooth((s - DUCK.to + .3) / .3)), work: { upright: 0, look: { at: [sebi.x, 1.5, sebi.z], share: .6 * smooth((s - 1.3) / .4) }, hands: {}, holds: {} } }];
    }
    if (it.part === 'over' || it.part === 'thud') return [shrugs(who, t)];
    return [];
  }

  /** `at`: where somebody is drawn, undefined when they are not. `beat`: the tick with the part between two (the timeline's `at`). */
  return function update(state: Snapshot, at: (who: Character) => Intent | undefined, beat = state.tick): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'slipper' ? state.moment : undefined, { sebi } = state, you = it && at(it.who);
    if (!it?.stand || !sebi || !you || !['Lift', 'Toss', 'Fume', catchClip(it.who)].every((name) => clip('sebi', name)) || !['Duck', 'DuckRun', 'Reel', 'Scared', 'MxShrug', CAUGHT_CLIP].every((name) => clip(it.who, name))) { key = ''; was = before = undefined; ducked = threw = undefined; return undefined; }
    const t = Math.max(0, (beat - it.at) / HZ), hits = reaches(it);
    // (Up from the floor is one film with taking aim at it: nothing to blend.)
    if (it.part !== key) { before = was && !(key === 'aims' && it.part === 'pick') && { his: his(was.t, was.it, you, sebi), theirs: theirs(it.who, was.t, was.it, sebi, you) } || undefined; key = it.part; since = it.at; }
    if (hits !== undefined) { threw = it.at + hits - FLIES; ducked = it.part === 'low' && it.marks![0].hit ? it.marks![0].said : undefined; }
    else if (it.part !== 'over' && it.part !== 'thud') threw = ducked = undefined;
    was = { t, it };
    const left = before ? 1 - smooth(t / .3) : 0, under = (acts: Act[] | undefined, over: Act[]) => {
      if (!(left > 0) || !acts) return over;
      // Under a whole body it stays; under arms alone, or nothing, it goes with the time.
      const whole = Math.max(0, ...over.map((act) => act.top ? 0 : act.weight)), stays = left + (1 - left) * whole ** 3;
      return handed([...acts.map((act) => ({ ...act, weight: act.weight * stays })), ...over.map((act) => ({ ...act, weight: act.weight * (1 - left) }))], leads(acts), leads(over), left);
    };
    const mine = pose(under(before?.his, his(t, it, you, sebi)), sebi), caught = pose(under(before?.theirs, theirs(it.who, t, it, sebi, you)), you);
    if (!mine && !caught) return undefined;
    const idle = (who: Catcher): SlapPose => ({ clip: clip(who, who === 'sebi' ? 'Lift' : 'Duck')!, t: 0, weight: 0, x: 0, z: 0, turn: 0 });
    return { victim: it.who, sebi: mine ?? idle('sebi'), caught: caught ?? idle(it.who) };
  };
}
