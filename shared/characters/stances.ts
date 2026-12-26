// M-138: the other ways they stand. Now and then somebody who stands goes over from Idle01 into another stance: the model file's old ones
// lean back with the belly out, and all of them have the feet somewhere else, so the feet slid as one faded into the other. Here such a
// clip gets the feet, the hips and the trunk of its own Idle01 on average; what moves in it stays. At load, from the clips themselves.
import * as THREE from 'three';
import { bendTo } from './standing.ts';

type Quat = THREE.Quaternion;
/** `body`: the trunk and the head stand as in Idle01, the arms hang as they did. `whole`: what the hands are at stays as it is with the
 *  chest and the head (arms folded, the watch): everything above the hips turns as one. */
export type How = 'body' | 'whole';
const TRUNK = ['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head'], SIDES = ['Left', 'Right'] as const, STEPS = 32;
const done = new WeakMap<THREE.AnimationClip, WeakMap<THREE.AnimationClip, THREE.AnimationClip>>();

/** `bones` in the rest pose. */
export function likeIdle(bones: Record<string, THREE.Object3D>, idle: THREE.AnimationClip | undefined, clip: THREE.AnimationClip, how: How): THREE.AnimationClip {
  if (!idle || !bones.Hips?.parent) return clip;
  const made = done.get(idle) ?? new WeakMap<THREE.AnimationClip, THREE.AnimationClip>();
  done.set(idle, made);
  const have = made.get(clip);
  if (have) return have;
  const stands = film(bones, idle), moves = film(bones, clip), base = average(stands, idle.duration), own = average(moves, clip.duration);
  const parent = bones.Hips.parent.getWorldQuaternion(new THREE.Quaternion()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(parent.invert());

  const turns: Record<string, Quat> = {}, chest = base.world('UpperChest').multiply(own.world('UpperChest').invert());
  // How far the chest is turned round, without its lean.
  const along = up.dot(new THREE.Vector3(chest.x, chest.y, chest.z)), about = new THREE.Quaternion(up.x * along, up.y * along, up.z * along, chest.w).normalize();
  if (how === 'whole') turns.Hips = new THREE.Quaternion().setFromUnitVectors(own.trunk.clone().applyQuaternion(about), base.trunk).multiply(about);
  else {
    for (const name of TRUNK) if (bones[name]) turns[name] = base.local(name).multiply(own.local(name).invert());
    // The arms hang to the floor whatever the chest leans, only turned with it.
    for (const side of SIDES) {
      const shoulder = own.local(side + 'Shoulder');
      turns[side + 'UpperArm'] = base.world('UpperChest').multiply(shoulder).invert().multiply(about).multiply(own.world('UpperChest')).multiply(shoulder);
    }
  }
  const shift = base.hips.clone().sub(own.hips), copy = clip.clone(), q = new THREE.Quaternion(), p = new THREE.Vector3();
  for (const track of copy.tracks) {
    const [bone, what] = track.name.split('.'), values = Float32Array.from(track.values);
    if (bone === 'Hips' && what === 'position') for (let i = 0; i < values.length; i += 3) p.fromArray(values, i).add(shift).toArray(values, i);
    else if (turns[bone] && what === 'quaternion') for (let i = 0; i < values.length; i += 4) q.fromArray(values, i).normalize().premultiply(turns[bone]).toArray(values, i);
    else continue;
    track.values = values;
  }
  // Both feet where Idle01 has them, flat, all through the clip.
  const now = film(bones, copy), times = Float32Array.from(copy.tracks.find((track) => track.name === 'Hips.quaternion')!.times);
  for (const side of SIDES) {
    const names = ['UpperLeg', 'LowerLeg', 'Foot'].map((part) => side + part), out = names.map(() => new Float32Array(times.length * 4));
    let foot = stands(0), low = Infinity;
    for (let i = 0; i < STEPS; i++) {
      const at = stands(idle.duration * i / STEPS), y = at.place(side + 'Foot').dot(up) + at.place(side + 'Toes').dot(up);
      if (y < low) { low = y; foot = at; }
    }
    const goal = foot.place(side + 'Foot'), sole = foot.turn(side + 'Foot'), toes = foot.own(side + 'Toes');
    for (const [i, t] of times.entries()) {
      const at = now(t), upper = at.turn(names[0]), lower = at.turn(names[1]);
      bendTo(at.place(names[0]), at.place(names[1]), at.place(names[2]), goal, upper, lower);
      [at.turn('Hips'), upper, lower, sole].forEach((turn, k, all) => { if (k) all[k - 1].clone().invert().multiply(turn).toArray(out[k - 1], i * 4); });
    }
    copy.tracks = copy.tracks.filter((track) => ![...names, side + 'Toes'].some((name) => track.name === name + '.quaternion'));
    names.forEach((name, k) => copy.tracks.push(new THREE.QuaternionKeyframeTrack(name + '.quaternion', times as unknown as number[], out[k] as unknown as number[])));
    copy.tracks.push(new THREE.QuaternionKeyframeTrack(side + 'Toes.quaternion', [0], toes.toArray()));
  }
  made.set(clip, copy);
  return copy;
}

/** A clip read without a mixer, in the axes of the hips' parent. */
function film(bones: Record<string, THREE.Object3D>, clip: THREE.AnimationClip) {
  const read = new Map(clip.tracks.map((track) => [track.name, (track as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant()]));
  return (t: number) => {
    const own = (name: string) => { const at = read.get(name + '.quaternion'); return at ? new THREE.Quaternion().fromArray(at.evaluate(t)).normalize() : bones[name].quaternion.clone(); };
    const turn = (name: string): Quat => name === 'Hips' ? own(name) : turn(bones[name].parent!.name).multiply(own(name));
    const place = (name: string): THREE.Vector3 => {
      if (name !== 'Hips') { const above = bones[name].parent!.name; return bones[name].position.clone().applyQuaternion(turn(above)).add(place(above)); }
      const at = read.get('Hips.position');
      return at ? new THREE.Vector3().fromArray(at.evaluate(t)) : bones.Hips.position.clone();
    };
    return { own, turn, place };
  };
}

function average(at: ReturnType<typeof film>, seconds: number) {
  const all = Array.from({ length: STEPS }, (_, i) => at(seconds * i / STEPS)), hips = new THREE.Vector3(), trunk = new THREE.Vector3();
  for (const one of all) { hips.addScaledVector(one.place('Hips'), 1 / STEPS); trunk.add(one.place('UpperChest')).sub(one.place('Hips')); }
  trunk.normalize();
  const mean = (list: Quat[]) => {
    const sum = new THREE.Vector4();
    for (const { x, y, z, w } of list) { const v = new THREE.Vector4(x, y, z, w); sum.addScaledVector(v, sum.dot(v) < 0 ? -1 : 1); }
    return new THREE.Quaternion(sum.x, sum.y, sum.z, sum.w).normalize();
  };
  return { hips, trunk, local: (name: string) => mean(all.map((one) => one.own(name))), world: (name: string) => mean(all.map((one) => one.turn(name))) };
}
