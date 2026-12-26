// M-095, the trial: the thermostat is snatched. Every picture at second `t`. Metres and degrees; yaw 0 looks south (+z), 90 east (+x).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { Body } from '../../host/opening/body.ts';
import { unseen, type Stage } from './scene.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { sin, cos, PI, min, max, abs, exp } = Math, RAD = PI / 180;
const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ss = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };

/** Seconds. */
export const T = { out: 0, happy: 1.15, sense: 1.75, stare: 1.95, charge: 2.55, grab: 3.2, rip: 4.45, run: 4.95, end: 8.3 } as const;
export const SHOTS = { door: 0, stare: 1.95, grab: 3.12, fall: 4.48, flee: 5.62 } as const;
type Who = Character;
/** Who carries it, and the others there: `cast()` before `prepare()`. */
let CARRIER: Who = 'alex', PLACES: Who[] = ['rada', 'marica', 'klax'];
export function cast(carrier: Who, others: Who[]) { CARRIER = carrier; PLACES = others; }
/** The others' places, taken in this order: where they stand, which way they look, when they are thrown and how (metres a second). */
const OTHERS: readonly { x: number; z: number; yaw: number; at: number; push: readonly [number, number, number] }[] = [
  { x: 6.62, z: 5.46, yaw: 300, at: T.rip + .06, push: [1.7, .9, -.5] },
  { x: 5.72, z: 5.05, yaw: 12, at: T.rip + .16, push: [-.15, .9, -2.3] },
  { x: 5.9, z: 8.15, yaw: 178, at: T.rip + .2, push: [.05, .8, 2.3] },
];
const placeOf = (who: Who) => OTHERS[PLACES.indexOf(who)]!;
const PUSH_C = [-.12, 1.1, 2.7] as const;

// ── Where Sebi goes ──
const curve = (...p: (readonly [number, number])[]) => new THREE.CatmullRomCurve3(p.map(([x, z]) => V(x, 0, z)), false, 'centripetal');
const AWAY = curve([6.62, 5.82], [7.05, 5.92], [7.6, 5.98], [7.92, 6.55], [7.93, 7.6], [7.9, 8.9], [7.82, 9.9], [7.85, 10.6], [8.4, 11.02], [9.6, 11.08], [10.6, 11.08]);
const SPEED = 4.0, STRIDE = 2.2;

/** The carrier and Sebi and the thermostat between them, until it is torn away. */
function carrierAt(t: number) {
  const k = ss(T.out - .15, T.out + 1.15, t), swing = ss(T.grab + .15, T.rip, t);
  return { x: mix(4.55, 5.86, k) + .06 * swing, z: 6.17 + .1 * swing, yaw: mix(90, 137, swing), walked: k * 1.31 };
}
function sebiAt(t: number) {
  const near = carrierAt(t), swing = ss(T.grab + .15, T.rip, t);
  if (t < T.charge) return { x: 9.0, z: 6.05, yaw: 270 };
  if (t < T.grab) { const k = clamp((t - T.charge) / (T.grab - T.charge)) ** 1.35; return { x: mix(9.0, 6.72, k), z: mix(6.05, 5.82, ss(0, .6, k)) + .35 * ss(.8, 1, k), yaw: 270 }; }
  const a = (near.yaw) * RAD, far = .86;
  return { x: near.x + sin(a) * far, z: near.z + cos(a) * far, yaw: near.yaw + 180 + 6 * swing };
}
/** The tugs: 1 = toward Sebi. */
const tug = (t: number) => { const u = t - T.grab; if (u < 0) return 0; return .75 * sin(u * 11.5) * ss(0, .2, u) * (1 - .3 * u) + .35 * ss(.7, 1.2, u); };

const JOLTED = (t: number) => { const u = t - T.rip; return u < 0 ? 0 : exp(-u * 3.2); };

