// M-115a: the hammer over the thermostat, and whoever comes for it: worked out by every screen for itself from the snapshot. Sebi's blow is a
// man filmed while nailing (the clip Smash, tools/moves/smash.mjs), wound to the server's tick. He turns to whoever comes to push him (Shove): both hands
// on his chest, he is thrown back on his feet (Stagger) and over the chair behind him (Topple), sits up on the floor (GetUpBack), looks at them for as long as the picture is there, and gets up.
// Or they put a hand on it (Reach) and get the hammer, and stumble back (Stumble): tools/moves/shove.mjs, fall.mjs.
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { Grasp, Handwork } from '../characters/arms.ts';
import { ANVIL, FINALE, GRIP, SMITH } from '../finale.ts';
import { flowing } from '../moment.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from './catching.ts';
import type { SlapPose } from './slapping.ts';
import { FALL_CLIP, REACH_CLIP, RISE_CLIP, SHOVE_CLIP, SMASH_CLIP, STAGGER_CLIP, STUMBLE_CLIP, type Catcher, type SlapClip } from './slaps.ts';

/** Seconds of the clip: one blow of it (hammer down, highest, down), then he looks at what he has hit. */
export const BLOW = { from: 2.47, top: 2.86, hit: 3.2, look: [3.28, 3.48] } as const;
/** The hammer starts up so long before a blow and is up `held` before it comes down. */
const RISE = 1.7, HELD = .5, STRIKE = BLOW.hit - BLOW.top;
/** The clip's plank is so much higher than the kitchen table, and its nail so far from where the thermostat lies (metres; his right, down, back). */
export const LOWER = { x: 0, y: -.1, z: .06 };
/** The push, seconds of its film: the hands drawn in, on him, right out, and (before they would fold over each other) no further. */
const SHOVE = { ready: .1, meets: .42, out: .55, down: .64 } as const;
/** Seconds from the press until the hands are on him: the film runs from `ready` to `meets`. */
export const MEETS = SHOVE.meets - SHOVE.ready;
/** Seconds from the hands on him until his back is on the floor. */
const LANDS = .56;
/** Pushed over, seconds since the press: what he does, and the second of which film it is. He sits up slowly, bent toward them as long as the
 *  picture is there, and still looks at them when it is gone; `RISES`: he gets up, and is on his feet when he may go (FINALE.graceTicks). */
const RISES = FINALE.lieTicks / HZ + 2.1;
const STAGGER = [[MEETS - .02, .1], [MEETS + .3, .42]] as const, FALL = [[MEETS + .02, .15], [MEETS + .16, .27], [MEETS + LANDS, .53]] as const, SITS = [[MEETS + LANDS - .06, 0], [MEETS + .85, .1], [MEETS + 1.3, .42], [2.6, .58], [FINALE.lieTicks / HZ, .75], [RISES, .8], [RISES + 1.86, 2.66]] as const;
/** He is on his feet, and goes after them. */
export const UP = RISES + 1.86;
/** From his place at the table to where he sits (metres), his front to whoever pushed him: between the table and the counter. */
export const DOWN = { x: .61, z: -.17, yaw: Math.PI / 2 };
/** Narrow there: he steps back a little over his turn, sits a little under it (radians); and as he goes down he comes away
 *  from the table (metres). He gets up turned to its corner, `rises` radians under it: that way he fits, as measured on his skin. */
const FITS = { steps: .16, sits: -.2, falls: .05, rises: -.7 } as const;
/** Seconds since he begins to get up, and metres from his line at the table to the counter. */
const CLEAR = [[0, DOWN.z + FITS.falls], [.4, -.02], [.6, .13], [.8, .29], [1, .38], [1.2, .36], [1.6, .21]] as const;
/** Sitting there: his left hand on his knee, the elbow at his side and not in the cupboard. */
const knee = (): Grasp => ({ at: [SMITH.x + .3, .47, SMITH.z - .02], fingers: [-1, -.1, 0], palm: [0, -1, 0], elbow: [.4, -1, 0] });
/** Metres he is thrown before he is down, the fastest at once; the rest of the way to DOWN he slides on the floor. */
const FLIES = .42;
/** How far he has turned to them before the push, 0 to 1: they come at him with the hammer still up. */
const FACES = .9;
/** The hammer held high (metres; his right, up, back): the handle clear of his shirt; turned to them, further out: clear of
 *  their face. */
