// M-068: head, eyes and feet over Sebi's clips. The clips, their blending and his pose from the server stay exactly
// as they are; this runs after them, each frame, and only turns a few bones:
//   look: the eyes, then the head, neck and a little chest follow a point (a player's head);
//   feet: a standing foot stays where it stands, both feet stand on the floor or on a step of the stairs.
// Works from bone names and from what the clips do, so any clip set on this skeleton can run under it.
import * as THREE from 'three';

/** The switch, per page. Off: today's picture, at no cost. */
export const SEBI_LAYER = { look: true, feet: true };

export interface LayerInput {
  /** Ground speed, m/s (the one the gaits use). */
  speed: number;
  /** World point he looks at (a head), or none: he looks ahead. */
  target?: THREE.Vector3;
  /** How strongly the head follows, 0-1 (less while he gestures in a line). */
  attention: number;
  /** False: on the ceiling, held by physics, in a scene that poses him. The layer eases out. */
  look: boolean;
  feet: boolean;
  /** M-131: his feet are looked at from the floor: his Walk leaves both up to 5 cm in the air at every step, and here he comes down by it. */
  close?: boolean;
  /** He was put somewhere else this frame: nothing carries over. */
  jumped?: boolean;
}

/** Furthest a standing foot may be held away from where the clip has it (m): past it, it slides as before. */
const HOLD = .12;
/** Deepest the body sinks so that both feet reach (m). */
const SINK = .14;
/** Furthest his face goes from his front, the clip's own turn of the head with it (rad). */
const SHOULDER = 1.2;
/** How fast the floor under a foot and under the body changes, 1/s. */
const FLOOR = { up: 26, down: 10 }, BODY = 12;
/** A leg is stretched softly from this much of its length on: near its full length a centimetre more is a snap of the knee. */
const SOFT = .9;
/** A turn of more than this in one frame is a new direction, not a step round (rad). */
const SNAP = .12;
/** Past this angle from his front he does not try to look (rad). */
const BEHIND = 1.95;
const LOOK = [['UpperChest', .16], ['Neck', .3], ['Head', .46]] as const;
const LOOK_SUM = LOOK.reduce((sum, [, share]) => sum + share, 0);
const UP = new THREE.Vector3(0, 1, 0);
const { clamp } = THREE.MathUtils;
const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Critically damped: the head starts and stops softly. */
class Spring {
  x = 0;
  v = 0;
  set(to: number) { this.x = to; this.v = 0; }
  step(to: number, rate: number, dt: number) {
    // The exact step, steady for a frame of any length.
    const off = this.x - to, k = Math.exp(-rate * dt), push = (this.v + rate * off) * dt;
    this.v = (this.v - rate * push) * k;
    return this.x = to + (off + push) * k;
  }
}

interface Foot {
  hip: THREE.Bone; knee: THREE.Bone; ankle: THREE.Bone; toe: THREE.Bone;
  /** The toe bone's height above the floor when he stands (m). */
  sole: number;
  /** Where he touches the floor, in the ankle's and the toes' own axes: the back of the heel, the ball and the tip. */
  touch: (readonly [THREE.Bone, THREE.Vector3])[];
  held: boolean;
  lock: THREE.Vector3;
  off: THREE.Vector3;
  /** Height of the floor under it, eased (world). */
  floor: Spring;
  goal: THREE.Vector3;
}

export type SebiLayer = ReturnType<typeof createSebiLayer>;

/** `model`: the glTF scene (its own +z is his front), inside the world's group for him. `ground`: height of the floor
 *  at a point (world, steps and all). Call it while he stands in the idle pose at height 0. */
