// M-159: the new beginning of the win film, up to the picture of him with the bill (shots.ts goes on there): 23 degrees, he burns in the
// light of the warm room and runs; the four hold each other and go slowly to the kitchen, where the music and the lights come from (M-204);
// they dance; someone knocks: him, his head down and Adiță on his shoulder; one of them opens; he comes in, lifts his head and is himself,
// sets Adiță down, who drinks, and they all dance round a cake;
// the morning. before(stage, t) sets the
// whole picture for second `t` of its own clock (BEATS). Metres and degrees; 0 looks south (+z), 90 east (+x).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { Mood } from '../../shared/characters/face.ts';
import { frontDoor, furniture, walls, type RoomId } from '../../shared/level/apartment.ts';
import { LANTERN, roomLight, SOAKED_NOW, SOAKED_SKIN } from '../../shared/level/look.ts';
import type { createBandages, Injury } from '../../shared/players/bandages.ts';
import type { Body } from '../opening/body.ts';
import { acted, between, type Acted } from './acted.ts';
import { clear, measure, unturn, unveil, type Solid } from './clear.ts';
import type { Fire } from './fire.ts';
import { embrace } from './hug.ts';
import { shine, type Lamp } from './lamps.ts';
import { partyColour, type Party } from './party.ts';
import { LINE } from './places.ts';
import type { SceneProps } from './props.ts';
import { BEFORE } from '../../shared/film.ts';
import { holdBill, lies } from './shots.ts';
import { V, type Puppet } from './puppet.ts';
import { BEATS } from './timeline.ts';

type P3 = readonly [number, number, number];
type Spot = readonly [x: number, z: number, degrees: number];
const { smoothstep: ss, lerp } = THREE.MathUtils, RAD = Math.PI / 180;
/** 0 before `a`, 1 after `b`. */
const ease = (a: number, b: number, t: number) => ss(t, a, b);
/** The bones a filmed upper body has, over the legs of another clip. */
const UPPER = /^(Spine|Chest|UpperChest|Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand)$)/;

export interface Before {
  cast: readonly Character[];
  people: ReadonlyMap<Character, Body>;
  sebi: Body;
  party: Party;
  fire: Fire;
  camera: THREE.PerspectiveCamera;
  /** Of the flat (shared/world.ts clear()). */
  room(id: RoomId): void;
  leaf(id: RoomId | 'front', share: number): void;
  dim(horror: boolean, lit?: RoomId): void;
  hour(night: boolean): void;
  key: THREE.SpotLight;
  possess(on: boolean): void;
  /** What the film after this shows of its own: out of the picture. */
  bill: SceneProps['bill'];
  /** The bill and the empty bottles, and nothing else of those things, are in the picture. */
  paper(on: boolean): void;
  /** There he lies in the morning. */
  adita: Puppet;
  /** M-204: the same one at the party: carried in, then drinking. `lids`: which of his eyes one sees. */
  guest: Body;
  lids(which: 'open' | 'closed'): void;
  /** The sheet's own bend (props.ts). */
  bend: SceneProps['bend'];
  /** M-173: who died wears it. */
  hurt: ReadonlyMap<Body, { injury: Injury; kit: ReturnType<typeof createBandages> }>;
  /** M-169: the fridge lies on the kitchen's floor since its chase. */
  fallen: boolean;
  /** The kitchen's hanging lamps: tied up, in this colour, or as they were. */
  lamps(colour?: THREE.Color): void;
}

function look(s: Before, from: P3, at: P3, fov: number) {
  s.camera.near = .05; s.camera.fov = fov;
  s.camera.position.set(...from);
  s.camera.lookAt(...at);
}
/** Between two cameras: it moves a little in every picture. */
const drift = (s: Before, k: number, from: P3, from2: P3, at: P3, at2: P3, fov: number, fov2 = fov) =>
  look(s, [0, 1, 2].map((i) => lerp(from[i], from2[i], k)) as unknown as P3, [0, 1, 2].map((i) => lerp(at[i], at2[i], k)) as unknown as P3, lerp(fov, fov2, k));
type Way = readonly [from: P3, from2: P3, at: P3, at2: P3, fov: number];
/** The kitchen's cameras: with the fridge on the floor they stand further south, or whoever sits on it hides the others. */
const kitchen = (s: Before, k: number, up: Way, down: Way) => drift(s, k, ...(s.fallen ? down : up));
/** The one real light, where this picture wants it. */
function aim({ key }: Before, colour: THREE.ColorRepresentation, candela: number, from: P3, to: P3, angle: number) {
  key.color.set(colour);
  Object.assign(key, { distance: 9, decay: 1.2, penumbra: .8, angle: angle * RAD, intensity: candela });
  key.position.set(...from); key.target.position.set(...to);
  key.updateMatrixWorld(); key.target.updateMatrixWorld();
}
const each = (s: Before, f: (body: Body, i: number, who: Character) => void) =>
  LINE.filter((who) => s.people.has(who)).forEach((who, i) => f(s.people.get(who)!, i, who));
/** Who is posed in this picture already: the next one's arms keep out of them. */
const posed: Body[] = [];
/** What their arms stay out of besides. */
const SOLIDS: readonly Solid[] = [...walls.filter((it) => it !== frontDoor && !(it.x === frontDoor.x && it.z === frontDoor.z)).map((it) => ({ ...it, h: 2.6 })),
  ...furniture.filter((it) => it.solid && !/Stool|Sofa/.test(it.id)).map((it) => ({ ...it.box, h: it.height }))];
/** Down on its side with its top on the corner bench (shared/act5/fridge/fall.ts): 16 degrees up to the east. Where it stood is free. */
const DOWN = { foot: 9.02, high: .644, rise: Math.tan(16 * RAD) } as const;
const FRIDGE_DOWN: Solid = { x: 9.02, z: 4.85, w: 1.8, d: .7, h: .95 }, ROUND_IT: readonly Solid[] = [...SOLIDS.filter((it) => !(Math.abs(it.x - 8.53) < .03 && Math.abs(it.h - 1.75) < .01)), FRIDGE_DOWN];
const settle = (body: Body, s?: Before, seated = false) => {
  const kit = s?.hurt.get(body)?.kit;
  unturn(body);
  kit?.settle(0);
  clear(body, posed, !s?.fallen ? SOLIDS : seated ? ROUND_IT.filter((it) => it !== FRIDGE_DOWN) : ROUND_IT);
  // (An arm in plaster was moved whole.)
  kit?.settle(0);
  posed.push(body); body.done();
};
const finish = (s: Before, body: Body, mood: Mood, t: number, over: Readonly<Record<string, number>> = {}, seated = false) => { body.feel(mood, t, { over: { ...over, ...s.hurt.get(body)?.kit.over } }); settle(body, s, seated); };

/** The acted face from the picture of his head on: he lifts it, looks at them, blinks, and (the song is back) begins to smile. The
 *  track's look to his other side, between the two, is left out behind the blink. */
const LIFT = .45, SMILE = { at: 1.9, over: .35, track: 4.85 } as const;
/** Both on this face, tried out one by one: with his brows as they are he looks angry, and with the track's mouth he shows a stripe of teeth. */
const SORRY = { brows_scared: 1.1, brows_up: .1 } as const, GLAD_FACE = { smile: 1, smile_big: .3, brows_up: .9, brows_scared: .2, eyes_wide: -.35, brows_down: 0, frown: 0, viseme_B: 0, viseme_D: 0, viseme_G: 0 } as const;
/** Seconds of the picture in which his eyes come up. */
const ASHAMED = [.75, 1.35] as const;
function acting(t: number): Acted {
  const u = Math.max(0, t - BEATS.face), k = ease(SMILE.at, SMILE.at + SMILE.over, u), blink = Math.max(0, 1 - Math.abs(u - SMILE.at - SMILE.over / 2) / .13);
  const it = between(acted(Math.min(u + LIFT, SMILE.at + SMILE.over + LIFT)), acted(SMILE.track + Math.max(0, u - SMILE.at)), k);
  // The film's own smile is hardly one: he is sorry, and then glad.
  const glad = ease(SMILE.at, SMILE.at + .8, u);
  it.shapes.brows_down *= .2;
  for (const part of ['viseme_B', 'viseme_D', 'viseme_G']) it.shapes[part] *= .25;
  for (const [shape, least] of Object.entries(SORRY)) it.shapes[shape] = Math.max(it.shapes[shape], least);
  for (const [shape, most] of Object.entries(GLAD_FACE)) it.shapes[shape] = lerp(it.shapes[shape] ?? 0, most, glad);
  // Ashamed first: his eyes stay on the floor for a second.
  const down = 1 - ease(...ASHAMED, u);
  for (const lid of ['blink_L', 'blink_R']) it.shapes[lid] = Math.max(it.shapes[lid], blink, .42 * down, .25 * (1 - glad));
  return it;
}
/** Sebi's face, a track of its own: only here is it set. */
function his(t: number): Record<string, number> {
  if (t < BEATS.quiet) { const cry = .7 + .3 * Math.sin(t * 9); return { horror_stare: 1, brows_possessed: 1, viseme_D: 1.3 * cry, snarl: .5, eyes_wide: .8 }; }
  if (t < BEATS.face) return { blink_L: .75, blink_R: .75 };
  if (t < BEATS.cake) return acting(t).shapes;
  // Glad and at ease: the cheeks up, the lids a little down, the mouth nearly closed.
  if (t < BEATS.morning) { const k = ease(BEATS.cake + .5, BEATS.cake + 2, t), lids = lerp(.35, .06, k); return { smile: lerp(.8, 1.3, k), smile_big: .2 * k, viseme_X: .3, brows_up: lerp(.6, 1, k), brows_scared: lerp(.3, .1, k), eyes_wide: -.22 * k, blink_L: lids, blink_R: lids }; }
  return { frown: 1, brows_up: 1, viseme_D: .3, blink_L: .4, blink_R: .4 };
}

