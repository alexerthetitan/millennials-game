// M-159: the new beginning of the win film, up to the picture of him with the bill (shots.ts goes on there): 23 degrees, he burns in the
// light of the warm room and runs; the four hear the quiet, and dance in the kitchen; the front door creaks, the music is cut, he stands
// there with his head down; he lifts it and is himself, and they dance with him round a cake; the morning. before(stage, t) sets the
// whole picture for second `t` of its own clock (BEATS). Metres and degrees; 0 looks south (+z), 90 east (+x).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { Mood } from '../../shared/characters/face.ts';
import { frontDoor, furniture, walls, type RoomId } from '../../shared/level/apartment.ts';
import { LANTERN, roomLight, SOAKED_NOW } from '../../shared/level/look.ts';
import type { Body } from '../opening/body.ts';
import { seats } from '../losing/timeline.ts';
import { acted, between, type Acted } from './acted.ts';
import { clear, measure, unturn, type Solid } from './clear.ts';
import type { Fire } from './fire.ts';
import { shine, type Lamp } from './lamps.ts';
import { partyColour, type Party } from './party.ts';
import { LINE } from './places.ts';
import { V } from './puppet.ts';
import { BEATS } from './timeline.ts';

type P3 = readonly [number, number, number];
type Spot = readonly [x: number, z: number, degrees: number];
const { smoothstep: ss, lerp } = THREE.MathUtils, RAD = Math.PI / 180;
/** 0 before `a`, 1 after `b`. */
const ease = (a: number, b: number, t: number) => ss(t, a, b);
/** The bones a filmed upper body has, over the legs of another clip. */
const UPPER = /^(Spine|Chest|UpperChest|Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand)$)/, HEAD = /^(Spine|Chest|UpperChest|Neck|Head)$/;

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
  bill: THREE.Object3D;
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
const settle = (body: Body) => { unturn(body); clear(body, posed, SOLIDS); posed.push(body); body.done(); };
const finish = (body: Body, mood: Mood, t: number, over: Readonly<Record<string, number>> = {}) => { body.feel(mood, t, { over }); settle(body); };

/** The acted face from the picture of his head on: he lifts it, looks at them, blinks, and (the song is back) begins to smile. The
 *  track's look to his other side, between the two, is left out behind the blink. */
const LIFT = .45, SMILE = { at: 1.9, over: .35, track: 4.85 } as const;
/** Both on this face, tried out one by one: with his brows as they are he looks angry, and with the track's mouth he shows a stripe of teeth. */
const SORRY = { brows_scared: 1.1, brows_up: .1 } as const, GLAD_FACE = { smile: 1, smile_big: .3, brows_up: .5, brows_scared: .5, brows_down: 0, frown: 0, viseme_B: 0, viseme_D: 0, viseme_G: 0 } as const;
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
  if (t < BEATS.morning) { const k = ease(BEATS.cake + .5, BEATS.cake + 2, t), lids = lerp(.35, .12, k); return { smile: lerp(.8, 1.3, k), smile_big: .2 * k, viseme_X: .3, brows_up: .6 * k, brows_scared: .4, blink_L: lids, blink_R: lids }; }
  return { frown: 1, brows_up: 1, viseme_D: .3, blink_L: .4, blink_R: .4 };
}

/** How each of them is glad when it is over, a film each: both arms up, fists, a laugh at the others, arms up again. */
const GLAD = [{ clip: 'Arms', at: 3.3 }, { clip: 'Fists', at: 1.2 }, { clip: 'Laugh', at: 0 }, { clip: 'Arms', at: .1 }] as const;

/** The clips of the four, in the cast's order, picture by picture: from second `from` on, `at` into the clip, at its own speed (the song
 *  has a beat every .4545 s). Nothing plays past its end, and a change comes only with a new camera. */
