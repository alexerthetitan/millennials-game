// M-152: the player's own breath in the cold, on their own page: from BREATH.from degrees down a soft cloud leaves the mouth, drifts off and
// is gone. In the dark only the torch shows it. A few planes that are always there: nothing compiles at the flip.
import * as THREE from 'three';
import { TORCH_FORM } from './level/look.ts';
import { LIGHT } from './level/lighting.ts';

export const BREATH = {
  /** Degrees: none above the first, whole below the second. */
  from: [18, 15.5],
  /** Seconds from one breath to the next, how long a cloud lasts, and how many planes make it, `apart` seconds one after another. */
  every: 3.8, lasts: 2, planes: 4, apart: .13,
  /** Metres: before the eye and under it where it begins, how far it goes a second, its size at first and at the end. */
  ahead: .32, under: .17, speed: .3, size: [.12, .55],
  /** How bright, in the torch and in a lit room. */
  torch: .03, room: .012,
} as const;

/** How cold it is for a breath, 0 to 1. */
export const coldAir = (temperature: number) => 1 - THREE.MathUtils.smoothstep(temperature, BREATH.from[1], BREATH.from[0]);
/** How much of a cloud there is `age` seconds after it left the mouth: quickly there, slowly gone. */
export const cloud = (age: number) => age <= 0 || age >= BREATH.lasts ? 0 : Math.min(1, age / .25) * (1 - age / BREATH.lasts) ** 1.6;

function soft() {
  const size = 64, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size * 2 - 1, v = (y + .5) / size * 2 - 1, r = Math.hypot(u, v);
    // Uneven, so that it reads as vapour and not as a disc.
    const curl = .72 + .28 * Math.sin(u * 5 + Math.sin(v * 4) * 1.7) * Math.cos(v * 6 + Math.sin(u * 3) * 1.4);
    data.fill(Math.round(255 * Math.max(0, 1 - r) ** 1.5 * curl), (y * size + x) * 4, (y * size + x) * 4 + 3);
    data[(y * size + x) * 4 + 3] = 255;
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
/** dust.ts, the same trick: on WebGPU nearly clear and that much brighter, so that the effects see the wall behind it. */
const CLEAR = .05;

export function createBreath() {
  const map = soft(), mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), BREATH.planes);
  mesh.setColorAt(0, new THREE.Color());
  for (const a of [mesh.instanceMatrix, mesh.instanceColor!]) a.setUsage(THREE.DynamicDrawUsage);
  mesh.name = 'breath'; mesh.frustumCulled = false; mesh.renderOrder = 5;
  const tint = new THREE.Color('#dfe9f5'), colour = new THREE.Color(), turn = new THREE.Quaternion(), roll = new THREE.Quaternion(), way = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), seen = new THREE.Vector3(), back = new THREE.Quaternion(), scale = new THREE.Vector3(), matrix = new THREE.Matrix4(), axis = new THREE.Vector3(0, 0, 1);
  const from = new THREE.Vector3(), off = new THREE.Vector3();
  let began = -Infinity;
  return {
    mesh,
    /** Once a picture. `torch`: how bright theirs is; `lit`: how much light the room has, 0 or 1. */
    look(eye: { x: number; y: number; z: number }, yaw: number, pitch: number, torch: number, lit: number, cold: number, now: number, gpu: boolean) {
      const t = now / 1000;
      mesh.visible = LIGHT.breath.value * cold > 0;
      if (!mesh.visible) return;
      turn.setFromEuler(way.set(pitch, yaw, 0));
      back.copy(turn).invert();
      if (t - began > BREATH.every || t < began) {
        began = t;
        off.set(0, 0, -1).applyQuaternion(turn);
        from.set(eye.x, eye.y - BREATH.under, eye.z).addScaledVector(off, BREATH.ahead);
      }
      (mesh.material as THREE.Material).opacity = gpu ? CLEAR : 1;
      for (let i = 0; i < BREATH.planes; i++) {
        const age = t - began - i * BREATH.apart, there = cloud(age), k = Math.max(0, age) / BREATH.lasts;
        // It slows down in the air, and rises.
        at.copy(from).addScaledVector(off, BREATH.speed * (1 - Math.exp(-Math.max(0, age) * 1.6)) / 1.6 * (1.3 - i * .15));
        at.y += .1 * k + (i % 2 ? .02 : -.02); at.x += (i - 1.5) * .025 * k; at.z += (i % 2 ? .03 : -.03) * k;
        seen.set(eye.x, eye.y, eye.z);
        const far = at.distanceTo(seen);
        seen.subVectors(at, seen).applyQuaternion(back);
        const r = seen.z < -.05 ? Math.hypot(seen.x, seen.y) / -seen.z : 9;
        const light = torch * BREATH.torch * (.35 + .65 * Math.max(0, 1 - r / TORCH_FORM.spill[1])) + lit * BREATH.room;
        // Not over the lens: whoever walks into it sees it go.
        const level = there * light * cold * LIGHT.breath.value * THREE.MathUtils.smoothstep(far, .12, .3);
        mesh.setMatrixAt(i, matrix.compose(at, roll.setFromAxisAngle(axis, i * 1.9 + k * .5).premultiply(turn), scale.setScalar(level > .0005 ? BREATH.size[0] + (BREATH.size[1] - BREATH.size[0]) * Math.sqrt(k) : 0)));
        mesh.setColorAt(i, colour.copy(tint).multiplyScalar(level * (gpu ? 1 / CLEAR : 1)));
      }
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    },
    dispose() { mesh.geometry.dispose(); mesh.dispose(); map.dispose(); (mesh.material as THREE.Material).dispose(); },
  };
}
