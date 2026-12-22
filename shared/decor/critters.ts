// M-050: the rats and cockroaches of floor 3. Decor only: no collider, nothing on the server, nothing Sebi hears.
// One instanced mesh for each of an animal's two poses, per room; M-051 can move a herd its own way through set().
import * as THREE from 'three';
import type { RoomId } from '../level/apartment.ts';
import type { ApartmentModel } from '../level/model.ts';
import { build, type Part } from './shapes.ts';
import { HERDS } from './walks-data.ts';
import { newStep, readWalks, walk, type Herd } from './walks.ts';

type P = readonly [number, number, number];
/** A body through rings [z, y, half width, half height]. */
function loft(rings: readonly (readonly [number, number, number, number])[], sides: number) {
  const at: number[] = [], index: number[] = [];
  for (const [z, y, w, h] of rings) for (let s = 0; s < sides; s++) {
    const a = s / sides * Math.PI * 2;
    at.push(Math.cos(a) * w, y + Math.sin(a) * h, z);
  }
  for (let r = 0; r + 1 < rings.length; r++) for (let s = 0; s < sides; s++) {
    const a = r * sides + s, b = r * sides + (s + 1) % sides;
    index.push(a, b, a + sides, b, b + sides, a + sides);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** A leg, a tail or a feeler: `sides` round, from thickness `r` to `end`. */
function limb(points: readonly P[], r: number, end: number, pieces: number, sides = 3) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(curve, pieces, r, sides), p = g.getAttribute('position'), v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / pieces;
    v.fromBufferAttribute(p, i).sub(curve.getPointAt(t, o)).multiplyScalar(1 + (end / r - 1) * t).add(o);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const bead = (r: number, size: P, at: P, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h).scale(...size).translate(...at);

/** Nose towards +z, on y 0; 20 cm without the tail. The two poses are the two halves of a stride. */
export function rat(pose: 0 | 1) {
  const fur = '#4a4038', skin = '#b98078', k = pose ? 1 : -1;
  const parts: Part[] = [
    { g: loft([[-.1, .04, .002, .002], [-.09, .044, .024, .026], [-.06, .048, .038, .038], [-.02, .05, .04, .042], [.025, .048, .03, .032], [.055, .047, .025, .026], [.085, .042, .015, .015], [.106, .037, .002, .002]], 10), color: fur },
    { g: limb([[0, .036, -.095], [.012 * k, .018, -.14], [-.02 * k, .008, -.2], [.012 * k, .006, -.27]], .0058, .0016, 7, 4), color: skin },
    { g: bead(.0045, [1, 1, 1], [0, .038, .105], 5, 4), color: '#c98a86' }];
  for (const s of [-1, 1]) parts.push(
    { g: bead(.0125, [1, 1.1, .3], [0, 0, 0]).rotateY(s * .5).translate(s * .019, .068, .052), color: skin },
    { g: bead(.0045, [1, 1, 1], [s * .0165, .052, .077], 5, 4), color: '#0b0809' },
    { g: limb([[s * .03, .035, -.055], [s * .036, .014, -.05 + s * k * .015], [s * .034, .003, -.038 + s * k * .024]], .0105, .004, 3, 4), color: fur },
    { g: limb([[s * .02, .03, .035], [s * .023, .013, .042 - s * k * .014], [s * .022, .003, .052 - s * k * .022]], .007, .003, 3, 4), color: skin });
  return build(parts);
}
/** 3.4 cm, on y 0, head towards +z. */
export function roach(pose: 0 | 1) {
  const k = pose ? 1 : -1, legs = '#3a180a';
  const parts: Part[] = [
    { g: loft([[-.018, .0035, .001, .001], [-.013, .0042, .0062, .0026], [-.003, .0046, .0078, .0034], [.0065, .0044, .0072, .003]], 7), color: '#4b1f0c' },
    { g: loft([[.005, .0044, .0066, .0026], [.0095, .0046, .0072, .003], [.0145, .0042, .004, .002], [.0185, .0036, .0005, .0005]], 7), color: '#7a3a16' }];
  for (const s of [-1, 1]) {
    parts.push({ g: limb([[s * .0015, .004, .017], [s * .008, .008, .028], [s * .018, .006, .036]], .0005, .0003, 2), color: '#2a1208' });
    ([[.009, .012, .016], [.001, .016, -.001], [-.004, .017, -.018]] as const).forEach(([z0, x, z1], i) => {
      const d = (i % 2 ? 1 : -1) * k * s * .003;
      parts.push({ g: limb([[s * .005, .003, z0], [s * x * .7, .006, (z0 + z1) / 2 + d], [s * x, .0003, z1 + d]], .0009, .0004, 2), color: legs });
    });
  }
  return build(parts);
}
/** How large they are drawn, and how much brighter than their colours: act 3's rooms are dark. */
const LOOK = { rat: { size: 1.25, gain: 1.7, roughness: .8, shape: rat }, roach: { size: 2.1, gain: 2.6, roughness: .35, shape: roach } };

/** `count` animals in one room. set() each of them, then show(): up to two draw calls. */
export function createHerd(model: ApartmentModel, room: RoomId, kind: Herd['kind'], count: number) {
  const group = new THREE.Group(), { size, gain, roughness, shape } = LOOK[kind], material = model.coat(room, { vertexColors: true, gain, roughness });
  let drawn = false;
  const poses = ([0, 1] as const).map((pose) => {
    const geometry = shape(pose), light = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    geometry.setAttribute('uv1', light);
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    light.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.onBeforeRender = () => { drawn = true; };
    group.add(mesh);
    return { mesh, light, n: 0 };
  });
  const right = new THREE.Vector3(), up = new THREE.Vector3(), matrix = new THREE.Matrix4();
  return {
    group,
    /** Has a camera drawn it since this was last asked? */
    seen() { const was = drawn; drawn = false; return was; },
    /** Where all of them always are, for the cameras. */
    within(sphere: THREE.Sphere) { for (const { mesh } of poses) mesh.boundingSphere = sphere; },
    clear() { for (const pose of poses) pose.n = 0; },
    /** One more: at `at`, on a surface facing `normal`, looking `ahead` along it, in the lightmap's light at `uv`. */
    set(at: THREE.Vector3, normal: THREE.Vector3, ahead: THREE.Vector3, uv: readonly [number, number], pose: 0 | 1) {
      const to = poses[pose];
      up.copy(normal);
      right.crossVectors(up, ahead).normalize();
      matrix.makeBasis(right.multiplyScalar(size), up.multiplyScalar(size), matrixAhead.copy(ahead).multiplyScalar(size)).setPosition(at);
      to.mesh.setMatrixAt(to.n, matrix);
      to.light.setXY(to.n++, uv[0], uv[1]);
    },
    show() {
      for (const { mesh, light, n } of poses) {
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = light.needsUpdate = true;
      }
    },
    dispose() { for (const { mesh } of poses) { mesh.geometry.dispose(); mesh.dispose(); } },
  };
}
const matrixAhead = new THREE.Vector3();

export interface Lying { x: number; y: number; z: number; /** The piece of furniture it is in. */ in?: string }
/** What lies on the floor stays free to see and to take: nothing runs closer to it than this. */
const KEEP_OFF = { rat: .3, roach: .16 };

/** Floor 3's own: they run, stop and run along the paths of walks-data.ts. `into`: the room's part of the floor. */
export function createCritters(model: ApartmentModel, into: (room: RoomId) => THREE.Object3D) {
  const herds = HERDS.map((data) => {
    const walks = readWalks(data), herd = createHerd(model, data.room, data.kind, walks.length), box = new THREE.Box3(), p = new THREE.Vector3();
    for (const { points } of walks) for (let i = 0; i < points.length; i += 5) box.expandByPoint(p.set(points[i], points[i + 1], points[i + 2]));
    herd.within(box.expandByScalar(.4).getBoundingSphere(new THREE.Sphere()));
    into(data.room).add(herd.group);
    return { ...data, walks, herd };
  });
  const step = newStep(), away = new THREE.Vector3();
  function move({ kind, walks, herd }: typeof herds[number], t: number, things: readonly Lying[]) {
    herd.clear();
    for (const one of walks) {
      walk(one, t, step);
      if (one.normal.y > .5) for (const thing of things) {
        away.set(step.at.x - thing.x, 0, step.at.z - thing.z);
        const far = away.length();
        if (!thing.in && Math.abs(thing.y - step.at.y) < .3 && far < KEEP_OFF[kind]) step.at.addScaledVector(away.divideScalar(far || 1), KEEP_OFF[kind] - far);
      }
      herd.set(step.at, one.normal, step.ahead, step.uv, step.pose);
    }
    herd.show();
  }
  for (const herd of herds) move(herd, 0, []);
  return {
    /** Only what a camera showed in the last frame moves; the rest is where it was. */
    update(now: number, things: readonly Lying[]) { for (const herd of herds) if (herd.herd.seen()) move(herd, now / 1000, things); },
    dispose() { for (const { herd } of herds) herd.dispose(); },
  };
}
