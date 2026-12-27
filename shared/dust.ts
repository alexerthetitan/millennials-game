// M-146: dust on a player's page, hanging in the torch (and in a window's light), and the torch that comes a moment after the look.
// One instanced plane, moved on the page; nothing compiles at the flip.
import * as THREE from 'three';
import { AIR, TORCH_AIM, TORCH_FORM } from './level/look.ts';

export const MOTES = {
  count: 130, near: .35, far: 2.8, size: .0045,
  /** Metres a second. */
  drift: .035, torch: 1.4,
} as const;

const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
function speck() {
  const size = 32, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(255 * Math.max(0, 1 - Math.hypot(i % size + .5 - size / 2, Math.floor(i / size) + .5 - size / 2) / (size / 2)) ** 1.4);
    data.set([v, v, v, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** On WebGPU a speck is nearly clear and that much brighter, the same sum: what covers less than a tenth leaves the wall behind it as it
 *  was for the effects (gpu/wall.ts, sceneOutputs). A phone cannot: a colour ends at 1 there. */
const CLEAR = .05;
const TINT = { night: new THREE.Color('#fff0d6'), day: new THREE.Color('#f4f8ff') };

export function createDust() {
  const map = speck(), dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), MOTES.count);
  dust.setColorAt(0, new THREE.Color());
  for (const a of [dust.instanceMatrix, dust.instanceColor!]) a.setUsage(THREE.DynamicDrawUsage);
  dust.name = 'dust';
  dust.frustumCulled = false;
  dust.renderOrder = 4;
  const colour = new THREE.Color(), turn = new THREE.Quaternion(), way = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), scale = new THREE.Vector3(), matrix = new THREE.Matrix4(), seen = new THREE.Vector3(), back = new THREE.Quaternion();
  let last: { yaw: number; pitch: number; at: number } | undefined;
  return {
    mesh: dust,
    /** A player's eye, once a picture: the torch comes a moment after the look, and the dust. `torch`: how bright it is;
     *  `window`: how bright the light of a window is at a place. */
    look(eye: { x: number; y: number; z: number }, yaw: number, pitch: number, torch: number, night: boolean, now: number, gpu: boolean, window?: (x: number, y: number, z: number) => number) {
      const dt = last ? Math.min(.1, Math.max(0, (now - last.at) / 1000)) : 0, aim = TORCH_AIM.value;
      if (last && dt) {
        // It hangs back by what the look turned, at most 14 degrees, and is there again in a quarter of a second.
        const dy = Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw)), left = Math.exp(-dt / .085);
        aim.x = THREE.MathUtils.clamp((aim.x + dy * .75) * left, -.25, .25);
        aim.y = THREE.MathUtils.clamp((aim.y - (pitch - last.pitch) * .75) * left, -.25, .25);
        // Put somewhere else, or a cut in a film: not a turn.
        if (Math.abs(dy) > .6 || Math.abs(pitch - last.pitch) > .6) aim.set(0, 0);
      }
      last = { yaw, pitch, at: now };
      dust.visible = AIR.value > 0 && (torch > 0 || !!window);
      if (!dust.visible) return;
      const tint = TINT[night ? 'night' : 'day'], gain = gpu ? 1 / CLEAR : 1;
      (dust.material as THREE.Material).opacity = gpu ? CLEAR : 1;
      turn.setFromEuler(way.set(pitch, yaw, 0));
      back.copy(turn).invert();
      const t = now / 1000, box = MOTES.far, wrap = (v: number, c: number) => v - Math.round((v - c) / (2 * box)) * 2 * box;
      for (let i = 0; i < MOTES.count; i++) {
        const s = i * 7.31, slow = t * MOTES.drift;
        at.set(wrap(hash(s) * 2 * box + slow * (hash(s + 1) - .5) * 2 + Math.sin(t * .31 + s) * .05, eye.x), .15 + ((hash(s + 2) * 2.3 + slow * (hash(s + 3) - .65)) % 2.3 + 2.3) % 2.3, wrap(hash(s + 4) * 2 * box + slow * (hash(s + 5) - .5) * 2 + Math.cos(t * .27 + s) * .05, eye.z));
        const far = at.distanceTo(seen.set(eye.x, eye.y, eye.z));
        seen.subVectors(at, seen).applyQuaternion(back);
        const r = Math.hypot(seen.x / -seen.z - aim.x, seen.y / -seen.z - aim.y);
        const lit = (seen.z < -.2 ? torch * MOTES.torch * Math.max(0, 1 - r / TORCH_FORM.body[1]) / (1 + .8 * far * far) : 0) + (window?.(at.x, at.y, at.z) ?? 0);
        const there = THREE.MathUtils.smoothstep(far, MOTES.near, MOTES.near + .3) * (1 - THREE.MathUtils.smoothstep(far, box * .75, box)) * (.4 + .6 * Math.sin(t * (.5 + hash(s + 6)) + s) ** 2);
        const size = lit * there > .004 ? MOTES.size * (.6 + hash(s + 7)) * Math.max(1, far * .8) : 0;
        dust.setMatrixAt(i, matrix.compose(at, turn, scale.setScalar(size)));
        dust.setColorAt(i, colour.copy(tint).multiplyScalar(lit * there * gain));
      }
      dust.instanceMatrix.needsUpdate = dust.instanceColor!.needsUpdate = true;
    },
    dispose() { dust.geometry.dispose(); dust.dispose(); map.dispose(); (dust.material as THREE.Material).dispose(); TORCH_AIM.value.set(0, 0); },
  };
}
