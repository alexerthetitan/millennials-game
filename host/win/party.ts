// M-159: what the party in the kitchen has besides the flat and the people: a lamp that changes its colour slowly, small dots of light
// that travel over the room and over whoever stands in their way, bottles and cups, a cake. Built once, only moved and shown.
import * as THREE from 'three';
import { ROUND } from '../../shared/constants.ts';
import type { Body } from '../opening/body.ts';
import { drawn, rnd } from './props.ts';

/** The colours in turn, each `HOLD` seconds long and melting into the next: far under three changes a second. */
const COLOURS = ['#ff3fa0', '#8a3cff', '#3a6bff', '#d13cff'].map((hex) => new THREE.Color(hex)), HOLD = 3.64;
export function partyColour(t: number, out = new THREE.Color(), ahead = 0) {
  const at = Math.max(0, t) / HOLD + ahead, i = Math.floor(at);
  return out.lerpColors(COLOURS[i % COLOURS.length], COLOURS[(i + 1) % COLOURS.length], THREE.MathUtils.smoothstep(at - i, 0, 1));
}

/** The dots come from here, under the kitchen's ceiling. */
export const BALL = new THREE.Vector3(10.15, 2.3, 5.85);
/** What stops them, metres: the room's inside, then what stands in it. */
const ROOM = new THREE.Box3(new THREE.Vector3(8.44, .01, 4.76), new THREE.Vector3(12.72, 2.58, 7.18));
const THINGS = ([[8.44, 0, 4.76, 9.2, 1.9, 5.56], [8.9, 0, 6.67, 12.72, .92, 7.18], [8.9, 1.42, 6.86, 12.72, 2.2, 7.18], [10.8, .72, 5.38, 11.92, .76, 6.14]] as const)
  .map(([x, y, z, x1, y1, z1]) => new THREE.Box3(new THREE.Vector3(x, y, z), new THREE.Vector3(x1, y1, z1)));
const DOTS = 360, WIDE = .2;

/** Where a ray from BALL along the unit `d` first meets a box from outside, or leaves it from inside. */
function meet(box: THREE.Box3, d: THREE.Vector3, inside: boolean) {
  let near = -Infinity, far = Infinity, face = 0, back = 0;
  for (let i = 0; i < 3; i++) {
    const from = BALL.getComponent(i), way = d.getComponent(i) || 1e-9;
    let a = (box.min.getComponent(i) - from) / way, b = (box.max.getComponent(i) - from) / way;
    if (a > b) [a, b] = [b, a];
    if (a > near) { near = a; face = i; }
    if (b < far) { far = b; back = i; }
  }
  if (inside) return { at: far, axis: back };
  return near <= far && near > 0 ? { at: near, axis: face } : undefined;
}

