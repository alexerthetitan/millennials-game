// M-037: the nine shots of the win scene and the still behind the credits, from the video Xer approved: positions,
// times, poses and cameras. pose(stage, t) sets the whole picture for a moment of the clock (timeline.ts) and keeps
// nothing between frames, so a skip lands on the right picture.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import { after } from './after.ts';
import { crying } from './crying.ts';
import { doorClip, toDoor } from './leave.ts';
import { DOOR, LINE, OPENING, partyPlaces, SEBI, splitPlaces, walkOrder } from './places.ts';
import { WIDTH } from './bill.ts';
import grip from './grip.json' with { type: 'json' };
import { rnd, type SceneProps } from './props.ts';
import { V, type Puppet } from './puppet.ts';
import type { Wake } from './wake.ts';
import { AFTER, CREDITS_AT, LIGHTS_AT, LINES_AT, SHOTS } from './timeline.ts';

const { lerp } = THREE.MathUtils;
const PI = Math.PI;
/** A hand at the sheet's edge, solved on his skin: where the hand is from there, and its fingers. */
const GRIP = grip as unknown as Record<'Left' | 'Right', { hand: number[]; fingers: Record<string, number[]> }>;
/** 0 before `a`, 1 after `b`, smooth between. */
const ease = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);
const mix = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

export interface Stage {
  cast: readonly Character[];
  players: ReadonlyMap<Character, Puppet>;
  sebi: Puppet;
  adita: Puppet;
  props: SceneProps;
  camera: THREE.PerspectiveCamera;
  /** Act 3's dark flat and the possessed Sebi, or the lights on. `torch`: the beam from the camera's side. */
  lights(dark: boolean, torch: number, from?: THREE.Vector3, at?: THREE.Vector3): void;
  /** The living room's door leaf. */
  door(shut: boolean): void;
  /** Sebi's face: morphs by name, everything else at rest. */
  face(morphs: Record<string, number>): void;
  /** The mouth shape of voice line `id` at `t` seconds into it. */
  mouth(id: 'D1' | 'L24', t: number): Record<string, number>;
  /** Only his hands and shirt: his eyes are the camera (shot 4). */
  headless(on: boolean): void;
  /** M-045: Adiță for the scene after the credits; without him the still stays to the end. */
  wake?: Wake;
  /** M-159: after the new beginning they sit on the sofa until he is done reading, and do not jump. */
  seated?(t: number): void;
  /** No scares in this room. */
  spared: boolean;
  /** The lobby's switch against flashing lights. */
  calm: boolean;
}

/** Xer's song: its beat, and its first one after the lights. */
const BEAT = .4245, FIRST_BEAT = LIGHTS_AT + .15;

/** Adiță, passed out on the living room's floor. */
export function lies(adita: Puppet, t: number) {
  adita.place(9.62, 3.42, PI / 2, .012);
  adita.clip('PassedOut', t * 4 / 4.8);
}

export function pose(s: Stage, t: number) {
  s.props.clear();
  s.headless(false);
  s.camera.near = .05;
  const dark = t < LIGHTS_AT;
  // The torch flickers a few times a second; steady with the switch on.
  s.lights(dark, !dark ? 0 : s.calm ? 6 : rnd(Math.floor(t * 12)) > .12 ? 9 : 3.15);
  s.door(t < SHOTS.door);
  lies(s.adita, t);
  // Out of the picture until shot 8 finds him; after the new beginning he has lain there since the morning.
  s.adita.root.visible = !!s.seated || t < SHOTS.knees || t >= SHOTS.door;
  s.props.bill.visible = t > 7.8;
  if (s.wake) s.wake.puppet.root.visible = false;
  if (s.wake && t >= CREDITS_AT + AFTER.cut) { after(s, t - CREDITS_AT); return; }
  s.props.aside(false);
  s.sebi.root.visible = true;
  for (const player of s.players.values()) player.root.visible = true;
  if (t < SHOTS.jumping) opening(s, t);
  else if (t < SHOTS.reading) jumping(s, t);
  else if (t < SHOTS.knees) reading(s, t);
  else if (t < SHOTS.share) knees(s, t);
  else if (t < SHOTS.door) share(s, t);
  else leaving(s, t);
}

function look(s: Stage, from: THREE.Vector3, at: THREE.Vector3, fov: number) {
  s.camera.position.copy(from);
  s.camera.fov = fov;
  s.camera.lookAt(at);
}
const everyone = (s: Stage, f: (c: Puppet, i: number, who: Character) => void) =>
  LINE.forEach((who, i) => { const c = s.players.get(who); if (c) f(c, i, who); });

