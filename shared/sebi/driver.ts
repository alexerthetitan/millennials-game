// M-070: what Sebi's clothes and forearms do by themselves, ported from the model's own driver.js (same numbers): the twist
// bones follow the arms, the thighs and the hands, and the pose sets the shapes of the shirt, the shorts, the elbows and
// the knees (sh_ el_ hip_ knee_ sp_ up_). Without it the shirt and the elbows fold badly. createDriver(model) while he is
// in the rest pose; the function it returns every frame, after everything that turns a bone.
import * as THREE from 'three';

type V3 = readonly [number, number, number];
const DEG = 180 / Math.PI;
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));
const unit = ([x, y, z]: V3): V3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };

/** The directions of a thigh and of an upper arm (left side) that have a shape: hip_L0.., sh_L0... */
const HIP: V3[] = ([[.05, -.75, -.75], [.05, -1, 0], [.1, -.75, .5], [.05, .5, -.87], [.45, -.25, -.85]] as V3[]).map(unit);
const ARM: V3[] = ([[.35, 0, -1], [.35, -.6, -.75], [.35, .6, -.75], [.6, -.8, -.05], [.75, -.1, -.65], [.6, -.05, .85], [.4, -.7, .6]] as V3[]).map(unit);
/** Degrees of bend at which each shape of a knee and an elbow is whole. */
const KNEE = [35, 70, 105], ELBOW = [40, 80, 120];
const SIDES = [['Left', 'L', 1], ['Right', 'R', -1]] as const;
/** The shapes this file sets; the others are the face's. */
export const CLOTH = /^(knee|hip|sh|el|sp|up)_/;

function inverse(rows: number[][]) {
  const n = rows.length, a = rows.map((row, i) => [...row, ...row.map((_, j) => Number(i === j))]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    const k = a[i][i];
    for (let c = 0; c < 2 * n; c++) a[i][c] /= k;
    for (let r = 0; r < n; r++) if (r !== i && a[r][i]) {
      const f = a[r][i];
      for (let c = 0; c < 2 * n; c++) a[r][c] -= f * a[i][c];
    }
  }
  return a.map((row) => row.slice(n));
}
/** How much of each shape a direction is worth: all of it at the shape's own, none at rest, smooth between. */
function around(rest: V3, shapes: V3[], width: number) {
  const points = [rest, ...shapes];
  const near = (a: V3, b: V3) => Math.exp(-((Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / width) ** 2));
  const weights = inverse(points.map((a) => points.map((b) => near(a, b)))).slice(1);
  return (at: V3) => {
    const k = points.map((p) => near(p, at));
    return weights.map((row) => clamp(row.reduce((sum, w, i) => sum + w * k[i], 0), -.25, 1.15));
  };
}
/** Shape `i` of a joint bent by `x` degrees: up to its own angle and down to the next one's; the last one stays. */
function step(x: number, at: number[], i: number) {
  const from = i ? at[i - 1] : 0, to: number | undefined = at[i + 1];
  return x <= from ? 0 : x <= at[i] ? (x - from) / (at[i] - from) : to === undefined ? 1 : Math.max(0, 1 - (x - at[i]) / (to - at[i]));
}

export type SebiDriver = () => void;