/** An arm part of the way from where it is now to a target: the hand goes in a straight line. */
function reach(body: Body, side: 'Left' | 'Right', to: THREE.Vector3, pole: THREE.Vector3, share: number, fingers: THREE.Vector3, palm: THREE.Vector3) {
  if (share <= 0) return;
  if (share >= 1) return body.arm(side, to, pole, 1, fingers, palm);
  const hand = body.bone(side + 'Hand'), was = hand.getWorldQuaternion(new THREE.Quaternion());
  body.arm(side, body.spot(side + 'Hand').lerp(to, share), body.spot(side + 'LowerArm').lerp(pole, share), 1, fingers, palm);
  const is = hand.getWorldQuaternion(new THREE.Quaternion());
  hand.quaternion.copy(hand.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(was.slerp(is, share)));
  hand.updateMatrixWorld(true);
}
function hands(body: Body, at: THREE.Vector3, up: THREE.Vector3, face: THREE.Vector3, how: 'sides' | 'clamp', share = 1) {
  // x of the box as this body sees it: their left.
  const y = up.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(), x = y.clone().cross(z);
  const p = (a: number, b: number, c: number) => at.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, c);
  const d = (a: number, b: number, c: number) => V(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, c).normalize();
  if (how === 'sides') {
    // z looks away from them: the fingers go round behind the box, the thumbs stay on their side.
    reach(body, 'Left', p(.115, -.055, -.075), body.at(.62, .75, .02), share, d(-.22, .12, 1), d(-1, 0, -.12));
    reach(body, 'Right', p(-.115, -.055, -.075), body.at(-.62, .75, .02), share, d(.22, .12, 1), d(1, 0, -.12));
  } else {
    reach(body, 'Right', p(-.03, .08, -.07), body.at(-.75, .95, -.25), share, d(.1, -.12, 1), d(0, -1, -.08));
    reach(body, 'Left', p(.035, -.082, -.07), body.at(.62, .7, .0), share, d(-.1, .12, 1), d(0, 1, -.08));
  }
}
function place(stat: THREE.Object3D, at: THREE.Vector3, up: THREE.Vector3, face: THREE.Vector3) {
  const y = up.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize();
  stat.visible = true;
  stat.position.copy(at);
  stat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  stat.updateMatrixWorld(true);
}
/** Middle of the box while the two hold it, its top and the side that looks at Sebi. */
function between(s: Stage, t: number) {
  const c = carrierAt(t), a = c.yaw * RAD, f = V(sin(a), 0, cos(a)), k = tug(t), lift = ss(T.grab, T.rip, t);
  const got = ss(T.grab, T.grab + .16, t);
  const at = V(c.x, 1.14 + .03 * got + .09 * lift + .025 * sin((t - T.grab) * 17) * got, c.z).addScaledVector(f, mix(.31, .41, got) + .07 * k);
  const up = V(0, 1, 0).addScaledVector(f, mix(.25, -.25, got) - .3 * k), left = V(cos(a), 0, -sin(a));
  up.addScaledVector(left, .16 * sin((t - T.grab) * 9) * got);
  return { at, up, face: f, k };
}

