// M-130: the bathroom's chase on both bodies: he bangs on the door and then sings along behind it, they come up from the water,
// sing or shut the water and put the light out, and on the last miss he stands in the open door. Filmed people (tools/moves/act1.mjs), worked out by every
// screen for itself from the snapshot; who walks where is the server's (server/act1.ts).
import { AGAIN, ARIA, ENTERS, FINDS, GRABS, HIDES, inDark, INSIDE, KNOCK, knockAt, leafAt, LEAVES, lets, LIGHT, LOOP, onLeaf, OPENS, PULLS, SHUTS, sung, SWITCH, TAP, vowel } from '../act1/bath.ts';
import type { ChaseView } from '../chases.ts';
import { HZ, type Character } from '../constants.ts';
import { doors, furniture, rooms } from '../level/apartment.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from './catching.ts';
import { facing, missed, pose, smooth, swell, type Act } from './layers.ts';
import { type Catcher, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

export const HIS_CLIPS = ['Knock', 'Croon', 'Fume', 'DoorLook'], THEIR_CLIPS = ['Sing', 'DoorHush', 'Bathe', 'Flush', 'MxShrug', 'Scared'];
/** Metres from the leaf's face to his hips: his fists are on it; and singing, his arms free of it. */
export const FISTS = .68, SINGS = .92;
/** Half a leaf. */
export const LEAF = .03;
/** Seconds into the song at which he joins in, and where in his clip he does. */
const JOINS = 4, CROONS = 2.4;
/** Arms open on the first mark, on their way to the hip at the second, the spout at the third (seconds of the clip); and how fast from there on. */
const HURRY = 1, GESTURES = [1.33, 2.7, 4.34];
/** Where in the clip they are at `t`, whichever way through the song it is: each gesture on its mark. */
function sings(t: number, marks: readonly number[]) {
  let from = 0, at = 0;
  for (const [i, mark] of marks.entries()) {
    const to = GESTURES[i];
    if (to === undefined || mark <= from) break;
    if (t < mark) return at + (to - at) * Math.max(0, t - from) / (mark - from);
    from = mark; at = to;
  }
  return Math.min(6.95, at + (t - from) * HURRY);
}
/** The knob of the hot water. */
const KNOB = { x: 4.99, y: .76, z: 1.55 };
/** Seconds of `Bathe` they are at while they wash: bent, their face still to be seen. */
const LOW = .34;
/** Seconds into `caught`. */
const SHRUGS = .95, STORMS = 2.05;
/** Seconds of `DoorHush` at which both hands are before the mouth. */
const HUSHED = .75;
/** A hand kept off their own shirt: so far to its side, and ahead. */
const FREE = { share: 1, own: true as const };
/** Where the one behind the door looks: past the open leaf's edge, not through it. */
const EDGE = { x: 5.62, z: 2.5 };
/** Metres from the head's bone to the lips, upright, how high that bone is, and how far from the wall they stand behind the door, more than Alex (metres): measured on the models. (Klax's hand is the smallest: on the measure it covers only his chin, so 2.6 cm higher.) */
const LIPS: Record<Character, { up: number; out: number; high: number; aside: number }> = { alex: { up: -.047, out: .15, high: 1.56, aside: 0 }, rada: { up: -.031, out: .168, high: 1.64, aside: .03 }, marica: { up: -.071, out: .167, high: 1.69, aside: .02 }, klax: { up: -.022, out: .136, high: 1.48, aside: .01 } };
/** How high a hanging palm is, of the height of the head's bone. */
const HANGS = .5;
/** Fists, for the banging: the take has them, the fingers have a layer of their own. */
const FIST: SlapPose['work'] = { upright: 0, hands: {}, holds: { Left: 'Fist', Right: 'Fist' } };
/** He knocks with one: the other arm hangs, for so much of it. */
const HUNG = { own: true as const, grasp: { at: [.29, .84, .08] as [number, number, number], fingers: [.05, -1, .15] as [number, number, number], palm: [-1, 0, -.1] as [number, number, number], elbow: [.4, -.2, -1] as [number, number, number] } };
export const knocks = (hangs: number): SlapPose['work'] => ({ upright: 0, hands: { Left: { ...HUNG, share: hangs } }, holds: { Right: 'Fist' } });
/** Seconds a hand takes off their mouth when they let go (of the film, which is slow by then), and back onto it. */
const GASPS = { off: .11, on: .25 } as const;
export function createBathing(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** What the part before this one ended in, so that nothing jumps. */
  let key = '', before: { his: Act[]; theirs: Act[]; t: number } | undefined, was: { part: string; t: number; it: ChaseView } | undefined, came = '', /** In the dark: how close he was, the second they let go, and how far the hand is off their mouth. */ closer = 0, slip = -9, bared = 0;
  function his(part: string, t: number, it: ChaseView, sebi: Intent, you: Intent): Act[] {
    // M-198: a friend knocks while he is in there: the same picture goes on.
    if (part === 'called' || part === 'fooled') return his('dark', inDark(part, t * HZ)! / HZ, { ...it, part: 'dark' }, sebi, you);
    const door = doors.find((d) => d.id === it.stand!.room)!.box, middle = { x: door.x + door.w / 2, z: door.z + door.d / 2 }, side = Math.sign(sebi.z - middle.z) || 1;
    const at = (far: number) => { const on = { x: middle.x, z: middle.z + side * (LEAF + far) }; return { ...on, yaw: facing(on, middle) }; };
    const knock = clip('sebi', 'Knock'), croon = clip('sebi', 'Croon'), fume = clip('sebi', 'Fume'), look = clip('sebi', 'DoorLook');
    const bang = (weight: number, hangs = 1): Act[] => {
      const s = knockAt(part, t), begun = (KNOCK[part] ?? 0) + t > LOOP.to;
      // Over the join of the loop: the end of it under its start.
      const join = begun ? smooth((s - LOOP.from) / .25) : 1;
      return [...(join < 1 ? [{ clip: knock, t: LOOP.to - .01, weight, on: at(FISTS), work: knocks(hangs) }] : []), { clip: knock, t: s, weight: weight * join, on: at(FISTS), work: knocks(hangs) }];
    };
    /** Not nearer to the shut door than his arms are long, wherever he walks up and down: for so much of him. */
    const off = (weight: number): Act => ({ t: 0, weight, on: { x: sebi.x, z: middle.z + side * Math.max(Math.abs(sebi.z - middle.z), LEAF + FISTS), yaw: sebi.yaw } });
    // Both hands on the door, his nose at it: he listens.
    const listens = (s: number, weight: number, work?: SlapPose['work']): Act => ({ clip: knock, t: .3 + s * .35, weight, on: at(FISTS), ...(work ? { work } : {}) });
    if (part === 'handle') return bang(smooth((t - 1.2) / .35));
    if (part === 'pick' || part === 'knocks') return bang(1);
    // M-198: a knock from the front door: his fists stay where they are, he listens; and off he goes.
    if (part === 'lured') return [listens(t, 1 - smooth((t - 1.15) / .5))];
    if (part === 'dark') {
      // The light goes out under his fists; then up and down before the door.
      const s = t - LIGHT / HZ, hears = smooth((s - .1) / .35);
      // In at the door, a hand on it; a look round, to the leaf when something is heard behind it; and out again, the door after him.
      const n = t * HZ, comes = smooth((n - ENTERS + 5) / 6), looks = smooth((n - INSIDE + 8) / 8) * (1 - smooth((n - LEAVES) / 8)), heard = swell(t - slip, .25, 1.3, .5), first = n < LEAVES, /* (Once the listening is over: until then the hands are its own.) */ pushes = Math.max(smooth((n - ENTERS - 1) / 6) * (1 - smooth((n - INSIDE - 6) / 10)), smooth((n - SHUTS + 6) / 6) * (1 - smooth((n - SHUTS - 2) / 5)));
      // (Flat on the leaf's own face, on his side of it, and not down along the wood: from a little away.)
      const open = leafAt(it, it.at + n) ?? 0, on = onLeaf(open, .74), root = onLeaf(open, 0), way = { x: -(on.z - root.z) / .74, z: (on.x - root.x) / .74 }, his = Math.sign((sebi.x - on.x) * way.x + (sebi.z - on.z) * way.z) || 1, face = { x: way.x * his, z: way.z * his }, clear = LEAF + .012 + .16 * (1 - pushes);
      // (From the leaf the hand comes before his belly, and stays there past the door's post: hanging, it went through it.)
      const past = first ? smooth((n - ENTERS - 13) / 7) : 0, ahead = { x: -Math.sin(sebi.yaw), z: -Math.cos(sebi.yaw) }, by = (a: number, b: number) => a + (b - a) * past, hand = { x: by(on.x + face.x * clear, sebi.x + ahead.x * .33 - ahead.z * .1), y: by(1.12, 1.04), z: by(on.z + face.z * clear, sebi.z + ahead.z * .33 + ahead.x * .1) };
      const eyes = { at: [you.x, 1.55, you.z] as [number, number, number], share: .8 * heard }, free = first ? smooth((n - INSIDE - 16) / 8) : 1;
      // (The take has the left arm across his belly, half in it as he leans: it hangs instead, until he has turned away.)
      const hangs = smooth((n - ENTERS + 1) / 6) * (1 - smooth((n - LEAVES - 1) / 6));
      // (As much of it under a layer that is only just there, or nearly gone.)
      const hung = (under: number) => ({ ...HUNG, share: hangs / Math.max(.001, under) });
      // (Nearer to it only when his arms are down: fingers stood out of the wood on their side.)
      return [off(1 - smooth((n - ENTERS + 1) / 6)), ...(hears < 1 ? bang(1, 1 - hears) : []), ...(hears > 0 && comes < 1 ? [listens(Math.max(0, s), hears * (1 - comes))] : []),
        /* (`leads`: a layer fainter than that does nobody's handwork, and must not keep the next from it.) */ ...(pushes > .001 ? [{ clip: look, t: .1, weight: pushes, top: true as const, work: { upright: 0, look: eyes, hands: { ...(hangs > 0 ? { Left: hung(pushes) } : {}), Right: { share: pushes, grasp: { at: [hand.x, hand.y, hand.z] as [number, number, number], fingers: [by(face.x * .12, ahead.x + ahead.z * .5), by(1, .1), by(face.z * .12, ahead.z - ahead.x * .5)] as [number, number, number], palm: [by(-face.x, ahead.z), by(0, -.6), by(-face.z, -ahead.x)] as [number, number, number] } } }, holds: past < .5 ? { Right: 'Open' as const } : {} } }] : []),
        ...(looks > 0 ? [{ clip: look, t: Math.max(0, (n - INSIDE + 8) / HZ * .95), weight: looks, top: true as const, ...(pushes > .001 ? {} : { work: { upright: 0, look: eyes, hands: { Left: hangs > 0 ? hung(looks) : { ...FREE, share: free, shift: [.01, 0, .08] as [number, number, number] }, Right: { ...FREE, share: free, shift: [-.01, 0, .06] as [number, number, number] } }, holds: {} } }) }] : [])];
    }
    if (part === 'song') {
      const wrong = missed(it, t), bangs = wrong.map((s) => swell(s, .3, AGAIN.for, .3));
      // He listens; and as the long note is over he sings along. Each wrong note has him bang again.
      const spot = at(SINGS), out = { ...spot, yaw: facing(spot, { x: spot.x + .5, z: spot.z + side * 1.5 }) };
      const joins = smooth((t - JOINS) / .5) * (1 - Math.max(0, ...bangs));
      // (His rig reads the fingers of the uppermost one only: they close with the first bang.)
      return [listens(t, 1, wrong.some((s) => s < AGAIN.for + .2) ? FIST : undefined), { clip: croon, t: Math.min(6.95, Math.max(0, CROONS + t - JOINS)), weight: joins, on: out },
        ...wrong.map((s, i) => ({ clip: knock, t: AGAIN.from + Math.min(s, AGAIN.for), weight: bangs[i], on: at(FISTS), work: FIST }))];
    }
    // He walks off, his arms still at it.
    if (part === 'goes') return came !== 'song' ? [] : [{ clip: croon, t: Math.min(6.95, CROONS + ARIA.ticks / HZ - JOINS + t * .7), weight: 1 - smooth((t - .9) / .7), top: true,
      // (Not nearer to the door than his hands reach.)
      on: { x: sebi.x, z: middle.z + side * Math.max(Math.abs(sebi.z - middle.z), LEAF + SINGS), yaw: facing({ x: 0, z: 0 }, { x: .5, z: side * 1.5 }) } }];
    if (part === 'found') {
      // His hand round the leaf's edge, and away from the wall with it: there they are.
      const n = t * HZ, edge = onLeaf(leafAt(it, it.at + n) ?? 0, .84), reaches = smooth((n - GRABS + 7) / 7), ahead = { x: -Math.sin(sebi.yaw), z: -Math.cos(sebi.yaw) }, by = (a: number, b: number) => a + (b - a) * reaches, side = { x: ahead.z, z: -ahead.x }, holds = 1 - smooth((n - FINDS + 5) / 5), storms = smooth((n - FINDS + 5) / 6);
      return [{ clip: look, t: .2 + t * .3, weight: 1 - storms, top: true, work: { upright: 0, look: { at: [you.x, 1.55, you.z], share: .8 }, hands: { Left: { share: holds, grasp: { at: [by(sebi.x + side.x * .29 + ahead.x * .08, edge.x), by(.84, 1.16), by(sebi.z + side.z * .29 + ahead.z * .08, edge.z)], fingers: [by(0, -1), by(-1, .1), 0], palm: [by(-side.x, 0), 0, by(-side.z, 1)], elbow: [by(side.x * .4 - ahead.x, 0), by(-.2, -1), by(side.z * .4 - ahead.z, 0)] } } }, holds: reaches > .4 ? { Left: 'Grip' } : {} } },
        { clip: fume, top: true, t: Math.max(0, Math.min(1.96, t - FINDS / HZ + .25)), weight: storms, work: { upright: 0, look: { at: [you.x, 1.6, you.z], share: .8 }, hands: {}, holds: {} } }];
    }
    if (part === 'caught') {
      const open = OPENS / HZ;
      // One more bang, a hand down to the handle, and it flies open. He walks in: only chest and arms are the clip's.
      return [off(1 - smooth((t - open + .05) / .3)), ...bang(1 - smooth((t - .16) / .32)), { clip: fume, top: true, t: Math.max(0, Math.min(1.96, t - open)), weight: smooth((t - open - .05) / .35), on: { x: sebi.x, z: sebi.z, yaw: sebi.yaw },
        // (The take hangs its head at first: his eyes are on them.)
        // (Both arms low as he comes at them: a raised one read as a greeting.)
        work: { upright: 0, look: { at: [you.x, 1.6, you.z], share: .8 }, hands: {}, holds: {} } }];
    }
    return [];
  }
  /** Bent, listening, without the take's arms: they are broader than the man who was filmed, his came up through their shirts. */
  const bare = new Map<Character, SlapClip>();
  const hush = (who: Character) => {
    const it = bare.get(who) ?? clip(who, 'DoorHush')?.filter(({ bone }) => !/^(Left|Right)(Shoulder|UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/.test(bone));
    if (it) bare.set(who, it);
    return it;
  };
  /** A hand over their own mouth, by so much, and the eyes on him. */
  const quiet = (who: Character, share: number, looks: number, breath = 0, off = smooth(bared)): SlapPose['work'] => ({ upright: 0, look: { at: [EDGE.x, 1.55, EDGE.z], share: looks }, holds: { Right: 'Press' },
    hands: { Right: { share, head: true, grasp: { at: [.03 - .04 * off, LIPS[who].up - .078 + breath - .1 * off, LIPS[who].out + .027 + .13 * off], fingers: [.95, .25 * off, -.4], palm: [-.2, 0, -1], elbow: [.4 - .8 * off, -1, .5] } },
      // (The other arm hangs close to them: between the wall and the leaf there is no room for an elbow.)
      Left: { share, own: true, grasp: { at: [.25, HANGS * LIPS[who].high, .1], fingers: [0, -1, .15], palm: [-1, 0, -.1], elbow: [.1, -.3, -1] } } } });
  /** Behind the open door: as far from the wall as their own shoulders need. */
  const tucked = (who: Character, you: Intent) => ({ x: you.x + LIPS[who].aside, z: you.z, yaw: you.yaw });
  function theirs(who: Character, part: string, t: number, it: ChaseView, you: Intent, sebi: Intent): Act[] {
    if (part === 'called' || part === 'fooled') return theirs(who, 'dark', inDark(part, t * HZ)! / HZ, { ...it, part: 'dark' }, you, sebi);
    const tub = furniture.find((f) => f.id === 'bathtub')!.box;
    if (part === 'handle' || part === 'pick') {
      // Bent over the water, a hand in it; the first knock brings them up.
      const s = part === 'pick' ? t + 3.2 : t, up = s - 2.4, dips = LOW + .07 * Math.sin(s * 2.6);
      const from = LOW + .07 * Math.sin(2.4 * 2.6);
      return [{ clip: clip(who, 'Bathe'), t: up < 0 ? dips : Math.min(1.16, from + up * .9), weight: 1 - smooth((up - 1.2) / .35), on: { x: you.x, z: you.z, yaw: facing(you, { x: you.x, z: tub.z + tub.d / 2 }) } }];
    }
    if (part === 'song') {
      // A wrong note: the arms drop, they hold their breath.
      const wrong = missed(it, t), still = Math.max(0, ...wrong.map((s) => swell(s, .62, .9, .65))), stops = wrong.findLast((s) => s < .7) ?? 0;
      // (The arms fall from where they were: singing on in the falling, they would whip round.) To every line a look over the shoulder at the door.
      const door = doors.find((d) => d.id === it.stand!.room)!.box, hits = (it.marks ?? []).flatMap((mark) => mark.hit ? [t - ((mark.said ?? mark.at) - it.at) / HZ] : []), sound = sung(it, t * HZ), peeks = Math.max(0, ...hits.map((s) => swell(s - .62, .22, .5, .25)), ...wrong.map((s) => swell(s, .2, .9, .4)));
      const look = (weight: number): SlapPose['work'] => ({ upright: 0, look: { at: [door.x + door.w / 2, 1.55, door.z], share: Math.min(1, .5 * peeks / Math.max(.1, weight)) }, hands: {}, holds: {} });
      return [{ clip: clip(who, 'Sing'), t: sings(t - stops, (it.marks ?? []).map((mark) => (mark.at - it.at) / HZ)), weight: smooth(t / .35) * (1 - still) * (1 - smooth((t - ARIA.ticks / HZ + .1) / .35)), mouth: still < .3 ? vowel(sound) : 'A',
        // (The look goes by the weight of the clip it hangs on: past the middle of a wrong note it is the flinch that has it.)
        ...(still < .5 ? { work: look(1 - still) } : {}) },
        ...wrong.map((s) => { const weight = .85 * swell(s, .55, .8, .6); return { clip: clip(who, 'Scared'), t: .25 + Math.min(s, 1.4), weight, top: true as const, ...(still < .5 ? {} : { work: look(weight) }) }; })];
    }
    if (part === 'dark') {
      // A hand to the knob, bent over the tub; then over to the switch, pressed as the light goes; and still, but for a start when they let go.
      const lamp = rooms.find((r) => r.id === it.stand!.room)!.switch!, s = t * HZ, tap = swell(s - 5, 5, TAP - 7, 5), at = { x: you.x, z: you.z }, press = swell(s - LIGHT + 14, 8, 10, 8), down = smooth((s - LIGHT + 2) / 2);
      const way = { x: lamp.x - you.x, z: lamp.z - you.z }, far = Math.hypot(way.x, way.z) || 1, off = t - slip;
      return [{ clip: clip(who, 'Bathe'), t: .55 - .15 * tap, weight: tap, on: { ...at, yaw: you.yaw }, work: { upright: 0, holds: { Left: 'Grip' }, hands: { Left: { share: smooth(tap * 1.4 - .4), grasp: { at: [KNOB.x + .03, KNOB.y + .05, KNOB.z + .04], fingers: [-.35, -.5, -.8], palm: [0, -1, .3] } }, Right: { ...FREE, shift: [-.07, 0, .05] } } } },
        ...(press > 0 ? [{ clip: clip(who, 'Flush'), t: .05, weight: press, top: true as const, work: { upright: 0, look: { at: [lamp.x, SWITCH + .1, lamp.z] as [number, number, number], share: .5 }, holds: { Left: 'Press' as const },
          hands: { Left: { share: press, grasp: { at: [lamp.x - way.x / far * (.07 - .03 * down), SWITCH + .02, lamp.z - way.z / far * (.07 - .03 * down)] as [number, number, number], fingers: [way.x / far, .9, way.z / far] as [number, number, number], palm: [way.x / far * .9, -1, way.z / far * .9] as [number, number, number], elbow: [way.z / far * 1.2, -.4, -way.x / far * 1.2] as [number, number, number] } }, Right: { ...FREE, shift: [-.09, 0, .06] as [number, number, number] } } } }] : []),
        // Behind the door, both hands before the mouth.
        // (Their own way of standing about sways a hand's breadth: whoever hides stands still.)
        ...(s > HIDES + 8 ? [{ clip: clip(who, 'MxShrug'), t: .02, weight: smooth((s - HIDES - 8) / 9), on: tucked(who, you) }] : []),
        ...(s > HIDES ? [{ clip: hush(who), on: tucked(who, you), t: Math.min(HUSHED, (s - HIDES) / HZ * .9) + .06 * Math.sin(t * 2.4), weight: smooth((s - HIDES) / 10), top: true as const, work: quiet(who, smooth((s - HIDES - 4) / 12), .9 * smooth((s - HIDES - 4) / 12), .004 * Math.sin(t * 2.4)) }] : []),
        ...(off >= 0 && off < 1.6 ? [{ clip: clip(who, 'Scared'), t: .25 + Math.min(off, 1.2), weight: .5 * swell(off, .15, .4, .6), top: true as const }] : [])];
    }
    // The last line, gone flat, and an arm for it; out of the dark, or after it, a shrug at the door.
    if (part === 'goes') {
      // (Nothing of it changes in the first .6 s: until then the part before still has the hands.)
      if (came === 'dark') return [{ clip: clip(who, 'MxShrug'), t: .02, weight: 1 - smooth((t - 2.2) / .5), on: tucked(who, you) }, { clip: hush(who), on: tucked(who, you), t: HUSHED + .06 * Math.sin(t * 2.4), weight: 1 - smooth((t - .8) / .6), top: true, work: ((it) => ({ ...it, hands: { ...it.hands, Left: t < .95 ? { ...it.hands.Left!, share: 1 - smooth((t - .65) / .3) } : { ...FREE, share: smooth((t - .95) / .3), shift: [.1, 0, .06] as [number, number, number] } } }))(quiet(who, 1, .9 * (1 - smooth((t - .65) / .5)))!) }, { clip: clip(who, 'MxShrug'), t: Math.max(0, t - 1.1), weight: swell(t - 1.1, .35, 1, .4), top: true, work: { upright: 0, holds: {}, hands: { Left: { ...FREE, shift: [.1, 0, .06] }, Right: { ...FREE, shift: [-.1, 0, .06] } } } }];
      const line = came === 'song' ? smooth((t - .3) / .4) * (1 - smooth((t - 2.35) / .3)) : 0;
      return line > 0 ? [{ clip: clip(who, 'Sing'), t: 4.6 + t * .8, weight: line, mouth: vowel(sung(it, t * HZ)) }] : [];
    }
    // The leaf goes, and there he is.
    if (part === 'found') { const s = t - (PULLS + 3) / HZ, hit = smooth(s / .2); return [{ clip: clip(who, 'MxShrug'), t: .02, weight: 1 - hit, on: tucked(who, you) }, { clip: hush(who), on: tucked(who, you), t: HUSHED, weight: 1 - hit, top: true, work: quiet(who, 1, .9) }, { clip: clip(who, 'Scared'), t: .25 + Math.max(0, Math.min(1.4, s)), weight: hit, top: true, work: { upright: 0, look: { at: [sebi.x, 1.6, sebi.z], share: .7 }, hands: { Left: { ...FREE, shift: [.06, 0, .08] }, Right: { ...FREE, shift: [-.06, 0, .08] } }, holds: {} } }]; }
    // They start back, look round, and shrug: who, me? Then he comes in at them.
    if (part === 'caught') return [{ clip: clip(who, 'MxShrug'), t: Math.max(0, t - SHRUGS), weight: smooth((t - SHRUGS) / .3) * (1 - smooth((t - STORMS) / .25)),
      work: { upright: 0, look: { at: [sebi.x, 1.6, sebi.z], share: .7 }, hands: {}, holds: {} } },
      { clip: clip(who, 'Scared'), t: Math.max(0, t - STORMS + .1), weight: smooth((t - STORMS) / .25), top: true }];
    return [];
  }
  /** `at`: where somebody is drawn, undefined when they are not. `beat`: the tick with the part between two (the timeline's `at`). */
  return function update(state: Snapshot, at: (who: Character) => Intent | undefined, beat = state.tick): Catching | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'bath' ? state.moment : undefined, { sebi } = state, you = it && at(it.who);
    if (!it?.stand || !sebi || !you || !HIS_CLIPS.every((name) => clip('sebi', name)) || !THEIR_CLIPS.every((name) => clip(it.who, name))) { key = ''; was = before = undefined; return undefined; }
    const t = Math.max(0, (beat - it.at) / HZ), now = it.part;
    came = it.stand.chose ?? '';
    // (By the picture's time: in the slow part it opens slowly.)
    const past = Math.max(0, was?.part === now ? t - was.t : t);
    if (now === 'dark') bared = Math.max(0, Math.min(1, bared + (lets(it, beat) ? past / GASPS.off : -past / GASPS.on))); else if (now !== 'found') bared = 0;
    if (now !== key) { before = was && { his: his(was.part, was.t, was.it, sebi, you), theirs: theirs(it.who, was.part, was.t, was.it, you, sebi), t: 0 }; key = now; slip = -9; }
    if (it.part === 'dark' && it.closer > closer) slip = t;
    closer = it.closer;
    was = { part: it.part, t, it };
    // The last part's ending goes on under this one until this one is there.
    const left = before ? 1 - smooth(t / (it.part === 'goes' ? .6 : .3)) : 0, under = (acts: Act[] | undefined, over: Act[]) => left > 0 && acts ? [...acts, ...(over.length ? over.map((act) => ({ ...act, weight: act.weight * (1 - left) })) : [])].map((act, i) => i < acts.length ? { ...act, weight: act.weight * (over.some((o) => o.weight > .9 && !o.top) ? 1 : left) } : act) : over;
    // (As he finds them his arm stays down by his side while the one pose goes over into the other: at the share of a fading one it slipped back across his belly.)
    const hung = it.part === 'found' && left > 0 ? before?.his?.map((act) => act.work?.hands.Left ? { ...act, work: { ...act.work, hands: { ...act.work.hands, Left: { ...act.work.hands.Left, share: act.work.hands.Left.share / Math.max(.02, left) } } } } : act) : before?.his;
    const mine = pose(under(hung, his(it.part, t, it, sebi, you)), sebi), caught = pose(under(before?.theirs, theirs(it.who, it.part, t, it, you, sebi)), you);
    if (!mine && !caught) return undefined;
    // Nothing for one of them: they are as they are.
    const idle = (who: Catcher): SlapPose => ({ clip: clip(who, who === 'sebi' ? 'Knock' : 'Sing')!, t: 0, weight: 0, x: 0, z: 0, turn: 0 });
    return { victim: it.who, sebi: mine ?? idle('sebi'), caught: caught ?? idle(it.who) };
  };
}