/** How he has the sheet: `tilt` back from upright (radians), its print to him or to us, and how much of each hand is on it.
 *  `elbow`: which way they point, out and down from the sheet. */
interface Holding { /** Where his feet are, turned as he faces; without it, his place. */ stand?: THREE.Matrix4; tilt?: number; shown?: boolean; left?: number; right?: number; stir?: number; elbow?: readonly [number, number] }
/** The sheet in front of his chest, in both of Sebi's hands: the thumbs on his side, four fingers behind it. */
export function holdBill(s: { sebi: Puppet; props: Pick<SceneProps, 'bill' | 'bend'> }, distance: number, height: number, { stand, tilt = Math.atan2(.32, .33), shown = false, left = 1, right = 1, stir = 0, elbow = [.8, .7] }: Holding = {}) {
  // Between the folds, above the big number; shown to us, a little higher and from the side.
  const edgeAt = shown ? .02 : -.012, rise = shown ? -.15 : .05;
  const { sebi, props: { bill, bend } } = s;
  // x his left, y up the sheet, z away from him.
  const sheet = (stand ?? sebi.root.matrixWorld).clone()
    .multiply(new THREE.Matrix4().makeRotationX(tilt).setPosition(0, height, distance));
  bill.scale.setScalar(1);
  sheet.decompose(bill.position, bill.quaternion, V(0, 0, 0));
  if (!shown) bill.rotateY(PI);
  const on = { left: left > .5, right: right > .5 };
  // Its left edge is in his right hand while he reads.
  bend({ left: (shown ? on.right : on.left) ? edgeAt : undefined, right: (shown ? on.left : on.right) ? edgeAt : undefined }, 1, stir);
  for (const [side, sign, weight] of [['Left', 1, left], ['Right', -1, right]] as const) {
    const inward = V(-sign * Math.cos(rise), Math.sin(rise), 0), thumb = V(0, 0, -1);
    const edge = new THREE.Matrix4().makeBasis(inward, thumb, inward.clone().cross(thumb)).setPosition(sign * WIDTH / 2, edgeAt, 0);
    const { hand: [x, y, z, ...turn], fingers } = GRIP[side];
    const hand = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(...(turn as [number, number, number, number])), V(1, 1, 1));
    const pole = V(sign * elbow[0], height - elbow[1], -.05);
    if (stand) sebi.root.worldToLocal(pole.applyMatrix4(stand));
    sebi.hold(side, sheet.clone().multiply(edge).multiply(hand), fingers, [pole.x, pole.y, pole.z], weight);
  }
}

/** Jumping on the beat with both arms up. `amount` 0..1 lets them stop. */
function cheer(s: Stage, c: Puppet, i: number, who: Character, t: number, amount = 1) {
  const { x, z, yaw, up } = partyPlaces(s.cast).get(who)!;
  const beat = (t - FIRST_BEAT) / BEAT * PI;
  // Lower on the table: the ceiling is close.
  const hop = Math.abs(Math.sin(beat)) * (up ? .1 : .17) * amount;
  c.place(x, z, yaw + Math.sin((t - 3.2) * 3 + i) * .12 * amount, up + hop + .015);
  c.clip(i % 2 ? 'IdleF01' : 'Idle01', t - 3.2 + i);
  const wave = Math.sin(beat + i * 1.7) * .09, high = lerp(.95, up ? 1.78 : 2.02, amount), hold = Math.min(1, amount * 5);
  c.reach('Left', [.32 + wave, high, .16], [.9, 1.4, -.1], hold);
  c.reach('Right', [-.32 + wave, high - (i % 2) * .1, .16], [-.9, 1.4, -.1], hold);
  c.turn('Head', -10 * amount, 0, Math.sin(beat + i) * 6 * amount);
}

