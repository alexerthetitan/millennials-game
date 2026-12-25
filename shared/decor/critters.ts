// M-050: the rats and cockroaches of floor 3. Decor only: no collider, nothing on the server, nothing Sebi hears.
// One instanced mesh for each of an animal's poses (M-105: shared/real), per room.
import * as THREE from 'three';
import type { RoomId } from '../level/apartment.ts';
import type { ApartmentModel } from '../level/model.ts';
import { poseAt, type Real } from '../real/models.ts';
import { HERDS } from './walks-data.ts';
import { newStep, readWalks, walk, type Herd } from './walks.ts';

/** How large they are drawn, and how much brighter than their colours: act 3's rooms are dark. */
const LOOK = { rat: { size: 1.25, gain: 2.1, roughness: .8 }, roach: { size: 2.1, gain: 1.7, roughness: .35 } };

/** M-105: the dark under an animal: a soft oval just above the ground, in its own metres. */
export function underneath(kind: Herd['kind']) {
  const [w, l, z, y] = kind === 'rat' ? [.052, .125, -.002, .0035] : [.011, .024, -.001, .0007];
  const g = new THREE.RingGeometry(0, 1, 18, 4).rotateX(-Math.PI / 2), p = g.getAttribute('position'), c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) c[i * 4 + 3] = .78 * Math.max(0, 1 - Math.hypot(p.getX(i), p.getZ(i))) ** .8;
  g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  return g.scale(w, 1, l).translate(0, y, z);
}
export const darken = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false });

/** `count` animals in one room. set() each of them, then show(): one draw call for each pose that is worn,
 *  and one for the dark under them. */
export function createHerd(model: ApartmentModel, real: Real, room: RoomId, kind: Herd['kind'], count: number) {
  const group = new THREE.Group(), { size, gain, roughness } = LOOK[kind], material = model.coat(room, { vertexColors: true, gain, roughness });
  let drawn = false;
  const poses = real.animal(kind).map((geometry) => {
    const light = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    geometry.setAttribute('uv1', light);
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    light.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.onBeforeRender = () => { drawn = true; };
    group.add(mesh);
    return { mesh, light, n: 0 };
  });
  const under = new THREE.InstancedMesh(underneath(kind), darken(), count);
  under.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  under.renderOrder = 1;
  group.add(under);
  const right = new THREE.Vector3(), up = new THREE.Vector3(), matrix = new THREE.Matrix4();
  return {
    group,
    /** Has a camera drawn it since this was last asked? */
    seen() { const was = drawn; drawn = false; return was; },
    /** Where all of them always are, for the cameras. */
    within(sphere: THREE.Sphere) { for (const { mesh } of poses) mesh.boundingSphere = sphere; under.boundingSphere = sphere; },
    clear() { under.count = 0; for (const pose of poses) pose.n = 0; },
    /** One more: at `at`, on a surface facing `normal`, looking `ahead` along it, in the lightmap's light at `uv`. */
    set(at: THREE.Vector3, normal: THREE.Vector3, ahead: THREE.Vector3, uv: readonly [number, number], pose: number) {
      const to = poses[pose];
      up.copy(normal);
      right.crossVectors(up, ahead).normalize();
      matrix.makeBasis(right.multiplyScalar(size), up.multiplyScalar(size), matrixAhead.copy(ahead).multiplyScalar(size)).setPosition(at);
      to.mesh.setMatrixAt(to.n, matrix);
      under.setMatrixAt(under.count++, matrix);
      to.light.setXY(to.n++, uv[0], uv[1]);
    },
    show() {
      under.instanceMatrix.needsUpdate = true;
      for (const { mesh, light, n } of poses) {
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = light.needsUpdate = true;
      }
    },
    dispose() { for (const { mesh } of poses) { mesh.geometry.dispose(); mesh.dispose(); } under.geometry.dispose(); under.material.dispose(); under.dispose(); },
  };
}
const matrixAhead = new THREE.Vector3();

export interface Lying { x: number; y: number; z: number; /** The piece of furniture it is in. */ in?: string }
/** What lies on the floor stays free to see and to take: nothing runs closer to it than this. */
const KEEP_OFF = { rat: .3, roach: .16 };

/** Floor 3's own: they run, stop and run along the paths of walks-data.ts. `into`: the room's part of the floor. */
export function createCritters(model: ApartmentModel, real: Real, into: (room: RoomId) => THREE.Object3D) {
  const herds = HERDS.map((data) => {
    const walks = readWalks(data), herd = createHerd(model, real, data.room, data.kind, walks.length), box = new THREE.Box3(), p = new THREE.Vector3();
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
      herd.set(step.at, one.normal, step.ahead, step.uv, poseAt(kind, step));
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