interface Step { clip: string; at: number; rate: number }
const step = (clip: string, at = 0, rate = 1): Step => ({ clip, at, rate });
const DANCES: readonly { from: number; steps: readonly Step[] }[] = [
  { from: BEATS.party, steps: [step('ChickenA', 1.3), step('Twist', 1.9, 1.17), step('Circle', 1.5, 1.17), step('Steps', .3, .85)] },
  { from: BEATS.near, steps: [step('ChickenA', 4.4), step('Twist', 3.8, 1.17), step('Circle', 5, 1.17), step('Fists', 1.3)] },
  { from: BEATS.creak, steps: [step('Twist', 1.9, 1.17), step('Steps', .3, .85), step('ChickenB', 1.3), step('Circle', 1.5, 1.17)] },
  { from: BEATS.again, steps: [step('ChickenA', 6.1), step('Twist', 2.2, 1.17), step('ChickenB', 5.8), step('Circle', 3.4, 1.17)] },
  { from: BEATS.cake, steps: [step('ChickenA', 4.4), step('Twist', 1.4, 1.17), step('ChickenB', 1.4), step('Circle', 1.8, 1.17)] },
  { from: BEATS.side, steps: [step('ChickenA', 1.4), step('Fists', 1), step('Twist', 2.6, 1.17), step('ChickenB', 1.3)] },
];
const danceAt = (i: number, t: number) => {
  const { from, steps } = DANCES.findLast((it) => it.from <= t) ?? DANCES[0], { clip, at, rate } = steps[i % steps.length];
  return { clip, t: at + (t - from) * rate };
};
/** Where they dance; the first two stand in front. The table is east of them (x 10.8), the camera over it; the fridge behind them
 *  (to x 9.2, z 5.56), the counter from z 6.67 on, the wall at z 4.74. */
const FLOOR: readonly Spot[] = [[10.35, 5.2, 78], [10.35, 6.25, 102], [9.52, 5.42, 86], [9.18, 6.15, 95]];
/** And with him in the middle. */
const ROUND: readonly Spot[] = [[10.12, 5.1, 72], [9.72, 6.25, 118], [9.08, 6.0, 96], [9.43, 5.27, 82]];
/** Nobody stands between him and either camera. */
const ROUND_SIDE: readonly Spot[] = [[10.25, 5.1, 70], [9.95, 6.28, 104], [9.35, 5.98, 92], [9.5, 5.14, 80]];
const HIM: Spot = [10.15, 5.64, 90];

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
  s.party.at(t, onHim ? [...s.people.values(), s.sebi] : s.people.values(), 1, 1);
  const lamps: Lamp[] = [{ at: [11.6, 2.1, 5.3], colour: colour.clone(), candela: 11 }, { at: [8.7, 2.1, 6.5], colour: second.clone(), candela: 7 }, { at: [10.6, 1.35, 6.9], colour: WARM, candela: 1.6 }];
  shine([...s.people.values(), s.sebi], lamps, .05);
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
  settle(sebi);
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
  settle(sebi);
  shine([sebi], [{ at: [7.4, 1.8, 5.6], colour: new THREE.Color('#ff9a4a'), candela: 9 }], .3);
  drift(s, u / 1.6, [7.95, 1.5, 5.15], [7.93, 1.45, 5.6], [8.22, 1.05, 9.2], [8.12, 1.05, 9.2], 41);
  s.fire.at(t, sebi, s.camera, { since: LIGHT, cut: BEATS.flee, way: V(0, 0, SPRINT.speed), thick: .85 });
}

const ROOM: readonly Spot[] = [[2.65, 3.05, 62], [3.66, 2.93, 45], [2.75, 3.95, 88], [2.05, 3.3, 72]];
/** 2 · A second of quiet, they look at each other, and it is over. */
function quiet(s: Before, t: number) {
  s.room('sebi');
  s.dim(false, 'sebi');
  s.leaf('sebi', 1);
  roomLight('sebi').tint.value.setRGB(.8, .72, .62);
  aim(s, '#ffcf98', 6, [2.7, 2.4, 3.2], [3.6, .8, 3.7], 60);
  const bodies = LINE.filter((who) => s.people.has(who)), door = V(4.8, 1.5, 4.33);
  each(s, (body, i) => {
    const [x, z, yaw] = ROOM[i], other = s.people.get(bodies[(i + 1) % bodies.length])!;
    body.place('sebi', x, z, yaw);
    const wild = ease(7.9 + i * .16, 8.3 + i * .16, t);
    body.pose('Idle01', t + i * 1.3, { and: { clip: GLAD[i].clip, t: Math.max(0, t - 7.9 - i * .16) * .85 + GLAD[i].at, share: wild, only: UPPER } });
    const seen = ease(6.9 + i * .12, 7.3 + i * .12, t);
    if (seen < 1) body.look(door, (1 - seen) * .9);
    if (seen > 0 && other !== body) body.look(other.spot('Head'), seen * (1 - .6 * wild));
    finish(body, t < 7.2 + i * .15 ? 'surprised' : 'happy', t);
  });
  drift(s, (t - BEATS.quiet) / 4.2, [4.72, 1.5, 4.32], [4.6, 1.5, 4.29], [2.9, 1.2, 3.25], [2.9, 1.2, 3.25], 50);
}