/** 1 · The last second of horror, then the lights. */
function opening(s: Stage, t: number) {
  const { sebi } = s;
  const calm = ease(LIGHTS_AT + .05, 2.4, t), dark = t < LIGHTS_AT;
  everyone(s, (c, i, who) => {
    const { x, z, yaw } = OPENING[who];
    c.place(x, z, yaw);
    c.clip('Idle01', t * .6 + i);
    c.turn('Spine', 7 * (1 - calm), 0, dark ? Math.sin(t * 60 + i) * 1.2 : 0);
    c.reach('Left', [.12, 1.32, .3], [.6, .8, 0], 1 - calm);
    c.reach('Right', [-.12, 1.3, .3], [-.6, .8, 0], 1 - calm);
    c.turn('Head', 0, (i % 2 ? 1 : -1) * 14 * (1 - calm));
  });
  sebi.place(8.55, 1.45 + ease(0, LIGHTS_AT, t) * .4, 0, .12 * (1 - calm));
  sebi.clip('Idle01', t);
  const up = 1 - ease(2.35, 2.8, t) * .5, sway = Math.sin(t * 3) * .04;
  sebi.reach('Left', [.55, 2.02 * up + sway, .3], [1.2, 1.4, 0]);
  sebi.reach('Right', [-.55, 2.06 * up - sway, .3], [-1.2, 1.4, 0]);
  sebi.turn('Head', 10 * (1 - calm), 0, 14 * (1 - calm));
  s.face(dark ? { horror_stare: 1 } : { eyes_wide: .7, brows_up: 1 });
  look(s, V(8.75, 1.4, 4.35 - t * .07), V(8.55, 1.42, 1.6), 44);
}

/** 2 · Everybody jumps, first from behind the south wall, then from the side; Sebi finds the bill. */
function jumping(s: Stage, t: number) {
  const { sebi, props } = s;
  everyone(s, (c, i, who) => cheer(s, c, i, who, t));
  sebi.place(SEBI.x, SEBI.z, -.1);
  sebi.clip('Idle01', t - 3.2);
  s.face({ brows_up: .6 });
  const take = ease(7, 7.8, t);
  holdBill(s, .36, 1.2, { left: take, right: take });
  props.confetti.forEach((paper, i) => {
    const age = t - 2.9 - rnd(i, 3) * 2.6;
    if (age < 0 || age > 4.2) return;
    paper.visible = true;
    paper.position.set(8.3 + rnd(i) * 3.4, 2.55 - age * (.5 + rnd(i, 1) * .5), .9 + rnd(i, 2) * 2.6);
    paper.rotation.set(age * 5 + i, age * 3, i);
  });
  if (t < SHOTS.side) {
    // The near plane cuts the south wall and the TV set away.
    s.camera.near = 1.15;
    look(s, V(SEBI.x, 1.5, 5.4 - (t - SHOTS.jumping) * .05), V(SEBI.x, 1.32, 2), 38);
  } else look(s, V(8.75 + (t - SHOTS.side) * .1, .95, 3.95), V(10, 1.42, 2.1), 52);
}

/** 3, 4, 5 · He reads the bill: his face, the sheet through his eyes, his face again. */
function reading(s: Stage, t: number) {
  const { sebi, props: { bill } } = s;
  if (s.seated) s.seated(t); else everyone(s, (c, i, who) => cheer(s, c, i, who, t));
  sebi.place(SEBI.x, SEBI.z, .1);
  sebi.clip('Idle01', (t - 3.2) * .7);
  const shock = ease(12.5, 12.9, t);
  holdBill(s, .36, 1.27 + shock * Math.sin(t * 55) * .003, { stir: Math.sin(t * 1.7) * .25 + shock * Math.sin(t * 47) * .6,
    // Through his eyes the forearms come from below: their ends stay out of the picture.
    elbow: t >= SHOTS.bill && t < SHOTS.shock ? [.5, .9] : undefined });
  sebi.turn('Neck', 9 * (1 - shock));
  const acted = crying(t, { ...s.mouth('D1', t - LINES_AT.D1), brows_up: .4 + .6 * shock, eyes_wide: shock, frown: shock * .7 });
  sebi.turn('Head', 15 * (1 - shock) - 4 * shock + acted.nod, acted.turn, acted.tilt);
  s.face(acted.face);
  if (t < SHOTS.bill) look(s, V(SEBI.x + .37, 1.52, SEBI.z + 1.6 - (t - SHOTS.reading) * .14), V(SEBI.x - .01, 1.42, SEBI.z + .05), 30);
  else if (t < SHOTS.shock) {
    const out = V(0, 0, 1).applyQuaternion(bill.quaternion);
    look(s, bill.position.clone().addScaledVector(out, .515 - (t - SHOTS.bill) * .0325), bill.position, 44);
    s.headless(true);
    // His collar stands between his eyes and the sheet: cut it away.
    s.camera.near = .415 - (t - SHOTS.bill) * .0325;
    s.camera.updateProjectionMatrix();
  } else look(s, V(SEBI.x + .17, 1.6, SEBI.z + 1.2 - (t - SHOTS.shock) * .42), V(SEBI.x + .01, 1.6, SEBI.z + .05), 30);
}