function carrier(s: Stage, body: Body, t: number) {
  const c = carrierAt(t), scared = ss(T.sense, T.sense + .25, t), happy = ss(T.happy - .35, T.happy, t) * (1 - scared), u = t - T.grab;
  body.place('hall', c.x, c.z, c.yaw);
  const moving = 1 - ss(.95, 1.2, t);
  if (u < 0) body.pose('Walk', c.walked / 1.25, { and: { clip: 'Idle01', t, share: 1 - moving } });
  else body.pose('Idle01', t);
  let hold: { at: THREE.Vector3; up: THREE.Vector3; face: THREE.Vector3 };
  if (u < 0) {
    const chest = body.at(0, 1.14 + .13 * happy + .01 * sin(t * 7), .37), a = c.yaw * RAD;
    hold = { at: chest.addScaledVector(V(sin(a), 0, cos(a)), -.06 * scared), up: V(0, 1, 0).addScaledVector(V(sin(a), 0, cos(a)), .25 - .3 * happy), face: V(sin(a), 0, cos(a)) };
    body.turn('Spine', -3 * happy - 5 * scared);
    body.turn('Head', 12 * (1 - happy) * (1 - scared), 0, 0);
    if (scared) body.look(V(8.6, 1.65, 6.05), scared);
  } else {
    const { k, ...rest } = between(s, t), a = ss(0, .15, u);
    hold = rest;
    // Pulled forward and leaning back against it, the knees giving.
    body.turn('Hips', -5 * a + 7 * k); body.turn('Spine', -7 * a + 9 * k, 5 * sin(t * 9) * a); body.turn('UpperChest', 4 * k, 0, 4 * sin(t * 13) * a);
    body.turn('LeftUpperLeg', -20 * a, 0, 5 * a); body.turn('LeftLowerLeg', 24 * a); body.turn('RightUpperLeg', 9 * a, 0, -5 * a); body.turn('RightLowerLeg', 12 * a);
    body.look(s.sebi.spot('Head').add(V(0, .06, 0)), a);
    plant(body);
  }
  hands(body, hold.at, hold.up, hold.face, 'sides');
  grip(body, .5);
  body.feel(t < T.sense ? 'happy' : 'scared', t, { over: u > 0 ? { scared_mouth: 1, viseme_D: .5 + .3 * sin(t * 15) } : scared ? { eyes_wide: 1, scared_mouth: scared } : {} });
  if (t < T.grab) place(s.stat, hold.at, hold.up, hold.face);
  body.done();
}
/** The lower foot on the floor. */
function plant(body: Body) {
  body.root.updateMatrixWorld(true);
  const low = min(body.spot('LeftFoot').y, body.spot('RightFoot').y);
  const rest = SOLE.get(body);
  if (rest === undefined) return;
  body.root.position.y -= low - rest;
  body.root.updateMatrixWorld(true);
}
/** One more clip on top, by its share. */
function more(body: Body, clip: string, t: number, share: number, only?: RegExp) {
  (body as unknown as { put(name: string, t: number, share: number, only?: RegExp): void }).put(clip, t, share, only);
  body.root.updateMatrixWorld(true);
}
const SOLE = new Map<Body, number>(), TALL = new Map<Body, number>();
/** The pictures were made with Alex: how much taller the carrier's head is. */
let taller = 0;
/** Fingers closed by so much, on top of the hands at rest. */
function grip(body: Body, share: number) {
  const put = body as unknown as { put(name: string, t: number, share: number, only?: RegExp): void };
  put.put('HandGrip_R', Infinity, share, /^Right(Thumb|Index|Middle|Ring|Little)/);
  put.put('HandGrip_L', Infinity, share, /^Left(Thumb|Index|Middle|Ring|Little)/);
  body.root.updateMatrixWorld(true);
}

function friend(s: Stage, who: Who, t: number) {
  const body = s.bodies.get(who)!, o = placeOf(who), i = PLACES.indexOf(who), scared = ss(T.sense + .1 * i + .1, T.sense + .4 + .1 * i, t);
  // The first of them backs off to let him by.
  const back = i === 0 ? ss(T.charge + .2, T.grab + .3, t) : 0;
  body.place('hall', o.x + .42 * back, o.z - .05 * back, o.yaw - 18 * back);
  body.pose('Idle01', t + i * 1.7);
  if (back > 0 && back < 1) more(body, 'Walk', .667 - back * .34, sin(back * PI));
  if (scared) more(body, 'Scared', .8 + (t - T.sense) * 1.2, scared * .9, back > 0 && back < 1 ? /^(?!Hips|Left(Upper|Lower)Leg|Right(Upper|Lower)Leg|LeftFoot|RightFoot)/ : undefined);
  const see = t < T.sense ? s.stat.position : s.sebi.root.visible ? s.sebi.spot('Head') : V(8.8, 1.6, 6);
  body.look(see, .9);
  body.feel(t < T.sense + .1 * i ? 'happy' : 'scared', t, { over: t > T.grab ? { scared_mouth: 1, viseme_D: .4 } : {} });
  body.done();
}

