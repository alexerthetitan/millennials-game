// M-159: rough pictures of the new way into the ending, for the storyboard only. Not in the game. The stage is host/monitor.ts
// takenStage(); board(stage, n) sets picture n. Metres and degrees; yaw 0 looks south (+z), 90 east (+x).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import type { Body } from '../../host/opening/body.ts';
import type { Stage } from '../snatch/scene.ts';
import { drawFront } from '../../host/win/bill.ts';

type P3 = readonly [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;
/** One friend was dead, and comes to the party in plaster. */
const HURT: Character = 'klax';

const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const it = document.createElement('canvas');
  it.width = w; it.height = h;
  draw(it.getContext('2d')!);
  const map = new THREE.CanvasTexture(it);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
interface Kit { party: THREE.Group; cake: THREE.Group; dots: THREE.Sprite[]; pink: THREE.PointLight; glow: THREE.PointLight; smoke: THREE.Sprite[]; embers: THREE.Sprite[]; warm: THREE.PointLight; fill: THREE.PointLight; plaster: THREE.Mesh[]; bill: THREE.Mesh; tears: THREE.Mesh[]; burning: Map<THREE.Mesh, [THREE.Material, THREE.Material]>; clips: boolean }
let kit: Kit | undefined;
function prepare(s: Stage): Kit {
  const soft = canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const sprite = (colour: string, opacity: number, add: boolean) => { const it = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: colour, opacity, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.root.add(it); return it; };
  const smoke = Array.from({ length: 34 }, (_, i) => sprite(i % 3 ? '#4b4643' : '#77706a', .3, false)), embers = Array.from({ length: 60 }, () => sprite('#ff8a2a', .95, true));
  const warm = new THREE.PointLight('#ff9a3c', 0, 9, 1.4), fill = new THREE.PointLight('#ffffff', 0, 9, 1.4);
  s.root.add(warm, fill);
  // Thin glowing cracks over his skin, on its own unwrapping.
  const glow = canvas(2048, 2048, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, 2048, 2048); c.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      let x = hash(i) * 2048, y = hash(i + .3) * 2048, a = hash(i + .6) * 7;
      const line: [number, number][] = [[x, y]];
      for (let k = 0; k < 9; k++) { a += (hash(i * 9 + k) - .5) * 1.9; x += Math.cos(a) * 26; y += Math.sin(a) * 26; line.push([x, y]); }
      for (const [w, colour] of [[11, 'rgba(255,60,0,.35)'], [4, '#ff7a1c'], [1.6, '#ffe2a0']] as const) { c.strokeStyle = colour; c.lineWidth = w; c.beginPath(); line.forEach(([px, py], n) => n ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke(); }
    }
  });
  glow.flipY = false;
  const burning: Kit['burning'] = new Map();
  for (const mesh of s.sebi.puppet.meshes) {
    if (!/Face|HeadArms|Hands|Legs/.test(mesh.name)) continue;
    const own = mesh.material as THREE.MeshStandardMaterial;
    burning.set(mesh, [own, new THREE.MeshStandardMaterial({ map: own.map, normalMap: own.normalMap, roughness: .7, color: '#b9988c', emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 2.2 })]);
  }
  const white = new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: .95 });
  const plaster = [new THREE.Mesh(new THREE.CylinderGeometry(.056, .064, 1, 20), white), new THREE.Mesh(new THREE.CylinderGeometry(.05, .056, 1, 20), white)];
  const bill = new THREE.Mesh(new THREE.PlaneGeometry(.24, .34), new THREE.MeshStandardMaterial({ map: canvas(840, 1188, drawFront), side: THREE.DoubleSide, roughness: .9 }));
  const tears = Array.from({ length: 10 }, () => new THREE.Mesh(new THREE.SphereGeometry(.007, 8, 6), new THREE.MeshStandardMaterial({ color: '#bfe4ff', roughness: .1, emissive: '#5d8ba8' })));
  s.root.add(...plaster, bill, ...tears);
  const party = new THREE.Group(), cake = new THREE.Group(), pink = new THREE.PointLight('#ff3fa0', 0, 9, 1.4), candle = new THREE.PointLight('#ffa040', 0, 4, 1.6);
  s.root.add(party, cake, pink, candle);
  const solid = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, into: THREE.Group, more: object = {}) => { const it = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: .5, ...more })); it.position.set(x, y, z); it.castShadow = true; into.add(it); return it; };
  // The table of a party that has been going on for a while.
  for (let i = 0; i < 13; i++) {
    const x = 10.92 + hash(i + 40) * .9, z = 5.45 + hash(i + 60) * .62;
    if (i % 3 === 0) { const c = ['#1d5a2c', '#5a2d12', '#d8e6ea'][i % 9 / 3 | 0]; solid(new THREE.CylinderGeometry(.036, .036, .2, 14), c, x, .85, z, party, { roughness: .15 }); solid(new THREE.CylinderGeometry(.013, .03, .1, 12), c, x, 1, z, party, { roughness: .15 }); }
    else solid(new THREE.CylinderGeometry(.038, .028, .11, 14), i % 2 ? '#c81f2a' : '#f2f2f2', x, .805, z, party);
  }
  for (let i = 0; i < 7; i++) {
    const x = 9.35 + i * .2, z = 6.8 + hash(i + 80) * .12;
    if (i % 2) solid(new THREE.CylinderGeometry(.038, .028, .11, 14), '#c81f2a', x, .96, z, party);
    else { solid(new THREE.CylinderGeometry(.036, .036, .2, 14), '#1d5a2c', x, 1.01, z, party, { roughness: .15 }); solid(new THREE.CylinderGeometry(.013, .03, .1, 12), '#1d5a2c', x, 1.16, z, party, { roughness: .15 }); }
  }
  // Night in the window.
  const night = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), new THREE.MeshBasicMaterial({ color: '#05060c' })); night.position.set(12.6, 1.65, 6.03); night.rotation.y = -Math.PI / 2; party.add(night);
  // The cake: sponge fingers round it, red fruit, a 23 of candles.
  solid(new THREE.CylinderGeometry(.19, .19, .012, 32), '#f4f0ea', 0, -.006, 0, cake);
  solid(new THREE.CylinderGeometry(.14, .14, .09, 32), '#fff4e2', 0, .045, 0, cake);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; solid(new THREE.CapsuleGeometry(.0165, .075, 4, 8), '#f3d9a6', Math.cos(a) * .152, .055, Math.sin(a) * .152, cake); }
  for (let i = 0; i < 60; i++) { const a = i * 2.4, r = .017 * Math.sqrt(i); solid(new THREE.SphereGeometry(.013, 10, 8), '#c4122b', Math.cos(a) * r, .097, Math.sin(a) * r, cake, { roughness: .25 }); }
  const digits = canvas(256, 256, (c) => { c.font = '900 210px Arial'; c.textAlign = 'center'; c.lineWidth = 12; c.strokeStyle = '#fff'; c.fillStyle = '#ff5aa8'; c.strokeText('23', 128, 205); c.fillText('23', 128, 205); });
  const number = new THREE.Mesh(new THREE.PlaneGeometry(.17, .17), new THREE.MeshBasicMaterial({ map: digits, transparent: true, alphaTest: .4, side: THREE.DoubleSide })); number.position.set(0, .165, 0); cake.add(number);
  for (const x of [-.04, .043]) for (const [size, colour] of [[.13, '#ff8a2a'], [.045, '#fff2b0']] as const) { const f = sprite(colour, 1, true); f.scale.set(size * .7, size, 1); f.position.set(x, .262, 0); cake.add(f); }
  const dots = Array.from({ length: 190 }, (_, i) => sprite(['#5f7dff', '#ff4fc0', '#8dffe0', '#ffffff'][i % 4], 1, true));
  let clips = false;
  // His own dance on the friends' bones: do the skeletons agree?
  for (const body of s.bodies.values()) for (const clip of (s.sebi as unknown as { clips: Map<string, THREE.AnimationClip> }).clips.values())
    if (/^Dance/.test(clip.name)) { (body as unknown as { clips: Map<string, THREE.AnimationClip> }).clips.set(clip.name, clip); clips = true; }
  return { party, cake, dots, pink, glow: candle, smoke, embers, warm, fill, plaster, bill, tears, burning, clips };
}

