// M-117: how the one in the red room's bed (redbed.ts) holds its head: as the film has it, or towards whoever is in there, but never
// further than a neck goes: the back turns a little with it, and the hands stay where they lie. A turn is told against the chest: round the neck, up and down, and the tilt to a shoulder.
import * as THREE from 'three';

const DEG = Math.PI / 180;
/** The most of each against the chest, radians. A tilt beyond this looks broken (Xer, 2026-12-25), wherever the trunk leans. */
export const NECK = { turn: 50 * DEG, up: 30 * DEG, down: 36 * DEG, tilt: 12 * DEG, /** The neck's part of it all; the rest is the head's. */ part: .45 } as const;
/** The back: from which turn of the head on it helps, and how far. */
const BACK = { from: 30 * DEG, most: 14 * DEG } as const;
/** How fast head and back come to where they would be (per second), and how far behind it somebody must have gone (a turn, radians) before it looks over the other shoulder. */
const EASE = 5, OVER = 150 * DEG, /** Never faster than this, radians a second: slow is what frightens. */ FAST = { head: 120 * DEG, back: 60 * DEG } as const;
/** Bent forward it looks at the floor before it, and up again as the back comes up: a head kept on somebody from there lies on its side.
 *  Forward lean of the chest at which it begins to look down, and from which it does; and how far down, against the chest. */
export const BENT = { from: 32 * DEG, whole: 50 * DEG, nod: 8 * DEG } as const;
type Bones = Record<string, THREE.Object3D>;