export type Party = ReturnType<typeof createParty>;
export function createParty() {
  const root = new THREE.Group(), table = new THREE.Group(), cake = new THREE.Group();
  root.add(table, cake);
  const soft = drawn(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, '#fff'); g.addColorStop(.45, '#fff'); g.addColorStop(1, '#000');
    c.fillStyle = '#000'; c.fillRect(0, 0, 64, 64); c.fillStyle = g; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill();
  });
  const dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), DOTS);
  const tint = ['#8fa2ff', '#ff8fdc', '#b6fff0', '#ffffff'].map((hex) => new THREE.Color(hex));
  for (let i = 0; i < DOTS; i++) dots.setColorAt(i, tint[i % 4]);
  root.add(dots);

  const solid = (into: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const it = new THREE.Mesh(geometry, material);
    it.position.set(x, y, z);
    into.add(it);
    return it;
  };
  const paint = (color: string, roughness = .5) => new THREE.MeshStandardMaterial({ color, roughness });
  const profile = [[0, 0], [.036, 0], [.036, .19], [.014, .25], [.013, .31], [0, .31]].map(([x, y]) => new THREE.Vector2(x, y));
  const bottle = new THREE.LatheGeometry(profile, 18), cup = new THREE.CylinderGeometry(.038, .028, .11, 16);
  const glass = [paint('#1d5a2c', .15), paint('#5a2d12', .15), paint('#b9cdd2', .15)], paper = [paint('#c81f2a'), paint('#eeeae2')];
  /** M-204: Adiță's own, not on the table: it goes where his hand is. Its foot is at 0. */
  const flask = new THREE.Mesh(bottle, glass[0]);
  // The table of a party that has gone on for a while, and the worktop.
  for (let i = 0; i < 12; i++) {
    const x = 11.02 + rnd(i, 40) * .8, z = 5.46 + rnd(i, 41) * .6;
    if (i % 3) solid(table, cup, paper[i % 2], x, .815, z); else solid(table, bottle, glass[i / 3 % 3], x, .76, z);
  }
  for (let i = 0; i < 7; i++) {
    const x = 9.4 + i * .19, z = 6.82 + rnd(i, 42) * .1;
    if (i % 2) solid(table, cup, paper[i % 4 >> 1], x, .975, z); else solid(table, bottle, glass[i / 2 % 3], x, .92, z);
  }
  // The cake: sponge fingers round it, red fruit, the degrees in candles. Its foot is at 0.
  const cream = paint('#fff4e2'), sponge = paint('#f3d9a6'), fruit = paint('#c4122b', .25);
  solid(cake, new THREE.CylinderGeometry(.19, .19, .012, 32), paint('#f4f0ea'), 0, .006, 0);
  solid(cake, new THREE.CylinderGeometry(.14, .14, .09, 32), cream, 0, .057, 0);
  const finger = new THREE.CapsuleGeometry(.0165, .075, 4, 8), berry = new THREE.SphereGeometry(.013, 10, 8), spot = new THREE.Object3D();
  const many = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number, where: (i: number) => readonly [number, number, number]) => {
    const it = new THREE.InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) { spot.position.set(...where(i)); spot.updateMatrix(); it.setMatrixAt(i, spot.matrix); }
    cake.add(it);
  };
  many(finger, sponge, 26, (i) => { const a = i / 26 * Math.PI * 2; return [Math.cos(a) * .152, .067, Math.sin(a) * .152]; });
  many(berry, fruit, 60, (i) => { const a = i * 2.4, r = .017 * Math.sqrt(i); return [Math.cos(a) * r, .109, Math.sin(a) * r]; });
  const degrees = String(ROUND.target);
  const digits = drawn(256, 256, (c) => {
    c.font = '900 210px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.lineWidth = 12;
    c.strokeStyle = '#fff'; c.strokeText(degrees, 128, 205); c.fillStyle = '#ff5aa8'; c.fillText(degrees, 128, 205);
  });
  solid(cake, new THREE.PlaneGeometry(.17, .17), new THREE.MeshBasicMaterial({ map: digits, transparent: true, alphaTest: .4, side: THREE.DoubleSide, fog: false }), 0, .177, 0);
  const flames = [-.04, .043].map((x) => {
    const it = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: '#ffb052', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    it.position.set(x, .275, 0);
    cake.add(it);
    return it;
  });

  const way = new THREE.Vector3(), out = new THREE.Vector3(), low = new THREE.Vector3(), high = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(0, 0, 1);
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), matrix = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  /** Who stands in the way of `way`: a hit nearer than `until`, on a body as thick as `WIDE` round its spine. */
  function body(spines: readonly (readonly [THREE.Vector3, THREE.Vector3])[], until: number) {
    let found: number | undefined;
    for (const [a, b] of spines) {
      // The nearest points of the ray and of the spine.
      const u = high.copy(b).sub(a), w = low.copy(BALL).sub(a), uu = u.dot(u), du = way.dot(u), dw = way.dot(w), uw = u.dot(w), den = uu - du * du;
      const s = THREE.MathUtils.clamp(den > 1e-6 ? (uw - du * dw) / den : 0, 0, 1), along = s * du - dw;
      const off = at.copy(BALL).addScaledVector(way, along).sub(a).addScaledVector(u, -s), far = off.length();
      if (far >= WIDE || along < .2) continue;
      const hit = along - Math.sqrt(WIDE * WIDE - far * far);
      if (hit < until) { until = hit; found = hit; out.copy(BALL).addScaledVector(way, hit).sub(a).addScaledVector(u, -s).normalize(); }
    }
    return found;
  }
  return {
    root, cake, flask,
    /** Second `t` of the scene: the dots, over whoever is there; `lit`: how much the candles burn, 0 to 1. */
    at(t: number, people: Iterable<Body>, level: number, lit: number) {
      const spines = [...people].filter((it) => it.root.visible).map((it) => [it.spot('Hips'), it.spot('Head')] as const);
      dots.visible = level > 0;
      for (let i = 0; i < DOTS; i++) {
        // Evenly over the ball, which turns slowly.
        const y = 1 - 2 * (i + .5) / DOTS, r = Math.sqrt(1 - y * y), a = i * 2.39996 + t * .16;
        way.set(Math.cos(a) * r, y, Math.sin(a) * r);
        let hit = meet(ROOM, way, true)!, size = .058;
        for (const box of THINGS) { const it = meet(box, way, false); if (it && it.at < hit.at) hit = it; }
        out.set(0, 0, 0).setComponent(hit.axis, -Math.sign(way.getComponent(hit.axis)));
        let far = hit.at;
        const on = body(spines, far);
        if (on !== undefined) { far = on - .015; size = .045; }
        at.copy(BALL).addScaledVector(way, far).addScaledVector(out, .012);
        dots.setMatrixAt(i, far < .3 ? none : matrix.compose(at, turn.setFromUnitVectors(z, out), one.setScalar(size * (.8 + rnd(i, 7) * .5))));
      }
      dots.instanceMatrix.needsUpdate = true;
      (dots.material as THREE.MeshBasicMaterial).color.setScalar(level * 2.2);
      flames.forEach((flame, i) => { const k = lit * (1 + .12 * Math.sin(t * 9 + i * 2)); flame.visible = lit > .02; flame.scale.set(.05 * k, .1 * k, 1); });
    },
    dispose() {
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
        o.geometry.dispose();
        (o.material as THREE.MeshBasicMaterial).map?.dispose();
        o.material.dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
    },
  };
}
