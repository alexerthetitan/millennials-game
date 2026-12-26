// M-138: Sebi's own walk and his turns on the spot were filmed in other shoes: both feet are up to 5 cm above the floor through every
// step, his knees bent for it. (The players' have been set on the floor when they were packed.) Here each foot comes down by what it is
// off the floor while it stands, and through its swing from the one step's to the next's; the leg does it, with the knee. The hips, the
// way the feet go and when they land stay the film's: M-131's way, the whole body down, bobbed 4 cm with every step.
import * as THREE from 'three';
import { bendTo } from './standing.ts';
import { film } from './stances.ts';

/** When each foot stands, as parts of the clip; past 1 it goes on in the next round. */
export const STANDS: Record<string, { Left: readonly [number, number]; Right: readonly [number, number] }> = {
  Walk: { Left: [.16, .6], Right: [.66, 1.07] },
  TurnLeft: { Left: [.9, 1.4], Right: [.45, 1] },
  TurnRight: { Left: [.42, 1], Right: [.77, 1.32] },
};
/** The straightest a knee gets (rad from straight), and from how much of that length on it comes there softly. */
const STRAIGHT = .08, SOFT = .99;
/** Pictures in a second: a sole that slides on the floor between two keys would go through it. */
const RATE = 60;
const done = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>();

/** The undersides of the feet as they are drawn: the lowest point of every 2 cm, each in the axes of its bone. `model` in the rest pose,
 *  standing on the floor (world height 0). */
export function undersides(model: THREE.Object3D): Under {
  const cells = new Map<string, { bone: THREE.Object3D; at: THREE.Vector3 }>(), p = new THREE.Vector3(), low = new Map<string, number>();
  model.updateWorldMatrix(true, true);
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes, feet = mesh.skeleton.bones.map((bone) => /^(Left|Right)(Foot|Toes)$/.test(bone.name));
    if (feet.includes(true)) for (let i = 0; i < position.count; i++) {
      let most = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, most)) most = k;
      const n = skinIndex.getComponent(i, most);
      if (!feet[n]) continue;
      const bone = mesh.skeleton.bones[n], side = bone.name.startsWith('Left') ? 'L' : 'R';
      mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
      low.set(side, Math.min(low.get(side) ?? Infinity, p.y));
      const cell = `${side}${Math.round(p.x * 50)},${Math.round(p.z * 50)}`, have = cells.get(cell);
      if (!have || p.y < have.at.y) cells.set(cell, { bone, at: p.clone() });
    }
  });
  return [...cells].filter(([cell, { at }]) => at.y < low.get(cell[0])! + .03).map(([, { bone, at }]) => [bone, bone.worldToLocal(at)] as const);
}
type Under = (readonly [THREE.Object3D, THREE.Vector3])[];

/** `bones` in the rest pose, standing on the floor. */
export function onFloor(bones: Record<string, THREE.Object3D>, under: Under, clip: THREE.AnimationClip): THREE.AnimationClip {
  const stands = STANDS[clip.name], parent = bones.Hips?.parent;
  if (!stands || !parent || !under.length) return clip;
  const have = done.get(clip);
  if (have) return have;
  parent.updateWorldMatrix(true, true);
  const inside = parent.matrixWorld.clone().invert(), up = new THREE.Vector3(0, 1, 0).transformDirection(inside);
  const floor = new THREE.Vector3().applyMatrix4(inside).dot(up), at = film(bones, clip), copy = clip.clone();
  const steps = Math.ceil(clip.duration * RATE), times = Float32Array.from({ length: steps + 1 }, (_, i) => clip.duration * i / steps);
  for (const side of ['Left', 'Right'] as const) {
    const names = ['UpperLeg', 'LowerLeg', 'Foot'].map((part) => side + part), ankle = bones[side + 'Foot'], toe = bones[side + 'Toes'];
    const touch = under.filter(([bone]) => bone === ankle || bone === toe);
    const sole = (t: number) => {
      const now = at(t), set = new Map([ankle, toe].map((bone) => [bone, [now.turn(bone.name), now.place(bone.name)] as const]));
      return Math.min(...touch.map(([bone, p]) => { const [turn, place] = set.get(bone)!; return p.clone().applyQuaternion(turn).add(place).dot(up); })) - floor;
    };
    const [from, to] = stands[side], height = (part: number) => sole(part % 1 * clip.duration);
    /** How far the foot has to come down there: most of the change late in the swing, or the knee would shoot out for it. */
    const down = (part: number) => {
      const on = from + THREE.MathUtils.euclideanModulo(part - from, 1);
      return on <= to ? height(on) : THREE.MathUtils.lerp(height(to), height(from), THREE.MathUtils.smoothstep(((on - to) / (from + 1 - to)) ** 2, 0, 1));
    };
    const out = names.map(() => new Float32Array(times.length * 4));
    for (const [i, t] of times.entries()) {
      // (The last picture is the first one again.)
      const now = at(t), [hip, knee, foot] = names.map((name) => now.place(name)), upper = now.turn(names[0]), lower = now.turn(names[1]);
      const a = hip.distanceTo(knee), b = knee.distanceTo(foot), goal = foot.clone().addScaledVector(up, -down(i / steps)), line = goal.clone().sub(hip);
      const long = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(STRAIGHT)), soft = long * SOFT, far = line.length();
      const reach = far < soft ? far : soft + (long - soft) * (1 - Math.exp((soft - far) / (long - soft)));
      bendTo(hip, knee, foot, hip.clone().addScaledVector(line, Math.max(reach, Math.min(far, hip.distanceTo(foot))) / far), upper, lower);
      [now.turn('Hips'), upper, lower, now.turn(names[2])].forEach((turn, k, all) => { if (k) all[k - 1].clone().invert().multiply(turn).toArray(out[k - 1], i * 4); });
    }
    copy.tracks = copy.tracks.filter((track) => !names.some((name) => track.name === name + '.quaternion'));
    names.forEach((name, k) => copy.tracks.push(new THREE.QuaternionKeyframeTrack(name + '.quaternion', times as unknown as number[], out[k] as unknown as number[])));
  }
  done.set(clip, copy);
  return copy;
}