/** How each of them is glad when Adiță drinks, a film each: both arms up, fists, a laugh at the others, arms up again. */
const GLAD = [{ clip: 'Arms', at: 3.3 }, { clip: 'Fists', at: 1.2 }, { clip: 'Laugh', at: 0 }, { clip: 'Arms', at: .1 }] as const;

/** The clips of the four, in the cast's order, picture by picture: from second `from` on, `at` into the clip, at its own speed (the song
 *  has a beat every .4545 s). Nothing plays past its end, and a change comes only with a new camera. */
interface Step { clip: string; at: number; rate: number }
const step = (clip: string, at = 0, rate = 1): Step => ({ clip, at, rate });
const DANCES: readonly { from: number; steps: readonly Step[] }[] = [
  { from: BEATS.party, steps: [step('ChickenA', 1.3), step('Twist', 1.9, 1.17), step('Circle', 1.5, 1.17), step('Steps', .3, .85)] },
  { from: BEATS.near, steps: [step('ChickenA', 4.4), step('Twist', 3.8, 1.17), step('Circle', 5, 1.17), step('Fists', 1.3)] },
  { from: BEATS.knock, steps: [step('ChickenA', 6.1), step('Twist', 2.2, 1.17), step('ChickenB', 5.8), step('Circle', 3.4, 1.17)] },
  { from: BEATS.cake, steps: [step('ChickenA', 4.4), step('Twist', 1.4, 1.17), step('ChickenB', 1.4), step('Circle', 1.8, 1.17)] },
  { from: BEATS.side, steps: [step('ChickenA', 1.4), step('Fists', 1), step('Twist', 2.6, 1.17), step('ChickenB', 1.3)] },
];
/** With a leg in plaster nobody kicks: this instead. */
const STIFF = step('Steps', .3, .85);
const danceAt = (i: number, t: number, stiff = false) => {
  const { from, steps } = DANCES.findLast((it) => it.from <= t) ?? DANCES[0], one = steps[i % steps.length], { clip, at, rate } = stiff && one.clip === 'Fists' ? STIFF : one;
  return { clip, t: at + (t - from) * rate };
};
/** Where they dance; the first two stand in front. The table is east of them (x 10.8), the camera over it; the fridge behind them
 *  (to x 9.2, z 5.56), the counter from z 6.67 on, the wall at z 4.74. */
const FLOOR: readonly Spot[] = [[10.35, 5.2, 78], [10.35, 6.25, 102], [9.52, 5.42, 86], [9.18, 6.15, 95]];
/** And with him in the middle. */
const ROUND: readonly Spot[] = [[10.12, 5.1, 72], [9.72, 6.25, 118], [9.08, 6.0, 96], [9.43, 5.27, 82]];
/** Nobody stands between him and either camera. */
const ROUND_SIDE: readonly Spot[] = [[9.98, 5.07, 70], [9.95, 6.28, 104], [9.35, 5.98, 92], [9.5, 5.14, 80]];
const HIM: Spot = [10.15, 5.64, 90];
/** The same with the fridge on the floor: two of them sit on it, whoever has a leg in plaster first, and the others have the way between
 *  it and the counter (z 5.55 to 6.67). */
const NARROW = { floor: [[10.35, 6.12, 80], [9.45, 5.98, 96]], round: [[9.72, 6.38, 100], [9.0, 6.08, 92]], side: [[9.68, 6.36, 98], [9.0, 6.0, 92]], him: [10.25, 5.9, 90],
  back: [[10.64, 5.84], [10.64, 6.42]], aside: [[10.72, 6.4], [11.3, 6.4]] } as const;
/** On its side: x, how far they are turned from the south, and what their upper body does. */
const PERCH = [{ x: 9.42, yaw: 24, clip: 'ChickenB', at: 1.3 }, { x: 10.08, yaw: 34, clip: 'ChickenB', at: 4.2 }] as const;
/** Who sits on the fridge (0, 1), or is the how-manieth on the floor. */
function part(s: Before, who: number): { sits?: number; stands: number } {
  if (!s.fallen) return { stands: who };
  const all = LINE.filter((it) => s.people.has(it)), leg = (i: number) => s.hurt.get(s.people.get(all[i])!)?.injury === 'leg' ? 1 : 0;
  const order = all.map((_, i) => i).sort((a, b) => leg(a) - leg(b) || a - b), sit = all.length > 2 ? all.length - 2 : all.length - 1, place = order.indexOf(who) - (all.length - sit);
  return place >= 0 ? { sits: place, stands: 0 } : { stands: order.indexOf(who) };
}
/** On the fridge as on a bench that climbs to their left; `share`: how much of the clip their upper body has. */
function perched(body: Body, i: number, sits: number, t: number, share: number, over?: { clip: string; t: number }) {
  const { x, yaw, clip, at } = PERCH[sits], top = DOWN.high + (x - DOWN.foot) * DOWN.rise;
  body.place('kitchen', x, 5.2, yaw, top - SEAT);
  const two = DANCES.findLast((it) => it.from <= t)?.from ?? 0;
  body.pose('SitIdle', t * .8 + i, { and: { ...(over ?? { clip, t: at + (t - two) }), share, only: UPPER } });
  body.turn('Hips', 0, 0, 9); body.turn('Spine', 0, 0, -9);
}
/** How high SitIdle sits. */
const SEAT = .45;

/** The room by the party's lamp: how much of the ceiling lamp's own light is left in its colour, the light on the people, the dots. */
const colour = new THREE.Color(), second = new THREE.Color(), WARM = new THREE.Color('#ffb45a');
function party(s: Before, t: number, still: boolean, from: P3 = [11.9, 2.25, 5.3], to: P3 = [9.6, .9, 5.8], onHim = true) {
  const at = t - BEATS.party;
  partyColour(at, colour);
  partyColour(at, second, 2);
  s.dim(false, 'kitchen');
  roomLight('kitchen').tint.value.copy(colour).multiplyScalar(.2);
  aim(s, colour, still ? 5 : 7, from, to, 42);
  s.lamps(colour);
  s.party.root.visible = true;
  // (No dot on his face while it is what one should see.)
  s.party.at(t, onHim ? [...s.people.values(), s.sebi, s.guest] : s.people.values(), 1, 1);
  const lamps: Lamp[] = [{ at: [11.6, 2.1, 5.3], colour: colour.clone(), candela: 11 }, { at: [8.7, 2.1, 6.5], colour: second.clone(), candela: 7 }, { at: [10.6, 1.35, 6.9], colour: WARM, candela: 1.6 }];
  shine([...s.people.values(), s.sebi, s.guest], lamps, .05);
}