const HIGH = { x: .07, y: .08, z: -.07 }, ASIDE = { x: .2, y: .08, z: .22 };
/** Metres it swings on as they come through him, up and over the table: clear of their face, of a hat's brim and of his own head. */
const CLEARS = { x: -.05, y: .1, z: -.3 };
/** Where whoever pushes stands, and whoever puts a hand on it: round the corner of the table. By the length of their arms. */
const ARMS: Record<Character, number> = { alex: 0, rada: -.03, marica: -.06, klax: .04 };
/** Metres a palm stays higher over the thermostat, so that the thumb lies on it. */
const THUMBS: Record<Character, number> = { alex: .014, rada: .002, marica: .004, klax: .03 };
const PUSH = { x: -.86, z: -.14 }, TAKE = { x: -.5, z: .2 };
/** The reach, seconds of its film, which runs the other way round: from standing to bent over it. */
const REACH = { stands: 1, there: .15 } as const;
/** Seconds: from the choice to the hand on it; back and standing after the blow. */
const GOES = .75, BACK = 1;
/** After the blow the hand comes straight back to their own chest, clear of him (seconds since the blow; metres from the thermostat, and height).
 *  Only out there does the arm swing as filmed: in the film nobody stands beside them. */
const DRAWS = [[0, -.02, .805, .01], [.07, -.12, .88, -.02], [.17, -.36, 1, .06], [.3, -.52, 1.02, .22], [.45, -.64, 1.02, .4], [.7, -.78, 1.02, .6]] as const, SWINGS = { from: .32, for: .38 } as const;
/** Pushed, and their hand closes on it. */
const GRABS = 1.38;
/** Seconds in which a body straightens up from under the hammer: the hand is gone before it. */
const STARTLE = .4;
/** Seconds after the press: the hammer is out of his hand. */
const LETS_GO = MEETS + .13;
/** His shirt's front, from where he stands, when they reach it. */
const CHEST = -.285;
/** How far his chest goes with their palms on it, seconds since the press and metres: as measured on his shirt. */
const CHESTS = [[MEETS - .03, 0], [MEETS, .02], [MEETS + .05, .12], [MEETS + .1, .26], [MEETS + .15, .36], [MEETS + .2, .45]] as const;
/** Pushed too late he has his side to them again: where the sleeve is then, for the left hand and the right (metres from where he stands). */
const SLEEVE = [[MEETS - .05, -.41, -.38], [MEETS + .02, -.39, -.33], [MEETS + .08, -.38, -.3], [MEETS + .15, -.39, -.33], [MEETS + .25, -.46, -.41]] as const;
/** Before the push they stand so far back, and go through him so far. */
const LUNGE = { back: .16, on: .5 } as const;
/** The steps back run so much faster than filmed: the blow makes them jump. */
const JUMP = 1.4;
const FADE = .3;
/** 0 to 1 over the last picture's hate: from sitting up on; he keeps it until he is after them. */
const FURY = [1.1, 2.3] as const;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** A film's second at `u`, by the points given; it holds the first and the last. */
function wind(points: readonly (readonly [number, number])[], u: number) {
  if (u <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) if (u < points[i][0]) { const [a, x] = points[i - 1], [b, y] = points[i]; return mix(x, y, (u - a) / (b - a)); }
  return points.at(-1)![1];
}

/** 0 to 1: how high the hammer is `left` seconds before the blow. */
export const raised = (left: number) => left <= 0 ? 0 : left < STRIKE ? smooth(left / STRIKE) : smooth((RISE - left) / (RISE - STRIKE - HELD));

/** 0 to 1, seconds after a press too late: his shoulder gives a little under their hands; it is back before the hammer comes down. */
export const nudge = (u: number) => smooth((u - MEETS + .01) / .09) * (1 - smooth((u - MEETS - .12) / .25));
/** Metres it gives. */
const YIELDS = .035;

