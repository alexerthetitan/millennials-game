// M-197: the sketch of the finale, thermostat in hand. Not in the game. prepare(stage) once, pose(stage, t) sets second `t`.
// Metres and degrees; yaw 0 looks south (+z), 90 east (+x). The buttons are the game's own (shared/press.ts).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Character } from '../../shared/constants.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import type { Body } from '../../host/opening/body.ts';
import type { Stage } from '../snatch/scene.ts';
import { createPress, createWays, type PressLook } from '../../shared/press.ts';
import { createHolding } from '../../shared/players/door/holding.ts';
import { FILM, leafAt, tiltAt } from '../../shared/act5/fridge/fall.ts';

type P3 = readonly [number, number, number];
type Who = Character;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;
const { sin, cos, min, max } = Math;
const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ss = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Slow motion: straight pieces from [film second, scene second] to the next. */
const ramp = (t: number, ...p: (readonly [number, number])[]) => { for (let i = 1; i < p.length; i++) if (t <= p[i][0]) return mix(p[i - 1][1], p[i][1], (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p.at(-1)![1] + t - p.at(-1)![0]; };

const WHO: readonly Who[] = ['alex', 'rada', 'marica', 'klax'];
const clipsOf = (b: Body) => (b as unknown as { clips: Map<string, THREE.AnimationClip> }).clips;
interface Hud { ways: ReturnType<typeof createWays>; left: ReturnType<typeof createPress>; right: ReturnType<typeof createPress>; names: HTMLElement[]; line: HTMLElement }
let hud: Hud, holding: ReturnType<typeof createHolding>, hole: THREE.Group, pivot: THREE.Object3D, over: THREE.Object3D, stools: THREE.Object3D[] = [];
const rigs = new Map<Who, unknown>();
let ready = false;

export async function prepare(s: Stage) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), add = async (b: Body, url: string, only: RegExp, tail = '') => {
    for (const clip of (await loader.loadAsync(url)).animations) if (only.test(clip.name)) { const it = clip.clone(); it.name += tail; clipsOf(b).set(it.name, it); }
  };
  for (const who of WHO) {
    await add(s.bodies.get(who)!, new URL(`../../logs/m197/moves/${who}.glb`, import.meta.url).href + '?' + Date.now(), /^(CatchThrow|Pass|CrawlOut|CrawlIn|GiveHand|TakeHand)$/);
    await add(s.bodies.get(who)!, new URL(`../../shared/act5/fridge/moves/${who}.glb`, import.meta.url).href, /^Fridge/);
    await add(s.sebi, new URL(`../../shared/act5/fridge/moves/sebi_${who}.glb`, import.meta.url).href, /^Fridge/, '_' + who);
  }
  await add(s.sebi, new URL('../../shared/act5/fridge/moves/sebi.glb', import.meta.url).href, /^Fridge/);
  pivot = s.scene.getObjectByName('kitchen__fridge__open_door_fridge__pivot')!; over = s.scene.getObjectByName('kitchen__fridge_over')!;
  stools = []; s.scene.traverse((o) => { if (/^kitchen__kitchenStool\w+$/.test(o.name)) stools.push(o); });
  // The bodies as the door's own poses want them (rig.ts `born`): at rest, in the model's space.
  for (const who of WHO) {
    const b = s.bodies.get(who)!; b.root.position.set(0, 0, 0); b.root.rotation.set(0, 0, 0); b.relax(); b.root.updateMatrixWorld(true);
    const bones: Record<string, THREE.Object3D> = {}; b.root.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o; });
    const inModel = b.root.matrixWorld.clone().invert(), hung = inModel.clone().multiply(bones.Hips.parent!.matrixWorld);
    rigs.set(who, { meshes: b.puppet.meshes, face: { look() {} }, born: {
      bones: new Map(Object.entries(bones).map(([n, o]) => [n, inModel.clone().multiply(o.matrixWorld)])),
      parents: new Map(Object.entries(bones).map(([n, o]) => [n, o.parent && bones[o.parent.name] === o.parent ? o.parent.name : undefined])),
      root: hung.clone().invert(), rootQ: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(hung)) } });
  }
  holding = createHolding((who) => rigs.get(who) as never);
  // The hole his arm makes in the door: dark, with splinters round it.
  s.root.getObjectByName('m197-hole')?.removeFromParent(); hole = new THREE.Group(); hole.name = 'm197-hole'; s.root.add(hole);
  const star = new THREE.Shape(); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, r = (i % 2 ? .075 : .125) * (1 + .35 * sin(i * 7.3)); star[i ? 'lineTo' : 'moveTo'](cos(a) * r * .8, sin(a) * r * 1.25); }
  const dark = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: '#050303', side: THREE.DoubleSide })); dark.rotation.y = Math.PI / 2; hole.add(dark);
  const wood = new THREE.MeshStandardMaterial({ color: '#c9a77a', roughness: .9 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + sin(i * 3.1) * .2, chip = new THREE.Mesh(new THREE.ConeGeometry(.014 + .008 * sin(i * 5), .09 + .05 * sin(i * 2.3), 4), wood); chip.position.set(.012 + .02 * Math.abs(sin(i)), sin(a) * .135, cos(a) * .085); chip.rotation.set(a - Math.PI / 2 + Math.PI, 0, -.7 - .4 * sin(i * 1.7)); hole.add(chip); }
  document.getElementById('m197')?.remove();
  const box = document.createElement('div'); box.id = 'm197'; box.className = 'horror';
  box.style.cssText = 'position:fixed;inset:0;z-index:100000;container-type:size;font-family:var(--font,system-ui,sans-serif);pointer-events:none';
  document.body.append(box);
  const word = (css: string) => { const it = document.createElement('div'); it.style.cssText = 'position:absolute;color:#fff6df;text-shadow:0 0 1cqh #000,0 .2cqh .5cqh #000;white-space:nowrap;' + css; box.append(it); return it; };
  hud = { ways: createWays(box), left: createPress(box), right: createPress(box), names: [word('font:650 3.4cqh/1 var(--font,sans-serif);transform:translateX(-50%)'), word('font:650 3.4cqh/1 var(--font,sans-serif);transform:translateX(-50%)')], line: word('left:3cqw;top:4cqh;font:600 4cqh/1.25 var(--font,sans-serif);background:rgb(8 6 10 / .62);padding:.9cqh 2cqh;border-radius:1cqh') };
  ready = true;
}