function look(s: Stage, from: P3, at: P3, fov: number, near = .05) {
  const c = s.camera;
  c.near = near; c.fov = fov; c.position.set(...from); c.lookAt(...at); c.updateProjectionMatrix(); c.updateMatrixWorld();
}
function key(s: Stage, colour: string, power: number, at: P3, to: P3, angle: number) {
  const { light } = s;
  light.color.set(colour);
  Object.assign(light, { distance: 10, decay: 1.1, penumbra: .8, angle: angle * RAD, intensity: power, castShadow: true });
  light.position.set(...at); light.target.position.set(...to);
  light.shadow.autoUpdate = true;
  light.updateMatrixWorld(); light.target.updateMatrixWorld();
}
const lamp = (it: THREE.PointLight, colour: string, power: number, at: P3) => { it.color.set(colour); it.intensity = power; it.position.set(...at); };
/** A face at rest in its mood: its shapes need a moment to get there. */
function feel(body: Body, mood: Parameters<Body['feel']>[0], t: number, over = {}) { for (let k = 0; k <= 16; k++) body.feel(mood, t - 2 + k / 8, { over }); }
function smoke(k: Kit, from: P3, spread: number, up: number, drift: P3 = [0, 0, 0], embers = true) {
  k.smoke.forEach((it, i) => { const u = hash(i + .2); it.visible = true; it.scale.setScalar(.22 + u * .5); it.position.set(from[0] + (hash(i) - .5) * spread + drift[0] * u, from[1] + u * up, from[2] + (hash(i + .7) - .5) * spread + drift[2] * u); (it.material as THREE.SpriteMaterial).opacity = .55 * (1 - u * .6); });
  k.embers.forEach((it, i) => { const u = hash(i + .9); it.visible = embers; it.scale.setScalar(.012 + hash(i + .1) * .02); it.position.set(from[0] + (hash(i + 5) - .5) * spread * 1.3 + drift[0] * u, from[1] - .3 + u * up * 1.1, from[2] + (hash(i + 7) - .5) * spread * 1.3 + drift[2] * u); });
}
/** From the elbow to the knuckles; the fingers stay out. */
function plastered(k: Kit, body: Body) {
  const elbow = body.spot('RightLowerArm'), wrist = body.spot('RightHand'), knuckle = body.spot('RightMiddleProximal');
  const lay = (mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, from: number, to: number) => {
    const way = b.clone().sub(a), long = way.length() * (to - from);
    mesh.visible = true; mesh.castShadow = true;
    mesh.position.copy(a).addScaledVector(way, (from + to) / 2);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), way.normalize());
    mesh.scale.set(1, long, 1);
  };
  lay(k.plaster[0], elbow, wrist, .12, 1.06);
  lay(k.plaster[1], wrist, knuckle, -.15, .92);
}
const lit = (body: Body, room: RoomId, dark = false) => { const at = body.spot('Hips'); body.puppet.light?.at(room, at.x, at.z, dark, 0); };