/** How far he is down, `u` seconds after the press: 0 standing at the table, 1 on the floor. He stays there; `turned`: his front is to them. */
export const down = (u: number) => ({ way: smooth((u - MEETS + .02) / .3), turned: smooth((u - MEETS + .02) / .25) });
/** 0 to 1: from his one step back into the fall: his shoulders go first, at once. */
export const trips = (u: number) => smooth((u - MEETS - .02) / .2);
/** Metres he has gone back. (Their hands take him along first: he gathers speed for a tenth of a second.) */
export const thrown = (u: number) => { const t = clamp((u - MEETS) / LANDS), k = 1.15 * t * t / (t + .15); return FLIES * (1 - (1 - k) ** 1.8) + (DOWN.x - FLIES) * smooth((u - MEETS - LANDS - .1) / .75); };

/** His teeth: pressed on each other and still, then a short slip to the other side (heard at the same moment: shared/cues.ts). */
function jaw(u: number) {
  let side = 0;
  for (const [i, tick] of FINALE.grindTicks.entries()) { const k = smooth((u - tick / HZ) / .09); side = i % 2 ? side * (1 - k) : side + (1 - side) * k; }
  return side;
}

/** The chair he goes over (metres from its place under the table, radians): out in his way, then over on its side and under the table. */
export function chairAt(u: number | undefined) {
  const k = u === undefined ? 0 : smooth((u - MEETS - .2) / .5);
  return { x: mix(.16, .5, k), z: mix(.3, -.22, k), turn: mix(.25, .9, k), tip: Math.PI / 2 * smooth((u === undefined ? 0 : u - MEETS - .22) / .38) };
}

/** Down already when the scene is played again: where he needs the floor it is out of his way, deep under the table. */
export const CHAIR_FELL = chairAt(99);
/** As it lies ever after (CHAIR_DOWN in the snapshot): its legs out at the table's edge, where the TV and whoever comes in see it, and
 *  still short of where anybody walks. */
export const CHAIR_LIES: typeof CHAIR_FELL = { x: .22, z: .16, turn: 1.25, tip: Math.PI / 2 };
/** Where that is in the kitchen. */
const CHAIR_AT = { x: 11.6, z: 6 };
/** From the one place to the other in a single picture, so: not before he is up and away from it (he sits where its legs come out), and
 *  not while whoever looks has it before them. `eye`: none on the TV, whose camera has the table in front of both places. */
export function chairSettles(sebi?: { x: number; z: number }, eye?: { x: number; z: number; yaw: number }) {
  if (sebi && Math.hypot(sebi.x - CHAIR_AT.x, sebi.z - CHAIR_AT.z) < 1.5) return false;
  if (!eye) return true;
  const dx = CHAIR_AT.x - eye.x, dz = CHAIR_AT.z - eye.z, off = Math.atan2(-dx, -dz) - eye.yaw;
  return Math.hypot(dx, dz) > .8 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 1.4;
}

/** Both palms flat on his chest, from the front; `on`: metres he has gone back with them, `low`: and down. */
export function pushing(on = 0, low = 0, right = on): Record<'Left' | 'Right', Grasp> {
  const hand = (side: 1 | -1, y: number): Grasp => ({ at: [SMITH.x + CHEST + (side < 0 ? on : right) - .025 * side, y - low, SMITH.z - .03 + .1 * side], fingers: [.1, 1, -.15 * side], palm: [1, -.1, 0], elbow: [-.4, -1, .5 * side] });
  return { Left: hand(-1, 1.3), Right: hand(1, 1.27) };
}
/** The right hand on the thermostat, from the corner of the table; `up`, 0 to 1: it comes away with it. */
export const taking = (up = 0): Grasp => ({ at: [ANVIL.x - .02 - .16 * up, ANVIL.y + .055 + .2 * up, ANVIL.z + .01 + .06 * up], fingers: [1, 0, -.35], palm: [0, -1, 0], elbow: [-.1, -.7, 1] });
/** The same hand `hit` seconds after the blow: drawn back, the elbow at their side. */
export const drawing = (hit: number, arm = 0): Grasp => { const to = (i: 1 | 2 | 3) => wind(DRAWS.map((it) => [it[0], it[i]] as const), hit), k = smooth(hit / .2);
  return { at: [ANVIL.x + to(1) + arm * k, to(2), ANVIL.z + to(3)], fingers: [1, .3 * k, -.35], palm: [0, -1, 0], elbow: [-.1 - .6 * k, -.7 - .3 * k, 1 - .8 * k] }; };