/** The four in the kitchen; from `stop` on (each a little later than the one before) they stand and look at `to`. */
function dancing(s: Before, t: number, places: readonly Spot[], { stop, first = stop, to, mood = 'happy' }: { stop?: number; first?: number; to?: THREE.Vector3; mood?: Mood } = {}) {
  each(s, (body, i) => {
    const [x, z, yaw] = places[i], { clip, t: at } = danceAt(i, t), when = i ? stop : first, k = when === undefined ? 0 : ease(when + i * .12, when + .5 + i * .12, t);
    body.place('kitchen', x, z, yaw);
    // Who stops slows down where he stands, on the feet he has; the upper body comes to rest.
    const since = when === undefined ? 0 : t - when - i * .12;
    if (since > 0) body.pose(clip, danceAt(i, t - since + .4 * (1 - Math.exp(-since / .4))).t, { and: { clip: 'Idle01', t: t + i, share: k, only: UPPER } });
    else body.pose(clip, at);
    if (to && k > 0) body.look(to, k * .9);
    finish(body, k > .5 ? mood : 'happy', t);
  });
}
const FRONT = V(8.1, 1.5, 6.6);

/** 3 · Seen from the hall's end: the front door, and who stands in it. */
function atDoor(s: Before, t: number, open: number, stands: boolean) {
  const { sebi } = s;
  s.room('hall');
  s.dim(false);
  s.party.root.visible = false;
  s.leaf('front', open);
  s.leaf('kitchen', 1);
  // The party's light falls out of the kitchen's door.
  partyColour(t - BEATS.party, colour);
  LANTERN.at.value.set(8.3, 1.5, 6.2);
  LANTERN.colour.value.copy(colour).multiplyScalar(stands ? .16 : .3);
  aim(s, '#b9cdf0', stands ? 5 : 3, [7.7, 1.9, 13], [7.78, .7, 9.4], 11);
  if (stands) {
    const u = t - BEATS.cut;
    hung(s, 7.9, 11.15, 180, 1.2 + u);
    shine([sebi], [{ at: [8.2, 1.7, 7.2], colour, candela: 2.4 }, { at: [7.9, 2.3, 12.2], colour: new THREE.Color('#9fb8d8'), candela: 5 }], .4);
  }
}
/** His filmed walk with the head hanging, `at` seconds into it; it goes on from where he was placed. */
function hung(s: Before, x: number, z: number, yaw: number, at: number) {
  const { sebi } = s;
  sebi.place('hall', x, z, yaw);
  sebi.pose('HeadHung', at);
  sebi.face(his(BEATS.cut));
  settle(sebi);
}