/** `bones` as the model's file has them, before anything moved. */
export function createLook(bones: Bones) {
  const { UpperChest: chest, Neck: neck, Head: head } = bones, able = !!(chest && neck && head);
  const back = ['Spine', 'Chest', 'UpperChest'].map((name) => bones[name]).filter((it) => it);
  const arms = ['Left', 'Right'].map((side) => ['UpperArm', 'LowerArm', 'Hand'].map((part) => bones[side + part])).filter((arm) => arm.every((it) => it));
  const rest = able ? [chest, neck, head].map((it) => it.getWorldQuaternion(new THREE.Quaternion())) : [];
  const trunk = new THREE.Quaternion(), way = new THREE.Quaternion(), q = new THREE.Quaternion(), p = new THREE.Quaternion(), v = new THREE.Vector3();
  const film = new THREE.Euler(), to = new THREE.Euler();
  /** Where the look is now: the back's turn, the head's, and the shoulder it looks over. */
  let at: { back: number; x: number; y: number; z: number } | undefined, side = 1;
  /** The way round to `v`, the same way as before while it is behind. */
  const round = () => { const a = Math.atan2(v.x, v.z); if (Math.abs(a) < OVER) side = Math.sign(a) || 1; else if (a * side < 0) return a + side * 2 * Math.PI; return a; };
  const within = (x: number, least: number, most: number) => Math.max(least, Math.min(most, x));
  const ease = (from: number, goal: number, dt: number, fast: number) => from + within((goal - from) * (1 - Math.exp(-dt * EASE)), -fast * dt, fast * dt);
  const keep = (e: THREE.Euler) => { e.x = within(e.x, -NECK.up, NECK.down); e.y = within(e.y, -NECK.turn, NECK.turn); e.z = within(e.z, -NECK.tilt, NECK.tilt); return e; };
  /** `bone` turned by `by`, in the world. */
  const spin = (bone: THREE.Object3D, by: THREE.Quaternion) => {
    bone.quaternion.premultiply(bone.parent!.getWorldQuaternion(p).invert().multiply(by).multiply(bone.parent!.getWorldQuaternion(new THREE.Quaternion())));
    bone.updateMatrixWorld(true);
  };
  /** From one way to another, both from `bone`. */
  const swing = (bone: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) => spin(bone, new THREE.Quaternion().setFromUnitVectors(a.normalize(), b.normalize()));
  const place = (it: THREE.Object3D) => it.getWorldPosition(new THREE.Vector3());
  /** The back turns towards `goal` round itself, no further than both arms reach; each hand stays where it is, the elbow gives. Returns how far. */
  function twist(goal: number, from: number | undefined, dt: number) {
    let angle = goal;
    const held = arms.map(([, , hand]) => ({ at: place(hand), as: hand.getWorldQuaternion(new THREE.Quaternion()) }));
    const by = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(trunk), film = back.map((bone) => bone.quaternion.clone());
    const long = arms.map(([upper, lower, hand]) => place(upper).distanceTo(place(lower)) + place(lower).distanceTo(place(hand)) - 1e-3);
    const reaches = (share: number) => {
      by.setFromAxisAngle(up, angle * share / back.length);
      back.forEach((bone, i) => bone.quaternion.copy(film[i]));
      back[0].updateMatrixWorld(true);
      for (const bone of back) spin(bone, by);
      return arms.every(([upper], i) => place(upper).distanceTo(held[i].at) <= long[i]);
    };
    let most = 1;
    if (goal && !reaches(1)) {
      most = 0;
      for (let step = .5; step > .006; step /= 2) if (reaches(most + step)) most += step;
    }
    angle = from === undefined ? goal * most : ease(from, goal * most, dt, FAST.back);
    reaches(1);
    arms.forEach(([upper, lower, hand], i) => {
      const { at, as } = held[i], shoulder = place(upper), elbow = place(lower), a = elbow.distanceTo(shoulder), b = place(hand).distanceTo(elbow);
      const line = at.clone().sub(shoulder), far = within(line.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3), along = (a * a + far * far - b * b) / (2 * far);
      line.normalize();
      // The elbow goes on pointing where it did.
      const out = elbow.clone().sub(shoulder).addScaledVector(line, -elbow.clone().sub(shoulder).dot(line)).normalize();
      const tip = shoulder.clone().addScaledVector(line, along).addScaledVector(out, Math.sqrt(Math.max(0, a * a - along * along)));
      swing(upper, elbow.sub(shoulder), tip.sub(shoulder));
      const bend = place(lower);
      swing(lower, place(hand).sub(bend), at.clone().sub(bend));
      hand.quaternion.copy(hand.parent!.getWorldQuaternion(p).invert().multiply(as));
      hand.updateMatrixWorld(true);
    });
    return angle;
  }
  /** How it moved against its rest, in the body's own axes: z its front, y up. */
  const moved = (bone: THREE.Object3D, n: number, out: THREE.Quaternion) => bone.getWorldQuaternion(out).multiply(p.copy(rest[n]).invert());

  return {
    /** After the film's picture is on the bones: `share` of the look at `gaze` (the way there, any length), the rest the film's. `dt`: seconds since the last. */
    turn(gaze: THREE.Vector3, share: number, dt: number) {
      if (!able) return;
      moved(chest, 0, trunk);
      film.setFromQuaternion(q.copy(trunk).invert().multiply(moved(head, 2, way)), 'YXZ');
      keep(film);
      if (share && gaze.lengthSq() > 1e-6) {
        // The back first, with what the head alone would have too much of.
        const lean = Math.asin(within(-v.set(0, 0, 1).applyQuaternion(trunk).y, -1, 1));
        v.copy(gaze).normalize().applyQuaternion(q.copy(trunk).invert());
        const wide = round(), angle = Math.sign(wide) * within((Math.abs(wide) - BACK.from) * .6, 0, BACK.most) * share * (1 - THREE.MathUtils.smoothstep(lean, BENT.from, BENT.whole));
        const turned = back.length && (angle || Math.abs(at?.back ?? 0) > 1e-4) ? twist(angle, at?.back, dt) : 0;
        if (turned) moved(chest, 0, trunk);
        v.copy(gaze).normalize().applyQuaternion(q.copy(trunk).invert());
        to.set(-Math.asin(within(v.y, -1, 1)), round(), 0, 'YXZ');
        // The eyes level, as far as the tilt goes.
        const upright = v.set(0, 1, 0).applyQuaternion(q.copy(trunk).invert()).applyQuaternion(q.setFromEuler(to).invert());
        to.z = Math.atan2(-upright.x, Math.max(.2, upright.y));
        keep(to);
        const bent = THREE.MathUtils.smoothstep(lean, BENT.from, BENT.whole);
        to.set(to.x + (BENT.nod - to.x) * bent, to.y * (1 - bent), to.z * (1 - bent), 'YXZ');
        at = at ? { back: turned, x: ease(at.x, to.x, dt, FAST.head), y: ease(at.y, to.y, dt, FAST.head), z: ease(at.z, to.z, dt, FAST.head) } : { back: turned, x: to.x, y: to.y, z: to.z };
        to.set(at.x, at.y, at.z, 'YXZ');
        film.set(film.x + (to.x - film.x) * share, film.y + (to.y - film.y) * share, film.z + (to.z - film.z) * share, 'YXZ');
      }
      way.setFromEuler(film);
      for (const [bone, n, part] of [[neck, 1, NECK.part], [head, 2, 1]] as const) {
        q.identity().slerp(way, part).premultiply(trunk).multiply(rest[n]);
        bone.quaternion.copy(bone.parent!.getWorldQuaternion(p).invert().multiply(q));
        bone.updateMatrixWorld(true);
      }
    },
    /** The head against the chest now. */
    held(out = new THREE.Euler()) { return able ? out.setFromQuaternion(moved(chest, 0, trunk).invert().multiply(moved(head, 2, way)), 'YXZ') : out; },
  };
}