/** After the push: in one reach low over the table's corner (`far`, 1 to 0), the fingers, loose as they are, over its far edge (a grip would make a fist on the display), and away with it (`up`). */
export const snatching = (far: number, up = 0, thumb = 0): Grasp => ({ at: [ANVIL.x + .068 - .21 * far - .3 * up, ANVIL.y + .043 + thumb + .05 * far + .2 * far * (1 - far) + .2 * up, ANVIL.z + .025 + .545 * far + .1 * up], fingers: [1, -.12, -.35 - .5 * far], palm: [0, -1, 0], elbow: [-.1, -.7, 1] });

export interface Wrestling extends Catching { place?: { x: number; y: number; z: number; turn: number }; still: true;
  /** The chair behind him, moved from its place, as long as the film camera is there. */
  chair?: ReturnType<typeof chairAt>;
  /** Seconds since he hit the floor: what stands about jumps. */
  knock?: number;
  /** Seconds since the hammer left his hand. */
  dropped?: number;
  /** Their right hand has closed on the thermostat: it goes where the hand goes. */
  grips?: true }

export function createWrestling(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let last = 0, flow = 0, weight = 0, up = 0, faces = 0, falls: { next: number; at: number } | undefined, falling = false, who: Character | undefined, comes = 0, chosen: number | undefined, decided: { at: number; won: boolean; how?: string } | undefined;
  /** `now`: ms on the round's clock. `at`: where somebody is drawn, undefined when they are not. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Wrestling | undefined {
    const { sebi, finale, moment } = state, dt = Math.max(0, Math.min(.1, (now - last) / 1000)), fresh = now - last > 1000;
    last = now;
    if (fresh) { weight = up = comes = faces = 0; decided = undefined; }
    const it = moment?.kind === 'hammer' ? moment : undefined, chase = it?.chase;
    // For what is asked again in every picture; the first time by the tick itself.
    flow = fresh ? state.tick : flowing(flow, dt * HZ, state.tick);
    const since = (tick: number) => (flow - tick) / HZ;
    /** Seconds since he was pushed, until he is on his feet again. */
    const fell = finale?.fell === undefined ? undefined : since(finale.fell), lies = fell !== undefined && fell < UP + FADE ? fell : undefined;
    // (The blow that breaks it ends the round: he stays at it.)
    const on = state.phase === 'lost' && weight > 0 && sebi?.state === 'Smash' || state.phase === 'playing' && (lies === undefined ? sebi?.state === 'Smash' : lies < UP);
    const step = (from: number, to: number, seconds: number) => from + Math.max(-dt / seconds, Math.min(dt / seconds, to - from));
    weight = step(weight, Number(on), FADE);
    // The picture cuts to it as it begins; a page that comes in the middle of it has their bodies in it from its first picture.
    if (on && fresh && (it || lies !== undefined)) weight = 1;
    if (it?.who) who = it.who;
    if (it?.end) decided = { at: it.end.tick, won: it.end.won, how: it.how }; else if (it) decided = undefined;
    chosen = chase?.part === 'choose' && chase.picked === 1 ? chosen ?? flow : it ? decided && chosen : undefined;
    if (!sebi || weight <= 0) { falls = undefined; decided = undefined; faces = 0; return undefined; }
    const clock = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (finale?.next !== undefined && falls?.next !== finale.next) falls = { next: finale.next, at: clock(finale.next) };
    if (finale?.next === undefined) falls = undefined;
    const t = now / 1000, open = !!it && !it.end;
    // They come at him: he turns to them, the hammer still up. (Pushed too late, he turns back and strikes.)
    faces = step(faces, Number(chase?.part === 'shove' || !!it?.end?.won || lies !== undefined), .5);

    // The hammer: up as long as they choose; else by the clock of the next blow. Down as fast as filmed, up in its own time.
    const left = falls ? (falls.at - now) / 1000 : 9, want = open ? 1 : lies !== undefined ? up : raised(left);
    if (!open && lies === undefined && left < STRIKE) falling = true; else if (want > up || up <= 0) falling = false;
    up = want > up && left > STRIKE ? Math.min(want, up + dt / .45) : Math.max(want, up - dt / (STRIKE / 2));
    const clipAt = falling ? mix(BLOW.hit, BLOW.top, up) : mix(BLOW.from, BLOW.top, up) + (up > .9 ? Math.sin(t * 2.1) * .02 : 0);
    const his = clip('sebi', SMASH_CLIP), over = clip('sebi', FALL_CLIP), rises = clip('sebi', RISE_CLIP), staggers = clip('sebi', STAGGER_CLIP);
    if (!his) return undefined;
    // Between two blows he looks at it, breathing.
    const [a, b] = BLOW.look, rests = (1 - smooth(up / .25)) * Number(!it && lies === undefined && !falling);
    const w = smooth(weight), low = 1 - smooth(up), fall = lies === undefined ? { way: 0, turned: 0 } : down(lies), stands = 1 - fall.turned, turned = mix(FACES * smooth(faces), 1, fall.turned);
    const over2 = lies === undefined ? 0 : trips(lies), sits = lies === undefined ? 0 : smooth((lies - SITS[0][0]) / .18), up2 = lies === undefined ? 0 : smooth((lies - RISES) / .6);
    const gives = decided && decided.how === 'missed' ? nudge(since(decided.at)) : 0, back = lies === undefined ? YIELDS * gives : thrown(lies);
    // What his hands had is out of them a little later than he is hit.
    const lets = lies === undefined ? 0 : smooth((lies - MEETS - .04) / .3), props = lies === undefined ? 0 : smooth((lies - MEETS - 1.1) / .6);
    const smith = standing(his, clipAt, w, { x: SMITH.x + back, z: SMITH.z + (up2 ? wind(CLEAR, lies! - RISES) : DOWN.z * fall.way + FITS.falls * over2), yaw: SMITH.yaw + DOWN.yaw * turned + FITS.steps * fall.way * (1 - over2) + mix(FITS.sits, FITS.rises, up2) * over2 }, sebi);
    const you = who && (it || decided || lies !== undefined) ? at(who) : undefined;
    const fury = lies === undefined ? 0 : smooth((lies - FURY[0]) / (FURY[1] - FURY[0]));
    const swings = lies === undefined ? 0 : smooth(lies / .24);
    const work: Handwork = {
      upright: mix(9, 17, smooth(up)) * stands, holds: { Left: 'Grip' },
      hands: { Right: { share: 1 - lets, shift: [mix(HIGH.x + ASIDE.x * smooth(faces) + CLEARS.x * swings, LOWER.x, low), mix(HIGH.y + ASIDE.y * smooth(faces) + CLEARS.y * swings, LOWER.y, low), mix(HIGH.z + ASIDE.z * smooth(faces) + CLEARS.z * swings, LOWER.z, low)] }, Left: props > 0 ? { share: 1, grasp: knee(), held: props * (1 - up2) } : { share: 1 - lets, loose: .2, shift: [LOWER.x * low, (LOWER.y + .01) * low, LOWER.z * low] } },
      // He looks up at whoever comes at him; and from the floor his face never leaves them.
      ...you && (faces > 0 || lies !== undefined) ? { look: { at: [you.x, 1.5, you.z] as const, share: lies === undefined ? .8 * smooth(faces) : Math.max(.8 * (1 - smooth((lies - MEETS) / .15)), fury * (1 - smooth((lies - UP + .3) / .3))) } } : {},
    };
    const into = lies === undefined ? 0 : smooth((lies - MEETS + .02) / .2), shock = lies === undefined ? 0 : smooth((lies - MEETS + .02) / .08) * (1 - smooth((lies - FURY[0] + .1) / .5));
    const smithy = { ...smith, work, ...(fury ? { fury: fury * w, jaw: jaw(lies!) } : {}), ...(shock ? { shock: shock * w } : {}), over: chain(
      staggers && gives > 0 ? { clip: staggers, t: STAGGER[0][1] + .12 * gives, weight: .3 * gives * w } : undefined,
      // (Once he sits, the fall is out of it: when all this fades, some of it would come through, and his feet go under the floor.)
      staggers && into > 0 && over2 < 1 ? { clip: staggers, t: wind(STAGGER, lies!), weight: into * w } : undefined, over && over2 > 0 && sits < 1 ? { clip: over, t: wind(FALL, lies!), weight: over2 * w } : undefined, rises && sits > 0 ? { clip: rises, t: wind(SITS, lies!), weight: sits * w } : undefined,
      rests > 0 ? { clip: his, t: a + (b - a) * (.5 - .5 * Math.cos(t * 1.3)), weight: rests * w } : undefined) };
    const place = it && state.red?.thermostat === 'table' ? { x: ANVIL.x, y: ANVIL.y + .03, z: ANVIL.z, turn: -Math.PI / 2 } : undefined;
    return { victim: undefined, caught: undefined, still: true, place, sebi: smithy, ...(it ? { chair: chairAt(lies) } : {}), ...(lies !== undefined && lies >= MEETS + LANDS ? { knock: lies - MEETS - LANDS } : {}), ...(lies !== undefined && lies > LETS_GO ? { dropped: lies - LETS_GO } : {}), ...them(you) };

    /** Whoever came for it. */
    function them(you: Intent | undefined) {
      const reach = who && clip(who, REACH_CLIP), shove = who && clip(who, SHOVE_CLIP), reel = who && clip(who, STUMBLE_CLIP);
      if (!who || !you || !reach || !shove || !reel) return {};
      const u = decided ? since(decided.at) : -1, hit = decided && !decided.won ? u - FINALE.strikeTicks / HZ : -1, hands = chosen !== undefined || decided?.how === 'take';
      const pushes = !hands && (chase?.part === 'shove' || decided?.won || decided?.how === 'missed');
      const here = !!it && !(decided?.won && u > 2.2) && hit < BACK;
      comes = here ? 1 : comes - Math.min(comes, dt / .3);
      if (!comes || !here && !it) return {};
      // Until they choose they stand at the corner of the table, their eyes on him: the first picture of the reach, breathing.
      const waits = Math.atan2(GRIP.x - ANVIL.x, GRIP.z - ANVIL.z), wait = { clip: reach, t: REACH.stands - .02 - .02 * Math.sin(t * 1.7) };
      const reels = hit >= 0 ? { clip: reel, t: Math.min(BACK, hit) * JUMP * .75, weight: smooth(hit / STARTLE) } : undefined, ends = 1 - smooth((hit - BACK + .35) / .35);
      const eyes = (at: readonly [number, number, number], share: number) => ({ at, share });
      if (pushes) {
        // In with the hands at the chest; pressed, out with them. Then to the thermostat, while he goes down.
        const goes = smooth(since(chase?.part === 'shove' ? chase.at : (decided?.at ?? flow) - HZ) / .6), film = decided ? SHOVE.ready + Math.min(u, SHOVE.out - SHOVE.ready) + (SHOVE.down - SHOVE.out) * smooth((u - SHOVE.out + SHOVE.ready) / .5) : SHOVE.ready + .03 * Math.sin(t * 2.4);
        const grabs = decided?.won ? smooth((u - .95) / .4) : 0, takes = decided?.won ? smooth((u - GRABS) / .32) : 0, far = 1 - smooth((u - .97) / .36);
        // Missed: he gives nothing, and they do not go through him.
        const short = decided && !decided.won ? .1 * smooth(u / .25) + .2 * smooth((u - MEETS - .08) / .25) : 0, sleeve = (i: 1 | 2) => wind(SLEEVE.map((it) => [it[0], it[i]] as const), u) - CHEST + nudge(u) * YIELDS - .02;
        // On his chest, with him for as long as their arms reach, and off: the arms come down as he goes over.
        const on = decided ? smooth((u - MEETS + .16) / .16) * (1 - smooth(decided.won ? (u - MEETS - .22) / .22 : (u - MEETS - .12) / .14)) : 0, rests = decided ? smooth((u - MEETS - .26) / .35) : 0;
        const from = { x: SMITH.x + PUSH.x + ARMS[who] - LUNGE.back * (1 - smooth(u / MEETS)) + (decided?.won ? LUNGE.on * smooth((u - MEETS + .04) / .27) : .16 * smooth((u - MEETS + .04) / .16)) - short, z: SMITH.z + PUSH.z - .33 * smooth(hit / .35) }, to = { x: ANVIL.x + TAKE.x + ARMS[who], z: ANVIL.z + TAKE.z }, ends2 = decided?.won ? 1 - smooth((u - 1.8) / .4) : ends;
        const x = mix(mix(GRIP.x, from.x, goes), to.x, grabs), z = mix(mix(GRIP.z, from.z, goes), to.z, grabs), k = ends2, both = decided?.won ? pushing(wind(CHESTS, u), .3 * smooth((u - MEETS - .13) / .25)) : pushing(sleeve(1), 0, sleeve(2));
        const facing = Math.atan2(-(SMITH.x - from.x), -(SMITH.z - from.z)), table = Math.atan2(-(ANVIL.x - to.x), -(ANVIL.z - to.z));
        return { ...(decided?.won && u >= GRABS ? { grips: true as const } : {}), victim: who, caught: { ...standing(shove, film, k, { x, z, yaw: mix(waits, facing, goes) + wrap(table - facing) * grabs }, you),
          work: { upright: 0, look: eyes(grabs > .5 ? [ANVIL.x, ANVIL.y, ANVIL.z] : [mix(SMITH.x, SMITH.x + DOWN.x, fall.way), mix(1.5, .7, fall.way), SMITH.z], .6), holds: {},
            hands: { Left: { share: 1, grasp: both.Left, held: on }, Right: { share: 1, grasp: grabs > 0 ? snatching(far, takes, THUMBS[who]) : both.Right, held: Math.max(on, decided?.won ? smooth((u - .95) / .16) : 0) } } },
          ...(rests > 0 && decided?.won ? { over: { clip: reach!, t: mix(REACH.stands, REACH.there, grabs * (1 - .6 * takes)), weight: rests * k, x: 0, z: 0, turn: 0 } } : goes < 1 ? { over: { ...wait, weight: 1 - goes, x: 0, z: 0, turn: 0 } } : reels ? { over: { ...reels, weight: reels.weight * k, x: 0, z: 0, turn: 0 } } : {}) } satisfies SlapPose };
      }
      // Nothing chosen: they stand where they stood (the server has them back already), and jump as it comes down.
      if (!hands) return { victim: who, caught: { ...standing(reach, wait.t, ends, { x: GRIP.x, z: GRIP.z, yaw: waits }, you), work: { upright: 0, look: eyes([SMITH.x, 1.5, SMITH.z], .7), holds: {}, hands: {} },
        ...(reels ? { over: { ...reels, weight: reels.weight * ends, x: 0, z: 0, turn: 0 } } : {}) } satisfies SlapPose };
      const goes = smooth(since(chosen ?? decided!.at) / GOES), k = ends, swings = smooth((hit - SWINGS.from) / SWINGS.for);
      const spot = { x: ANVIL.x + TAKE.x + ARMS[who], z: ANVIL.z + TAKE.z };
      return { victim: who, caught: { ...standing(reach, mix(REACH.stands, REACH.there, goes), k, { x: mix(GRIP.x, spot.x, goes), z: mix(GRIP.z, spot.z, goes), yaw: mix(waits, Math.atan2(-(ANVIL.x - spot.x), -(ANVIL.z - spot.z)), goes) }, you),
        work: { upright: 0, look: eyes([ANVIL.x, ANVIL.y, ANVIL.z], .7 * goes), holds: {}, hands: { Right: { share: 1, grasp: hit > 0 ? drawing(hit, ARMS[who]) : taking(), held: goes * (1 - swings) } } },
        ...(reels ? { over: { ...reels, weight: reels.weight * k, x: 0, z: 0, turn: 0 } } : {}) } satisfies SlapPose };
    }
  };
}
/** One over the other, the last on top; their place and turn are in what they lie over. */
const chain = (...films: ({ clip: SlapClip; t: number; weight: number } | undefined)[]) => films.reduceRight<SlapPose | undefined>((over, film) => film ? { ...film, x: 0, z: 0, turn: 0, ...(over ? { over } : {}) } : over, undefined);
function standing(clip: SlapClip, t: number, weight: number, on: Intent | typeof SMITH, at: Intent): SlapPose {
  return { clip, t, weight, x: (on.x - at.x) * weight, z: (on.z - at.z) * weight, turn: wrap(on.yaw - at.yaw) * weight, whole: true };
}