export function createSebiLayer(model: THREE.Object3D, bones: Record<string, THREE.Bone>, ground: (x: number, z: number) => number) {
  const home = model.position.y;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const u = new THREE.Vector3(), w = new THREE.Vector3(), axis = new THREE.Vector3(), side = new THREE.Vector3();
  const q = new THREE.Quaternion(), r = new THREE.Quaternion(), hold = new THREE.Quaternion();

  model.updateWorldMatrix(true, true);
  const feet: Foot[] = [];
  for (const s of ['Left', 'Right']) {
    const hip = bones[s + 'UpperLeg'], knee = bones[s + 'LowerLeg'], ankle = bones[s + 'Foot'], toe = bones[s + 'Toes'];
    if (hip && knee && ankle && toe) {
      feet.push({ hip, knee, ankle, toe, sole: toe.getWorldPosition(p).y, held: false, lock: new THREE.Vector3(),
        off: new THREE.Vector3(), floor: new Spring(), goal: new THREE.Vector3(),
        touch: ([[ankle, -.06], [toe, 0], [toe, .06]] as const).map(([bone, front]) => {
          bone.getWorldPosition(p).addScaledVector(u.setFromMatrixColumn(model.matrixWorld, 2).setY(0).normalize(), front).setY(0);
          return [bone, bone.worldToLocal(p.clone())] as const;
        }) });
    }
  }
  /** His front as the head bone has it. */
  const face = new THREE.Vector3(model.matrixWorld.elements[8], 0, model.matrixWorld.elements[10]).normalize();
  if (bones.Head) face.applyQuaternion(bones.Head.getWorldQuaternion(q).invert());
  const eyes = [bones.LeftEye, bones.RightEye].filter(Boolean);
  const spine = LOOK.filter(([name]) => bones[name]);
  /** Bones only this layer turns (rig.ts keeps the chest, neck and head itself), as the clips left them. */
  const rest = [...feet.flatMap((f) => [f.hip, f.knee, f.ankle]), ...eyes].map((bone) => [bone, bone.quaternion.clone()] as const);

  const headYaw = new Spring(), headPitch = new Spring();
  const body = new Spring();
  let eyeYaw = 0, eyePitch = 0, facing = 0, sink = 0, drop = 0, lookW = 0, feetW = 0, newFeet = true;

  /** Turns a bone about a world axis, and brings its children along. */
  function turn(bone: THREE.Object3D, by: THREE.Quaternion) {
    bone.parent!.getWorldQuaternion(q);
    r.copy(q).invert().multiply(by).multiply(q);
    bone.quaternion.premultiply(r);
    bone.updateWorldMatrix(false, true);
  }
  const by = new THREE.Quaternion();
  const turnAbout = (bone: THREE.Object3D, about: THREE.Vector3, angle: number) => turn(bone, by.setFromAxisAngle(about, angle));
  const nod = new THREE.Quaternion();
  /** Aside, then up or down, in one turn. */
  const aim = (bone: THREE.Object3D, yaw: number, pitch: number) =>
    turn(bone, by.setFromAxisAngle(side, pitch).multiply(nod.setFromAxisAngle(UP, yaw)));

  /** Two-bone reach: the knee keeps bending in its own plane, the foot keeps its angle to the floor. */
  function reach(foot: Foot) {
    foot.ankle.getWorldQuaternion(hold);
    foot.hip.getWorldPosition(a); foot.knee.getWorldPosition(b); foot.ankle.getWorldPosition(c);
    const thigh = a.distanceTo(b), shin = b.distanceTo(c);
    // As straight as the clip has it, or softly towards straight.
    const leg = thigh + shin, from = leg * SOFT, to = a.distanceTo(foot.goal), soft = to < from ? to : from + (leg * .9985 - from) * (1 - Math.exp((from - to) / (leg * .9985 - from)));
    const far = clamp(Math.max(soft, Math.min(to, a.distanceTo(c))), Math.abs(thigh - shin) + .01, leg * .9985);
    u.subVectors(b, a); w.subVectors(c, a);
    axis.crossVectors(u, w);
    if (axis.lengthSq() < 1e-8) axis.copy(side); else axis.normalize();
    const hipNow = u.angleTo(w), hipNext = Math.acos(clamp((thigh * thigh + far * far - shin * shin) / (2 * thigh * far), -1, 1));
    u.subVectors(a, b); w.subVectors(c, b);
    const kneeNow = u.angleTo(w), kneeNext = Math.acos(clamp((thigh * thigh + shin * shin - far * far) / (2 * thigh * shin), -1, 1));
    turnAbout(foot.hip, axis, hipNow - hipNext);
    turnAbout(foot.knee, axis, kneeNow - kneeNext);
    foot.ankle.getWorldPosition(c);
    turn(foot.hip, by.setFromUnitVectors(u.subVectors(c, a).normalize(), w.subVectors(foot.goal, a).normalize()));
    foot.ankle.parent!.getWorldQuaternion(q);
    foot.ankle.quaternion.copy(q.invert().multiply(hold));
    foot.ankle.updateWorldMatrix(false, true);
  }

  function stand(dt: number, speed: number, base: number) {
    const moving = speed > .25;
    const ahead = speed * .18, dx = Math.sin(facing) * ahead, dz = Math.cos(facing) * ahead;
    let low = Infinity, high = -Infinity;
    for (const foot of feet) {
      foot.toe.getWorldPosition(p);
      const lift = p.y - base - foot.sole;
      if (moving && lift < (foot.held ? .035 : .02)) {
        if (!foot.held) { foot.held = true; foot.lock.copy(p).add(foot.off); }
        foot.off.subVectors(foot.lock, p).setY(0);
        if (foot.off.length() > HOLD) { foot.off.setLength(HOLD); foot.lock.copy(p).add(foot.off); }
      } else {
        foot.held = false;
        foot.off.multiplyScalar(Math.exp(-9 * dt));
      }
      const x = p.x + foot.off.x, z = p.z + foot.off.z;
      let under = ground(x, z);
      // A foot in the air already clears the step it goes to.
      if (moving && !foot.held) under = Math.max(under, ground(x + dx, z + dz));
      if (newFeet) foot.floor.set(under); else foot.floor.step(under, under > foot.floor.x ? FLOOR.up : FLOOR.down, dt);
      low = Math.min(low, foot.floor.x);
      high = Math.max(high, foot.floor.x);
    }
    const want = low * .65 + high * .35;
    if (newFeet) body.set(want); else body.step(want, BODY, dt);
    // Where each ankle goes: the clip's place, moved to the held spot and to its own floor.
    let short = 0;
    for (const foot of feet) {
      foot.ankle.getWorldPosition(foot.goal);
      foot.goal.x += foot.off.x * feetW;
      foot.goal.z += foot.off.z * feetW;
      foot.goal.y += (foot.floor.x - base) * feetW;
      const leg = foot.hip.getWorldPosition(a).distanceTo(foot.knee.getWorldPosition(b)) + b.distanceTo(foot.ankle.getWorldPosition(c));
      // As straight as the clip has the leg is straight enough.
      const own = a.distanceTo(c);
      a.y += (body.x - base) * feetW;
      short = Math.max(short, a.distanceTo(foot.goal) - Math.max(own, leg * .995));
    }
    sink = ease(sink, clamp(short, 0, SINK), 18, dt);
    model.position.y = home + (body.x - base - sink) * feetW - drop;
    model.updateWorldMatrix(false, true);
    // On a flat floor, standing: the clip's own pose is right already.
    const flat = Math.abs(body.x - base) + sink < .001;
    for (const foot of feet) if (!flat || foot.off.lengthSq() > 1e-6 || Math.abs(foot.floor.x - base) > .001) reach(foot);
    newFeet = false;
  }

  function gaze(dt: number, target: THREE.Vector3 | undefined, attention: number) {
    u.copy(face).applyQuaternion(bones.Head.getWorldQuaternion(q));
    const own = wrap(Math.atan2(u.x, u.z) - facing);
    const right = Math.min(0, -SHOULDER - own) / LOOK_SUM, left = Math.max(0, SHOULDER - own) / LOOK_SUM;
    let yaw = 0, pitch = 0;
    if (target) {
      bones.Head.getWorldPosition(p);
      u.subVectors(target, p);
      const to = wrap(Math.atan2(u.x, u.z) - facing);
      if (Math.abs(to) < BEHIND) {
        yaw = clamp(clamp(to, -1.35, 1.35) * attention, right, left);
        pitch = clamp(-Math.atan2(u.y, Math.hypot(u.x, u.z)), -.5, .5) * attention;
      }
    }
    headYaw.x = clamp(headYaw.x, right, left);
    eyeYaw = ease(eyeYaw, yaw, 22, dt);
    eyePitch = ease(eyePitch, pitch, 22, dt);
    headYaw.step(yaw, 7.5, dt);
    headPitch.step(pitch, 7.5, dt);
    for (const [name, share] of spine) aim(bones[name], headYaw.x * share * lookW, headPitch.x * share * lookW);
    // What the head has not reached yet, the eyes do.
    for (const eye of eyes) {
      aim(eye, clamp(eyeYaw - headYaw.x * LOOK_SUM, -.5, .5) * lookW, clamp(eyePitch - headPitch.x * LOOK_SUM, -.3, .3) * lookW);
    }
  }

  return {
    /** Before mixer.update: the bones back as the clips left them (the mixer skips values that did not change). */
    restore() { for (const [bone, pose] of rest) bone.quaternion.copy(pose); },
    /** Right after mixer.update. */
    keep() { for (const [bone, pose] of rest) pose.copy(bone.quaternion); },
    /** Last, once every other pose of the frame is on the bones. */
    update(dt: number, input: LayerInput) {
      const look = SEBI_LAYER.look && input.look && !!bones.Head, onFeet = SEBI_LAYER.feet && input.feet && feet.length === 2;
      // Put somewhere else, or back after a pause: nothing of the old place is carried over.
      if (input.jumped || !feetW) {
        newFeet = true;
        sink = drop = 0;
        // Up to the ceiling or into a scene in the same frame: no easing out there.
        if (!onFeet) feetW = 0;
        for (const foot of feet) { foot.held = false; foot.off.set(0, 0, 0); }
      }
      const newLook = input.jumped || !lookW;
      if (newLook) headYaw.x = headYaw.v = headPitch.x = headPitch.v = eyeYaw = eyePitch = 0;
      if (input.jumped && !look) lookW = 0;
      lookW = clamp(lookW + (look ? dt : -dt) * 4, 0, 1);
      feetW = clamp(feetW + (onFeet ? dt : -dt) * 4, 0, 1);
      model.position.y = home;
      if (!lookW && !feetW) return;
      model.updateWorldMatrix(true, true);
      const m = model.matrixWorld.elements, now = Math.atan2(m[8], m[10]);
      // His body snaps to a new direction (the server's yaw): the head and eyes stay on what they looked at.
      const turned = wrap(now - facing), snapped = newLook ? 0 : turned;
      facing = now;
      side.set(Math.cos(facing), 0, -Math.sin(facing));
      // And his held feet go round with him: a foot left behind would fold the knee.
      if (!newFeet && Math.abs(turned) > SNAP) for (const foot of feet) { foot.held = false; foot.off.applyAxisAngle(UP, turned); }
      const base = m[13] - home;
      if (feetW) {
        const gap = input.close ? Math.min(...feet.flatMap((f) => f.touch.map(([bone, at]) => bone.localToWorld(p.copy(at)).y))) - base : 0;
        drop = ease(drop, clamp(gap, 0, .06) * feetW, 40, dt);
        if (drop > 1e-4) { model.position.y = home - drop; model.updateWorldMatrix(false, true); }
        stand(dt, input.speed, base);
      }
      if (lookW) {
        headYaw.x = clamp(headYaw.x - snapped, -1.2, 1.2);
        eyeYaw = clamp(eyeYaw - snapped, -1.35, 1.35);
        gaze(dt, look ? input.target : undefined, input.attention);
      }
    },
    /** The model goes to a scene that poses it (rig.ts puppet): height and bones as the clips have them. */
    release() {
      model.position.y = home;
      for (const [bone, pose] of rest) bone.quaternion.copy(pose);
      lookW = feetW = 0;
    },
    /** Dev: for the checks. */
    get state() { return { lookW, feetW, sink, held: feet.map((f) => f.held) }; },
  };
}