/** The light falls on him, and he begins to burn. */
const LIGHT = .2;
/** 1 · The door of the warm room opens on him. */
function burning(s: Before, t: number) {
  const { sebi } = s;
  s.room('hall');
  s.dim(true, 'sebi');
  s.leaf('sebi', ease(.1, .7, t));
  s.leaf('front', 0);
  const warm = ease(.1, .8, t);
  // The warm room glows, without the dark act's curve.
  const inside = roomLight('sebi');
  inside.curve.value = 1; inside.cap.value = 0;
  inside.tint.value.setRGB(2.4, 1.15, .42);
  LANTERN.at.value.set(4.95, 1.5, 4.32);
  LANTERN.colour.value.set('#ff8a2e').multiplyScalar(1.5 * warm);
  aim(s, '#ffb070', 26 * warm, [3.3, 1.9, 4.33], [5.6, 1.15, 4.3], 24);
  sebi.place('hall', t < 1.9 ? 5.28 : 5.4, 4.28, 262);
  // The first picture has a part of the take in which both feet stay down.
  sebi.pose('Burn', t < 1.9 ? t + 4.2 : t);
  sebi.face(his(t));
  settle(sebi, s);
  shine([sebi], [{ at: [4.6, 1.5, 4.32], colour: new THREE.Color('#ff8a3a'), candela: 9 * warm }, { at: [5.6, 1.6, 6.4], colour: new THREE.Color('#ffb070'), candela: 2.5 }], .3);
  // From the hall, then from the room itself, with its light.
  // From the moment the light falls on him.
  if (t < 1.9) drift(s, t / 1.9, [6.95, 1.45, 5.75], [6.85, 1.42, 5.6], [5.6, 1.12, 4.02], [5.62, 1.12, 4.04], 50);
  else drift(s, (t - 1.9) / 2.3, [4.0, 1.5, 4.5], [4.15, 1.45, 4.48], [5.9, 1.15, 4.24], [6.0, 1.15, 4.24], 46);
  s.fire.at(t, sebi, s.camera, { since: LIGHT, cut: 1.9, way: V(0, 0, 0), thick: 1 });
}
/** He runs down the hall and out, his arms still before his face. */
/** A real person's run, on the soles: metres a second, and the clip's rate for them (3.3 steps a second). */
const SPRINT = { speed: 3.43, rate: .72 };
function fleeing(s: Before, t: number) {
  const { sebi } = s, u = t - BEATS.flee;
  s.room('hall');
  s.dim(true, 'sebi');
  s.leaf('sebi', 1);
  // He runs it open: it flies back as he gets there, and stays.
  s.leaf('front', ease(.72, .98, u));
  LANTERN.at.value.set(6.4, 1.6, 5.2);
  LANTERN.colour.value.set('#ff8a2e').multiplyScalar(1.6);
  aim(s, '#ffc08a', 18, [7.7, 2.2, 5.0], [7.8, .9, 8.6], 34);
  const z = 6.1 + u * SPRINT.speed;
  sebi.place('hall', 7.78, Math.min(z, 12), 1);
  sebi.root.visible = z < 11.6;
  sebi.pose('Sprint', u * SPRINT.rate, { and: { clip: 'Burn', t: 2.8 + u, share: 1, only: UPPER } });
  sebi.face(his(t));
  settle(sebi, s);
  shine([sebi], [{ at: [7.4, 1.8, 5.6], colour: new THREE.Color('#ff9a4a'), candela: 9 }], .3);
  drift(s, u / 1.6, [7.95, 1.5, 5.15], [7.93, 1.45, 5.6], [8.22, 1.05, 9.2], [8.12, 1.05, 9.2], 41);
  s.fire.at(t, sebi, s.camera, { since: LIGHT, cut: BEATS.flee, way: V(0, 0, SPRINT.speed), thick: .85 });
}

const ROOM: readonly Spot[] = [[2.65, 3.05, 62], [3.66, 2.93, 45], [2.75, 3.95, 88], [2.05, 3.3, 72]];
/** 2 · Two seconds of quiet: they look at the door, and at each other. */
function quiet(s: Before, t: number) {
  sebisRoom(s);
  const bodies = LINE.filter((who) => s.people.has(who)), door = V(4.8, 1.5, 4.33);
  each(s, (body, i) => {
    const [x, z, yaw] = ROOM[i], other = s.people.get(bodies[(i + 1) % bodies.length])!;
    body.place('sebi', x, z, yaw);
    body.pose('Idle01', t + i * 1.3);
    const seen = ease(6.6 + i * .12, 7.1 + i * .12, t);
    if (seen < 1) body.look(door, (1 - seen) * .9);
    if (seen > 0 && other !== body) body.look(other.spot('Head'), seen);
    finish(s, body, t < 6.9 + i * .15 ? 'surprised' : 'happy', t);
  });
  drift(s, (t - BEATS.quiet) / 4.2, [4.72, 1.5, 4.32], [4.6, 1.5, 4.29], [2.9, 1.2, 3.25], [2.9, 1.2, 3.25], 50);
}
function sebisRoom(s: Before) {
  s.room('sebi');
  s.dim(false, 'sebi');
  s.leaf('sebi', 1);
  roomLight('sebi').tint.value.setRGB(.8, .72, .62);
  aim(s, '#ffcf98', 6, [2.7, 2.4, 3.2], [3.6, .8, 3.7], 60);
}

/** M-204 · They fall into each other's arms: a ring, the two tall ones over the others' shoulders, the two short ones round their backs. */
const RING: Readonly<Record<Character, { way: number; over: boolean; clip: 'StepIn' | 'StepInB'; late: number }>> = {
  klax: { way: 64, over: false, clip: 'StepIn', late: .1 }, marica: { way: 154, over: true, clip: 'StepInB', late: 0 },
  alex: { way: 244, over: false, clip: 'StepInB', late: .2 }, rada: { way: 334, over: true, clip: 'StepIn', late: .05 } };
const MIDDLE = { x: 2.85, z: 3.4, far: .385 } as const;
/** Whose arm lies on this back, and where. */
const OVER_BACK = { across: .1, under: .02 }, ROUND_BACK = { across: .12, under: .27 };
/** Seconds of the hug's film (hug.ts) at second `u` of the picture. */
const HUG_FILM = (u: number) => 2 + Math.max(0, u - .35);
/** A clip that walks, so that its hips are at (x, z) at `till`. */
function endsAt(body: Body, room: RoomId, clip: string, t: number, till: number, x: number, z: number, degrees: number) {
  const [left, ahead] = body.travel(clip, till), yaw = degrees * RAD;
  body.place(room, x - Math.sin(yaw) * ahead - Math.cos(yaw) * left, z - Math.cos(yaw) * ahead + Math.sin(yaw) * left, degrees);
  body.pose(clip, Math.min(t, till));
}
const STOPS = 2.88;
function hugging(s: Before, t: number) {
  const u = t - BEATS.hug, film = HUG_FILM(u), held = ease(1.2, 2.4, u);
  sebisRoom(s);
  const all = LINE.filter((who) => s.people.has(who)).sort((a, b) => RING[a].way - RING[b].way);
  each(s, (body, i, who) => {
    const { way, over, clip, late } = RING[who], a = way * RAD;
    endsAt(body, 'sebi', clip, Math.max(0, u - late) + .35, STOPS, MIDDLE.x + Math.sin(a) * MIDDLE.far, MIDDLE.z + Math.cos(a) * MIDDLE.far, way + 180);
    // Into it from the hips up, and they rock a little, together.
    const rocks = Math.sin((u - 2) * 2.1) * 1.6 * ease(2.2, 3.4, u), breath = Math.sin(t * 1.7 + i) * .5;
    const along = Math.sin(a), across = Math.cos(a);
    body.turn('Spine', (over ? 2 : 5) * held + breath + rocks * across, 0, rocks * along);
    body.turn('Chest', 4 * held, 0, 0);
    // Up and over the others' shoulders; theirs go down.
    body.turn('LeftShoulder', 0, 0, (over ? 14 : -11) * held); body.turn('RightShoulder', 0, 0, (over ? -14 : 11) * held);
    body.turn('Neck', 5 * held, 0, (i % 2 ? 5 : -5) * held);
    body.turn('Head', 5 * held, 0, (i % 2 ? 6 : -6) * held);
    s.hurt.get(body)?.kit.settle(0);
  });
  // Everybody stands: now the arms, onto backs that no longer move away.
  each(s, (body, _i, who) => {
    const k = all.indexOf(who), { over } = RING[who];
    if (all.length < 2) return;
    // Going round by `way` is going to one's own right.
    for (const [side, other] of [['Right', all[(k + 1) % all.length]], ['Left', all[(k + all.length - 1) % all.length]]] as const) {
      const to = s.people.get(other)!, behind = LIES[who][side === 'Left' ? 0 : 1];
      embrace(body, side, to, over, film - RING[who].late, over ? { ...OVER_BACK, under: OVER_BACK.under + (side === 'Left' ? .11 : 0), behind } : { ...ROUND_BACK, behind });
    }
  });
  each(s, (body) => {
    const shut = ease(1.9, 2.5, u) * .9, kit = s.hurt.get(body)?.kit;
    kit?.settle(0);
    body.feel('happy', t, { over: { blink_L: shut, blink_R: shut, ...kit?.over } });
    body.done();
  });
  if (t < BEATS.held) drift(s, u / 3.5, [4.55, 1.52, 4.12], [4.3, 1.5, 4.0], [2.85, 1.2, 3.4], [2.85, 1.25, 3.4], 46);
  else drift(s, (t - BEATS.held) / 3.1, [2.0, 2.02, 4.36], [2.3, 1.98, 4.42], [2.85, 1.22, 3.4], [2.85, 1.24, 3.4], 50);
}
/** How far behind the chest's joint of whom they hold a wrist is, so that the palm lies on what that one wears (measured on the skin): the hold of
 *  their left hand, and of their right. */
const LIES: Readonly<Record<Character, readonly [number, number]>> = { alex: [.155, .15], rada: [.2, .21], marica: [.255, .18], klax: [.13, .19] };

