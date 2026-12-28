// M-130: the slipper's chase on both bodies: he takes it up from the floor and shakes it at them, strikes and throws; they start back, duck, and
// run bent under it. Filmed people (tools/moves/act1.mjs; M-130b, whole bodies with the ways they go: tools/moves/slipper.mjs), worked out by every screen for itself from the snapshot; who walks where is the
// server's (server/act1.ts), and when what happens is in shared/act1/slipper.ts.
import { BENDS, FLIES, GRABS, GRASP, LANDS, PICKS, REACH, reaches, type Spot, spots, SWAT, throws, UP } from '../act1/slipper.ts';
import type { ChaseView } from '../chases.ts';
import { HZ, type Character } from '../constants.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { facing, handed, leads, missed, mix, pose, smooth, swell, wrap, type Act } from './layers.ts';
import type { Catching } from './catching.ts';
import { CATCH_CLIP } from './catch/table.ts';
import { CAUGHT_CLIP, type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** Seconds of `Lift`: his hand is at the floor at 1.65, up again at the end. */
const LIFT = { from: .3, to: 2.75 };
/** Seconds of `Swat`: from the step on, the slipper on their head, his own step back, the end. */
const BLOW = { from: .62, hit: 1.31, back: 2.25, to: 2.72 };
/** Seconds of `Hurl`: it leaves his hand; he has caught himself. */
const HURL = { lets: 1.43, to: 2.8 };
/** Seconds of `Guard`, `Leap` (standing, away) and `Crouch` (standing behind the hands, down, still down, up). */
const GUARD = { from: .3, to: .85 }, LEAP = { from: .42, to: 1.55 }, CROUCH = { stands: .35, from: .5, down: 1.18, up: 1.32, to: 2 };
/** Seconds of `Fake`: as far over as he leans; of `Dash`: he sets off. */
const FAKE = .42, DASH = { off: .35, to: 1.8 };
/** Metres to the side on their way out. */
const DOORWARD = .4;
/** Seconds of `DuckRun`: upright, lowest, upright; it covers 2.9 m a second, the server moves them slower. */
const BENT = { from: .12, low: .74, to: 1.42 }, PACED = .85;
/** Seconds into the last part. */
const SHRUGS = 1.05;
/** Metres to the hall's middle while they are down. */
const ASIDE = .13;
/** The clip's hand stops above a thing as low as a slipper: he bends so many degrees more, and the hand goes so many metres further, down to it. */
const DEEPER = -18, FURTHER = -.16;
/** Metres his hands stay from his trunk where the film's man is thinner than he is: before it and to the side. */
const OFF = { on: .09, side: .05 };
/** All of them, or none of it is played. */
const HIS = ['Lift', 'Fume', 'Swat', 'Hurl'], THEIRS = ['Guard', 'Leap', 'Crouch', 'Fake', 'Dash', 'DuckRun', 'Reel', 'Scared', 'MxShrug', CAUGHT_CLIP];

/** Arms and head over a whole body go along with it: else they would draw it back to where the server has it. */
function riding(acts: Act[], body: Intent): Act[] {
  let at: Spot = { x: body.x, z: body.z, yaw: body.yaw };
  return acts.map((act) => {
    if (act.top && !act.on) return { ...act, on: at };
    const on = act.on ?? body, w = act.weight > .001 ? act.weight : 0;
    at = { x: mix(at.x, on.x, w), z: mix(at.z, on.z, w), yaw: at.yaw + wrap(on.yaw - at.yaw) * w };
    return act;
  });
}

export function createSlippers(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** What the part before this one ended in, so that nothing jumps; `ducked`: since which tick they go down, `lands`: the tick it is over them. */
  let key = '', before: { his: Act[]; theirs: Act[] } | undefined, was: { t: number; it: ChaseView } | undefined, ducked: number | undefined, lands: number | undefined, since = 0;
  /** The tick, without those they waited in this part for a phone that was gone: `ducked` and `lands` may lie before it. */
  const clock = (it: ChaseView, t: number) => t * HZ + (it.part === 'over' || it.part === 'thud' ? since : it.at);
  const looks = (at: Intent, share: number): SlapPose['work'] => ({ upright: 0, look: { at: [at.x, 1.55, at.z], share }, hands: {}, holds: { Right: 'Grip' } });

  function his(t: number, it: ChaseView, you: Intent): Act[] {
    const mark = it.marks?.[it.part === 'round' ? 1 : 0], fume = clip('sebi', 'Fume');
    // Shaken at them while he comes: from the moment he is up.
    // (Up at them and shaken there: the clip lets the arm hang again after one shake.)
    const shakes = (s: number, weight: number, work = looks(you, .7)): Act => ({ clip: fume, t: s < .38 ? Math.max(0, s) : .38 + .15 * Math.sin((s - .38) * 7), weight, top: true, work });
    /** A whole body on its own way, `s` seconds of the clip. */
    const goes = (name: string, on: Spot, s: number, weight: number, share: number): Act => ({ clip: clip('sebi', name), t: s, weight, on, work: looks(you, share) });
    // The arm back, a long step, and down on them `s` seconds from now; it carries him on, and he steps back.
    const swat = (on: Spot, s: number, from = BLOW.from): Act => { const u = BLOW.hit + s; return goes('Swat', on, Math.max(.4, Math.min(BLOW.to, u)), smooth((u - from) / .32) * (1 - smooth((u - BLOW.back) / (BLOW.to - BLOW.back))), .45 * (1 - swell(s, .1, .8, .3))); };
    const hurl = (on: Spot, s: number, from = -1): Act => { const u = HURL.lets + s; return goes('Hurl', on, Math.max(0, Math.min(HURL.to, u)), smooth((u - from) / .3), .5); };
    if (it.part === 'aims' || it.part === 'pick') {
      const s = (it.part === 'pick' ? t + PICKS / HZ : t) - BENDS / HZ, up = (UP - BENDS) / HZ, grabs = (GRABS - BENDS) / HZ;
      // (Up again his forearms would be in his belly.)
      const rises = smooth((s - grabs - .45) / .3);
      const dips = smooth((s - grabs + .75) / .65) * (1 - smooth((s - grabs - .1) / .5));
      // (Until he bends the arms are the clip's too: those of his line reach through the open door's leaf.)
      return [{ clip: clip('sebi', 'Lift'), t: LIFT.from, weight: s < .2 ? 1 : 0, top: true }, { clip: clip('sebi', 'Lift'), t: mix(LIFT.from, LIFT.to, Math.max(0, Math.min(1, s / up))), weight: smooth((s + .1) / .3) * (1 - smooth((s - up + .15) / .35)), work: { holds: { Right: 'Grip' }, upright: DEEPER * dips, hands: { Left: { share: smooth(rises * 3), shift: [OFF.side * rises, 0, OFF.on * rises], own: true }, Right: { share: smooth((dips + rises) * 3), shift: [-OFF.side * rises, FURTHER * dips, OFF.on * rises], own: true } } } }, shakes(s - up, smooth((s - up) / .35))];
    }
    const places = spots();
    if (it.part === 'cut' && mark) { const s = t - (mark.at - it.at + SWAT) / HZ; return [shakes(t + .4, 1 - smooth((s + .75) / .3)), swat(places.swat, s)]; }
    // He falls for the feint; as they run past behind it he comes round, too late.
    if (it.part === 'round' && mark) { const s = t - (mark.at - it.at + GRASP) / HZ; return [shakes(t + .4, 1 - smooth((s + .75) / .3)), swat(places.late, s, .7)]; }
    if (throws(it.part) && mark) {
      const s = t - (mark.at - it.at + REACH - FLIES) / HZ;
      return it.part === 'low' ? [hurl(places.hurl, s)] : [shakes(t + .4, 1 - smooth((s + .53) / .3)), hurl(places.hall, s, .9)];
    }
    // It missed: his empty fist after them, as high as his face. (The clip shakes it before his belly.)
    if (it.part === 'over' || it.part === 'thud') return [{ ...shakes(0, smooth((t - .05) / .3) * (1 - smooth((t - 1.1) / .4)), { ...looks(you, .7)!, hands: { Right: { share: 1, shift: [0, .3, 0], own: true } }, holds: { Right: 'Fist' } }), t: .34 + .1 * Math.sin(t * 15) }];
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
    const places = spots(), watches = (share: number): SlapPose['work'] => ({ upright: 0, look: { at: [sebi.x, 1.6, sebi.z], share }, hands: {}, holds: {} });
    /** A whole body on its own way. */
    const goes = (name: string, s: number, weight: number, on?: Spot, share = .6): Act => ({ clip: clip(who, name), t: Math.max(0, s), weight, ...(on ? { on } : {}), work: watches(share) });
    /** Head and shoulders go with the blow, `s` seconds after it, so many degrees: forward (-) or back. (The lowest layer's handwork is what is done: layers.ts.) */
    const jolted = (act: Act, s: number, bends: number): Act => { const k = swell(s + .03, .12, .3, .5); return { ...act, work: { ...watches(.7 * (1 - k)), upright: bends * k } as SlapPose['work'] }; };
    // Behind their hands, ready for the next one.
    const ready = (s: number, weight: number): Act => goes('Crouch', CROUCH.stands * (.5 - .5 * Math.cos(s * 2.2)), weight, places.crouch);
    // It has them on the forehead: the head goes back.
    const bonk = (s: number): Act => ({ clip: clip(who, 'Reel'), t: Math.max(0, Math.min(1.05, s * 1.4)), weight: swell(s + .05, .1, .75, .5), top: true, work: { upright: 6, look: { at: [sebi.x, 1.6, sebi.z], share: smooth((s - .3) / .3) }, hands: {}, holds: {} } });
    // From behind: head and shoulders go forward.
    const thump = (s: number): Act => ({ clip: scared, t: .25 + Math.max(0, Math.min(1.4, s)), weight: swell(s + .05, .1, .3, .5), top: true, work: { upright: -30, hands: {}, holds: {} } });
    if (it.part === 'caught') return [flinch(t, .8, 1.5)];
    if (it.part === 'cut' && mark) {
      // They run into it: hands up, and away backwards as it comes down; too late: it has them on the head, and throws them back.
      const lands = (mark.at - it.at + SWAT) / HZ, late = mark.hit === false, s = mark.hit === undefined ? -1 : t - (late ? lands - .02 : ((mark.said ?? mark.at) - it.at) / HZ);
      // (Faster, the later they press: gone before it is there.)
      const pace = Math.max(1.4, Math.min(2.2, .7 / Math.max(.1, lands - t + s))), u = LEAP.from + Math.max(0, s) * (late ? 1.4 : pace), there = smooth((u - LEAP.to + .1) / .35);
      return [jolted(goes('Guard', Math.min(GUARD.to, GUARD.from + Math.max(0, t - .75)), smooth((t - .65) / .25), { ...places.meets, yaw: facing(places.meets, sebi) }), late ? t - lands : -1, -20),
        ...(s >= 0 ? [goes('Leap', Math.min(LEAP.to, u), smooth(s / .14), places.leap, .9), { ...goes('Guard', GUARD.to + Math.min(.65, s), .85 * smooth(s / .14) * (1 - there), undefined, .9), top: true as const }, ready(t, there)] : []), ...(late ? [blow(t - lands)] : [])];
    }
    if (it.part === 'round' && mark) {
      const [one] = it.marks!, first = t - ((one.said ?? one.at) - it.at) / HZ, falls = (mark.at - it.at + GRASP) / HZ, /* (Pressed much too early: they hold back, and it has them all the same.) */ begins = Math.max(((mark.said ?? mark.at) - it.at) / HZ, mark.hit === false ? falls - .5 : 0), gone = mark.hit === undefined ? Math.min(0, t - begins) : t - begins;
      // (The slipper on their head knocks them on.) Over to one side, as if round the table; and off along the other. (The last of the feint is the start of the run.)
      const leans = one.hit === undefined ? 0 : FAKE * smooth(first / .4), sets = one.hit === undefined ? 0 : smooth((gone + .5) / .22), struck = mark.hit === false ? Math.max(0, t - falls) : 0, u = gone < 0 ? Math.max(0, DASH.off + gone * .7) : DASH.off + gone * (mark.hit === false ? .95 : 1.2) + struck * .6;
      return [jolted(goes('Fake', leans, smooth((t - .2) / .3), places.fake), mark.hit === false ? t - falls : -1, -22), goes('Dash', Math.min(DASH.to, u), sets, /* (To the middle of the doorway.) */ { ...places.dash, z: places.dash.z - DOORWARD * smooth((u - 1) / .5) }, .5 * (1 - smooth(gone / .3))),
        ...(one.hit === false ? [flinch(first, .5 * (1 - sets), .45)] : []), ...(mark.hit === false ? [blow(t - falls)] : [])];
    }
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
    if (it.part === 'low' && hits !== undefined && ducked === undefined) return [jolted(ready(t, 1), wrong.length ? t - hits / HZ : -1, 24), ...(wrong.length ? [bonk(t - hits / HZ)] : [])];
    if ((it.part === 'low' || it.part === 'over') && ducked !== undefined && lands !== undefined) {
      // Down before it is there, however late; up again when it has flown.
      const now = at - ducked, need = Math.max(3, lands - ducked), flown = (at - lands - LANDS) / HZ, u = now < need ? mix(CROUCH.from, CROUCH.down, now / need) : flown < 0 ? CROUCH.down + .1 * smooth((now - need) / 8) : CROUCH.up + flown;
      return [...(it.part === 'over' ? [shrugs(who, t)] : []), ready(t, it.part === 'low' ? 1 : 0), { ...goes('Crouch', Math.min(CROUCH.to, u), smooth(now / 3) * (1 - smooth((u - CROUCH.to + .35) / .35)), places.crouch, .6 * smooth(flown / .3)) }];
    }
    if (it.part === 'over') return [shrugs(who, t)];
    return [];
  }

  /** `at`: where somebody is drawn, undefined when they are not. `beat`: the tick with the part between two (the timeline's `at`). */
  return function update(state: Snapshot, at: (who: Character) => Intent | undefined, beat = state.tick): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'slipper' ? state.moment : undefined, { sebi } = state, you = it && at(it.who);
    if (!it?.stand || !sebi || !you || !HIS.every((name) => clip('sebi', name)) || !THEIRS.every((name) => clip(it.who, name))) { key = ''; was = before = undefined; ducked = lands = undefined; return undefined; }
    const t = Math.max(0, (beat - it.at) / HZ), hits = reaches(it);
    // (Up from the floor is one film with taking aim at it: nothing to blend. Behind a cut to another picture neither.)
    if (it.part !== key) { before = was && !(key === 'aims' && it.part === 'pick') && !throws(it.part) && { his: his(was.t, was.it, you), theirs: theirs(it.who, was.t, was.it, sebi, you) } || undefined; key = it.part; since = it.at; }
    if (hits !== undefined) { lands = it.at + hits; ducked = it.part === 'low' && it.marks![0].hit ? it.marks![0].said : undefined; }
    else if (it.part !== 'over' && it.part !== 'thud') lands = ducked = undefined;
    was = { t, it };
    const left = before ? 1 - smooth(t / .3) : 0, under = (acts: Act[] | undefined, over: Act[]) => {
      if (!(left > 0) || !acts) return over;
      // Under a whole body it stays; under arms alone, or nothing, it goes with the time.
      const whole = Math.max(0, ...over.map((act) => act.top ? 0 : act.weight)), stays = left + (1 - left) * whole ** 3;
      return handed([...acts.map((act) => ({ ...act, weight: act.weight * stays })), ...over.map((act) => ({ ...act, weight: act.weight * (1 - left) }))], leads(acts), leads(over), left);
    };
    const mine = pose(riding(under(before?.his, his(t, it, you)), sebi), sebi), caught = pose(riding(under(before?.theirs, theirs(it.who, t, it, sebi, you)), you), you);
    if (!mine && !caught) return undefined;
    const idle = (who: Catcher): SlapPose => ({ clip: clip(who, who === 'sebi' ? 'Lift' : 'Duck')!, t: 0, weight: 0, x: 0, z: 0, turn: 0 });
    return { victim: it.who, sebi: mine ?? idle('sebi'), caught: caught ?? idle(it.who) };
  };
}
