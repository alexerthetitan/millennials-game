// M-106: her hand on their throat, their hands on her wrist, and the throw: both bodies posed on top of their clips, every frame from the
// moment (attack.ts), as in the card's act.js. Directions are hers: `f` the way she faces, `r` her right, `u` up.
import * as THREE from 'three';
import { clamp, downAt, FILM, flownAt, heldAt, jawAt, eyesAt, mix, noise, ss, type Moment } from './attack.ts';
import { MOTION } from './motion.ts';

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0);
type Vec = THREE.Vector3;
export type Bones = Record<string, THREE.Object3D>;

/** A direction of the film, `at` 0 to 1 of the way through its list. */
function along(list: readonly number[], at: number, to = new V()): Vec {
  const n = list.length / 3, i = clamp(0, n - 1, at * (n - 1)), a = Math.floor(i), b = Math.min(n - 1, a + 1), k = i - a;
  return to.set(mix(list[a * 3], list[b * 3], k), mix(list[a * 3 + 1], list[b * 3 + 1], k), mix(list[a * 3 + 2], list[b * 3 + 2], k));
}
/** The film of the hold at this moment, 0 to 1. */
const holdPart = (t: number) => clamp(0, 1, (t - FILM.grab) / (FILM.held - FILM.grab));
/** How far their knees have given, metres. */
export function sinkAt(t: number) {
  const { sink } = MOTION.them, i = holdPart(t) * (sink.length - 1), a = Math.floor(i);
  return mix(sink[a], sink[Math.min(sink.length - 1, a + 1)], i - a) * ss(FILM.grab, FILM.grab + .3, t);
}