/** Where his walk ends, in the kitchen's door, and the frame of it he stops in. */
const STOP: { x: number; z: number; yaw: number; at: number; from: number; way?: [number, number] } = { x: 9.0, z: 6.2, yaw: 90, at: 6.35, from: 3.95 };
/** 3, 4 · He comes in to them, stands, lifts his head: only Sebi, and tired. */
function comesIn(s: Before, t: number) {
  const { sebi } = s;
  s.room('kitchen');
  s.leaf('kitchen', 1);
  const walk = STOP.from + (t - BEATS.enters), stopped = t < BEATS.face ? 0 : 1;
  // The clip travels: he starts where its last step puts him on STOP.
  const [left, ahead] = STOP.way ??= sebi.travel('HeadHung', STOP.at);
  sebi.place('kitchen', STOP.x - ahead, STOP.z + left, STOP.yaw);
  sebi.pose('HeadHung', Math.min(walk, STOP.at));
  if (stopped > 0) {
    const hips = sebi.bone('Hips').position.clone();
    sebi.pose('Idle01', t, { and: { clip: 'HeadHung', t: Math.min(walk, STOP.at), share: 1 - stopped } });
    // The idle stands on the spot: his hips stay over where the walk left them.
    const now = sebi.bone('Hips').position;
    now.x = hips.x; now.z = hips.z;
    // The acted face says how far his head still hangs, and where it turns.
    const { head: [down, left, slant], eyes } = acting(t), hangs = THREE.MathUtils.clamp(down / 32, 0, 1), own = ease(0, .5, t - BEATS.face);
    sebi.lean('HeadHung', Math.min(walk, STOP.at), hangs, HEAD);
    for (const [bone, share] of [['Neck', .4], ['Head', .6]] as const) sebi.turn(bone, (Math.min(0, down) + 8 * (1 - ease(...ASHAMED, t - BEATS.face))) * share, left * share * own, slant * share * own);
    // His eyes go to where they stand: first those on his left, then the one before him. The track's own small moves on top.
    const smiles = ease(SMILE.at, SMILE.at + SMILE.over, t - BEATS.face), up = 1 - hangs, to = lerp(12, -4, smiles) - left;
    for (const eye of ['LeftEye', 'RightEye']) sebi.turn(eye, eyes[0] * .5 + lerp(15, 5, ease(...ASHAMED, t - BEATS.face)) * (1 - smiles), THREE.MathUtils.clamp(to * up + eyes[1] * .4, -22, 22));
  }
  sebi.face(his(t));
  settle(sebi);
  each(s, (body, i) => {
    const relief = ease(BEATS.face + 1 + i * .1, BEATS.face + 1.4 + i * .1, t);
    // They have drawn back a little from the door.
    const back = [[10.45, 5.2], [10.58, 6.2], [9.95, 5.5], [9.42, 5.02]][i];
    body.place('kitchen', back[0], back[1], Math.atan2(STOP.x - back[0], STOP.z - back[1]) / RAD);
    body.pose('Scared', [1.5, 2.9, .2, 5.7][i] + Math.min(t - BEATS.enters, 3.8) * .8, { and: { clip: 'Idle01', t: t + i, share: relief } });
    body.look(sebi.spot('Head'), .8);
    finish(body, relief < .4 ? 'scared' : relief < 1 ? 'surprised' : 'happy', t);
  });
  party(s, t, true, [11.9, 2.2, 5.6], [9.0, 1, 6.1], t < BEATS.face);
  // After the light, which dries him.
  s.possess(t < BEATS.face);
  SOAKED_NOW.value = t < BEATS.face ? 1 : 0;
  // The friends, as he would see them: behind this picture he becomes himself again.
  if (t >= BEATS.seen && t < BEATS.face) { sebi.root.visible = false; drift(s, (t - BEATS.seen) / .7, [9.0, 1.55, 6.12], [9.06, 1.55, 6.1], [10.3, 1.4, 5.62], [10.3, 1.4, 5.62], 56); }
  else if (t < BEATS.face) drift(s, (t - BEATS.enters) / 2.4, [11.85, 1.6, 5.75], [11.6, 1.55, 5.75], [9, 1.05, 6.1], [9, 1.1, 6.1], 50);
  else drift(s, (t - BEATS.face) / 2.6, [10.3, 1.4, 6.1], [10.2, 1.42, 6.1], [9, 1.42, 6.2], [9, 1.47, 6.2], 36);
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
  const { sebi } = s, u = t - BEATS.pulled, way = PAIR.yaw * RAD;
  s.room('kitchen');
  s.leaf('kitchen', 1);
  SOAKED_NOW.value = 0;
  s.possess(false);
  sebi.place('kitchen', PAIR.x, PAIR.z, PAIR.yaw);
  sebi.pose('Pulled', .15 + u * .93);
  sebi.face(his(t));
  settle(sebi);
  // Out of the two's way.
  const others: readonly Spot[] = [[0, 0, 0], [10.82, 6.27, 0], [10.27, 6.38, 0], [9.5, 5.08, 0]];
  each(s, (body, i) => {
    if (!i) {
      body.place('kitchen', PAIR.x + Math.sin(way) * PAIR.apart, PAIR.z + Math.cos(way) * PAIR.apart, PAIR.yaw + 180);
      body.pose('Pull', .15 + u * .93, { right: ['HandGrip', ease(.45, .8, u)] });
      grips(body, sebi, ease(.4, .8, u));
    } else {
      const [x, z] = others[i], glad = i === 1 ? ease(.5, .9, u) : 0;
      body.place('kitchen', x, z, Math.atan2(9.6 - x, 5.75 - z) / RAD);
      body.pose('Idle01', t + i, { and: { clip: 'Fists', t: Math.max(0, u - .4) + 1.2, share: glad, only: UPPER } });
      body.look(sebi.spot('Head'), .6);
    }
    finish(body, 'happy', t);
  });
  party(s, t, false);
  drift(s, u / 2.3, [12.3, 1.5, 5.5], [12.0, 1.48, 5.25], [9.6, 1.2, 5.72], [9.6, 1.2, 5.72], 46);
}
function together(s: Before, t: number) {
  const { sebi } = s, near = t < BEATS.side, [x, z, yaw] = HIM;
  s.room('kitchen');
  s.leaf('kitchen', 1);
  s.possess(false);
  sebi.place('kitchen', x, z, yaw);
  // One take over both pictures: he stands, sees them dance, turns and joins in, small and late. The song's beat.
  sebi.pose('Joins', (t - BEATS.cake) * .9);
  const looks = ease(BEATS.cake + .4, BEATS.cake + 1.5, t);
  sebi.turn('Neck', lerp(8, -2, looks)); sebi.turn('Head', lerp(12, -8, looks));
  sebi.face(his(t));
  settle(sebi);
  dancing(s, t, near ? ROUND : ROUND_SIDE);
  party(s, t, false);
  const { cake } = s.party;
  cake.visible = true;
  cake.position.set(10.98, .76, 5.74);
  cake.rotation.y = 90 * RAD;
  if (near) drift(s, (t - BEATS.cake) / 4.4, [12.5, 1.55, 5.7], [12.25, 1.5, 5.72], [9.8, 1.08, 5.7], [9.8, 1.08, 5.7], 50);
  else drift(s, (t - BEATS.side) / 3.5, [11.9, 1.35, 6.4], [11.75, 1.35, 6.25], [9.8, 1.1, 5.65], [9.8, 1.1, 5.65], 54);
}