// ── The kit ──
function look(s: Stage, from: P3, at: P3, fov: number, near = .05) { const c = s.camera; c.near = near; c.fov = fov; c.position.set(...from); c.lookAt(...at); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
function key(s: Stage, colour: string, power: number, at: P3, to: P3, angle = 60) {
  const { light } = s; light.color.set(colour); Object.assign(light, { distance: 10, decay: 1.1, penumbra: .8, angle: angle * RAD, intensity: power, castShadow: true });
  light.position.set(...at); light.target.position.set(...to); light.shadow.autoUpdate = true; light.updateMatrixWorld(); light.target.updateMatrixWorld();
}
/** The box between both hands before the chest. */
function hold(s: Stage, b: Body, t: number, high = 1.12, far = .3) {
  const tall = b.spot('Neck').y - b.root.position.y, y = high * tall / 1.45, c = b.at(0, y + .012 * sin(t * 11), far), left = b.way(1, 0, 0), up = b.way(0, 1, .2).normalize(), front = b.way(0, -.2, 1).normalize();
  const p = (x: number) => c.clone().addScaledVector(left, x).addScaledVector(up, -.05).addScaledVector(front, -.07);
  b.arm('Left', p(.11), b.at(.62, y - .4, .02), 1, b.way(-.22, .12, 1), b.way(-1, 0, -.12)); b.arm('Right', p(-.11), b.at(-.62, y - .4, .02), 1, b.way(.22, .12, 1), b.way(1, 0, -.12));
  put(s, c, up, front);
}
function put(s: Stage, at: THREE.Vector3, up = V(0, 1, 0), face = V(0, 0, 1)) { const y = up.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(); s.stat.visible = true; s.stat.position.copy(at); s.stat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); s.stat.updateMatrixWorld(true); }
/** Between a pair of hands that come together on it, or in one. */
const between = (b: Body) => b.spot('LeftHand').add(b.spot('RightHand')).multiplyScalar(.5).add(b.way(0, .04, .08));
const inHand = (b: Body) => b.spot('RightHand').add(b.way(0, .1, .04));
function fly(s: Stage, from: THREE.Vector3, to: THREE.Vector3, k: number) { const at = from.clone().lerp(to, k); at.y += .5 * 4 * k * (1 - k) * .6; put(s, at, V(sin(k * 9), cos(k * 9), .2), V(.3, 0, 1)); }
function feel(b: Body, mood: Parameters<Body['feel']>[0], t: number, over = {}) { for (let k = 0; k <= 8; k++) b.feel(mood, t - 1 + k / 8, { over }); }
const ANGRY = { eyes_wide: .6, angry: 1, mouth_open: .6, viseme_aa: .6 };
/** Which way from one to the other, in degrees. */
const toward = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z) / RAD;
const turnTo = (a: number, b: number, k: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
/** Backs to the door, by the door's own filmed poses. */
function backs(s: Stage, who: Who[], t: number, blows: { t: number; hard: number }[]) {
  const tick = Math.round(t * 30) , moment = { kind: 'door', since: 0, door: { who, blows: blows.filter((b) => b.t <= t).map((b) => ({ tick: b.t * 30, hard: b.hard })), quiet: [] } };
  holding.update(moment as never, tick, t * 1000);
  for (const w of who) {
    const b = s.bodies.get(w)!, at = holding.place(w), clip = holding.clip(w); if (!at || !clip) continue;
    b.place('kitchen', 8.5, 6.19 - at.x, 90); b.relax();
    for (const tr of clip) { const bone = b.bone(tr.bone), v = tr.at(0); if (!bone) continue; if (tr.what === 'position') bone.position.fromArray(Array.from(v)); else bone.quaternion.fromArray(Array.from(v)); }
    b.root.updateMatrixWorld(true); const f = holding.feeling(w); feel(b, f?.mood ?? 'scared', t);
  }
  s.loan.door('kitchen', holding.gap / (90 * RAD));
}
const show = (s: Stage, who: Who, room: RoomId, x: number, z: number, yaw: number, y = 0) => { const b = s.bodies.get(who)!; b.place(room, x, z, yaw, y); return b; };
const NAMES: Record<Who, string> = { alex: 'ALEX', rada: 'RADA', marica: 'MARICA', klax: 'KLAX' };

/** One button: closes on its ring at `hit`, seen from `from`. */
function ring(u: number, word: string, from: number, hit: number, stay = .45): PressLook | undefined { return u < from || u > hit + stay ? undefined : { kind: 'ring', word, open: clamp(1 - (u - from) / (hit - from)), hit: u >= hit }; }
interface Ui { ways?: { words: readonly [string, string]; left: number; picked?: 0 | 1 }; who?: readonly (Who | undefined)[]; left?: PressLook; right?: PressLook; line?: string }
const choice = (u: number, words: readonly [string, string], from: number, pick: number, to: number, which: 0 | 1) => u < from || u > to ? undefined : { words, left: clamp(1 - (u - from) / (pick - from) * .6), picked: u >= pick ? which : undefined };

// ── The shots ──
interface Shot { name: string; long: number; room: RoomId; pose: (s: Stage, u: number) => Ui }
/** He runs after them, his arms out for them by `share`. */
function he(s: Stage, room: RoomId, x: number, z: number, yaw: number, t: number, share = 0, to?: THREE.Vector3, clip = 'Run') {
  const b = s.sebi; b.place(room, x, z, yaw); b.pose(clip, t);
  if (share > 0 && to) { for (const [side, k] of [['Right', 1], ['Left', .7]] as const) { const o = side === 'Left' ? 1 : -1, goal = to.clone().add(b.way(o * .08, 0, 0)); b.arm(side, goal, b.at(o * .8, 1.3, .1), share * k, b.way(0, .1, 1), b.way(-o * .3, -1, 0)); } b.look(to, share); }
  b.face(ANGRY); return b;
}
const HALL: P3 = [6.4, 2.4, 6.0];
export const SHOTS: Shot[] = [
  { name: 'reach', long: 4.6, room: 'hall', pose(s, u) {
    key(s, '#ffd9b0', 26, [6.7, 2.45, 5.4], [5.9, .9, 7], 70);
    const t = ramp(u, [0, 0], [1.1, 1.1], [3.7, 1.4], [4.1, 1.55]), z = 8.95 - 2.6 * min(t, 1.55);
    const a = show(s, 'alex', 'hall', 5.95, z, 180); a.pose('Sprint', t * .8); feel(a, 'scared', t, { eyes_wide: 1 }); hold(s, a, t);
    const k = ss(.75, 1.6, t); he(s, 'hall', 5.95 + .08 * k, z + mix(1.7, .82, ss(0, 1.7, t)), 180, t * 1.05, k, a.spot('Neck').add(V(0, -.05, .12))); s.sebi.done(); a.turn('Head', 0, 25 * k, 0); a.done();
    const r = show(s, 'rada', 'hall', 7.3, 5.5, 262); r.pose('Idle01', t); r.look(a.spot('Head')); wave(r, t); feel(r, 'scared', t); r.done();
    const x = show(s, 'klax', 'hall', 5.85, 4.35, 0); x.pose('Idle01', t + 1); x.look(a.spot('Head')); wave(x, t + .4); feel(x, 'scared', t); x.done();
    if (u < 1.35) look(s, [5.7, 1.45, 4.95], [5.98, 1.15, 8.4], 52); else { look(s, [5.45, 1.95, mix(7.35, 7.15, u / 4)], [6.45, 1.05, 5.3], 72); key(s, '#ffd9b0', 24, [6.3, 2.5, 6.3], [6.5, .9, 5.2], 78); };
    return { ways: choice(u, ['KLAX', 'RADA'], 1.35, 3.5, 4.2, 1), who: u > 1.35 && u < 4.2 ? ['alex'] : undefined, line: 'Sebi întinde mâna. Cine îl are alege cui îl aruncă.' };
  } },
  { name: 'catch', long: 4.0, room: 'hall', pose(s, u) {
    key(s, '#ffd9b0', 26, [6.7, 2.45, 5.4], [7.2, .9, 6], 75);
    // Pass lets go at .72, CatchThrow catches at .5.
    const t = ramp(u, [0, .25], [.45, .72], [2.35, 1.22], [2.6, 1.45]), a = show(s, 'alex', 'hall', 5.75, 5.95, 97); a.pose('Pass', min(t, 1.04)); feel(a, 'scared', t); a.done();
    const r = show(s, 'rada', 'hall', 7.7, 5.7, 275); r.pose('CatchThrow', clamp(t - .72, 0, .95)); feel(r, t > 1.25 ? 'happy' : 'scared', t, { eyes_wide: .7 }); r.done();
    if (t < .72) put(s, inHand(a)); else if (t < 1.22) fly(s, inHand(a), between(r), (t - .72) / .5); else put(s, between(r), r.way(0, 1, .2), r.way(0, 0, 1));
    const turn = ss(1.1, 1.6, t), go = max(0, t - 1.45) * .8; he(s, 'hall', 5.8 + go * .95, 6.75 - go * .45, turnTo(200, 68, turn), t, ss(1.5, 2.1, t) * .8, r.spot('Chest'), go ? 'Run' : 'Idle01'); s.sebi.done();
    look(s, [8.27, 1.72, 4.98], [6.7, 1.1, 5.98], 66);
    return { right: ring(u, 'CATCH', .75, 2.35), who: [undefined, u > .75 && u < 2.8 ? 'rada' : undefined], line: 'Cel ales apasă și el: CATCH. Sebi se întoarce după el.' };
  } },
  { name: 'again', long: 3.4, room: 'hall', pose(s, u) {
    key(s, '#ffb09a', 26, [6.7, 2.45, 5.4], [7, .9, 6], 75);
    const t = ramp(u, [0, 0], [.5, .5], [1.6, .85], [1.9, 1.1]), r = show(s, 'rada', 'hall', 7.7, 5.7, 275); r.pose('CatchThrow', min(2.25, 1.2 + t)); feel(r, 'scared', t, { eyes_wide: 1 }); r.done();
    const a = show(s, 'alex', 'hall', 5.6, 5.95, 97); a.pose('CatchThrow', min(.5, t * .5)); feel(a, 'scared', t, { eyes_wide: 1 }); a.done();
    const b = s.sebi, got = ss(.6, .95, t); b.place('hall', 6.72, 5.95, 85); b.pose('Idle01', t); b.turn('Spine', -8 * got);
    const goal = b.at(0, 2.02, .34); for (const [side, o] of [['Left', 1], ['Right', -1]] as const) b.arm(side, goal.clone().add(b.way(o * .11, -.02, -.02)), b.at(o * .9, 1.6, .1), ss(.35, .9, t), b.way(-o * .1, 1, .3), b.way(-o, 0, .1)); b.look(goal, .8); b.face(ANGRY); b.done();
    if (t < .55) put(s, inHand(r)); else fly(s, r.at(-.25, 1.75, .25), goal, min(1, (t - .55) / .38)); if (t >= .93) put(s, b.spot('LeftHand').add(b.spot('RightHand')).multiplyScalar(.5).add(b.way(0, .06, .03)), V(0, 1, 0), b.way(0, 0, 1));
    look(s, [8.27, 1.72, 4.98], [6.7, 1.25, 5.98], 66);
    return { line: 'Înapoi la cel de la care tocmai l-ai primit: Sebi e la mijloc și îl prinde.' };
  } },
  { name: 'dodge', long: 3.7, room: 'hall', pose(s, u) {
    key(s, '#ffd9b0', 24, [7.95, 2.4, 9.4], [7.95, .9, 6.8], 70);
    const t = ramp(u, [0, 0], [.9, .9], [2.5, 1.35], [2.8, 1.65]), z = 5.1 + 1.6 * t, d = ss(1.2, 1.45, t) * (1 - ss(1.95, 2.3, t));
    const a = show(s, 'alex', 'hall', 7.98 - .1 * d, z, 0); a.pose('Sprint', t * .8, { and: { clip: 'DuckRun', t: clamp((t - 1.1) * 1.1, 0, 1.4), share: d } }); feel(a, 'scared', t, { eyes_wide: 1 }); if (d < .5) hold(s, a, t); else hold(s, a, t, .8, .34); a.done();
    const k = ss(.6, 1.3, t), head = V(7.98, 1.52, z - .02 + ss(1.3, 1.9, t) * .25); he(s, 'hall', 7.95, z - mix(1.6, .78, ss(.2, 1.3, t)) - ss(1.6, 2.3, t) * .7, 0, t * 1.05, k * (1 - ss(1.9, 2.4, t)), head.add(V(.25 * mix(1, -1, ss(1.25, 1.7, t)), 0, 0))); s.sebi.turn('Spine', 14 * d, 0, 0); s.sebi.done();
    look(s, [7.72, 1.35, 10.05], [7.98, .9, 7.4], 50);
    return { right: ring(u, 'DODGE', .9, 2.5), who: [undefined, u > .9 && u < 2.95 ? 'alex' : undefined], line: 'Singur: nu arunci. Te ferești și fugi mai departe.' };
  } },
  { name: 'last', long: 3.6, room: 'kitchen', pose(s, u) {
    key(s, '#ffd9b8', 12, [9.9, 2.4, 6.2], [8.2, .9, 6.1], 75); s.loan.door('kitchen', 1 - ss(2.9, 3.4, u));
    const t = ramp(u, [0, .2], [.5, .72], [1.9, 1.2], [2.1, 1.45]), a = show(s, 'alex', 'hall', 6.45, 6.05, 88); a.pose('Pass', min(t, 1.04)); feel(a, 'scared', t); a.done();
    const m = show(s, 'marica', 'kitchen', 9.75, 5.72, 278); m.pose('CatchThrow', clamp(t - .7, 0, .85)); feel(m, 'scared', t, { eyes_wide: .7 }); m.done();
    if (t < .72) put(s, inHand(a)); else if (t < 1.2) fly(s, inHand(a), between(m), (t - .72) / .48); else put(s, between(m), V(0, 1, 0), m.way(0, 0, 1));
    const g = max(0, t - 1.25) * 1.3; he(s, 'hall', min(7.75, 6.75 + g * .9), 6.7 - min(.5, g * .4), turnTo(255, 75, ss(1.0, 1.5, t)), t, ss(1.4, 2, t), m.spot('Chest'), g ? 'Run' : 'Idle01'); s.sebi.done();
    look(s, [10.55, 1.66, 6.22], [8.6, 1.14, 5.98], 56);
    return { right: ring(u, 'CATCH', .5, 1.9), who: [undefined, u > .5 && u < 2.35 ? 'marica' : undefined], line: 'Ultimul e deja în bucătărie. Ușa se închide.' };
  } },
  { name: 'place', long: 4.0, room: 'kitchen', pose(s, u) {
    key(s, '#ffd9b8', 11, u < 2.1 ? [8.7, 2.3, 6.6] : [10.4, 2.4, 6.0], [8.9, .9, 5.6], 75);
    const bang = [2.3, 2.75, 3.2].reduce((a, b) => a + (u > b ? Math.exp(-(u - b) * 9) * sin((u - b) * 40) : 0), 0); s.loan.door('kitchen', max(0, .012 * bang));
    const m = show(s, 'marica', 'kitchen', 9.0, 6.0, 188), into = ss(.3, 1.3, u), shut = ss(1.6, 2.1, u); pivot.rotation.y = (1 - shut) * 100 * RAD; m.pose('Idle01', u); m.turn('Spine', 8 * into * (1 - shut));
    if (shut < .5) hold(s, m, u, mix(1.12, 1.16, into), mix(.3, .52, into)); if (u >= 1.45) put(s, V(8.86, 1.22, 5.3));
    m.root.rotation.y = turnTo(180, 268, ss(2.3, 2.7, u)) * RAD; m.root.updateMatrixWorld(true); feel(m, u > 2.3 ? 'scared' : 'worried', u, u > 2.3 ? { eyes_wide: 1 } : {}); m.done();
    const x = show(s, 'klax', 'kitchen', 9.6, 6.35, turnTo(215, 270, ss(2.3, 2.7, u))); x.pose(u > 2.35 ? 'Scared' : 'Idle01', u); feel(x, 'scared', u); x.done();
    if (u < 2.1) look(s, [8.62, 1.78, 6.98], [9.0, 1.12, 5.3], 66); else look(s, [10.55, 1.6, 5.75], [8.7, 1.12, 6.0], 58);
    return { right: u < 1.7 ? { kind: 'hold', word: 'PLACE', done: clamp((u - .2) / 1.1), hit: u > .2 } : undefined, who: [undefined, u < 1.7 ? 'marica' : undefined], line: u < 2.3 ? 'PLACE în frigider. Sebi nu mai apare lângă tine.' : 'Sebi bate în ușă.' };
  } },
  { name: 'door', long: 5.4, room: 'kitchen', pose(s, u) {
    key(s, '#ffd2a8', 10, [10.4, 2.4, 6.0], [8.6, .9, 6.2], 70);
    backs(s, ['klax', 'marica'], u + 1, [{ t: 1.4, hard: 1 }, { t: 2.7, hard: 1 }, { t: 4.1, hard: 1.2 }, { t: 5.6, hard: 1.2 }]); for (const w of ['marica', 'klax'] as const) s.bodies.get(w)!.done();
    look(s, [mix(10.75, 10.35, u / 5.4), 1.35, 6.3], [8.5, 1.02, 6.18], 50);
    return { ways: choice(u, ['HOLD THE DOOR', 'HIDE'], 1.5, 4.4, 5.4, 0), line: u < 1.5 ? 'Cu spatele în ușă. O sparge.' : 'Cine l-a pus în frigider alege pentru toți.' };
  } },
  { name: 'arm', long: 6.0, room: 'kitchen', pose(s, u) {
    key(s, '#ff9c86', 10, [10.2, 2.3, 5.5], [8.6, 1.2, 6.2], 65);
    const t = u, free = ss(4.35, 4.75, u), grab = ss(.7, 1.1, u);
    backs(s, ['klax', 'marica'], t + 1, [{ t: 1.7, hard: 1.2 }]); s.loan.door('kitchen', 0);
    const m = s.bodies.get('marica')!, x = s.bodies.get('klax')!; if (free) m.root.position.x += .75 * free; m.turn('Head', -14 * grab * (1 - free), 0, 6 * sin(u * 13) * grab * (1 - free)); m.root.updateMatrixWorld(true);
    const neck = m.spot('Neck'), hz = neck.z + .2; hole.visible = u > .62; hole.position.set(8.492, neck.y + .02, hz); feel(m, 'pain', u, { eyes_wide: 1, mouth_open: .5 });
    const b = s.sebi; b.place('hall', 8.2, hz - .2, 90); b.pose('Idle01', u); const goal = V(neck.x - .75 * free + .1, neck.y - .01, neck.z + mix(.06, .16, free)).add(V(.08 * free, .02 * sin(u * 17), .03 * sin(u * 11) * (1 - grab)));
    if (u > .62) b.arm('Right', V(mix(8.45, goal.x, grab), goal.y, mix(hz, goal.z, grab)), V(8.3, neck.y - .5, hz + .3), 1, V(.35, 0, -1), V(-1, 0, -.35)); b.face(ANGRY); b.done();
    // Her hands at his wrist.
    if (grab > .5 && free < .5) { const w = b.spot('RightHand'); m.arm('Right', w.clone().add(V(.05, -.03, .06)), m.at(-.6, .9, .3), 1, V(0, .3, 1), V(-1, 0, 0)); m.arm('Left', w.clone().add(V(.06, -.06, -.02)), m.at(.6, .9, .3), 1, V(0, .3, 1), V(-1, 0, 0)); }
    m.done(); x.look(neck, 1); x.done();
    look(s, [9.7, neck.y + .04, 6.42], [8.55, neck.y - .06, 6.08], 48);
    const one = ring(u, 'TAP', 1.4, 2.7, .35), two = ring(u, 'TAP', 3.1, 4.3); return { right: one ?? two, who: [undefined, one || two ? 'marica' : undefined], line: u < 1.2 ? 'HOLD THE DOOR: ușa cedează, brațul lui intră prin ea.' : u < 4.4 ? 'De două ori la timp. O greșeală și mori.' : 'Scapi și fugi la frigider.' };
  } },
  { name: 'under', long: 6.4, room: 'kitchen', pose(s, u) {
    key(s, '#ffc79a', 9, [11.0, .62, 6.1], [9.6, .4, 5.9], 75); s.loan.door('kitchen', 1);
    const t = ramp(u, [0, .2], [1.6, 1.24], [2.6, 1.5], [5.4, 1.6], [7, 1.68]), walk = ss(0, 1.5, u), b = s.sebi; b.place('kitchen', mix(9.2, 10.2, walk), 6.0, 90); if (walk < 1) b.pose('Walk', u * .9); else { b.pose('DoorBend', clamp(t - .9, 0, 3.4)); b.turn('LeftUpperLeg', 0, 0, 12); b.turn('RightUpperLeg', 0, 0, -12); } b.face(ANGRY); b.done();
        const x = show(s, 'klax', 'kitchen', 9.66, 5.98, 90), out = ss(2.4, 3.4, u); x.pose('Duck', 1.0); x.turn('Neck', -26 * out); x.turn('Head', -22 * out); x.arm('Right', mixV(x.spot('RightHand'), V(10.36, .4, 5.96), out), x.at(-.5, .5, .1), out, V(1, .05, 0), V(0, .5, 1)); feel(x, 'scared', u); x.done();
    look(s, [mix(11.35, 11.2, u / 6.4), .5 + .01 * sin(u * 4), 6.03], [9.9, .5, 5.98], 66);
    return { ways: choice(u, ['STAY QUIET', 'GET OUT'], 3.0, 5.5, 6.4, 1), line: u < 2.6 ? 'HIDE, sub masă: intră și se apleacă să se uite.' : 'Printre picioarele lui vezi mâna unui prieten.' };
  } },
  { name: 'pull', long: 3.2, room: 'kitchen', pose(s, u) {
    key(s, '#ffc79a', 12, [9.2, 2.3, 6.4], [10.1, .4, 5.9], 75); s.loan.door('kitchen', 1);
    const b = s.sebi; b.place('kitchen', 10.3, 5.92, 90); b.pose('DoorBend', clamp(1.6 + u * .45, 0, 3.4)); b.turn('LeftUpperLeg', 0, 0, 14); b.turn('RightUpperLeg', 0, 0, -14); b.face(ANGRY); b.done();
    const m = show(s, 'marica', 'kitchen', 11.08 - .15 * ss(0, 2.4, u), 5.92, 270); m.pose('CrawlOut', .1 + min(2.5, u * 1.1));
    const x = show(s, 'klax', 'kitchen', 9.66 - .16 * ss(.8, 2.6, u), 5.5, 62); x.pose('Duck', 1.0 + .8 * ss(1, 3, u)); const hand = m.spot('Neck').add(V(-.32, .08, -.14)).lerp(x.at(-.15, .75, .4), .3); m.arm('Right', hand, m.at(-.5, .4, .2), 1, V(-1, .2, 0), V(0, -1, 0)); feel(m, 'scared', u, { eyes_wide: 1 }); m.done(); x.arm('Right', hand.clone().add(V(-.07, .03, 0)), x.at(-.5, .7, .1), 1, V(1, -.2, 0), V(0, -1, 0)); x.look(m.spot('Head')); feel(x, 'angry', u); x.done();
    look(s, [8.75, .95, 6.45], [10.1, .55, 5.8], 62);
    return { line: 'GET OUT: te trage afară, printre picioarele lui.' };
  } },
  { name: 'push', long: 7.4, room: 'kitchen', pose(s, u) {
    key(s, '#ffd2a8', 12, [9.9, 2.4, 6.7], [9.4, .9, 5.7], 78); s.loan.door('kitchen', 1);
    const g = ramp(u, [0, 1.35], [.6, 1.9], [2.2, FILM.first], [3.8, FILM.second], [4.3, FILM.second + .5]), end = 'saved';
    over.rotation.z = -tiltAt(g, end); over.updateMatrix(); over.updateMatrixWorld(true); pivot.rotation.y = leafAt(g, end);
    const m = show(s, 'marica', 'kitchen', 9.2, 5.56, 0); m.pose('FridgeSaved', min(g, 7.9)); feel(m, 'angry', u); m.done(); const x = show(s, 'klax', 'kitchen', 9.12, 5.98, 0); x.pose('FridgeSaved', min(g + .05, 7.9)); feel(x, 'angry', u); x.done();
    s.sebi.place('kitchen', 9.2, 5.56, 0); s.sebi.pose('FridgeSaved', min(g, 7.9)); s.sebi.face(ANGRY); s.sebi.done();
    if (u < 3.95) look(s, [9.5, 1.36, 6.86], [9.3, 1.2, 5.8], 74); else look(s, [11.3, 1.5, 6.55], [mix(9.7, 9.8, ss(4.2, 5, u)), mix(1.1, .96, ss(4.2, 5, u)), 5.85], 60);
    return { left: ring(u, 'PUSH', .7, 2.2), right: ring(u, 'PUSH', 2.3, 3.8), who: [u > .7 && u < 2.65 ? 'marica' : undefined, u > 2.3 && u < 4.25 ? 'klax' : undefined], line: u < 4 ? 'Îl scoateți din frigider și apăsați amândoi la timp.' : 'Frigiderul cade peste el.' };
  } },
];
const mixV = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
/** One arm up: here, to me. */
function wave(b: Body, t: number) { for (const [side, o] of [['Left', 1], ['Right', -1]] as const) b.arm(side, b.at(o * .2, 1.28 + .05 * sin(t * 9), .42), b.at(o * .7, .8, 0), 1, b.way(0, .5, 1), b.way(0, 1, -.3)); }
export const LONG = SHOTS.reduce((a, it) => a + it.long, 0);
export const starts = () => { let t = 0; return SHOTS.map((it) => { const at = t; t += it.long; return [it.name, +at.toFixed(2), it.long]; }); };

export function pose(s: Stage, t: number, eye?: { a: P3; b: P3; fov: number }) {
  if (!ready) return;
  let u = t, i = 0; while (i < SHOTS.length - 1 && u >= SHOTS[i].long) u -= SHOTS[i++].long;
  const it = SHOTS[i];
  for (const b of [s.sebi, ...s.bodies.values()]) b.root.visible = false;
  s.stat.visible = false; hole.visible = false; for (const o of stools) o.visible = false;
  pivot.rotation.y = 0; if (over.rotation.z) { over.rotation.z = 0; over.updateMatrix(); over.updateMatrixWorld(true); }
  s.loan.door('living', 0); s.loan.door('bath', 0); s.loan.door('front', 0); s.loan.door('kitchen', 0); s.loan.room(it.room); s.loan.thermostat()!.visible = false;
  const ui = it.pose(s, u);
  if (eye) look(s, eye.a, eye.b, eye.fov);
  const [a, b] = ui.who ?? [];
  hud.ways.frame(ui.ways); hud.left.frame(ui.left); hud.right.frame(ui.right); hud.line.textContent = ui.line ?? '';
  const leftOne = document.querySelector<HTMLElement>('#m197 .g-press')!; leftOne.style.left = 'calc(50% - 28cqw - 18cqh)';
  const [n0, n1] = hud.names; n0.textContent = a ? NAMES[a] : ''; n1.textContent = b ? NAMES[b] : '';
  n0.style.left = ui.ways ? '50%' : 'calc(50% - 28cqw - 9cqh)'; n1.style.left = 'calc(50% + 28cqw + 9cqh)'; n0.style.bottom = ui.ways ? '19cqh' : n1.style.bottom = '55cqh'; n1.style.bottom = '55cqh';
}
void HALL;