function line(s: Stage, t: number) {
  const said = SAID.find(({ at, from, to }) => t >= at && t < at + to - from);
  if (!said) return {} as Record<string, number>;
  const shape = s.sync.horror.L23!.c.findLast(([at]: [number, string]) => at <= t - said.at + said.from)?.[1] ?? 'X';
  return shape === 'X' ? {} : { ['viseme_' + shape]: 1.15 };
}
/** L23, possessed: "Lasă mă." and "Termostatul stă cu mine acum." */
export const SAID = [{ at: T.grab + .12, from: 1.15, to: 2.35 }, { at: 6.7, from: 3.42, to: 4.85 }] as const;

function sebi(s: Stage, t: number) {
  const he = s.sebi, u = t - T.rip;
  if (t < T.sense) { he.root.visible = false; return; }
  let talk = line(s, t);
  if (t < T.run) {
    const p = sebiAt(min(t, T.rip)), a = ss(T.charge, T.charge + .15, t), hit = t - T.grab;
    // Torn away: he turns round over his left, the thing high.
    const turn = ss(T.rip + .02, T.run, t);
    he.place('hall', mix(p.x, 6.62, turn), mix(p.z, 5.82, turn), p.yaw + (450 - p.yaw) * turn);
    if (hit < 0) he.pose('PossessedIdle', t, { and: { clip: 'Run', t: (9 - p.x) / STRIDE * .5, share: a } });
    else {
      he.pose('PossessedIdle', t * .5, { and: { clip: 'Idle01', t, share: .92 } });
      if (hit < .22) more(he, 'Run', (9 - 6.72) / STRIDE * .5, 1 - ss(0, .22, hit));
      if (hit < .22) he.turn('Spine', 10 * (1 - ss(0, .22, hit)));
    }
    if (hit < 0) {
      he.turn('Spine', 10 * a);
      const reach = ss(T.grab - .2, T.grab, t), c = carrierAt(t), box = s.stat.position.clone();
      if (reach) hands(he, box.lerp(he.at(0, 1.3, .55), 1 - reach), V(0, 1, 0), V(-1, 0, 0), 'clamp', reach);
      he.look(V(c.x, 1.55, c.z), .8);
    } else if (u < 0) {
      const { at, up, face, k } = between(s, t), b = ss(0, .12, hit);
      he.turn('Hips', 6 * b - 7 * k); he.turn('Spine', 9 * b - 9 * k, -7 * sin(t * 9) * b); he.turn('UpperChest', -5 * k, 0, -5 * sin(t * 13) * b);
      he.turn('LeftUpperLeg', -26 * b, 0, 4); he.turn('LeftLowerLeg', 26 * b); he.turn('RightUpperLeg', 16 * b, 0, -4); he.turn('RightLowerLeg', 14 * b);
      plant(he);
      he.look(s.bodies.get(CARRIER)!.spot('Head').add(V(0, .06, 0)));
      he.turn('Head', 8, 0, 9 * sin(t * 6));
      hands(he, at, up, face.clone().negate(), 'clamp');
      place(s.stat, at, up, face);
    } else {
      const { at } = between(s, T.rip), k = ss(0, .22, u), low = ss(.3, T.run - T.rip, u);
      he.turn('Spine', -12 * k * (1 - low), 0, 0);
      const high = he.at(-.05, 1.62, .34).lerp(he.at(.02, 1.22, .3), low), now = at.clone().lerp(high, k), f = he.way(0, 0, 1);
      hands(he, now, he.way(0, 1, -.35), f, 'clamp');
      place(s.stat, now, he.way(0, 1, -.35), f.clone().negate());
      talk = { viseme_D: 1.7 * (1 - low), snarl: .6 };
    }
    grip(he, .6);
    he.face({ horror_stare: 1, eyes_wide: .5, brows_possessed: .9, brows_angry: .5, snarl: hit > -.4 ? .7 : .2, ...(t < T.grab && a ? { viseme_D: 1.5 * a } : {}), ...talk });
  } else {
    const far = (t - T.run) * SPEED * ss(T.run - .25, T.run + .35, t), k = clamp(far / AWAY.getLength()), p = AWAY.getPointAt(k), w = AWAY.getTangentAt(k);
    if (k >= 1) { he.root.visible = false; s.stat.visible = false; return; }
    const up = max(0, p.x - 10.26) * .62;
    he.place(p.z > 10.3 ? 'andrei' : 'hall', p.x, p.z, Math.atan2(w.x, w.z) / RAD, up);
    const off = ss(0, .22, t - T.run);
    he.pose('Run', far / STRIDE * .5);
    if (off < 1) more(he, 'Idle01', t, 1 - off);
    he.turn('Spine', 8 * off);
    const at = he.at(.03, 1.2, .27), f = he.way(0, 0, 1), top = he.way(0, 1, .1);
    hands(he, at, top, f, 'clamp');
    grip(he, .6);
    place(s.stat, at, top, f.clone().negate());
    he.face({ horror_stare: 1, brows_possessed: .9, snarl: .4, ...talk });
  }
  he.done();
}