/** M-204 · Music, from the kitchen: they walk out of the room, and down the hall. `late`: into the clip at the picture's start. */
interface Lane { x: number; z: number; yaw: number; clip: 'Slow' | 'SlowB'; from: number; rate: number }
const OUT: Readonly<Record<Character, Lane>> = { alex: { x: 2.33, z: 3.06, yaw: 71, clip: 'Slow', from: 0, rate: 1 }, rada: { x: 1.45, z: 2.66, yaw: 70, clip: 'SlowB', from: .4, rate: .85 },
  marica: { x: 1.58, z: 3.5, yaw: 74, clip: 'SlowB', from: 0, rate: .85 }, klax: { x: 1.07, z: 3.18, yaw: 84, clip: 'Slow', from: .3, rate: 1 } };
/** Half a metre between any two. One after the other through the kitchen's door (z 5.77 to 6.61). */
const DOWN_HALL: Readonly<Record<Character, Lane>> = { alex: { x: 7.55, z: 6.02, yaw: 87, clip: 'Slow', from: 0, rate: 1 }, marica: { x: 6.97, z: 5.84, yaw: 82, clip: 'SlowB', from: 0, rate: .85 },
  rada: { x: 6.08, z: 6.02, yaw: 88, clip: 'SlowB', from: .4, rate: .85 }, klax: { x: 5.5, z: 5.62, yaw: 82, clip: 'Slow', from: .3, rate: 1 } };
/** The party as it is seen from the hall: the whole room in its colour. */
function glow(share: number) { roomLight('kitchen').tint.value.copy(colour).multiplyScalar(share); }
function strolling(s: Before, t: number) {
  const inRoom = t < BEATS.hall, u = t - (inRoom ? BEATS.walk : BEATS.hall), beat = colour;
  partyColour(t - BEATS.party, beat);
  if (inRoom) sebisRoom(s);
  else { s.room('hall'); s.dim(false); s.leaf('sebi', 1); s.leaf('kitchen', 1); glow(1.6); }
  // The party's light comes out of the kitchen, over the hall.
  LANTERN.at.value.set(...(inRoom ? [4.9, 1.6, 4.4] : [8.5, 1.6, 6.2]) as [number, number, number]);
  LANTERN.colour.value.copy(beat).multiplyScalar(inRoom ? .35 * ease(0, 1.4, u) : .9);
  if (!inRoom) aim(s, beat, 9, [8.75, 1.9, 6.2], [6.2, .6, 5.85], 38);
  // (In the hall well past the door: nobody walks by what they look at.)
  const to = inRoom ? V(4.8, 1.5, 4.33) : V(11.6, 1.45, 6.2);
  each(s, (body, i, who) => {
    const { x, z, yaw, clip, from, rate } = (inRoom ? OUT : DOWN_HALL)[who];
    body.place(inRoom ? 'sebi' : 'hall', x, z, yaw);
    body.pose(clip, from + u * rate);
    // They hear it one after the other.
    body.look(to, inRoom ? ease(.1 + i * .15, .7 + i * .15, u) * .8 : .5);
    finish(s, body, inRoom && u < .6 + i * .2 ? 'surprised' : 'happy', t);
  });
  shine(s.people.values(), inRoom ? [{ at: [4.9, 1.7, 4.4], colour: beat.clone(), candela: 3 * ease(0, 1.4, u) }] : [{ at: [10.2, 2, 6.0], colour: beat.clone(), candela: 14 }], .4);
  if (inRoom) drift(s, u / 2.7, [4.72, 1.5, 4.2], [4.78, 1.5, 4.24], [2.6, 1.2, 3.4], [2.9, 1.2, 3.5], 52);
  else drift(s, u / 3.1, [5.45, 1.86, 5.3], [5.8, 1.8, 5.42], [8.3, 1.0, 6.1], [8.4, 1.05, 6.12], 56);
}

/** The four in the kitchen; from `stop` on (each a little later than the one before) they stand and look at `to`. */
function dancing(s: Before, t: number, places: readonly Spot[], { stop, first = stop, to, mood = 'happy', behind = false }: { stop?: number; first?: number; to?: THREE.Vector3; mood?: Mood; /** It is behind them: over one shoulder, the nearer. */ behind?: boolean } = {}) {
  each(s, (body, i) => {
    const { sits, stands } = part(s, i), stiff = s.hurt.get(body)?.injury === 'leg';
    const [x, z, yaw] = places[stands], { clip, t: at } = danceAt(i, t, stiff), when = i ? stop : first, k = when === undefined ? 0 : ease(when + i * .12, when + .5 + i * .12, t);
    if (sits !== undefined) {
      perched(body, i, sits, t, 1 - k * .85);
      if (to && k > 0) body.look(to, k * .9);
      finish(s, body, k > .5 ? mood : 'happy', t, {}, true);
      return;
    }
    body.place('kitchen', x, z, yaw);
    // Who stops slows down where he stands, on the feet he has; the upper body comes to rest.
    const since = when === undefined ? 0 : t - when - i * .12;
    if (since > 0) body.pose(clip, danceAt(i, t - since + .4 * (1 - Math.exp(-since / .4)), stiff).t, { and: { clip: 'Idle01', t: t + i, share: k, only: UPPER } });
    else body.pose(clip, at);
    if (to && k > 0) body.look(behind ? to.clone().add(body.way(1.2, 0, 0).multiplyScalar(to.clone().sub(body.root.position).dot(body.way(1, 0, 0)) < 0 ? -1 : 1)) : to, k * .9);
    finish(s, body, k > .5 ? mood : 'happy', t);
  });
}
const FRONT = V(8.1, 1.5, 6.6), floor = (s: Before) => s.fallen ? NARROW.floor : FLOOR;

/** M-204, 3 · Outside the kitchen's door: he stands there with Adiță on his shoulder and knocks with the hand he has free, a filmed man's (CMU 82_16); then
 *  one of them opens. The door hangs on its north side and opens into the kitchen: whoever opens it goes back before it. */