const wq = (o: THREE.Object3D) => o.getWorldQuaternion(new Q());
const wp = (o: THREE.Object3D) => { o.updateWorldMatrix(true, false); return new V().setFromMatrixPosition(o.matrixWorld); };
function setW(o: THREE.Object3D, q: THREE.Quaternion) { o.quaternion.copy(wq(o.parent!).invert().multiply(q)); o.updateMatrixWorld(true); }
const turnW = (o: THREE.Object3D | undefined, q: THREE.Quaternion) => { if (o) setW(o, q.clone().multiply(wq(o))); };
const turn = (axis: Vec, angle: number) => new Q().setFromAxisAngle(axis, angle);
function aim(o: THREE.Object3D, tip: THREE.Object3D, to: Vec) { const a = wp(o); turnW(o, new Q().setFromUnitVectors(wp(tip).sub(a).normalize(), to.clone().sub(a).normalize())); }
/** The middle joint of two bones that reach `to`, bent towards `pole`. */
function bent(from: Vec, to: Vec, l1: number, l2: number, pole: Vec) {
  const d = to.clone().sub(from), far = Math.min(d.length(), (l1 + l2) * .997);
  d.normalize();
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), c = (l1 * l1 + far * far - l2 * l2) / (2 * l1 * far);
  return { joint: from.clone().addScaledVector(d, l1 * c).addScaledVector(p, l1 * Math.sqrt(Math.max(0, 1 - c * c))), end: from.clone().addScaledVector(d, far) };
}
const basis = (f: Vec, n: Vec) => { const z = n.clone().addScaledVector(f, -n.dot(f)).normalize(); return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, new V().crossVectors(z, f).normalize(), z)); };
type Side = 'Left' | 'Right';
/** The hand to a point, the elbow towards `pole`; `fingers`, `palm`: where they point. The forearm takes its share of the roll. */
function reach(B: Bones, side: Side, to: Vec, pole: Vec, fingers?: Vec, palm?: Vec) {
  const upper = B[side + 'UpperArm'], lower = B[side + 'LowerArm'], hand = B[side + 'Hand'], a = wp(upper), elbow = wp(lower);
  const { joint, end } = bent(a, to, a.distanceTo(elbow), elbow.distanceTo(wp(hand)), pole);
  aim(upper, lower, joint);
  aim(lower, hand, end);
  const middle = B[side + 'MiddleProximal'], index = B[side + 'IndexProximal'], little = B[side + 'LittleProximal'];
  if (!fingers || !palm || !middle || !index || !little) return;
  const h = wp(hand), f0 = wp(middle).sub(h).normalize(), n0 = wp(index).sub(wp(little)).cross(f0).multiplyScalar(side === 'Left' ? -1 : 1).normalize();
  const by = basis(fingers.clone().normalize(), palm).multiply(basis(f0, n0).invert()), goal = by.clone().multiply(wq(hand));
  const axis = h.sub(wp(lower)).normalize(), twist = 2 * Math.atan2(by.x * axis.x + by.y * axis.y + by.z * axis.z, by.w), roll = Math.atan2(Math.sin(twist), Math.cos(twist));
  turnW(lower, turn(axis, roll * .5));
  turnW(B[side + 'LowerArmTwist'], turn(axis, roll * .15));
  turnW(B[side + 'LowerArmTwist2'], turn(axis, roll * .35));
  setW(hand, goal);
}
function curl(B: Bones, side: Side, k: number, thumb = k) {
  const hand = B[side + 'Hand'], index = B[side + 'IndexProximal'], little = B[side + 'LittleProximal'], middle = B[side + 'MiddleProximal'];
  if (!index || !little || !middle) return;
  const s = side === 'Left' ? 1 : -1, across = wp(index).sub(wp(little)).normalize(), out = wp(middle).sub(wp(hand)).normalize();
  for (const finger of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) for (const joint of ['Proximal', 'Intermediate', 'Distal'])
    turnW(B[side + finger + joint], finger === 'Thumb' ? turn(out, -s * thumb * .5) : turn(across, s * k * (joint === 'Proximal' ? .55 : .75)));
}
/** Hips to neck as in the film, spread over the back. */
function lean(B: Bones, to: Vec, k: number) {
  for (const [name, share] of [['Spine', .4], ['Chest', .6], ['UpperChest', 1]] as const) if (B[name]) {
    const q = new Q().setFromUnitVectors(wp(B.Neck).sub(wp(B.Hips)).normalize(), to.clone().normalize());
    turnW(B[name], new Q().slerp(q, share * k));
  }
}
function twist(B: Bones, across: Vec, k: number) {
  for (const [name, share] of [['Chest', .5], ['UpperChest', 1]] as const) if (B[name]) {
    const d = wp(B.RightUpperArm).sub(wp(B.LeftUpperArm)).setY(0), c = across.clone().setY(0);
    turnW(B[name], turn(UP, clamp(-.6, .6, Math.atan2(d.clone().cross(c).y, d.dot(c))) * share * k));
  }
}

export interface Side3 { f: Vec; r: Vec }
export interface Her { root: THREE.Object3D; bones: Bones; /** How the head sits in the bind pose. */ head: THREE.Quaternion }
export interface Them { bones: Bones; settle(): void; /** M-178: after everything that turns the back or the head. */ nape?(): unknown }
/** What her face does at this moment. */
export interface Face { jaw: { x: number; y: number }; look: Vec; yaw: number; pitch: number; shut: number }