/** The kitchen at night by day's light: its own light nearly out, one colour of the disco lamp, its small dots, warmth under the cupboards. */
const dimmed = new Set<THREE.Material>();
const lamps: Record<string, number> = {};
function disco(s: Stage, k: Kit, colour: string, second: string, day: boolean) {
  k.party.visible = true;
  if (day) {
    s.scene.environmentIntensity = .1; s.light.intensity = 0;
    s.scene.traverse((o) => {
      if ((o as THREE.Light).isLight && o !== s.light && ![k.warm, k.fill, k.pink, k.glow].includes(o as THREE.PointLight)) (o as THREE.Light).intensity = 0;
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || s.root.getObjectById(o.id)) return;
      for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) if (!dimmed.has(m)) { dimmed.add(m); if (m.lightMap) { m.lightMapIntensity *= .1; lamps.map = (lamps.map ?? 0) + 1; } else lamps[m.type] = (lamps[m.type] ?? 0) + 1; if (m.emissiveIntensity) m.emissiveIntensity *= .12; }
    });
  }
  s.scene.traverse((o) => { if (/kitchenStool/i.test(o.name)) o.visible = false; });
  lamp(k.pink, colour, 9, [9.2, 2.15, 5.1]); lamp(k.fill, second, 6, [8.75, 1.9, 6.45]);
  lamp(k.warm, '#ffb45a', 3, [11.2, 1.32, 6.75]);
  const ray = new THREE.Raycaster(), from = V(10.1, 2.2, 5.4), flat: THREE.Object3D[] = [];
  s.scene.updateMatrixWorld(true);
  s.scene.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !k.party.getObjectById(o.id)) flat.push(o); });
  k.dots.forEach((dot, i) => {
    const a = i * 2.39996, y = 1 - 2 * (i + .5) / k.dots.length, r = Math.sqrt(1 - y * y);
    ray.set(from, V(Math.cos(a) * r, y * .8 + .1, Math.sin(a) * r).normalize());
    const hit = ray.intersectObjects(flat, false)[0];
    dot.visible = !!hit;
    if (hit) { dot.position.copy(hit.point).addScaledVector(ray.ray.direction, -.02); dot.scale.setScalar(.028); }
  });
}
export const told = () => lamps;
type Way = { x: number; z: number; yaw: number };
function dance(body: Body, room: RoomId, { x, z, yaw }: Way, t: number, i: number, clips: boolean) {
  body.place(room, x, z, yaw);
  if (clips && i % 2 === 0) body.pose(i ? 'DanceCalusKick' : 'DanceCalus', t);
  else {
    body.pose('Happy', t);
    const h = body.spot('Head').y;
    body.turn('Hips', 0, 14 * (i % 3 - 1), 5); body.turn('Spine', -4, 0, -7);
    const up = (side: number, dy: number) => { const p = body.at(side * .3, 0, .18); p.y = h + dy; return p; };
    body.arm('Left', up(1, .28), body.at(.9, 1.3, 0)); body.arm('Right', up(-1, .2), body.at(-.9, 1.3, 0));
  }
}