const WAITS = { x: 7.72, z: 6.17, yaw: 80 } as const, DOOR = { x: 8.364, hinge: 5.773, long: .8333, thick: .121 } as const;
/** Of that film: from where on, how far ahead of his hips its fist is as it strikes, and the wrist from the wood. */
const FIST = { from: 2.35, rate: .95, reach: .515, wood: .085, lower: .13 } as const;
function outside(s: Before, t: number) {
  const { sebi, guest } = s, u = t - BEATS.outside, opening = t - BEATS.opens, wide = ease(.55, 1.75, opening);
  s.room('hall');
  s.dim(false);
  s.possess(true);
  s.leaf('front', 1);
  s.leaf('kitchen', wide);
  partyColour(t - BEATS.party, colour);
  glow(1.6);
  LANTERN.at.value.set(8.2, 1.6, 6.2);
  LANTERN.colour.value.copy(colour).multiplyScalar(.12 + .5 * wide);
  aim(s, wide > .02 ? colour : '#b9cdf0', lerp(9, 12, wide), wide > .02 ? [10.7, 2.1, 6.35] : [6.6, 2.4, 5.2], [7.8, 1, 6.2], 34);
  // As he stands at the end of the approved walk, Adiță swinging a little.
  sebi.place('hall', WAITS.x, WAITS.z, WAITS.yaw);
  // After the last knock the fist waits by the wood.
  sebi.pose('Knock', FIST.from + (u < 1.9 ? u : 1.9 + .25 * (1 - Math.exp((1.9 - u) / .25))) * FIST.rate);
  const hips = sebi.spot('Hips'), of = (bone: string) => sebi.spot(bone).sub(hips).applyQuaternion(sebi.root.quaternion.clone().invert()), hand = of('LeftHand'), elbow = of('LeftLowerArm');
  const stands = 5.7 + 1.25 * (1 - Math.cos(u * .85));
  sebi.pose('Brings', stands);
  sebi.lean('HeadHung', 1.2 + u, .8, NOD);
  const now = sebi.spot('Hips'), [dx, dz] = [WAITS.x - now.x, WAITS.z - now.z];
  for (const body of [sebi, guest]) { body.place('hall', WAITS.x + dx, WAITS.z + dz, WAITS.yaw); }
  sebi.root.updateMatrixWorld(true);
  guest.pose('Brought', stands, { left: ['Neck', 1] });
  const at = sebi.spot('Hips').add(hand.applyQuaternion(sebi.root.quaternion)), pole = sebi.spot('Hips').add(elbow.applyQuaternion(sebi.root.quaternion));
  // The film's fist comes as far as our door, and no further.
  at.x += DOOR.x - DOOR.thick / 2 - FIST.wood - (sebi.spot('Hips').x + FIST.reach);
  at.y -= FIST.lower; pole.y -= FIST.lower + .05;
  // Up until the cut; it hangs again as the door opens (on the way down it would go through Adiță's leg).
  if (opening < 0) {
    sebi.arm('Left', at, pole);
    sebi.lean('HandGrip_L', .999, 1, /^Left(Thumb|Index|Middle|Ring|Little)/);
  }
  carriedOut(s, t, 'neck');
  shine([sebi, guest], [{ at: [6.9, 1.9, 5.2], colour: new THREE.Color('#9fb8d8'), candela: 6 }, { at: [8.7, 1.6, 6.2], colour: colour.clone(), candela: .3 + 5 * wide }], .4);
  if (opening > 0) opens(s, t, opening, wide);
  if (opening < 0) drift(s, u / 2.8, [6.72, 1.5, 5.12], [6.8, 1.48, 5.16], [8.0, 1.2, 6.34], [8.02, 1.22, 6.34], 48);
  else drift(s, opening / 2.8, [7.02, 1.66, 5.36], [7.1, 1.64, 5.4], [8.5, 1.34, 6.62], [8.6, 1.32, 6.6], 48);
}
/** The first on their feet: the hand on the handle, and back with it as the leaf comes. */
function opens(s: Before, t: number, u: number, wide: number) {
  each(s, (body, i) => {
    const { sits, stands } = part(s, i);
    if (sits !== undefined) { perched(body, i, sits, t, .3, { clip: 'Idle01', t: t + i }); body.look(s.sebi.spot('Head'), .8); finish(s, body, 'worried', t, {}, true); return; }
    if (stands) {
      // The others look past, from where they stopped.
      const [x, z] = (s.fallen ? NARROW.aside : [[0, 0], [10.5, 6.2], [10.02, 5.3], [9.75, 6.0]])[stands];
      body.place('kitchen', x, z, Math.atan2(8.2 - x, 6.2 - z) / RAD);
      body.pose('Idle01', t + i);
      body.look(s.sebi.spot('Head'), .8);
      finish(s, body, u < 1.2 ? 'worried' : 'surprised', t);
      shine([body], [{ at: [10.2, 2.1, 5.7], colour: colour.clone(), candela: 7 }], .4);
      return;
    }
    // The steps are the film's last ones before standing, the other way round.
    const back = 2.5 - 1.7 * ease(.5, 1.8, u), start = body.travel('StepIn', 2.5), yaw = 270 * RAD, x = 8.98, z = 6.36;
    body.place('kitchen', x - Math.sin(yaw) * start[1] - Math.cos(yaw) * start[0], z - Math.cos(yaw) * start[1] + Math.sin(yaw) * start[0], 270);
    body.pose('StepIn', back);
    body.turn('Spine', 9 * (1 - wide), 0, 0);
    const a = wide * LEAF_MOST, handle = V(DOOR.x + DOOR.thick / 2 + .05 + Math.sin(a) * HANDLE, 1.02, DOOR.hinge + Math.cos(a) * HANDLE), holds = ease(0, .4, u) * (1 - ease(1.25, 1.7, u));
    body.arm('Left', handle, body.spot('LeftUpperArm').add(body.way(.35, -.6, -.1)), holds, V(-Math.cos(a) * .3, 0, 1).normalize(), V(-Math.cos(a), 0, Math.sin(a)));
    if (holds > 0) body.lean('HandGrip_L', .999, holds, /^Left(Thumb|Index|Middle|Ring|Little)/);
    body.look(s.sebi.spot('Head'), .9);
    finish(s, body, u < 1.5 ? 'happy' : 'surprised', t);
    shine([body], [{ at: [8.2, 1.8, 5.9], colour: new THREE.Color('#cdd8ee'), candela: 2.5 * wide }, { at: [10.2, 2, 5.8], colour: colour.clone(), candela: 7 }], .4);
  });
}
/** How far the leaf turns, all of it, and the handle from the hinge. */
const LEAF_MOST = 88 * RAD, HANDLE = .76;

/** M-204 · Adiță on his right shoulder, as he carries off whom he has caught (tools/moves/party): one walk through the kitchen's door,
 *  which ends on STOP. Both bodies stand on the same spot: the clips have them as they lie on each other. */
const STOP = { x: 9.57, z: 6.29, yaw: 90 } as const;
let walked: [number, number] | undefined;
/** `to`: where the walk begins, or with `ends` where it ends. `lifts`: 1 while his head hangs, 0 when it is up. */
function brings(s: Before, t: number, room: RoomId, { x, z, yaw }: { x: number; z: number; yaw: number }, ends = false, hangs = 1) {
  const { sebi, guest } = s, u = t - BEATS.enters + 2.6, way = yaw * RAD;
  const [left, ahead] = ends ? walked ??= upTo(sebi) : [0, 0];
  const at = [x - Math.sin(way) * ahead - Math.cos(way) * left, z - Math.cos(way) * ahead + Math.sin(way) * left] as const;
  sebi.place(room, ...at, yaw);
  sebi.pose('Brings', Math.min(u, 8.3));
  sebi.lean('HeadHung', 1.2 + Math.min(u, 5.1), hangs * .8, NOD);
  guest.place(room, ...at, yaw);
  guest.pose('Brought', Math.min(u, 8.3), { left: ['Neck', 1] });
  carriedOut(s, t, 'neck');
}
const NOD = /^(Neck|Head)$/;
/** How far to his left and ahead his hips are at the end of the walk from where the setting down has them in its first picture. */
function upTo(sebi: Body): [number, number] {
  const hips = (clip: string, t: number) => { sebi.place('kitchen', 0, 0, 0); sebi.pose(clip, t); return sebi.spot('Hips'); }, a = hips('Brings', 8.3), b = hips('SetsDown', 0);
  return [a.x - b.x, a.z - b.z];
}
/** Both as they lie on each other: nobody's arms are moved out of the other's way. Everybody posed after them keeps out of theirs. */
function carriedOut(s: Before, t: number, how: 'neck' | 'round') {
  const { sebi, guest } = s;
  sebi.face(his(t));
  sebi.done();
  inHand(s, how);
  tipsy(s, t);
  posed.push(sebi, guest);
}
/** Drunk: the lids half down, the mouth a little open, at ease with it all. */
function tipsy({ guest, lids }: Before, t: number, drinks = 0) {
  lids('open');
  guest.feel('amused', t, { over: { blink_L: .42 + .3 * drinks, blink_R: .5 + .25 * drinks, viseme_D: .18 * (1 - drinks), viseme_U: .5 * drinks } });
  guest.done();
}

/** The bottle in his left hand: where it lies in the hand's own space (Body.palm: along the fingers, out of the palm), which way its neck
 *  points there, and how far up the glass he holds it. By the neck it hangs from his fist. */