/** Down on his knees: thighs upright, shins back. */
function kneel(s: Stage, yaw: number, k: number, sob: number, t: number) {
  const { sebi } = s;
  sebi.place(SEBI.x, SEBI.z, yaw, -.47 * k + .015);
  sebi.clip('Idle01', (t - 3.2) * .5);
  for (const side of ['Left', 'Right']) {
    sebi.turn(side + 'UpperLeg', -4 * k);
    sebi.turn(side + 'LowerLeg', 88 * k);
    sebi.turn(side + 'Foot', 40 * k);
  }
  sebi.turn('Spine', 9 * k);
  sebi.turn('Chest', 7 * k + Math.sin(t * 17) * 2 * sob);
}
function cry(s: Stage, t: number) {
  const { sebi, props: { tears } } = s;
  const face = sebi.root.worldToLocal(sebi.bone('Head').getWorldPosition(new THREE.Vector3()));
  tears.forEach((tear, i) => {
    const age = (t * 1.25 + i / 36 + rnd(i) * .3) % .8, side = i % 2 ? 1 : -1;
    tear.visible = true;
    tear.position.copy(sebi.at(face.x + side * .035, face.y + .07, face.z + .1))
      .addScaledVector(V(side * (.5 + rnd(i, 1) * .5), 1.2, .5).applyQuaternion(sebi.root.quaternion), age * .6);
    tear.position.y -= 3.6 * age * age;
    tear.scale.setScalar(1 + rnd(i, 2) * .8);
  });
}

/** 6 · To his knees in tears, euros flying; the party stops. */
function knees(s: Stage, t: number) {
  const { sebi, props } = s;
  const down = ease(14.2, 14.75, t), stop = ease(14.7, 15.3, t);
  if (s.seated) s.seated(t); else everyone(s, (c, i, who) => {
    cheer(s, c, i, who, Math.min(t, 14.8 + i * .1), 1 - stop);
    c.look(V(SEBI.x, 1.2, SEBI.z), stop);
  });
  kneel(s, .1, down, down, t);
  const acted = crying(t, { viseme_D: .9 * down, frown: 1, brows_up: 1, eyes_wide: 1 - down, blink_L: down * .75, blink_R: down * .75 });
  sebi.turn('Head', -16 * down + acted.nod, acted.turn, acted.tilt);
  holdBill(s, lerp(.36, .37, down), lerp(1.27, 1.3, down), { tilt: lerp(.77, -.12, down), shown: down > .3, stir: Math.sin(t * 17) * .4 * down });
  s.face(acted.face);
  const from = props.bill.position;
  props.euros.forEach((euro, i) => {
    const since = t - 14.4 - i * .035;
    if (since < 0) return;
    const age = since % 1.9, angle = rnd(i) * PI * 2, speed = .55 + rnd(i, 1) * .8;
    euro.visible = true;
    euro.position.set(from.x + Math.cos(angle) * speed * age, from.y + (1.7 + rnd(i, 2)) * age - 2 * age * age,
      from.z + Math.abs(Math.sin(angle)) * speed * age * .7);
    euro.scale.setScalar(.05 + .11 * Math.min(1, age * 3));
    euro.material.rotation = age * 3 * (rnd(i, 4) - .5);
    euro.material.opacity = 1 - ease(1.4, 1.9, age);
  });
  if (t > 14.7) cry(s, t);
  s.camera.near = .95;
  look(s, V(SEBI.x + .1, 1.4, 5.2 - (t - SHOTS.knees) * .06), V(SEBI.x, 1.18, 2.1), 40);
}

