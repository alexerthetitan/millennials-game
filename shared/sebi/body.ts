// What Sebi's model (M-031) and the players' (M-038) have in common.
import * as THREE from 'three';

/** A soft dark disc under his feet: on a camera tile a figure without one seems to float (the image review). */
export function contactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(0,0,0,.55)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = .012;
  disc.renderOrder = 1;
  disc.userData.noCast = true;
  return disc;
}
export function disposeShadow(disc: ReturnType<typeof contactShadow>) {
  disc.geometry.dispose();
  disc.material.map?.dispose();
  disc.material.dispose();
  disc.removeFromParent();
}

/** Each gait's own ground speed (m/s at timeScale 1): how fast a planted foot (within 1.5 cm of its lowest) moves
 *  back under the hips in the clip. Played at (the body's speed / this), the planted foot stays put on the floor.
 *  `all`: every action of the mixer that may carry weight (left at weight 0, time 0). `mix`: the gait at only `share`,
 *  the rest a standing pose: shorter steps (M-038). */
export function groundSpeeds<Name extends string>(model: THREE.Object3D, mixer: THREE.AnimationMixer,
  bones: Record<string, THREE.Object3D>, gaits: Iterable<readonly [Name, THREE.AnimationAction]>, all: Iterable<THREE.AnimationAction>,
  mix?: { idle: THREE.AnimationAction; share: number }) {
  const natural = new Map<Name, number>();
  const hips = bones.Hips, every = [...all];
  const v = new THREE.Vector3(), h = new THREE.Vector3();
  if (hips && bones.LeftFoot && bones.RightFoot) for (const [name, action] of gaits) {
    for (const other of every) other.setEffectiveWeight(0);
    mix?.idle.setEffectiveWeight(1 - mix.share);
    action.setEffectiveWeight(mix?.share ?? 1);
    const length = action.getClip().duration, steps = 60;
    const samples: { y: number; z: number }[][] = [[], []];
    for (let i = 0; i < steps; i++) {
      action.time = length * i / steps;
      mixer.update(0);
      model.updateMatrixWorld(true);
      hips.getWorldPosition(h);
      [bones.LeftFoot, bones.RightFoot].forEach((foot, f) => {
        foot.getWorldPosition(v);
        samples[f].push({ y: v.y, z: v.z - h.z });
      });
    }
    const rates: number[] = [];
    for (const foot of samples) {
      const low = Math.min(...foot.map((p) => p.y));
      for (let i = 0; i < steps; i++) {
        const a = foot[i], b = foot[(i + 1) % steps];
        if (a.y < low + .015 && b.y < low + .015) rates.push(Math.abs(b.z - a.z) / (length / steps));
      }
    }
    rates.sort((a, b) => a - b);
    if (rates.length) natural.set(name, THREE.MathUtils.clamp(rates[Math.floor(rates.length / 2)], mix ? .1 : .6, 9));
  }
  for (const action of every) { action.setEffectiveWeight(0); action.time = 0; }
  return natural;
}

const place = new THREE.Vector3();
/** M-067: under the hips, while a clip takes the body off its place (a pull, a fall). `shadow`: a flat disc in the actor's group. */
/** `floor`: the height of what is under them, where that is not the group's own floor. */
export function shadowUnder(shadow: THREE.Object3D, hips: THREE.Object3D | undefined, floor?: (x: number, z: number) => number) {
  if (!hips || !shadow.parent) return;
  hips.getWorldPosition(place);
  const high = shadow.userData.high ??= shadow.position.y, under = floor?.(place.x, place.z) ?? 0;
  shadow.parent.worldToLocal(place);
  shadow.position.y = high + under;
  shadow.position.x = place.x;
  shadow.position.z = place.z;
}