const HOLDS = { neck: { fingers: 'Neck', at: V(.082, .05, -.004), up: V(-.62, 0, -.78).normalize(), high: .272 }, round: { fingers: 'Bottle', at: V(.085, .076, -.01), up: V(0, 0, -1), high: .15 } } as const;
const BOTTLE = .31;
/** Where the bottle is, with that hand as it is now. */
function heldAt(guest: Body, how: keyof typeof HOLDS) {
  const { at, up, high } = HOLDS[how], hand = guest.palm('Left'), side = V(0, 1, 0).addScaledVector(up, -up.y).normalize();
  return hand.multiply(new THREE.Matrix4().makeBasis(up.clone().cross(side), up, side).setPosition(at.clone().addScaledVector(up, -high)));
}
function inHand({ guest, party: { flask } }: Before, how: keyof typeof HOLDS) {
  if (how === 'neck') {
    // The weight bends the wrist toward the little finger.
    const hand = guest.bone('LeftHand'), out = V(0, 0, 0).setFromMatrixColumn(guest.palm('Left'), 1), turn = new THREE.Quaternion().setFromAxisAngle(out, -22 * RAD), world = hand.getWorldQuaternion(new THREE.Quaternion());
    hand.quaternion.copy(hand.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn.multiply(world)));
    hand.updateMatrixWorld(true);
  }
  heldAt(guest, how).decompose(flask.position, flask.quaternion, V(0, 0, 0));
  flask.visible = true;
}
/** Seconds of the film (CMU 28_11) in which the bottle comes to his mouth, and leaves it: before the head comes down again, or the wrist breaks. */
const DRINKS = [.55, 1.15, 3.75, 4.35] as const;
const FLIP = new THREE.Quaternion(1, 0, 0, 0), ROLL = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -120 * RAD);
/** Adiță on his feet at (x, z), with second `u` of clip `clip`; when it is the drinking, the neck of the bottle is at his mouth. */
function stands(s: Before, t: number, [x, z, yaw]: Spot, clip: 'Swig' | 'Sways' | 'Stands', u: number, seat?: number) {
  const { guest, party: { flask } } = s;
  guest.place('kitchen', x, z, yaw, seat === undefined ? 0 : seat - SEAT);
  if (seat === undefined) guest.pose(clip, u, { left: ['Bottle', 1] });
  else guest.pose('Sits', t, { and: { clip, t: u, share: 1, only: UPPER }, left: ['Bottle', 1] });
  // The filmed man's hands do something else: the free arm hangs like the drunk's, and this one has the bottle.
  if (clip === 'Swig') guest.lean('Sways', 1.2 + u * .8, 1, FREE);
  const [a, b, c, d] = DRINKS, drinks = clip === 'Swig' ? ease(a, b, u) * (1 - ease(c, d, u)) : 0;
  inHand(s, 'round');
  if (drinks > 0) {
    const ahead = guest.ahead(), mouth = guest.spot('Head').addScaledVector(ahead, MOUTH.out).addScaledVector(up(guest), MOUTH.up);
    // Its neck points into his mouth, its foot out and up: the more, the longer he drinks.
    const way = ahead.clone().multiplyScalar(-1).addScaledVector(V(0, -1, 0), .2).normalize();
    // Turned about its own length so that the wrist bends least (measured: 35 to 65 degrees).
    const stood = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(ahead.x, ahead.z));
    const q = stood.clone().multiply(new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), way.applyQuaternion(stood.clone().invert()))).multiply(FLIP).multiply(ROLL), at = mouth.sub(V(0, BOTTLE, 0).applyQuaternion(q));
    // The hand goes along with the bottle, as it holds it; on the way there each joint turns the shortest way.
    const hand = heldAt(guest, 'round').invert().multiply(guest.palm('Left')), to = new THREE.Matrix4().compose(at, q, V(1, 1, 1)).multiply(hand);
    guest.arm('Left', V(0, 0, 0).setFromMatrixPosition(to), guest.spot('LeftUpperArm').add(V(.9, -.5, .5).applyQuaternion(guest.root.quaternion)), drinks, V(0, 0, 0).setFromMatrixColumn(to, 0), V(0, 0, 0).setFromMatrixColumn(to, 1));
    heldAt(guest, 'round').decompose(flask.position, flask.quaternion, V(0, 0, 0));
  }
  tipsy(s, t, drinks);
  posed.push(guest);
}
/** What the drunk's walk gives the drinking: the right arm, and the left hand, which is straight there. */
const FREE = /^(Right(UpperArm|LowerArm|Hand)|LeftHand)$/;
/** The middle of his lips from the head's joint, metres: ahead, and up his face. */
const MOUTH = { out: .125, up: .035 };
const up = (body: Body) => { const a = body.ahead(), side = V(1, 0, 0).applyQuaternion(body.root.quaternion); return a.cross(side).normalize(); };

