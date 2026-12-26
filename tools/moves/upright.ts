// M-138: a filmed stance brought upright: the average pose of Idle01 gets the trunk, the hips and the knees asked for, on the same
// ankles, and what each bone is turned by for that is one constant for the whole clip. For hang.ts.
import * as THREE from 'three';

/** Degrees the trunk goes back (half of it in the hips) and the head up on top; metres the hips go back; the knees' bend. */
const STAND: Record<string, { trunk: number; head: number; back: number; knees: number }> = { rada: { trunk: 6, head: 3, back: .035, knees: 9 } };
const STEPS = 40;

export function solveUpright(who: string, scene: THREE.Object3D, raw: THREE.AnimationClip) {
  const want = STAND[who];
  if (!want) return;
  const bones: Record<string, THREE.Object3D> = {}, sums = new Map<THREE.Object3D, number[]>(), hipsAt = new THREE.Vector3(), rest = new Map<THREE.Object3D, readonly [THREE.Vector3, THREE.Quaternion]>();
  scene.traverse((o) => { bones[o.name] = o; rest.set(o, [o.position.clone(), o.quaternion.clone()]); });
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(raw).play();
  for (let i = 0; i < STEPS; i++) {
    mixer.setTime(raw.duration * i / STEPS);
    hipsAt.addScaledVector(bones.Hips.position, 1 / STEPS);
    for (const o of rest.keys()) {
      const sum = sums.get(o) ?? [0, 0, 0, 0], v = o.quaternion.toArray(), sign = sum.reduce((all, x, k) => all + x * v[k], 0) < 0 ? -1 : 1;
      sums.set(o, sum.map((x, k) => x + sign * v[k]));
    }
  }
  mixer.stopAllAction();
  for (const [o, sum] of sums) o.quaternion.fromArray(sum).normalize();
  bones.Hips.position.copy(hipsAt);
  scene.updateMatrixWorld(true);
  const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()), facing = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  const side = at(bones.LeftUpperLeg).sub(at(bones.RightUpperLeg)).setY(0).normalize(), ahead = side.clone().cross(new THREE.Vector3(0, 1, 0));
  const turns: Record<string, number[]> = {}, moved = new Map<string, THREE.Quaternion>();
  /** Turned in the world; what that is before its own turn, in the parent's axes, is the constant. */
  const turn = (name: string, by: THREE.Quaternion) => {
    const bone = bones[name], parent = facing(bone.parent!), local = parent.clone().invert().multiply(by).multiply(parent);
    bone.quaternion.premultiply(local);
    moved.set(name, (moved.get(name) ?? new THREE.Quaternion()).premultiply(local));
    scene.updateMatrixWorld(true);
  };
  const lean = (degrees: number) => new THREE.Quaternion().setFromAxisAngle(side, -degrees * Math.PI / 180);
  const legs = ['Left', 'Right'].map((s) => ({ s, ankle: at(bones[s + 'Foot']), sole: facing(bones[s + 'Foot']) }));
  const bend = (s: string) => at(bones[s + 'LowerLeg']).sub(at(bones[s + 'UpperLeg'])).angleTo(at(bones[s + 'Foot']).sub(at(bones[s + 'LowerLeg']))) * 180 / Math.PI;
  turn('Hips', lean(want.trunk / 2)); turn('Spine', lean(want.trunk / 2)); turn('Head', lean(want.head));
  // The hips up until the knees have the bend, then each leg from there to its ankle.
  const from = at(bones.Hips), reach = legs.map(({ s }) => {
    const a = at(bones[s + 'UpperLeg']).distanceTo(at(bones[s + 'LowerLeg'])), b = at(bones[s + 'LowerLeg']).distanceTo(at(bones[s + 'Foot']));
    return Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(want.knees * Math.PI / 180));
  });
  const up = Math.min(...legs.map(({ s, ankle }, i) => {
    const hip = at(bones[s + 'UpperLeg']).addScaledVector(ahead, -want.back), flat = Math.hypot(hip.x - ankle.x, hip.z - ankle.z);
    return ankle.y + Math.sqrt(reach[i] ** 2 - flat ** 2) - hip.y;
  }));
  const to = from.clone().addScaledVector(ahead, -want.back).add(new THREE.Vector3(0, up, 0));
  const was = bones.Hips.position.clone();
  bones.Hips.position.copy(bones.Hips.parent!.worldToLocal(to));
  scene.updateMatrixWorld(true);
  for (const { s, ankle, sole } of legs) {
    const hip = at(bones[s + 'UpperLeg']), knee = at(bones[s + 'LowerLeg']), a = hip.distanceTo(knee), b = knee.distanceTo(at(bones[s + 'Foot']));
    const line = ankle.clone().sub(hip), d = Math.min(line.length(), a + b - 1e-4), out = knee.clone().sub(hip);
    line.normalize(); out.addScaledVector(line, -out.dot(line)).normalize();
    const c = (a * a + d * d - b * b) / (2 * a * d), goal = hip.clone().addScaledVector(line, a * c).addScaledVector(out, a * Math.sqrt(1 - c * c));
    turn(s + 'UpperLeg', new THREE.Quaternion().setFromUnitVectors(knee.clone().sub(hip).normalize(), goal.clone().sub(hip).normalize()));
    turn(s + 'LowerLeg', new THREE.Quaternion().setFromUnitVectors(at(bones[s + 'Foot']).sub(at(bones[s + 'LowerLeg'])).normalize(), ankle.clone().sub(at(bones[s + 'LowerLeg'])).normalize()));
    turn(s + 'Foot', sole.clone().multiply(facing(bones[s + 'Foot']).invert()));
  }
  const hips = bones.Hips.position.clone().sub(was).toArray().map((x) => +x.toFixed(4));
  for (const [name, q] of moved) { if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); turns[name] = q.toArray().map((x) => +x.toFixed(4)); }
  console.log(who, 'knees', bend('Left').toFixed(1), bend('Right').toFixed(1), 'hips up', (up * 100).toFixed(1), 'cm');
  const clip = raw.clone(), q = new THREE.Quaternion();
  for (const track of clip.tracks) {
    const [bone, what] = track.name.split('.'), by = moved.get(bone);
    if (bone === 'Hips' && what === 'position') track.values = Float32Array.from(track.values, (x, i) => x + hips[i % 3]);
    if (!by || what !== 'quaternion') continue;
    const values = Float32Array.from(track.values);
    for (let i = 0; i < values.length; i += 4) q.fromArray(values, i).normalize().premultiply(by).toArray(values, i);
    track.values = values;
  }
  for (const [o, [p, r]] of rest) { o.position.copy(p); o.quaternion.copy(r); }
  scene.updateMatrixWorld(true);
  return { clip, row: `  ${who}: { hips: [${hips.join(', ')}], turns: {\n${Object.entries(turns).map(([name, t]) => `    ${name}: [${t.join(', ')}],`).join('\n')}\n  } },` };
}