/** 5 · Everybody asleep on the sofa. Also while he reads the bill: until `up` they sit. */
export function asleep(s: Before, t: number, woken: number) {
  const places = seats(LINE.filter((who) => s.people.has(who)));
  each(s, (body, i, who) => {
    const [x, z, yaw] = places.get(who)!, side = [-1, 1, 1, -1][i], k = ease(woken + i * .25, woken + .9 + i * .25, t);
    body.place('living', x, z, yaw);
    body.pose('SitIdle', i * .4 + t * .5);
    body.turn('Spine', -4 * (1 - k), 0, side * 9 * (1 - k));
    body.turn('Neck', 9 * (1 - k), 0, side * -6 * (1 - k));
    body.turn('Head', 10 * (1 - k), 0, side * -6 * (1 - k));
    finish(body, k > .5 ? 'surprised' : 'asleep', t);
  });
}
function morning(s: Before, t: number) {
  const { sebi } = s, u = t - BEATS.morning;
  s.room('living');
  s.hour(false);
  s.leaf('living', 1);
  asleep(s, t, Infinity);
  // He is still on his way when the picture changes.
  const walked = u * .55;
  sebi.place('living', 7.95 + walked, 3.35 - walked * .3, 100);
  sebi.pose('Walk', u * .5);
  sebi.turn('Neck', 8); sebi.turn('Head', 10);
  sebi.face(his(t));
  settle(sebi);
  drift(s, u / 4, [11.7, 1.6, 4.3], [11.5, 1.55, 4.25], [9.7, .8, 1.6], [9.7, .85, 1.7], 56);
}