/** The two of them need all of the door: its leaf goes back to the fridge. */
const WIDE = 1.12;
/** 3, 4 · He comes in to them, stands, lifts his head: only Sebi, and tired, with Adiță still on his shoulder; then he sets him down. */
function comesIn(s: Before, t: number) {
  const { sebi, guest } = s, set = t - BEATS.down;
  s.room('kitchen');
  s.leaf('kitchen', WIDE);
  if (set < 0) {
    const u = t - BEATS.face, { head: [down, left, slant], eyes } = acting(t), hangs = u < 0 ? 1 : THREE.MathUtils.clamp(down / 32, 0, 1), own = ease(0, .5, u);
    brings(s, t, 'kitchen', STOP, true, hangs);
    if (u >= 0) {
      // The acted face says how far his head still hangs, and where it turns.
      for (const [bone, share] of [['Neck', .4], ['Head', .6]] as const) sebi.turn(bone, (Math.min(0, down) + 8 * (1 - ease(...ASHAMED, u))) * share, left * share * own, slant * share * own);
      // His eyes go to where they stand: first those on his left, then the one before him. The track's own small moves on top.
      const smiles = ease(SMILE.at, SMILE.at + SMILE.over, u), to = lerp(12, -4, smiles) - left;
      for (const eye of ['LeftEye', 'RightEye']) sebi.turn(eye, eyes[0] * .5 + lerp(15, 5, ease(...ASHAMED, u)) * (1 - smiles), THREE.MathUtils.clamp(to * (1 - hangs) + eyes[1] * .4, -22, 22));
      sebi.done();
    }
  } else {
    // The lift the other way round, on the spot where he stands.
    for (const [body, clip] of [[sebi, 'SetsDown'], [guest, 'SetDown']] as const) {
      body.place('kitchen', STOP.x, STOP.z, STOP.yaw);
      body.pose(clip, Math.min(set, 2.28), body === guest ? { left: ['Neck', 1] } : {});
    }
    carriedOut(s, t, 'neck');
  }
  each(s, (body, i) => {
    const relief = ease(BEATS.face + 1 + i * .1, BEATS.face + 1.4 + i * .1, t);
    const { sits, stands } = part(s, i);
    if (sits !== undefined) {
      perched(body, i, sits, t, 1 - relief, { clip: 'Scared', t: [1.5, 2.9, .2, 5.7][i] + Math.min(t - BEATS.enters, 3.8) * .8 });
      body.look(sebi.spot('Head'), .8);
      finish(s, body, relief < .4 ? 'scared' : relief < 1 ? 'surprised' : 'happy', t, {}, true);
      return;
    }
    // They have drawn back a little from the door.
    const back = (s.fallen ? NARROW.aside : [[10.42, 5.34], [10.66, 6.3], [10.02, 5.14], [9.5, 5.14]])[stands];
    body.place('kitchen', back[0], back[1], Math.atan2(STOP.x - back[0], STOP.z - back[1]) / RAD);
    body.pose('Scared', [1.5, 2.9, .2, 5.7][i] + Math.min(t - BEATS.enters, 3.8) * .8, { and: { clip: 'Idle01', t: t + i, share: relief } });
    body.look(sebi.spot('Head'), .8);
    finish(s, body, relief < .4 ? 'scared' : relief < 1 ? 'surprised' : 'happy', t);
  });
  party(s, t, true, [11.9, 2.2, 5.6], [STOP.x, 1, STOP.z], t < BEATS.face || set >= 0);
  s.possess(t < BEATS.face);
  // Then from behind him, Adiță's face in front and the friends beyond: behind this picture he becomes himself again.
  if (t < BEATS.seen) kitchen(s, (t - BEATS.enters) / 1.7, [[12.1, 1.55, 5.75], [11.95, 1.5, 5.75], [9.2, 1.15, 5.95], [9.3, 1.15, 5.95], 48], [[11.95, 1.75, 5.7], [11.8, 1.72, 5.7], [9.2, 1.1, 5.95], [9.3, 1.12, 5.95], 48]);
  else if (t < BEATS.face) drift(s, (t - BEATS.seen) / 1.3, [8.36, 1.36, 6.34], [8.42, 1.36, 6.33], [10.1, 1.15, 6.05], [10.1, 1.15, 6.05], 60);
  else if (set < 0) drift(s, (t - BEATS.face) / 2.8, [10.43, 1.56, 5.81], [10.37, 1.56, 5.83], [9.15, 1.47, 6.23], [9.15, 1.49, 6.23], 40);
  else kitchen(s, set / 2.35, [[11.4, 1.5, 5.5], [11.3, 1.47, 5.52], [9.75, 1.0, 5.95], [9.75, .98, 5.95], 54], [[11.2, 1.65, 5.72], [11.1, 1.62, 5.74], [9.75, 1.0, 5.95], [9.75, .98, 5.95], 54]);
}
/** M-204 · Adiță on his own feet: he drinks before he does anything else. Sebi stands by, the friends dance again behind them. */
const GUEST: Spot = [10.02, 5.95, 38];
function swigging(s: Before, t: number) {
  const { sebi } = s, u = t - BEATS.swig;
  s.room('kitchen');
  s.leaf('kitchen', 1);
  s.possess(false);
  sebi.place('kitchen', 9.42, 5.98, 74);
  sebi.pose('Idle01', t);
  sebi.face(his(t));
  sebi.look(s.guest.root.position.clone().setY(1.5), .7);
  settle(sebi, s);
  stands(s, t, GUEST, 'Swig', .75 + u);
  each(s, (body, i) => {
    const { sits, stands: place } = part(s, i);
    if (sits !== undefined) { perched(body, i, sits, t, .8, { clip: 'ChickenB', t: 1.3 + u + sits * 1.4 }); body.look(s.guest.spot('Head'), .6); finish(s, body, 'happy', t, {}, true); return; }
    const [x, z] = (s.fallen ? NARROW.aside : [[10.45, 5.26], [9.74, 6.44], [10.04, 5.14], [9.56, 5.14]])[place];
    body.place('kitchen', x, z, Math.atan2(GUEST[0] - x, GUEST[1] - z) / RAD);
    body.pose('Idle01', t + i, { and: { clip: GLAD[i].clip, t: (i ? GLAD[i].at : 2.2) + u, share: s.fallen ? .25 : [.8, .8, .5, .4][i], only: UPPER } });
    body.look(s.guest.spot('Head'), .6);
    finish(s, body, 'happy', t);
  });
  party(s, t, false);
  kitchen(s, u / 2.3, [[11.35, 1.5, 6.35], [11.2, 1.48, 6.32], [9.95, 1.35, 5.92], [9.95, 1.4, 5.92], 40], [[11.4, 1.5, 5.75], [11.25, 1.48, 5.77], [9.95, 1.35, 5.92], [9.95, 1.4, 5.92], 40]);
}
/** His right hand closed round the other's left forearm from the outside: the palm on it, turned as little as it can be from the film's. */
function grips(body: Body, other: Body, share: number) {
  if (share <= 0) return;
  const elbow = other.spot('LeftLowerArm'), wrist = other.spot('LeftHand'), along = wrist.clone().sub(elbow).normalize(), hand = body.palm('Right');
  const fingers = V(0, 0, 0).setFromMatrixColumn(hand, 0), palm = V(0, 0, 0).setFromMatrixColumn(hand, 1);
  fingers.addScaledVector(along, -fingers.dot(along)).normalize();
  palm.addScaledVector(along, -palm.dot(along)).addScaledVector(fingers, -palm.dot(fingers)).normalize();
  const at = elbow.lerp(wrist, .6).addScaledVector(fingers, -.085).addScaledVector(palm, -.05);
  const wrist0 = body.bone('RightHand'), film = wrist0.quaternion.clone();
  body.arm('Right', at, body.spot('RightLowerArm'), share, fingers, palm);
  // A wrist does not turn as far as that: some of the film's own stays.
  wrist0.quaternion.slerp(film, .4 * share);
  wrist0.updateMatrixWorld(true);
}
/** 4 · The first of them comes to him, takes his arm and pulls him in: the two of the film, as they stood to each other in it. */
const PAIR = { x: 9.0, z: 6.2, yaw: 130, apart: 1.42 };
function pulling(s: Before, t: number) {
  const { sebi } = s, u = t - BEATS.pulled, turned = s.fallen ? 92 : PAIR.yaw, way = turned * RAD;
  s.room('kitchen');
  s.leaf('kitchen', 1);
  s.possess(false);
  sebi.place('kitchen', PAIR.x, PAIR.z, turned);
  sebi.pose('Pulled', .15 + u * .93);
  sebi.face(his(t));
  settle(sebi, s);
  stands(s, t, s.fallen ? BENCH : [10.2, 6.34, 80], 'Sways', 2 + u, s.fallen ? SEAT : undefined);
  // Out of the two's way.
  const others: readonly Spot[] = [[0, 0, 0], [10.76, 6.4, 0], [9.66, 6.36, 0], [9.5, 5.08, 0]];
  each(s, (body, i) => {
    const { sits, stands: place } = part(s, i);
    if (sits !== undefined) { perched(body, i, sits, t, .8, { clip: 'ChickenB', t: 1.3 + u + sits * 1.4 }); body.look(sebi.spot('Head'), .6); finish(s, body, 'happy', t, {}, true); return; }
    if (!place) {
      body.place('kitchen', PAIR.x + Math.sin(way) * PAIR.apart, PAIR.z + Math.cos(way) * PAIR.apart, turned + 180);
      body.pose('Pull', .15 + u * .93, { right: ['HandGrip', ease(.45, .8, u)] });
      grips(body, sebi, ease(.4, .8, u));
    } else {
      const [x, z] = s.fallen ? [11.0, 6.36] : others[i], glad = i === 1 ? ease(.5, .9, u) : 0;
      body.place('kitchen', x, z, Math.atan2(9.6 - x, 5.75 - z) / RAD);
      body.pose('Idle01', t + i, { and: { clip: 'Fists', t: Math.max(0, u - .4) + 1.2, share: glad, only: UPPER } });
      body.look(sebi.spot('Head'), .6);
    }
    finish(s, body, 'happy', t);
  });
  party(s, t, false);
  kitchen(s, u / 2.3, [[12.3, 1.5, 5.5], [12.0, 1.48, 5.25], [9.6, 1.2, 5.72], [9.6, 1.2, 5.72], 46], [[11.35, 1.75, 5.0], [11.25, 1.72, 5.0], [9.6, 1.1, 6.15], [9.7, 1.1, 6.15], 54]);
}
/** M-204 · With the fridge on the floor there is no place for him to stand: he sits on the corner bench, at the table. */
const BENCH: Spot = [11.45, 5.08, 8];
/** Where he drinks while they dance: beside them, nearer to the camera, and out of the way of the cake and of everybody's face. */
const BESIDE: readonly [Spot, Spot] = [[10.62, 6.32, 64], [10.48, 5.16, 96]];
/** The cameras with the cake, up and with the fridge down; and the one from the side. */
const CAKE: readonly [Way, Way] = [[[12.5, 1.55, 5.7], [12.25, 1.5, 5.72], [9.8, 1.08, 5.7], [9.8, 1.08, 5.7], 50], [[12.5, 1.65, 6.35], [12.3, 1.6, 6.33], [10.3, 1.1, 5.5], [10.3, 1.1, 5.5], 56]];
const SIDE: readonly [Way, Way] = [[[11.9, 1.35, 6.4], [11.75, 1.35, 6.25], [9.8, 1.1, 5.65], [9.8, 1.1, 5.65], 54], [[12.3, 1.3, 6.05], [12.2, 1.28, 6.0], [10.6, 1.05, 5.55], [10.6, 1.05, 5.55], 56]];
/** The middle of a face. */
const face = (body: Body) => body.spot('Head').add(body.ahead().multiplyScalar(.08)).add(V(0, .06, 0));
function together(s: Before, t: number) {
  const { sebi } = s, near = t < BEATS.side, [x, z, yaw] = s.fallen ? NARROW.him : HIM, places = s.fallen ? near ? NARROW.round : NARROW.side : near ? ROUND : ROUND_SIDE;
  const way = (near ? CAKE : SIDE)[s.fallen ? 1 : 0], along = near ? (t - BEATS.cake) / 4.4 : (t - BEATS.side) / 3.5, eye = V(...way[0]).lerp(V(...way[1]), along);
  s.room('kitchen');
  s.leaf('kitchen', 1);
  s.possess(false);
  sebi.place('kitchen', x, z, yaw);
  // One take over both pictures: he stands, sees them dance, turns and joins in, small and late. The song's beat.
  sebi.pose('Joins', (t - BEATS.cake) * .9);
  const looks = ease(BEATS.cake + .4, BEATS.cake + 1.5, t);
  sebi.turn('Neck', lerp(8, -2, looks)); sebi.turn('Head', lerp(12, -8, looks));
  sebi.face(his(t));
  // His hands go by below his own face and those of the two beside him, as this camera sees them.
  unveil(sebi, face(sebi), eye);
  each(s, (body, i) => {
    const { sits, stands: place } = part(s, i);
    if (sits !== undefined || place > 1) return;
    const { clip, t: at } = danceAt(i, t, s.hurt.get(body)?.injury === 'leg');
    body.place('kitchen', ...places[place]);
    body.pose(clip, at);
    unveil(sebi, face(body), eye);
  });
  settle(sebi, s);
  // Bottoms up, once in each picture.
  stands(s, t, s.fallen ? BENCH : BESIDE[near ? 0 : 1], 'Swig', near ? 1.95 + t - BEATS.cake : .4 + t - BEATS.side, s.fallen ? SEAT : undefined);
  dancing(s, t, places);
  party(s, t, false);
  const { cake } = s.party;
  cake.visible = true;
  cake.position.set(10.98, .76, 5.74);
  cake.rotation.y = 90 * RAD;
  drift(s, along, ...way);
}

/** 5 · The heap on the sofa, from its west end on: the first sits slumped with the chin on the chest, each of the others leans on the one before,
 *  more and more, and the last lies across. A still pose, set by hand (the only one); they breathe. Degrees: down, to the left, onto the right side
 *  when negative. `hand`: where they lie, in metres of their own space (left, up, ahead). */