// ── The falls: baked once with physics ──
type Frame = { hips: number[]; turns: Record<string, number[]> };
const FPS = 60;
const falls = new Map<Who, { at: number; frames: Frame[] }>();
export async function prepare(s: Stage) {
  falls.clear();
  s.loan.room('hall');
  for (const body of [...s.bodies.values(), s.sebi]) { body.place('hall', 6, 6, 0); body.pose('Idle01', 0); SOLE.set(body, min(body.spot('LeftFoot').y, body.spot('RightFoot').y)); TALL.set(body, body.spot('Head').y); }
  taller = TALL.get(s.bodies.get(CARRIER)!)! - TALL.get(s.bodies.get('alex')!)!;
  const root = '/@fs/Users/xer/UnityProjects/Millennials_Game/logs/m143/npm/node_modules/jolt-physics/dist/jolt-physics.wasm';
  const g = globalThis as unknown as { __jolt?: unknown };
  const { createPhysics } = await import('./physics/engine.ts'), { buildFlat } = await import('./physics/flat.ts'), { createFall, fallClips } = await import('./physics/tumble.ts');
  g.__jolt ??= (await import(/* @vite-ignore */ root + '.js')).default;
  const p = await createPhysics(g.__jolt as never, root + '.wasm'), flat = buildFlat(p);
  for (const [who, body] of s.bodies) body.root.visible = who === CARRIER || PLACES.includes(who);
  const people = [CARRIER, ...PLACES].map((who) => {
    const body = s.bodies.get(who)!, me = who === CARRIER, at = me ? T.rip : placeOf(who).at;
    const pose = (t: number) => { if (me) carrier(s, body, t); else friend(s, who, t); };
    pose(at);
    return { who, body, at, pose, fall: createFall(p, body.puppet.root.children[0], fallClips([...(body as unknown as { clips: Map<string, THREE.AnimationClip> }).clips.values()]), flat), frames: [] as Frame[], live: false };
  });
  const start = Math.floor(T.rip * FPS), steps = Math.round(3.2 * FPS);
  for (let i = 0; i < steps; i++) {
    const t = (start + i) / FPS;
    sebi(s, t);
    for (const it of people) {
      const { body, fall, who, at } = it, me = who === CARRIER;
      if (!it.live && t >= at) {
        it.pose(at - 1 / FPS); const was = fall.where();
        it.pose(at);
        const by = me ? PUSH_C : placeOf(who).push, foot = body.root.position.y;
        // The top goes first, the feet are left behind.
        fall.launch(was, 1 / FPS, (_, p) => { const h = (p.y - foot) / 1.5; return V(by[0] * (.35 + .75 * h), by[1] * (.5 + .4 * h), by[2] * (.35 + .75 * h)); });
        it.live = true;
        it.at = t;
      }
      if (it.live) { const u = t - it.at; fall.drive(.25 + u * .9, mix(.55, .015, ss(.45, 1.0, u))); }
    }
    p.update(1 / FPS);
    for (const it of people) if (it.live) it.frames.push(it.fall.read());
  }
  for (const it of people) { it.fall.clear(); falls.set(it.who, { at: it.at, frames: it.frames }); }
  return JSON.stringify(people.map((it) => [it.who, it.frames.length]));
}
function fallen(s: Stage, who: Who, t: number) {
  const body = s.bodies.get(who)!, { at, frames } = falls.get(who)!, f = clamp((t - at) * FPS, 0, frames.length - 1), i = Math.floor(f), a = frames[i], b = frames[min(i + 1, frames.length - 1)], k = f - i;
  const o = placeOf(who), start = who === CARRIER ? carrierAt(at) : who === PLACES[0] ? { x: o.x + .42, z: o.z - .05, yaw: o.yaw - 18 } : o;
  body.place('hall', start.x, start.z, start.yaw, baseY.get(who) ?? 0);
  body.pose('Idle01', 0);
  body.bone('Hips').position.set(...a.hips as [number, number, number]).lerp(V(...b.hips as [number, number, number]), k);
  const q = new THREE.Quaternion();
  for (const [bone, turn] of Object.entries(a.turns)) body.bone(bone).quaternion.fromArray(turn).slerp(q.fromArray(b.turns[bone]), k);
  body.root.updateMatrixWorld(true);
  // Lit where they lie, not where they stood.
  const lies = body.spot('Hips');
  body.puppet.light?.at('hall', lies.x, lies.z, true, 0);
  body.feel(t < at + .5 ? 'scared' : 'pain', t, { over: t < at + .6 ? { viseme_D: .8 } : {} });
  body.done();
}
const baseY = new Map<Who, number>();