export function before(s: Before, t: number) {
  s.bill.visible = false;
  s.party.root.visible = s.party.cake.visible = false;
  if (t >= BEATS.quiet) s.fire.out();
  LANTERN.colour.value.setRGB(0, 0, 0);
  for (const body of [s.sebi, ...s.people.values()]) measure(body);
  posed.length = 0;
  s.sebi.root.visible = false;
  each(s, (body) => { body.root.visible = false; });
  if (t < BEATS.quiet) s.possess(true);
  if (t < BEATS.flee) burning(s, t);
  else if (t < BEATS.quiet) fleeing(s, t);
  else if (t < BEATS.party) quiet(s, t);
  else if (t < BEATS.again) {
    s.room('kitchen'); s.leaf('kitchen', 1);
    // At the creak one of them stops.
    dancing(s, t, FLOOR, t < BEATS.creak ? {} : { first: BEATS.creak + .25, to: FRONT, mood: 'worried' });
    party(s, t, false);
    if (t < BEATS.near) drift(s, (t - BEATS.party) / 3, [12.55, 1.65, 5.5], [12.2, 1.6, 5.55], [9.5, 1.05, 5.75], [9.5, 1.05, 5.75], 50);
    else if (t < BEATS.creak) drift(s, (t - BEATS.near) / 2.6, [11.7, 1.15, 6.5], [11.5, 1.15, 6.35], [9.6, 1.2, 5.6], [9.6, 1.2, 5.6], 54);
    else drift(s, (t - BEATS.creak) / 1.6, [11.5, 1.5, 5.0], [11.35, 1.5, 5.0], [9.9, 1.35, 5.2], [9.9, 1.4, 5.2], 42);
  } else if (t < BEATS.turn) {
    s.room('kitchen'); s.leaf('kitchen', 1);
    dancing(s, t, FLOOR);
    party(s, t, false);
    drift(s, (t - BEATS.again) / 2, [12.3, 1.7, 6.3], [12.1, 1.65, 6.2], [9.5, 1.05, 5.75], [9.5, 1.05, 5.75], 50);
  } else if (t < BEATS.turn + .85) {
    // The door again: this time it is seen to move.
    atDoor(s, t, .25 + .5 * ease(BEATS.turn, BEATS.turn + .85, t), false);
    drift(s, (t - BEATS.turn) / .85, [7.98, 1.4, 6.5], [7.96, 1.4, 6.6], [7.8, 1.15, 9.8], [7.8, 1.15, 9.8], 42);
  } else if (t < BEATS.cut) {
    s.room('kitchen'); s.leaf('kitchen', 1);
    dancing(s, t, FLOOR, { stop: BEATS.turn + .75, to: FRONT, mood: 'worried' });
    party(s, t, false);
    drift(s, (t - BEATS.turn - .85) / .95, [11.7, 1.5, 5.6], [11.6, 1.5, 5.6], [9.5, 1.2, 5.8], [9.5, 1.2, 5.8], 48);
  } else if (t < BEATS.enters) {
    SOAKED_NOW.value = 1; s.possess(true);
    atDoor(s, t, .94 + .06 * ease(BEATS.cut, BEATS.cut + .8, t), true);
    SOAKED_NOW.value = 1;
    drift(s, (t - BEATS.cut) / 2.6, [7.98, 1.35, 6.4], [7.98, 1.35, 6.7], [7.8, 1.1, 9.8], [7.8, 1.1, 9.8], 40);
  } else if (t < BEATS.pulled) comesIn(s, t);
  else if (t < BEATS.cake) pulling(s, t);
  else if (t < BEATS.morning) together(s, t);
  else morning(s, t);
}
/** The flat as the film after this knows it. */
export function rest(s: Before) {
  LANTERN.colour.value.setRGB(0, 0, 0);
  SOAKED_NOW.value = 0;
  s.party.root.visible = false;
  s.fire.out();
  s.leaf('front', 0); s.leaf('sebi', 0); s.leaf('kitchen', 0);
  s.room('living');
}
