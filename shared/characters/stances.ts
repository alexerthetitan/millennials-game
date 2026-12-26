// M-138: the other ways they stand. Now and then somebody who stands goes over from Idle01 into another stance: the model file's old ones
// lean back with the belly out, and all of them have the feet somewhere else, so the feet slid as one faded into the other. Here such a
// clip gets the feet, the hips and the trunk of its own Idle01 on average; what moves in it stays. At load, from the clips themselves.
import * as THREE from 'three';
import { bendTo } from './standing.ts';

type Quat = THREE.Quaternion;
/** `body`: the trunk and the head stand as in Idle01, the arms hang as they did. `whole`: what the hands are at stays as it is with the
 *  chest and the head (arms folded, the watch): everything above the hips turns as one. `feet`: a gesture, whose lean says something:
 *  only the legs are set, and the hips go along so that they are over the feet as they were. */
export type How = 'body' | 'whole' | 'feet';
const TRUNK = ['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head'], SIDES = ['Left', 'Right'] as const, STEPS = 32;
/** The least a knee bends in a gesture (rad). */
const SOFT = .14;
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
  else if (how === 'body') {
    for (const name of TRUNK) if (bones[name]) turns[name] = base.local(name).multiply(own.local(name).invert());
    // The arms hang to the floor whatever the chest leans, only turned with it.
    for (const side of SIDES) {
      const shoulder = own.local(side + 'Shoulder');
      turns[side + 'UpperArm'] = base.world('UpperChest').multiply(shoulder).invert().multiply(about).multiply(own.world('UpperChest')).multiply(shoulder);
    }
  }
  const shift = how === 'feet' ? base.feet.clone().sub(own.feet) : base.hips.clone().sub(own.hips), copy = clip.clone(), q = new THREE.Quaternion(), p = new THREE.Vector3();
  for (const track of copy.tracks) {
    const [bone, what] = track.name.split('.'), values = Float32Array.from(track.values);
    if (bone === 'Hips' && what === 'position') for (let i = 0; i < values.length; i += 3) p.fromArray(values, i).add(shift).toArray(values, i);
    else if (turns[bone] && what === 'quaternion') for (let i = 0; i < values.length; i += 4) q.fromArray(values, i).normalize().premultiply(turns[bone]).toArray(values, i);
    else continue;
    track.values = values;
  }
  // Both feet where Idle01 has them, flat, all through the clip.
  const now = film(bones, copy), times = Float32Array.from(copy.tracks.find((track) => track.name === 'Hips.quaternion')!.times);
  const plants = SIDES.map((side) => {
    let foot = stands(0), low = Infinity;
    for (let i = 0; i < STEPS; i++) {
      const at = stands(idle.duration * i / STEPS), y = at.place(side + 'Foot').dot(up) + at.place(side + 'Toes').dot(up);
      if (y < low) { low = y; foot = at; }
    }
    return foot;
  });
  // On feet that stand closer than its own did a gesture sways less far to the sides, or the weight would go out past the foot.
  if (how === 'feet') {
    const stood = SIDES.map((side) => moves(0).place(side + 'Foot').projectOnPlane(up)), line = plants[0].place('LeftFoot').sub(plants[1].place('RightFoot')).projectOnPlane(up);
    const less = Math.min(1, line.length() / stood[0].distanceTo(stood[1])) - 1, track = copy.tracks.find((it) => it.name === 'Hips.position');
    const middle = plants[0].place('LeftFoot').add(plants[1].place('RightFoot')).multiplyScalar(.5);
    line.normalize();
    if (track && less < 0) for (let i = 0; i < track.values.length; i += 3) { p.fromArray(track.values, i); p.addScaledVector(line, p.clone().sub(middle).dot(line) * less).toArray(track.values, i); }
  }
  // A gesture's hips come down as far as the longest reach of a leg needs, or its knee would snap straight there.
  let drop = 0;
  if (how === 'feet') {
    for (const [k, side] of SIDES.entries()) for (const t of times) {
      const at = now(t), [hip, knee, ankle] = ['UpperLeg', 'LowerLeg', 'Foot'].map((part) => at.place(side + part)), a = hip.distanceTo(knee), b = knee.distanceTo(ankle);
      const long = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(SOFT)), way = plants[k].place(side + 'Foot').sub(hip), down = -way.dot(up), flat = Math.sqrt(Math.max(0, way.lengthSq() - down * down));
      drop = Math.max(drop, down - Math.sqrt(Math.max(0, long * long - flat * flat)));
    }
    const track = copy.tracks.find((it) => it.name === 'Hips.position');
    if (track) for (let i = 0; i < track.values.length; i += 3) p.fromArray(track.values, i).addScaledVector(up, -drop).toArray(track.values, i);
  }
  for (const [s, side] of SIDES.entries()) {
    const names = ['UpperLeg', 'LowerLeg', 'Foot'].map((part) => side + part), out = names.map(() => new Float32Array(times.length * 4));
    const foot = plants[s], goal = foot.place(side + 'Foot'), sole = foot.turn(side + 'Foot'), toes = foot.own(side + 'Toes');
    // A gesture's knee points as far from its toes as it did on average: these feet point elsewhere than its own did.
    const ahead = (at: ReturnType<typeof stands>) => at.place(side + 'Toes').sub(at.place(names[2])).projectOnPlane(up).normalize();
    const bows = new THREE.Vector3(), front = ahead(moves(0)), over = ahead(foot);
    if (how === 'feet') for (let i = 0; i < STEPS; i++) bows.add(bow(...at3(moves(clip.duration * i / STEPS), names)));
    const aim = over.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(front, bows.projectOnPlane(up).normalize()));
    for (const [i, t] of times.entries()) {
      const at = now(t), upper = at.turn(names[0]), lower = at.turn(names[1]);
      bendTo(at.place(names[0]), at.place(names[1]), at.place(names[2]), goal, upper, lower);
      if (how === 'feet') {
        const hip = at.place(names[0]), line = goal.clone().sub(hip).normalize(), knee = bones[names[1]].position.clone().applyQuaternion(upper).add(hip), from = bow(hip, knee, goal).normalize(), to = aim.clone().projectOnPlane(line).normalize();
        const turn = new THREE.Quaternion().setFromAxisAngle(line, Math.atan2(from.clone().cross(to).dot(line), from.dot(to)));
        upper.premultiply(turn); lower.premultiply(turn);
      }
      [at.turn('Hips'), upper, lower, sole].forEach((turn, k, all) => { if (k) all[k - 1].clone().invert().multiply(turn).toArray(out[k - 1], i * 4); });
    }
    copy.tracks = copy.tracks.filter((track) => ![...names, side + 'Toes'].some((name) => track.name === name + '.quaternion'));
    names.forEach((name, k) => copy.tracks.push(new THREE.QuaternionKeyframeTrack(name + '.quaternion', times as unknown as number[], out[k] as unknown as number[])));
    copy.tracks.push(new THREE.QuaternionKeyframeTrack(side + 'Toes.quaternion', [0], toes.toArray()));
  }
  made.set(clip, copy);
  return copy;
}