/** 7 · "Dar factura o împărțim la toți." */
function share(s: Stage, t: number) {
  const { sebi } = s;
  const u = t - LINES_AT.L24;
  const leave = ease(3, 5, u);
  const places = splitPlaces(s.cast);
  everyone(s, (c, i, who) => {
    const { x, z } = places.get(who)!, go = leave * (1 + i * .1);
    c.place(x - go * .6, z + go * .3, 1.25, .015);
    c.clip(i % 2 ? 'IdleF01' : 'Idle01', t - 3.2 + i, { name: 'Walk', share: leave > .01 && leave < .99 ? .6 : 0, t: -(t - 3.2) * .5 });
    c.look(V(SEBI.x, 1.1, SEBI.z), 1 - ease(1.7, 2, u) * .3);
  });
  kneel(s, .75, 1, .6 * (1 - ease(1.2, 1.8, u)), t);
  // One hand wipes his eyes, then points round at everybody.
  const wipe = 1 - ease(1, 1.4, u), point = ease(1.6, 2, u) * (1 - ease(4.4, 4.9, u));
  holdBill(s, .37, 1.22, { tilt: -.12, shown: true, right: 0, stir: Math.sin(t * 5) * .3 });
  sebi.reach('Right', [-.05 + Math.sin(t * 14) * .02, 1.5, .36], [-.7, 1, .3], wipe);
  sebi.reach('Right', [-.42 + Math.sin(u * 4) * .1, 1.42, .4], [-.8, .9, 0], point);
  const acted = crying(t, { ...s.mouth('L24', u), frown: wipe, brows_up: .9, blink_L: .8 * wipe, blink_R: .8 * wipe, smile: ease(3.2, 4, u) * .8 }, true);
  sebi.turn('Head', -4 + Math.sin(t * 5) * 2 + acted.nod, -14 * point + acted.turn, acted.tilt);
  s.face(acted.face);
  if (u < 1.2) cry(s, t);
  look(s, V(11.55 - u * .05, 1.05, 4.15 - u * .05), V(9.62, 1.08, 2.42), 40);
}

/** 8 · Out of the door, past the one nobody invited. 9 · From above, the bill lands on his face; the credits stay on it. */
function leaving(s: Stage, t: number) {
  const { sebi, props: { bill, zs } } = s;
  const u = t - SHOTS.door;
  const order = walkOrder(s.cast);
  everyone(s, (c, i, who) => {
    const place = order.get(who)!, last = place === LINE.length - 1;
    const { walked, stopAt } = toDoor(place, u);
    const moving = walked > 0 && walked <= stopAt;
    const at = mix(V(8 + place * .06, 0, 2), V(DOOR.x, 0, DOOR.z), Math.min(walked, stopAt));
    // The last one stops and turns to what lies on the floor.
    c.place(at.x, at.z, last && !moving ? 1 : 0);
    c.clip(moving ? 'Walk' : 'Idle01', doorClip(i, t));
    if (moving) {
      c.turn('Spine', 12);
      c.reach('Left', [.2, 1.25, .28], [.6, .8, 0]);
      c.reach('Right', [-.2, 1.25, .28], [-.6, .8, 0]);
    }
    c.look(V(9, .2, 3.42), last ? 1 : ease(1.2, 1.8, u));
    if (last && !moving) c.reach('Left', [.1, 1.15, .62], [.7, .7, 0], ease(1.7, 2.1, u));
  });
  kneel(s, .15, 1, 0, t);
  sebi.look(V(9.2, .3, 3.42), ease(1.5, 2.1, u));
  s.face({ brows_up: 1, eyes_wide: .4 });
  holdBill(s, .4, 1.12);
  if (t < SHOTS.above) {
    const k = ease(0, 2.6, u);
    look(s, mix(V(10.9, 1.75, 1), V(11.15, 2.4, 1.35), k), mix(V(8.3, 1, 2.9), V(8.85, .35, 3.1), k), 52);
    return;
  }
  const v = t - SHOTS.above, sway = 1 - ease(0, 1.5, v);
  bill.rotation.set(-PI / 2 + Math.sin(v * 5) * .5 * sway, Math.cos(v * 4) * .4 * sway, .12 + sway * 1.2, 'XYZ');
  s.props.bend({}, .6, Math.sin(v * 9) * sway);
  bill.position.set(8.93 + Math.sin(v * 5) * .22 * sway, .33 + sway * 1.6, 3.27 + Math.cos(v * 4) * .12 * sway);
  zs.forEach((z, i) => {
    const since = v - 1.5 - i * .4;
    if (since < 0) return;
    const age = since % 1.6;
    z.visible = true;
    z.position.set(8.72 - age * .2, .6 + age * .5, 3.25 - age * .35);
    z.scale.setScalar(.07 + age * .08);
    z.material.opacity = 1 - ease(1.1, 1.6, age);
  });
  // The camera makes room for the credits on the right, then holds.
  const aside = .32 * ease(CREDITS_AT + 2, CREDITS_AT + 3.5, t);
  look(s, V(9.3 + aside, 2.45, 3.45), V(9.3 + aside, 0, 3.4), 46 - Math.min(v, 3) * 1.5);
}