export function createGrapple() {
  let saved: { bone: THREE.Object3D; q: THREE.Quaternion; p: Vec }[] = [], push = 0, arm = 0, last = 0;
  const keep = (bones: Bones) => Object.values(bones).map((bone) => ({ bone, q: bone.quaternion.clone(), p: bone.position.clone() }));

  function they({ bones: B, settle, nape }: Them, m: Moment, s: number, { f, r }: Side3) {
    const { t } = m, fly = flownAt(t), part = holdPart(t), pf = f.clone().negate(), pr = r.clone().negate(), mine = keep(B);
    const to = (v: Vec, wide = .5) => new V().addScaledVector(pf, v.x).addScaledVector(pr, v.y * wide).addScaledVector(UP, v.z);
    saved.push(...mine);
    const hips = (y: number, x = 0) => { B.Hips.position.copy(B.Hips.parent!.worldToLocal(wp(B.Hips).setY(y).addScaledVector(pf, x))); B.Hips.updateMatrixWorld(true); };
    if (fly <= 0) {
      const a = ss(FILM.grab, FILM.grab + .2, t), sink = sinkAt(t), feet = (['Left', 'Right'] as const).map((side) => [side, wp(B[side + 'Foot']), wq(B[side + 'Foot'])] as const);
      hips(wp(B.Hips).y - sink, -.05 * sink / .3);
      lean(B, to(along(MOTION.them.torso, part)), a * .9);
      turnW(B.Head, new Q().slerp(turn(pr, .42 + .05 * noise(s, 3)), a));
      // The feet stay where they walk.
      for (const [side, at, q] of feet) {
        const upper = B[side + 'UpperLeg'], lower = B[side + 'LowerLeg'], foot = B[side + 'Foot'], h = wp(upper), knee = wp(lower);
        const { joint, end } = bent(h, at, h.distanceTo(knee), knee.distanceTo(wp(foot)), pf);
        aim(upper, lower, joint);
        aim(lower, foot, end);
        setW(foot, q);
      }
    } else {
      const over = turn(pr, 1.32 * ss(0, .85, fly)), i = clamp(0, 1, ((t - FILM.out) * 30 + 1) / 13);
      hips(mix(wp(B.Hips).y - .1, .17, ss(.35, 1, fly)) + .12 * Math.sin(Math.PI * fly));
      setW(B.Hips, over.clone().multiply(wq(B.Hips)));
      for (const [name, x] of [['LeftUpperLeg', .55], ['RightUpperLeg', .95], ['LeftLowerLeg', -.5], ['RightLowerLeg', -1.05]] as const) turnW(B[name], turn(pr, x * ss(0, .5, fly)));
      const body = (list: readonly number[]) => to(along(list, i), 1).applyQuaternion(over);
      for (const side of ['Left', 'Right'] as const) {
        const { [side === 'Left' ? 'wL' : 'wR']: wrist, [side === 'Left' ? 'eL' : 'eR']: elbow } = MOTION.flung, sh = wp(B[side + 'UpperArm']), el = wp(B[side + 'LowerArm']), long = sh.distanceTo(el) + el.distanceTo(wp(B[side + 'Hand']));
        const floor = sh.clone().addScaledVector(pr, (side === 'Left' ? -.7 : .7) * long).addScaledVector(pf, .12).setY(.06);
        reach(B, side, sh.clone().addScaledVector(body(wrist), long).lerp(floor, ss(.7, 1, fly)), body(elbow));
        curl(B, side, .35);
      }
      turnW(B.Head, turn(pr, -.5 * ss(.4, 1, fly)));
      // Up again: what the clip does comes back.
      const up = 1 - downAt(t);
      if (up > 0) { for (const { bone, q, p } of mine) { bone.quaternion.slerp(q, up); bone.position.lerp(p, up); } B.Hips.updateMatrixWorld(true); }
    }
    // Before her hand looks for the throat.
    nape?.();
    return () => settle();
  }

  return {
    /** Both as their clips left them: before anything moves a bone again. */
    back() { for (const { bone, q, p } of saved) { bone.quaternion.copy(q); bone.position.copy(p); } saved = []; },
    /** She comes: the arm goes out before she has them. `near`: 0 to 1. */
    lunge(her: Her, near: number, s: number, way: Side3) {
      arm += clamp(-.12, .12, near - arm);
      last = s;
      if (arm < .01) return;
      saved.push(...keep(her.bones));
      arms(her.bones, undefined, FILM.grab, s, way, arm, 1);
    },
    /** Whoever has left her hand: through the air, on the floor, up again. (Before `pose`: she looks after them.) */
    fling(them: Them, m: Moment, s: number, way: Side3) { they(them, m, s, way)(); },
    /** `them`: their body, if this page draws it; `eye`: where they see from, if not. Gives what her face does. */
    pose(her: Her, m: Moment, s: number, way: Side3, them: Them | undefined, eye: Vec): Face {
      const { t } = m, { f, r } = way, { root, bones: G } = her, part = holdPart(t);
      if (Math.abs(s - last) > .5) push = 0;
      last = s;
      saved.push(...keep(G));
      root.updateMatrixWorld(true);
      const own = m.left ?? 1, settle = them && t < FILM.out ? they(them, m, s, way) : undefined, at = them ? wp(them.bones.Head).addScaledVector(UP, .08) : eye;
      const to = (v: Vec) => new V().addScaledVector(f, v.x).addScaledVector(r, v.y).addScaledVector(UP, v.z);
      const h = 1 - ss(FILM.out - .04, FILM.out + .05, t), T = ss(FILM.out - .06, FILM.out + .05, t) * (1 - ss(FILM.out + .42, FILM.out + .62, t)) * own, thrown = clamp(0, 1, ((t - FILM.out) * 30 + 3) / 16);
      const back = along(MOTION.her.torso, part), over = along(MOTION.her.across, part);
      const taken = ss(FILM.grab - .02, FILM.grab + .15, t);
      lean(G, to(back.set(back.x + .16 + .1 * ss(1.2, 2.6, t), back.y * .5, back.z)), h * .8 * taken);
      twist(G, to(over.setX(over.x + .28)), h * .7 * taken);
      // Face to face: closer and closer, whatever the clips do with the two heads.
      if (t <= FILM.out) push = mix(.5, .335, ss(1, 1.9, t)) - (them ? wp(them.bones.Head) : at).clone().sub(wp(G.Head)).dot(f);
      const pushed = taken * (1 - ss(FILM.out, FILM.out + .22, t));
      if (pushed > 0) { root.position.addScaledVector(f, -clamp(-.45, .45, push) * pushed); root.updateMatrixWorld(true); }
      if (T > 0) {
        const a = along(MOTION.herThrow.torso, thrown);
        lean(G, to(a.set(a.x + .12, a.y * .4, a.z)), T * .9);
        twist(G, to(along(MOTION.herThrow.across, thrown)), T * .8);
      }
      const facing = (1 - ss(FILM.out + .9, FILM.out + 1.6, t)) * taken * own;
      if (facing > 0) {
        const d = at.clone().sub(wp(G.Head).add(new V(0, .07, 0))).normalize(), tilt = mix(.3, -.12, ss(.9, 2.8, t)) * (1 - ss(FILM.out, FILM.out + .3, t)) + .03 * noise(s * .9, 7) * h + .2 * ss(FILM.out, FILM.out + .4, t);
        const goal = new Q().setFromRotationMatrix(new THREE.Matrix4().lookAt(d, new V(), UP)).multiply(turn(new V(0, 0, 1), tilt)).multiply(her.head);
        setW(G.Head, wq(G.Head).slerp(goal, facing));
      }
      const throat = them ? wp(them.bones.Neck).addScaledVector(f, -.055).addScaledVector(UP, .035) : at.clone().addScaledVector(f, -.03).addScaledVector(UP, -.195);
      arm = h > 0 ? 1 : 0;
      if (h > 0) arms(G, throat, t, s, way, h, 1 - ss(FILM.grab, FILM.grab + .1, t));
      if (T > 0) {
        const sh = wp(G.LeftUpperArm), el = wp(G.LeftLowerArm), long = sh.distanceTo(el) + el.distanceTo(wp(G.LeftHand));
        const wl = along(MOTION.herThrow.wL, thrown), wr = along(MOTION.herThrow.wR, thrown);
        reach(G, 'Left', wp(G.LeftHand).lerp(sh.addScaledVector(to(wl.set(Math.max(.3, wl.x * 1.08), wl.y, wl.z + .12)), long), T),
          to(along(MOTION.herThrow.eL, thrown)).add(new V(0, -.3, 0)).addScaledVector(r, -.3), f.clone().addScaledVector(UP, .55), f.clone().addScaledVector(UP, -.35));
        curl(G, 'Left', -.05);
        reach(G, 'Right', wp(G.RightHand).lerp(wp(G.RightUpperArm).addScaledVector(to(wr.set(Math.max(.25, wr.x * .45), wr.y + .35, -.28)), long), T),
          r.clone().multiplyScalar(.6).addScaledVector(UP, -1), r.clone().addScaledVector(f, .4), UP.clone().negate().addScaledVector(r, -.3));
      }
      // Both their hands on her wrist.
      const grasp = ss(FILM.grab + .12, FILM.grab + .35, t) * (1 - ss(FILM.out - .03, FILM.out + .02, t));
      if (them && heldAt(t) > 0 && grasp > 0) {
        const wrist = wp(G.LeftHand), down = wp(G.LeftLowerArm).sub(wrist).normalize();
        for (const [side, a, b, k, elbow] of [['Right', .06, -.1, -1, MOTION.them.eR], ['Left', .13, .1, 1, MOTION.them.eL]] as const) {
          const on = wrist.clone().addScaledVector(down, a + .008 * noise(s * 1.5, a * 90)).addScaledVector(r, b * .55).addScaledVector(UP, -.045), e = along(elbow, part);
          reach(them.bones, side, wp(them.bones[side + 'Hand']).lerp(on, grasp), new V().addScaledVector(f, -e.x).addScaledVector(r, -e.y).addScaledVector(UP, e.z - .3),
            f.clone().multiplyScalar(-.25).addScaledVector(r, -k).addScaledVector(UP, .35), f.clone().multiplyScalar(-.6).addScaledVector(r, -k * .2).addScaledVector(UP, .6));
          curl(them.bones, side, .8 * grasp, .6 * grasp);
        }
      }
      settle?.();
      return { jaw: jawAt(m), look: them ? wp(them.bones.Head).addScaledVector(UP, .07) : at, ...eyesAt(m) };
    },
    /** Nothing of it going on. */
    rest() { arm = push = 0; },
  };

  /** Her left hand to the throat, the candle held up beside her face. `lunge`: 1 stretched out in front of her, 0 on it. */
  function arms(G: Bones, throat: Vec | undefined, t: number, s: number, { f, r }: Side3, k: number, lunge: number) {
    const sh = wp(G.LeftUpperArm), el = wp(G.LeftLowerArm), hand = wp(G.LeftHand), long = sh.distanceTo(el) + el.distanceTo(hand);
    const fingers = f.clone().multiplyScalar(.85).addScaledVector(r, -.25).addScaledVector(UP, .35).normalize(), palm = UP.clone().multiplyScalar(-.6).addScaledVector(f, .45).addScaledVector(r, .35);
    const out = sh.clone().addScaledVector(f, .8 * long).addScaledVector(UP, .12 * long), to = throat ? throat.clone().addScaledVector(fingers, -.085).lerp(out, lunge) : out, e = along(MOTION.her.eL, holdPart(t));
    reach(G, 'Left', hand.clone().lerp(to, k), new V().addScaledVector(f, e.x).addScaledVector(r, e.y - .2).addScaledVector(UP, e.z - .45), fingers, palm);
    const c = mix(-.12, 1, throat ? 1 - lunge : 0) * (1 + .1 * Math.max(0, Math.sin(s * 6))) * k;
    curl(G, 'Left', .55 * c, .5 * c);
    const candle = wp(G.Head).addScaledVector(f, .16).addScaledVector(r, .3).addScaledVector(UP, mix(-.2, -.13, ss(1, 2.6, t)));
    reach(G, 'Right', wp(G.RightHand).lerp(candle, k), r.clone().multiplyScalar(.6).addScaledVector(UP, -1), r.clone().addScaledVector(UP, -.5), UP.clone().negate().addScaledVector(r, -.3));
  }
}