export function board(s: Stage, n: number) {
  const k = kit ??= prepare(s), { sebi: he, loan } = s, all = ['alex', 'rada', 'marica', 'klax'] as const, b = (who: Character) => s.bodies.get(who)!;
  for (const it of [...k.smoke, ...k.embers, ...k.plaster, ...k.tears, k.bill, k.party, k.cake, ...k.dots, s.stat]) it.visible = false;
  k.warm.intensity = k.fill.intensity = k.pink.intensity = k.glow.intensity = 0;
  he.root.visible = n !== 3 && n !== 4;
  for (const body of s.bodies.values()) body.root.visible = false;
  for (const [mesh, [own, hot]] of k.burning) mesh.material = n <= 2 ? hot : own;
  loan.door('living', 0); loan.door('bath', 0); loan.door('kitchen', 1); loan.door('front', 0);
  const room: RoomId = n === 3 ? 'sebi' : n === 4 || n >= 6 && n < 8 ? 'kitchen' : n === 8 ? 'living' : 'hall';
  loan.room(room);
  (k.plaster[0].material as THREE.MeshStandardMaterial).color.set(n === 3 ? '#6b675f' : n === 8 ? '#f1efe8' : '#b5b2aa');
  const t = 3.1;

  if (n === 1) {
    // 23 °C: the warm light comes out of the room and he burns in it.
    loan.door('sebi', 1);
    he.place('hall', 5.75, 4.28, 80);
    he.pose('PossessedIdle', .4);
    he.turn('Hips', -6); he.turn('Spine', -16, 8, 6); he.turn('UpperChest', -10); he.turn('Head', -26, -8, 8);
    he.arm('Left', he.at(.62, 1.62, .32), he.at(.9, 1.1, -.2)); he.arm('Right', he.at(-.34, 1.72, .4), he.at(-.95, 1.2, .1));
    he.face({ horror_stare: 1, brows_possessed: 1, viseme_D: 1.4, snarl: .6, eyes_wide: 1 });
    he.done();
    smoke(k, [5.75, 1.0, 4.28], .75, 1.35);
    lamp(k.warm, '#ff8a2e', 16, [4.55, 1.5, 4.32]); lamp(k.fill, '#ff7a30', 1.4, [6.4, 1.2, 4.9]);
    key(s, '#ffb070', 14, [6.6, 2.1, 5.2], [5.7, 1.3, 4.2], 34);
    look(s, [6.65, 1.4, 5.7], [5.55, 1.28, 4.2], 54);
  } else if (n === 2) {
    loan.door('front', 1);
    he.place('hall', 7.8, 8.6, 8);
    he.pose('Run', .16);
    he.turn('Spine', 14); he.turn('Head', -8, 0, 12);
    he.arm('Left', he.at(.3, 1.75, .1), he.at(.9, 1.4, 0)); he.arm('Right', he.at(-.2, 1.7, .22), he.at(-.9, 1.3, 0));
    he.face({ horror_stare: 1, viseme_D: 1.2 });
    he.done();
    smoke(k, [7.72, .7, 8.4], .55, 1.4, [-.1, 0, -1.9]);
    lamp(k.warm, '#ff8a2e', 7, [7.4, 1.5, 7.6]);
    key(s, '#ffc08a', 22, [8.05, 2.2, 5.9], [7.75, 1, 8.6], 34);
    look(s, [8.0, 1.5, 6.2], [7.76, 1.08, 9.2], 46);
  } else if (n === 3) {
    loan.door('sebi', .12);
    const at: Record<Character, Way> = { alex: { x: 3.75, z: 3.15, yaw: 330 }, rada: { x: 4.2, z: 3.62, yaw: 285 }, marica: { x: 3.98, z: 4.28, yaw: 250 }, klax: { x: 3.2, z: 4.12, yaw: 200 } };
    all.forEach((who, i) => {
      const body = b(who), { x, z, yaw } = at[who];
      body.place('sebi', x, z, yaw); body.pose('Idle01', t + i);
      const next = b(all[(i + 1) % 4]); void next;
      body.look(V(3.2, 1.6, 3.3), .6);
      if (who === 'rada') { body.arm('Left', body.at(.05, 1.35, .22), body.at(.7, 1, .1)); body.arm('Right', body.at(-.05, 1.3, .22), body.at(-.7, 1, .1)); }
      feel(body, who === 'alex' ? 'happy' : 'surprised', t); body.done(); lit(body, 'sebi');
    });
    if (at[HURT]) plastered(k, b(HURT));
    lamp(k.warm, '#ffb468', 9, [2.6, 2.1, 3]); key(s, '#ffcf98', 26, [2.4, 2.4, 2.8], [4, 1, 3.8], 42);
    look(s, [1.75, 1.5, 3.0], [4.0, 1.18, 3.8], 50);
  } else if (n === 4) {
    const at: Record<Character, Way> = { alex: { x: 9.4, z: 5.72, yaw: 90 }, rada: { x: 9.95, z: 6.28, yaw: 104 }, marica: { x: 8.95, z: 6.25, yaw: 95 }, klax: { x: 9.95, z: 5.12, yaw: 78 } };
    all.forEach((who, i) => {
      const body = b(who);
      dance(body, 'kitchen', at[who], t + i * .7, who === 'alex' ? 0 : who === 'marica' ? 2 : i % 2 ? i : 1, k.clips);
      body.look(V(11, 1.5, 5.75), .5);
      feel(body, 'happy', t); body.done(); lit(body, 'kitchen', true);
    });
    plastered(k, b(HURT));
    disco(s, k, '#ff3fa8', '#4a5cff', false);
    lamp(k.pink, '#ff4fb0', 8, [10.9, 2.1, 5.2]); key(s, '#ff9ad0', 8, [11, 2.1, 6.1], [9.5, 1.2, 5.7], 40);
    look(s, [11.1, 1.3, 5.8], [9.2, 1.2, 5.7], 62);
  } else if (n === 7) {
    (s.loan as unknown as { sebi?: { possess?(on: boolean): void } }).sebi?.possess?.(false);
    he.place('kitchen', 9.5, 5.72, 90);
    he.pose('Idle01', .5); he.turn('Spine', 13); he.turn('Neck', 8); he.turn('Head', 5, 0, 5);
    he.arm('Left', he.at(.3, .95, .25), he.at(.7, 1, -.1)); he.arm('Right', he.at(-.3, .95, .25), he.at(-.7, 1, -.1));
    he.face({ smile_calm: 1, brows_up: .8, blink_L: .4, blink_R: .4 }); he.done();
    k.cake.visible = true; k.cake.position.set(10.08, 1.1, 5.76); k.cake.rotation.y = 90 * RAD;
    const cake = (x: number, z: number) => V(10.08 + x, 1.07, 5.76 + z);
    const rada = b('rada'); rada.place('kitchen', 10.05, 6.34, 180); rada.pose('Idle01', 1);
    rada.arm('Left', cake(-.15, .1), rada.at(.6, .9, 0)); rada.arm('Right', cake(.15, .1), rada.at(-.6, .9, 0)); rada.look(he.spot('Head'), .8);
    const alex = b('alex'); alex.place('kitchen', 9.3, 5.12, 72); alex.pose('Idle01', 2);
    const shoulder = he.spot('LeftUpperArm'), other = he.spot('RightUpperArm');
    const near = (body: Body) => body.spot('Hips').distanceTo(shoulder) < body.spot('Hips').distanceTo(other) ? shoulder : other;
    alex.arm('Left', near(alex).clone().add(V(0, .07, 0)), alex.at(.7, 1.1, .1)); alex.look(V(10.6, 1.4, 5.8), .7);
    const marica = b('marica'); marica.place('kitchen', 9.2, 6.3, 105); marica.pose('Idle01', 3);
    marica.arm('Right', near(marica).clone().add(V(0, .07, 0)), marica.at(-.7, 1.1, .1)); marica.look(V(10.6, 1.4, 5.8), .7);
    dance(b('klax'), 'kitchen', { x: 9.95, z: 5.0, yaw: 62 }, t, 1, false); b('klax').look(he.spot('Head'), .6);
    for (const who of all) { feel(b(who), 'happy', t); b(who).done(); lit(b(who), 'kitchen', true); }
    plastered(k, b(HURT));
    disco(s, k, '#7a3cff', '#3f6bff', false);
    lamp(k.pink, '#8a4cff', 8, [10.9, 2.1, 5.2]); key(s, '#b9a0ff', 8, [11, 2.1, 6.1], [9.5, 1.2, 5.7], 40);
    lamp(k.glow, '#ffa040', 1.6, [10.15, 1.45, 5.76]);
    look(s, [11.1, 1.36, 5.85], [9.4, 1.2, 5.68], 60);
  } else if (n === 5) {
    // The front door opens by itself, slowly; he stands in it.
    loan.door('front', .62);
    he.place('hall', 7.72, 9.75, 180);
    possessed(he, .3); he.done();
    lamp(k.warm, '#9fb8d8', 7, [7.9, 2.2, 11]); lamp(k.fill, '#ffcf90', 1.2, [7.9, 1.7, 6.3]);
    look(s, [7.98, 1.3, 6.5], [7.78, 1.14, 9.8], 40);
  } else if (n === 6) {
    he.place('kitchen', 8.95, 6.18, 90);
    possessed(he, .9); he.done();
    const at: Record<Character, Way> = { alex: { x: 9.98, z: 5.15, yaw: 300 }, rada: { x: 10.1, z: 6.55, yaw: 262 }, marica: { x: 10.4, z: 5.0, yaw: 300 }, klax: { x: 10.0, z: 5.55, yaw: 290 } };
    at.klax = { x: 10.5, z: 6.5, yaw: 262 };
    all.forEach((who, i) => {
      const body = b(who), { x, z, yaw } = at[who];
      body.place('kitchen', x, z, yaw); body.pose('Scared', 2 + i * .8); body.look(V(8.95, 1.45, 6.18), .8);
      feel(body, 'scared', t); body.done(); lit(body, 'kitchen', true);
    });
    plastered(k, b(HURT));
    disco(s, k, '#3f5cff', '#8a40ff', false);
    lamp(k.pink, '#5a6cff', 9, [10.7, 2.1, 5.8]);
    key(s, '#c9d4ff', 9, [10.9, 2.1, 5.7], [8.9, 1.1, 6.15], 30);
    look(s, [11.0, 1.38, 5.72], [8.95, 1.12, 6.08], 60);
  } else if (n === 8) {
    // The morning after: a heap on the sofa, and him with the bill.
    const at: Record<Character, readonly [number, number, number, number, number]> = { klax: [9.3, .74, 14, -16, -20], alex: [9.78, .72, 4, -17, -22], marica: [10.3, .73, -4, 14, 24], rada: [10.84, .74, -12, 4, -16] };
    all.forEach((who, i) => {
      const body = b(who), [x, z, yaw, lean, roll] = at[who];
      body.place('living', x, z, yaw); body.pose('SitIdle', i * .4);
      body.turn('Hips', -8); body.turn('Spine', -4, 0, lean); body.turn('Neck', 10, 0, roll * .5); body.turn('Head', 12, 0, roll * .6);
      feel(body, 'asleep', t); body.done(); lit(body, 'living');
    });
    plastered(k, b(HURT));
    he.place('living', 11.05, 1.95, 292);
    he.pose('Idle01', .5); he.turn('Spine', 8); he.turn('Head', 8, 0, 6);
    const at_ = he.at(0, 1.28, .36);
    he.arm('Left', he.at(.125, 1.25, .33), he.at(.75, .8, 0)); he.arm('Right', he.at(-.125, 1.25, .33), he.at(-.75, .8, 0));
    k.bill.visible = true; k.bill.position.copy(at_); k.bill.rotation.set(0, 292 * RAD, 0); k.bill.rotateX(-.2);
    he.face({ frown: 1, brows_up: 1, viseme_D: .8, blink_L: .6, blink_R: .6 }); he.done();
    const head = he.spot('Head');
    k.tears.forEach((tear, i) => { const side = i % 2 ? 1 : -1; tear.visible = true; tear.position.copy(head).add(he.way(side * (.04 + i * .006), .05 - i * .03, .12 + i * .008)); });
    look(s, [9.0, 1.5, 4.0], [10.15, .88, 1.1], 47);
  }
}
/** Head hanging, arms loose, one foot dragging. */
function possessed(he: Body, t: number) {
  he.pose('Walk', .2 + t * .1);
  he.turn('Spine', 16, 0, 5); he.turn('UpperChest', 12); he.turn('Neck', 22); he.turn('Head', 30, 0, 12);
  const low = (side: number) => he.at(side * .27, .72, .2);
  he.arm('Left', low(1), he.at(.6, 1, -.3)); he.arm('Right', low(-1), he.at(-.6, 1, -.3));
  he.face({ blink_L: .5, blink_R: .5 });
}