// ── Light and camera ──
function lamps(s: Stage, t: number) {
  const key = (globalThis as unknown as { __key: { watch(e: object, h: number, g: number): void } }).__key, { camera: c, light } = s;
  const dir = c.getWorldDirection(V(0, 0, 0)), shot = shotAt(t), L = LIGHTS[shot];
  const dip = t > T.sense && t < T.grab ? .55 + .45 * (sin(t * 41) * sin(t * 23) > -.2 ? 1 : .25) : 1;
  key.watch({ x: c.position.x, z: c.position.z, tx: c.position.x + dir.x, tz: c.position.z + dir.z }, c.position.y, (L.room ?? 1.7) * dip);
  light.color.set(L.colour);
  Object.assign(light, { distance: 9, decay: L.decay ?? 1.1, penumbra: .8, angle: L.angle * RAD, intensity: L.power * dip });
  light.position.set(...L.at); light.target.position.set(...L.to);
  if (red) (red.material as THREE.MeshBasicMaterial).color.setScalar(shot === 'door' ? .4 : 1);
  light.castShadow = true; light.shadow.autoUpdate = true; light.shadow.intensity = 1;
  light.updateMatrixWorld(); light.target.updateMatrixWorld();
}
type P3 = [number, number, number];
/** `room`: the camera's own light on the flat. M-143: the first two pictures were made through the dark sheets that hung in the hall
 *  then (M-103 took them out); they are as dark without them. */