interface Sleeper { x: number; z: number; yaw: number; at: number; hips: P3; spine: P3; chest: P3; neck: P3; head: P3; left?: P3; right?: P3; knees?: readonly [number, number]; /** Lifted a little, so that no foot goes into the floor. */ up?: number; /** Where the left hand points, and the left elbow. */ hand?: P3; elbow?: P3; mouth?: number }
export const HEAP: Sleeper[] = [
  { x: 9.27, z: .76, yaw: -16, at: .4, hips: [-6, 0, 0], spine: [-6, 0, 2], chest: [-2, 0, 3], neck: [16, 0, 3], head: [20, -6, 5], left: [.07, .68, .36], right: [-.26, .62, .28], knees: [10, -6], elbow: [.34, .72, .2], mouth: .5 },
  { x: 9.82, z: .72, yaw: -10, at: 1.4, hips: [0, 0, 3], spine: [2, 0, 7], chest: [3, 0, 6], neck: [9, 0, 10], head: [11, 3, 12], left: [.06, .62, .34], right: [-.14, .62, .34] },
  { x: 10.33, z: .76, yaw: 2, at: 2.2, hips: [0, 0, 5], spine: [4, 0, 10], chest: [4, 0, 9], neck: [10, 0, 12], head: [13, -4, 13], left: [.4, .86, .2], right: [-.22, .66, .32], up: .01, hand: [.9, -.25, .3] },
  { x: 10.95, z: .8, yaw: 0, at: 3, hips: [0, 0, 32], spine: [10, 0, 21], chest: [8, 0, 20], neck: [4, 0, 6], head: [0, -20, 4], left: [.1, .5, .45], right: [-.48, .69, .54], knees: [0, 14], up: .03, hand: [.75, -.3, .5] },
];
/** Who lies where: the hat at the end, where nobody's head comes against its brim. */
const SLEEPERS: readonly Character[] = ['rada', 'alex', 'marica', 'klax'];
/** Also while he reads the bill: from `woken` on they lift their heads, one after the other, and look at him. */
export function asleep(s: Before, t: number, woken: number) {
  // From the old film on nobody else empties it, and a list that grows would slow every picture down.
  posed.length = 0;
  const all = SLEEPERS.filter((who) => s.people.has(who));
  all.forEach((who, i) => {
    const body = s.people.get(who)!, it = HEAP[i], up = ease(woken + i * .24, woken + 1.1 + i * .24, t), breath = Math.sin((t + i * .9) * 1.6), left = 1 - .3 * up;
    body.place('living', it.x, it.z, it.yaw);
    body.root.position.y += it.up ?? 0;
    body.pose('SitIdle', it.at);
    for (const [bone, [x, y, z]] of [['Hips', it.hips], ['Spine', it.spine], ['Chest', it.chest]] as const) body.turn(bone, x * left + (bone === 'Hips' ? 0 : breath * .8), y * left, z * left);
    for (const [bone, [x, y, z]] of [['Neck', it.neck], ['Head', it.head]] as const) body.turn(bone, x * (1 - up) - breath * .5, y * (1 - up), z * (1 - up));
    if (it.knees) for (const [k, side] of (['Left', 'Right'] as const).entries()) { body.turn(side + 'UpperLeg', 0, it.knees[k]); }
    for (const [side, to] of [['Left', it.left], ['Right', it.right]] as const) if (to) {
      const sign = side === 'Left' ? 1 : -1;
      body.arm(side, body.at(...to), side === 'Left' && it.elbow ? body.at(...it.elbow) : body.at(sign * .6, .5, -.1), 1, side === 'Left' && it.hand ? body.way(...it.hand) : body.way(-sign * .3, -.15, .9), body.way(0, -1, 0));
    }
    if (up > 0) body.look(V(10.09, 1.3, 2.55), up * .8);
    // Their eyes open as the head comes up, not from one picture to the next.
    const shut = up > .5 ? 1 - ease(.5, 1, up) : 0;
    finish(s, body, up > .5 ? 'surprised' : 'asleep', t, { viseme_D: (it.mouth ?? .08) * (1 - up), blink_L: shut, blink_R: shut });
  });
}
/** He reads it as he comes: in both hands, as the old film has it from the next picture on (shots.ts), in front of him and clear of his legs. */
function reads({ sebi, bill, bend, paper }: Before, yaw: number) {
  const { x, z } = sebi.spot('Hips');
  holdBill({ sebi: sebi.puppet, props: { bill, bend } }, .42, 1.12, { stand: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z), tilt: .95 });
  bill.visible = true;
  paper(true);
}
/** Where he stops before the film goes on: from the door (x 7.92, z 4.45) round Adiță's head (x 8.8, z 3.4) to where he reads. */
const HOME: { x: number; z: number; yaw: number; from: number; way?: [number, number] } = { x: 9.75, z: 2.5, yaw: 86, from: 6 };
function morning(s: Before, t: number) {
  const { sebi } = s, u = t - BEATS.comes, yaw = HOME.yaw * RAD;
  s.room('living');
  s.hour(false);
  s.possess(false);
  s.leaf('living', 1);
  asleep(s, t, Infinity);
  // From here on he is the old film's.
  s.guest.relax(); s.guest.face({}); s.lids('closed');
  lies(s.adita, t - BEFORE);
  s.adita.root.visible = true;
  s.adita.settle?.(t - BEFORE);
  if (u < 0) { drift(s, (t - BEATS.morning) / (BEATS.comes - BEATS.morning), [10.75, 1.3, 3.05], [10.6, 1.28, 2.95], [9.95, .78, .9], [9.95, .78, .9], 44); return; }
  // His filmed walk with the head hanging; its last step puts him before the table.
  const till = HOME.from + BEATS.film - BEATS.comes, [left, ahead] = HOME.way ??= sebi.travel('HeadHung', till);
  sebi.place('living', HOME.x - Math.sin(yaw) * ahead - Math.cos(yaw) * left, HOME.z - Math.cos(yaw) * ahead + Math.sin(yaw) * left, HOME.yaw);
  sebi.pose('HeadHung', HOME.from + u);
  sebi.face(his(t));
  settle(sebi, s);
  reads(s, yaw);
  sebi.done();
  drift(s, u / 2, [11.75, 1.5, 2.5], [11.7, 1.48, 2.5], [9.0, .9, 2.0], [9.05, .9, 2.0], 62);
}

export function before(s: Before, t: number) {
  s.bill.visible = false;
  if (t < BEATS.comes) s.paper(false);
  s.party.root.visible = s.party.cake.visible = s.party.flask.visible = false;
  if (t >= BEATS.quiet) s.fire.out();
  LANTERN.colour.value.setRGB(0, 0, 0);
  for (const body of [s.sebi, s.guest, ...s.people.values()]) measure(body);
  posed.length = 0;
  s.sebi.root.visible = s.adita.root.visible = false;
  each(s, (body) => { body.root.visible = false; });
  if (t < BEATS.quiet) s.possess(true);
  if (t < BEATS.flee) burning(s, t);
  else if (t < BEATS.quiet) fleeing(s, t);
  else if (t < BEATS.hug) quiet(s, t);
  else if (t < BEATS.walk) hugging(s, t);
  else if (t < BEATS.party) strolling(s, t);
  else if (t < BEATS.outside) {
    // Shut: the music stays inside.
    s.room('kitchen'); s.leaf('kitchen', 0);
    // At the knock the first of them stops, then the others.
    dancing(s, t, floor(s), t < BEATS.knock ? {} : { first: BEATS.knock + .45, stop: BEATS.knock + .8, to: FRONT, mood: 'worried', behind: true });
    party(s, t, false);
    if (t < BEATS.near) kitchen(s, (t - BEATS.party) / 3, [[12.55, 1.65, 5.5], [12.2, 1.6, 5.55], [9.5, 1.05, 5.75], [9.5, 1.05, 5.75], 50], [[12.5, 1.7, 6.35], [12.2, 1.65, 6.35], [9.6, 1.1, 5.7], [9.6, 1.1, 5.7], 50]);
    else if (t < BEATS.knock) kitchen(s, (t - BEATS.near) / 2.6, [[11.7, 1.15, 6.5], [11.5, 1.15, 6.35], [9.6, 1.2, 5.6], [9.6, 1.2, 5.6], 54], [[11.85, 1.3, 6.4], [11.7, 1.3, 6.38], [9.6, 1.25, 5.6], [9.6, 1.25, 5.6], 56]);
    else kitchen(s, (t - BEATS.knock) / 2.4, [[11.7, 1.5, 5.6], [11.5, 1.5, 5.6], [9.5, 1.2, 5.8], [9.5, 1.2, 5.8], 48], [[12.0, 1.5, 6.4], [11.85, 1.5, 6.4], [9.6, 1.2, 5.7], [9.6, 1.2, 5.7], 50]);
  } else if (t < BEATS.enters) {
    s.party.root.visible = false;
    outside(s, t);
  } else if (t < BEATS.swig) comesIn(s, t);
  else if (t < BEATS.pulled) swigging(s, t);
  else if (t < BEATS.cake) pulling(s, t);
  else if (t < BEATS.morning) together(s, t);
  else morning(s, t);
  bloody(t < BEATS.face);
}
/** The blood stays on his clothes to the end of the film; from his skin it goes with the possessed look. Last in every picture: the flat's light sets it too. */
export function bloody(skin = false) { SOAKED_NOW.value = 1; SOAKED_SKIN.value = skin ? 1 : 0; }
/** The film is over. */
export function clean() { SOAKED_NOW.value = 0; SOAKED_SKIN.value = 1; }
/** The flat as the film after this knows it. */
export function rest(s: Before) {
  LANTERN.colour.value.setRGB(0, 0, 0);
  s.party.root.visible = false;
  s.fire.out();
  s.leaf('front', 0); s.leaf('sebi', 0); s.leaf('kitchen', 0);
  s.room('living');
}