/** Which way a knee goes from the straight line between hip and ankle, and how far. */
const bow = (hip: THREE.Vector3, knee: THREE.Vector3, ankle: THREE.Vector3) => knee.clone().sub(hip).projectOnPlane(ankle.clone().sub(hip).normalize());
const at3 = (at: { place(name: string): THREE.Vector3 }, names: string[]) => names.map((name) => at.place(name)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];

/** A clip read without a mixer, in the axes of the hips' parent. */
export function film(bones: Record<string, THREE.Object3D>, clip: THREE.AnimationClip) {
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
  const all = Array.from({ length: STEPS }, (_, i) => at(seconds * i / STEPS)), hips = new THREE.Vector3(), trunk = new THREE.Vector3(), feet = new THREE.Vector3();
  for (const one of all) { hips.addScaledVector(one.place('Hips'), 1 / STEPS); trunk.add(one.place('UpperChest')).sub(one.place('Hips')); for (const side of SIDES) feet.addScaledVector(one.place(side + 'Foot'), .5 / STEPS); }
  trunk.normalize();
  const mean = (list: Quat[]) => {
    const sum = new THREE.Vector4();
    for (const { x, y, z, w } of list) { const v = new THREE.Vector4(x, y, z, w); sum.addScaledVector(v, sum.dot(v) < 0 ? -1 : 1); }
    return new THREE.Quaternion(sum.x, sum.y, sum.z, sum.w).normalize();
  };
  return { hips, trunk, feet, local: (name: string) => mean(all.map((one) => one.own(name))), world: (name: string) => mean(all.map((one) => one.turn(name))) };
}