const LIGHTS: Record<keyof typeof SHOTS, { at: P3; to: P3; colour: string; angle: number; power: number; decay?: number; room?: number }> = {
  door: { at: [7.9, 2.2, 5.9], to: [5.7, 1, 6.1], colour: '#ffe9cf', angle: 38, power: 4, room: .6 },
  stare: { at: [5.6, 2.1, 5.7], to: [8.8, 1.2, 6.05], colour: '#dfe8ff', angle: 34, power: 2.8, decay: 1.9, room: .55 },
  grab: { at: [5.75, 2.2, 7.4], to: [6.3, 1.1, 6.0], colour: '#ffe9cf', angle: 45, power: 3 },
  fall: { at: [6.6, 2.4, 5.6], to: [6.1, 0, 6.4], colour: '#ffe9cf', angle: 62, power: 3.4 },
  flee: { at: [7.6, 2.3, 4.95], to: [8.0, 0, 6.6], colour: '#ffe9cf', angle: 40, power: 5, room: .9 },
};
const shotAt = (t: number) => Object.entries(SHOTS).findLast(([, from]) => t >= from)![0] as keyof typeof SHOTS;
function look(c: THREE.PerspectiveCamera, a: P3, b: P3, fov: number, roll = 0, shake = 0, t = 0) {
  c.position.set(...a); c.fov = fov; c.up.set(0, 1, 0);
  c.lookAt(b[0] + shake * sin(t * 61) * .05, b[1] + shake * sin(t * 73 + 1) * .05, b[2] + shake * sin(t * 67 + 2) * .05);
  c.rotateZ(roll * RAD + shake * sin(t * 47) * .03); c.updateProjectionMatrix(); c.updateMatrixWorld();
}
function frame(s: Stage, t: number) {
  const c = s.camera, shot = shotAt(t), u = t - SHOTS[shot];
  if (shot === 'door') look(c, [7.62 - u * .1, 1.5, 5.9], [5.6, 1.2 + .9 * taller, 5.79], 31);
  else if (shot === 'stare') { const k = ss(T.charge, T.grab, t); look(c, [5.42, 1.66 + .8 * taller, 5.74], [8.4, 1.32, 5.98], 40 + 6 * k, 2 * k, k * .5, t); }
  else if (shot === 'grab') look(c, [6.2, 1.38 + .5 * taller, 7.12], [6.24, 1.27 + .5 * taller, 6.1], 46 + 14 * max(0, taller), 3 * sin(u * 5), .35 + abs(tug(t)) * .4, t);
  else if (shot === 'fall') {
    // From the ceiling, the long way of the hall across the picture.
    c.position.set(6.25, 2.46, 6.3); c.fov = 89; c.up.set(1, 0, 0);
    const j = JOLTED(t);
    c.lookAt(6.2 + .06 * j * sin(t * 61), 0, 6.27 + .06 * j * sin(t * 73)); c.rotateZ((4 - u * 5) * RAD);
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  } else look(c, [7.8, 1.32, 4.86 + .05 * u], [8.52, .24, 7.3], 72 - .8 * u, 1, .1 * exp(-u), t);
}

/** What is behind the red door, seen from the hall: red, brightest in the fog at the floor. */
let red: THREE.Mesh | undefined;
function glow(s: Stage) {
  if (red?.parent) return;
  const box = new THREE.BoxGeometry(1.7, 2.45, 1.3), y = box.attributes.position;
  box.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: y.count }, (_, i) => y.getY(i) < 0 ? [.42, .012, .01] : [.07, .002, .002]).flat(), 3));
  red = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  red.position.set(4.335, 1.225, 6.19); red.name = 'red-glow';
  s.root.add(red);
}

export function pose(s: Stage, t: number, eye?: { a: P3; b: P3; fov: number }) {
  s.loan.room('hall');
  s.loan.door('andrei', .93 + .07 * ss(0, .3, t));
  glow(s);
  s.loan.door('kitchen', 1);
  s.loan.door('living', 0); s.loan.door('bath', 0);
  const burst = T.run + 1.0;
  s.loan.door('front', clamp(1.06 * ss(burst, burst + .22, t) - .06 * ss(burst + .2, burst + .45, t) - .2 * ss(burst + .5, burst + 2, t)));
  s.stat.visible = false;
  for (const mesh of [s.loan.thermostat()]) if (mesh) mesh.visible = false;
  // He is looked at by them, and they by him: him first, then the box, then them.
  if (t >= T.sense) sebi(s, t);
  else s.sebi.root.visible = false;
  unseen(s, shotAt(t) === 'stare');
  for (const [who, body] of s.bodies) {
    body.root.visible = who === CARRIER || PLACES.includes(who);
    if (!body.root.visible) continue;
    const fall = falls.get(who);
    if (fall && t >= fall.at) fallen(s, who, t);
    else if (who === CARRIER) carrier(s, body, t);
    else friend(s, who, t);
  }
  // Lit as in the dark hall, whoever stands there.
  for (const body of [...s.bodies.values(), s.sebi]) if (body.root.visible) { const at = body.spot('Hips'); body.puppet.light?.at('hall', at.x, min(at.z, 10), true, 0); }
  frame(s, t);
  if (eye) look(s.camera, eye.a, eye.b, eye.fov);
  lamps(s, t);
}