/** Does nothing on a model without these bones. */
export function createDriver(model: THREE.Object3D): SebiDriver {
  const bones: Record<string, THREE.Object3D> = {}, rest: Record<string, THREE.Quaternion> = {}, stands: Record<string, THREE.Quaternion> = {};
  const shapes = new Map<string, [number[], number][]>();
  model.updateWorldMatrix(true, true);
  // His own axes: the world's when he faces +z, whichever way he stands.
  const own = model.getWorldQuaternion(new THREE.Quaternion()).invert();
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) {
      bones[o.name] = o;
      rest[o.name] = o.quaternion.clone();
      stands[o.name] = o.getWorldQuaternion(new THREE.Quaternion()).premultiply(own);
    }
    const mesh = o as THREE.Mesh;
    for (const [name, i] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      if (!CLOTH.test(name)) continue;
      if (!shapes.has(name)) shapes.set(name, []);
      shapes.get(name)!.push([mesh.morphTargetInfluences!, i]);
    }
  });
  if (!bones.LeftUpperArmTwist || !bones.RightUpperLegTwist || !bones.UpperChest) return () => {};

  const v = new THREE.Vector3(), d = new THREE.Quaternion(), t = new THREE.Quaternion(), chest = new THREE.Quaternion();
  const set = (name: string, value: number) => {
    for (const [influences, i] of shapes.get(name) ?? []) influences[i] = Math.abs(value) < .004 ? 0 : value;
  };
  /** A direction as Blender has it (the shapes were made there): x his left, y his back, z up. */
  const blender = (a: THREE.Vector3, side = 1): V3 => [a.x * side, -a.z, a.y];
  const along = (name: string) => blender(v.set(0, 1, 0).applyQuaternion(stands[name]));
  const limb = (name: string, side: number) =>
    blender(v.set(0, 1, 0).applyQuaternion(bones[name].quaternion).applyQuaternion(stands[bones[name].parent!.name]), side);
  const bend = (name: string) => Math.acos(clamp(v.set(0, 1, 0).applyQuaternion(bones[name].quaternion).y, -1, 1)) * DEG;
  const hips = around(along('LeftUpperLeg'), HIP, .8), arms = around(along('LeftUpperArm'), ARM, .75);

  const forearms = SIDES.map(([side]) => ({ hand: bones[side + 'Hand'], half: bones[side + 'LowerArmTwist'], whole: bones[side + 'LowerArmTwist2'],
    axis: bones[side + 'Hand'].position.clone().normalize(), last: 0 }));
  /** The hand's roll about the forearm: half of it in the middle, all of it at the wrist. */
  function roll(arm: typeof forearms[number]) {
    const { hand, half, whole, axis } = arm;
    d.copy(rest[hand.name]).invert().premultiply(hand.quaternion);
    let angle = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
    // On round the same side as in the last frame, unless that has wound up.
    while (angle - arm.last > Math.PI) angle -= 2 * Math.PI;
    while (angle - arm.last < -Math.PI) angle += 2 * Math.PI;
    if (Math.abs(angle) > 3.6) angle -= 2 * Math.PI * Math.sign(angle);
    arm.last = angle;
    half.quaternion.setFromAxisAngle(axis, angle / 2).multiply(rest[half.name]);
    whole.quaternion.setFromAxisAngle(axis, angle).multiply(rest[whole.name]);
  }
  /** The upper arm or the thigh without its turn about itself. */
  function swing(name: string) {
    const from = bones[name], to = bones[name + 'Twist'];
    d.copy(rest[to.name]).invert().multiply(from.quaternion);
    t.set(0, d.y, 0, d.w);
    if (t.lengthSq() < 1e-8) t.identity(); else t.normalize();
    to.quaternion.copy(from.quaternion).multiply(t.invert());
    to.position.copy(from.position);
  }

  const between: THREE.Object3D[] = [];
  for (let bone: THREE.Object3D = bones.UpperChest; bone !== bones.Hips; bone = bone.parent!) between.unshift(bone);
  const chestBack = stands.UpperChest.clone().invert(), LEAN = 1 / Math.sin(25 / DEG);

  return () => {
    forearms.forEach(roll);
    for (const [side, l, sign] of SIDES) {
      swing(side + 'UpperArm');
      swing(side + 'UpperLeg');
      const knee = bend(side + 'LowerLeg'), elbow = bend(side + 'LowerArm');
      KNEE.forEach((_, i) => set(`knee_${l}${i}`, step(knee, KNEE, i)));
      ELBOW.forEach((_, i) => set(`el_${l}${i}`, step(elbow, ELBOW, i)));
      hips(limb(side + 'UpperLeg', sign)).forEach((x, i) => set(`hip_${l}${i}`, x));
      // The cloth of a lifted arm (with its collar bone); the arm's other shapes go as it comes.
      const shoulder = bones[side + 'Shoulder'];
      v.set(0, 1, 0).applyQuaternion(bones[side + 'UpperArm'].quaternion).applyQuaternion(shoulder.quaternion).applyQuaternion(stands[shoulder.parent!.name]);
      const high = clamp((Math.asin(clamp(v.y, -1, 1)) * DEG + 38) / 40, 0, 1), up = shapes.has('up_' + l) ? high * high * (3 - 2 * high) : 0;
      set('up_' + l, up);
      arms(limb(side + 'UpperArm', sign)).forEach((x, i) => set(`sh_${l}${i}`, x * (1 - up)));
    }
    // The chest against the hips.
    chest.copy(stands.Hips);
    for (const bone of between) chest.multiply(bone.quaternion);
    chest.multiply(chestBack);
    const [x, y, z] = blender(v.set(chest.x, chest.y, chest.z).multiplyScalar(2 * chest.w * LEAN)), part = (a: number) => clamp(a, 0, 1.2);
    set('sp_f', part(x)); set('sp_b', part(-x));
    set('sp_l', part(y)); set('sp_r', part(-y));
    set('sp_tl', part(z)); set('sp_tr', part(-z));
  };
}