/** How far each joint of a finger closes when the hand hangs with nothing to do, degrees, from the hand out; the little finger more than
 *  the index; and how much of their spread is left. */
const CURL = { joints: [12, 20, 12], more: { Index: .85, Middle: .95, Ring: 1.05, Little: 1.15, Thumb: .4 }, spread: .4 } as const;
/** The film has no fingers: they stay as the model's file has them, nearly straight and spread, its palms down. `bones` as for createLook(). */
export function createFingers(bones: Bones) {
  const joints: { bone: THREE.Object3D; from: THREE.Quaternion; to: THREE.Quaternion }[] = [], down = new THREE.Vector3(0, -1, 0);
  const place = (it: THREE.Object3D) => it.getWorldPosition(new THREE.Vector3());
  for (const side of ['Left', 'Right']) {
    const middle = bones[`${side}MiddleProximal`], after = bones[`${side}MiddleIntermediate`];
    if (!middle || !after) continue;
    const ahead = place(after).sub(place(middle)).setY(0).normalize();
    for (const [finger, more] of Object.entries(CURL.more)) {
      const chain = ['Proximal', 'Intermediate', 'Distal'].map((part) => bones[side + finger + part]);
      if (!chain.every((it) => it)) continue;
      const way = place(chain[1]).sub(place(chain[0])).setY(0).normalize(), axis = way.clone().cross(down).normalize();
      chain.forEach((bone, i) => {
        const inside = bone.getWorldQuaternion(new THREE.Quaternion()).invert(), from = bone.quaternion.clone();
        const to = from.clone();
        // Beside each other first, round the way down; the thumb stays where it is.
        if (!i && finger !== 'Thumb') to.multiply(new THREE.Quaternion().setFromAxisAngle(down.clone().applyQuaternion(inside), Math.atan2(way.clone().cross(ahead).dot(down), way.dot(ahead)) * (1 - CURL.spread)));
        to.multiply(new THREE.Quaternion().setFromAxisAngle(axis.clone().applyQuaternion(inside), CURL.joints[i] * more * DEG));
        joints.push({ bone, from, to });
      });
    }
  }
  /** `much`: 0 as the file has them, 1 at rest. */
  return (much: number) => { for (const { bone, from, to } of joints) bone.quaternion.slerpQuaternions(from, to, much); };
}
