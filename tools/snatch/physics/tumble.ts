// A fall for the game's people (Sebi and the players share one skeleton). A captured slip starts it; after a third of a
// second eleven bodies, cut from the character's own skin, take over with the clip's own speed. Their joints have muscles that follow the rest of the clip,
// so arms and legs move like a person's, and weaken once they lie. A captured get-up takes the body from wherever it
// ended back to the server's place, which never moves.
import * as THREE from 'three';
import type { Flat } from './flat.ts';
import { LAYER, type Body, type Link, type Physics, type Shape } from './engine.ts';

type Joint = 'ball' | 'knee' | 'elbow';
interface Plan { bone: string; to: string; mass: number; from?: string; joint?: Joint; swing?: number; twist?: number; longer?: number; /** Nm */ muscle?: number }
const PLAN: Plan[] = [
  { bone: 'Hips', to: 'Spine', mass: 12 },
  { bone: 'Spine', to: 'Neck', mass: 22, from: 'Hips', joint: 'ball', swing: .6, twist: .5, muscle: 260 },
  { bone: 'Neck', to: 'Head', mass: 5, from: 'Spine', joint: 'ball', swing: .7, twist: .8, muscle: 40 },
  ...(['Left', 'Right'] as const).flatMap((side): Plan[] => [
    { bone: side + 'UpperArm', to: side + 'LowerArm', mass: 2.4, from: 'Spine', joint: 'ball', swing: 1.75, twist: 1.3, muscle: 60 },
    { bone: side + 'LowerArm', to: side + 'Hand', mass: 1.8, from: side + 'UpperArm', joint: 'elbow', longer: .17, muscle: 35 },
    { bone: side + 'UpperLeg', to: side + 'LowerLeg', mass: 8, from: 'Hips', joint: 'ball', swing: 1.25, twist: .7, muscle: 180 },
    { bone: side + 'LowerLeg', to: side + 'Foot', mass: 4.5, from: side + 'UpperLeg', joint: 'knee', longer: .08, muscle: 120 },
  ]),
];
const Y = new THREE.Vector3(0, 1, 0);
/** Seconds: of the slip before physics, from the game's pose into the slip, from lying into the get-up, back to the game. */
const HANDOVER = .3, INTO = .1, RISE = .35, OUT = .25, DOWN = 1;

interface Muscle { parent: Limb; aim(q: THREE.Quaternion): void; strength(k: number): void }
interface Limb { plan: Plan; bone: THREE.Object3D; body: Body; link: Link; /** bone's turn seen from the body's */ keep: THREE.Quaternion; /** the bone's joint, from the body's middle */ joint: THREE.Vector3; muscle?: Muscle }

export interface Clip { length: number; tracks: { bone: string; place: boolean; read(t: number): ArrayLike<number> }[] }
export interface FallClips { slip: Clip; back: Clip; belly: Clip }

/** The clips of M-067. */
export function fallClips(all: THREE.AnimationClip[]): FallClips {
  const pick = (name: string): Clip => {
    const clip = all.find((c) => c.name === name)!;
    const tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'Hips.position').map((t) => {
      const inner = (t as any).createInterpolant();
      return { bone: t.name.split('.')[0], place: t.name.endsWith('.position'), read: (at: number) => inner.evaluate(at) as ArrayLike<number> };
    });
    return { length: clip.duration, tracks };
  };
  return { slip: pick('SlipFallBack'), back: pick('GetUpBack'), belly: pick('GetUpBelly') };
}

/** `model`: the rig's model (glTF, faces +z). `floor`: height under them. */
export function createFall(p: Physics, model: THREE.Object3D, clips: FallClips, flat: Pick<Flat, 'room' | 'outside'>) {
  const { jolt } = p;
  const bones: Record<string, THREE.Object3D> = {};
  model.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o; });
  const order: THREE.Object3D[] = [];
  // The fingers are not ours: they keep their pose (and whatever drives them later). A hand goes with its forearm.
  model.traverse((o) => { if ((o as THREE.Bone).isBone && !/Thumb|Index|Middle|Ring|Little/.test(o.name)) order.push(o); });
  let limbs: Limb[] = [], joints: InstanceType<typeof jolt.Constraint>[] = [], phase: 'none' | 'slip' | 'fall' | 'rise' = 'none', time = 0, still = false, lie = 2, rise = clips.back;
  const ours = new Set(order.map((o) => o.name));
  /** Where a clip is played: turned by `yaw` about `from`, then moved by `by` (world). */
  interface Place { from: THREE.Vector3; by: THREE.Vector3; yaw: number }
  /** `on`: the same point seen from every bone that pulls at it, as x, y, z and weight. */
  type Point = THREE.Vector3 & { on?: { e: ArrayLike<number>; x: number; y: number; z: number; w: number }[]; from?: [any, number] };
  /** The skin's outermost points, by the bone they follow and the limb they belong to: what the body lies on. */
  const skin = (() => {
    const found = new Map<string, { limb: string; bone: THREE.Object3D; points: Point[] }>(), limbNames = new Set(PLAN.map((l) => l.bone));
    const v = new THREE.Vector3(), m = new THREE.Matrix4();
    model.traverse((o: any) => {
      // A hat flies off, it does not hold a head up.
      if (!o.isSkinnedMesh || /hat/i.test(o.name)) return;
      const { position, skinIndex, skinWeight } = o.geometry.attributes, list = o.skeleton.bones;
      const own = list.map((_: any, i: number) => m.clone().multiplyMatrices(o.skeleton.boneInverses[i], o.bindMatrix));
      for (let i = 0; i < position.count; i++) {
        let most = 0;
        for (let c = 1; c < 4; c++) if (skinWeight.getComponent(i, c) > skinWeight.getComponent(i, most)) most = c;
        const n = skinIndex.getComponent(i, most), bone = list[n];
        let up = bone; while (up && !limbNames.has(up.name)) up = up.parent;
        if (!up) continue;
        const it = found.get(bone.name) ?? { limb: up.name, bone, points: [] };
        const point: Point = v.fromBufferAttribute(position, i).applyMatrix4(own[n]).clone();
        point.from = [{ position, skinIndex, skinWeight, list, own }, i];
        it.points.push(point);
        found.set(bone.name, it);
      }
    });
    // Of thousands only the farthest in a few directions; a finger needs fewer than a chest.
    for (const it of found.values()) {
      const near = /Thumb|Index|Middle|Ring|Little|Twist/.test(it.bone.name) ? 1 : 2, kept = new Set<Point>();
      for (let x = -near; x <= near; x++) for (let y = -near; y <= near; y++) for (let z = -near; z <= near; z++) {
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < near) continue;
        let far = -Infinity, best = it.points[0];
        for (const q of it.points) { const d = q.x * x + q.y * y + q.z * z; if (d > far) { far = d; best = q; } }
        kept.add(best);
      }
      it.points = [...kept];
      for (const q of it.points) {
        const [g, i] = q.from!;
        q.on = []; delete q.from;
        for (let c = 0; c < 4; c++) {
          const w = g.skinWeight.getComponent(i, c), n = g.skinIndex.getComponent(i, c);
          if (w < .02) continue;
          v.fromBufferAttribute(g.position, i).applyMatrix4(g.own[n]);
          q.on.push({ e: g.list[n].matrixWorld.elements, x: v.x, y: v.y, z: v.z, w });
        }
        const all = q.on.reduce((sum, o) => sum + o.w, 0);
        for (const o of q.on) o.w /= all;
      }
    }
    return [...found.values()];
  })();
  /** Last word on every pose: nothing of the skin under the floor. */
  function onFloor() {
    model.updateWorldMatrix(true, true);
    const floor = model.getWorldPosition(a).y;
    let low = 0;
    for (const { points } of skin) for (const q of points) {
      let y = -floor;
      for (const { e, x, y: up, z, w } of q.on!) y += w * (e[1] * x + e[5] * up + e[9] * z + e[13]);
      if (y < low) low = y;
    }
    if (low > -.001) return;
    const hips = bones.Hips, parent = hips.parent!;
    hips.position.applyMatrix4(parent.matrixWorld); hips.position.y -= low;
    hips.position.applyMatrix4(pm.copy(parent.matrixWorld).invert());
  }
  /** Cut once, in the slip's pose at HANDOVER: every fall starts its physics from that same pose. */
  const solids = new Map<string, Shape>();
  /** Bones between the limbs (chest, neck, shoulders, hands, feet) keep the turn they had when physics took over. */
  const between = new Map<THREE.Object3D, THREE.Quaternion>();
  const place = (): Place => ({ from: new THREE.Vector3(), by: new THREE.Vector3(), yaw: 0 });
  /** The slip, turned to where there is floor for a body; the get-up where the body lies, and where it ends on the server's place. */
  const slip = place(), lying = place(), standing = place();
  const clean = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  const down = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  // The hips' turn in the bind pose, taken out: what is left is how the body itself is turned.
  const restHips = (() => { const skin: any[] = []; model.traverse((o: any) => { if (o.isSkinnedMesh) skin.push(o); }); const i = skin[0].skeleton.bones.indexOf(bones.Hips), m = new THREE.Matrix4().copy(skin[0].skeleton.boneInverses[i]); return new THREE.Quaternion().setFromRotationMatrix(m.extractRotation(m)); })();
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), pq = new THREE.Quaternion(), pm = new THREE.Matrix4();

  function start(stay = 2) {
    if (phase !== 'none') return;
    lie = stay; time = 0; still = false; phase = 'slip'; choose();
  }
  const turned = (q: THREE.Quaternion) => { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); };
  const near = (yaw: number) => Math.atan2(Math.sin(yaw), Math.cos(yaw));
  /** Writes a clip's pose, played at `one`, or `k` of the way from there to `two`. */
  function play(clip: Clip, t: number, one?: Place, two?: Place, k = 0, turn = k) {
    for (const track of clip.tracks) {
      const bone = bones[track.bone];
      if (!bone || !ours.has(track.bone)) continue;
      const value = track.read(Math.min(t, clip.length));
      if (track.place) bone.position.fromArray(value as number[]); else bone.quaternion.fromArray(value as number[]);
    }
    if (one) {
      const hips = bones.Hips, parent = hips.parent!;
      parent.updateWorldMatrix(true, false);
      parent.getWorldQuaternion(pq);
      hips.position.applyMatrix4(parent.matrixWorld);
      const put = (w: Place) => hips.position.clone().sub(w.from).applyAxisAngle(Y, w.yaw).add(w.from).add(w.by);
      const by = new THREE.Quaternion().setFromAxisAngle(Y, two ? one.yaw + near(two.yaw - one.yaw) * turn : one.yaw);
      hips.position.copy(two ? put(one).lerp(put(two), k) : put(one)).applyMatrix4(pm.copy(parent.matrixWorld).invert());
      hips.quaternion.premultiply(pq.clone().invert().multiply(by).multiply(pq));
    }
    model.updateWorldMatrix(true, true);
  }
  /** Moves the whole pose out of the walls: a get-up leans half a metre to one side. */
  function clearWalls() {
    const from = model.getWorldPosition(new THREE.Vector3()), most = new THREE.Vector3();
    for (const name of ['Head', 'UpperChest', 'LeftHand', 'RightHand', 'LeftLowerLeg', 'RightLowerLeg', 'LeftToes', 'RightToes']) {
      const by = flat.outside(from, bones[name].getWorldPosition(a), name === 'Head' ? .24 : .17);
      if (Math.abs(by.x) > Math.abs(most.x)) most.x = by.x;
      if (Math.abs(by.z) > Math.abs(most.z)) most.z = by.z;
    }
    const hips = bones.Hips, parent = hips.parent!;
    hips.position.applyMatrix4(parent.matrixWorld).add(most).applyMatrix4(pm.copy(parent.matrixWorld).invert());
    model.updateWorldMatrix(true, true);
  }
  /** Which way to slip: as they walk if there is floor before and behind them, else the smallest turn that finds some. */
  function choose() {
    const at = model.getWorldPosition(new THREE.Vector3()), ahead = turned(model.getWorldQuaternion(new THREE.Quaternion()));
    let best = -Infinity;
    for (const turn of [0, .3, -.3, .6, -.6, .9, -.9, 1.1, -1.1, 1.3, -1.3, 1.57, -1.57]) {
      const x = Math.sin(ahead + turn), z = Math.cos(ahead + turn);
      const free = (s: number, most: number) => Math.min(...[-.2, 0, .2].map((o) => flat.room(at.x + z * o, at.z - x * o, x * s, z * s, most)));
      const score = free(1, 1.2) + free(-1, .95) - Math.abs(turn) * .08;
      if (score > best) { best = score; slip.yaw = turn; }
    }
    slip.from.copy(at);
  }
  const where = () => new Map(PLAN.map(({ bone }) => [bone, { p: bones[bone].getWorldPosition(new THREE.Vector3()), q: bones[bone].getWorldQuaternion(new THREE.Quaternion()) }]));

  /** The bodies, in the pose the bones have now, moving as they did since `was`. */
  function release(was: ReturnType<typeof where>, dt: number) {
    const facing = model.getWorldQuaternion(new THREE.Quaternion()), side = new THREE.Vector3(1, 0, 0).applyQuaternion(bones.Hips.getWorldQuaternion(new THREE.Quaternion()).multiply(restHips));
    const made = new Map<string, Limb>();
    between.clear();
    for (const o of order) if (!PLAN.some((l) => l.bone === o.name)) between.set(o, o.quaternion.clone());
    const filter = new jolt.GroupFilterTable(PLAN.length);
    PLAN.forEach((plan, i) => {
      const bone = bones[plan.bone];
      bone.getWorldPosition(a);
      if (plan.to) bones[plan.to].getWorldPosition(b); else b.copy(a).addScaledVector(Y, .17);
      if (plan.longer) b.addScaledVector(at.copy(b).sub(a).normalize(), plan.longer);
      const along = b.clone().sub(a), length = along.length();
      const middle = a.clone().add(b).multiplyScalar(.5);
      along.normalize();
      // The bone's own turn, not one made from its direction: so the cut solids fit whichever way they fall.
      const rotation = bone.getWorldQuaternion(new THREE.Quaternion());
      if (!solids.has(plan.bone)) solids.set(plan.bone, p.hull(skin.filter((x) => x.limb === plan.bone).flatMap((x) => x.points.map((q) => q.clone().applyMatrix4(x.bone.matrixWorld).sub(middle).applyQuaternion(rotation.clone().invert())))));
      const body = p.add(solids.get(plan.bone)!, middle, rotation,
        { layer: LAYER.body, mass: plan.mass, friction: .75, bounce: .05, damp: .08, spin: .5 });
      const own = rotation;
      const group = new jolt.CollisionGroup(filter, 1, i);
      p.bodies.SetCollisionGroup(body.GetID(), group); jolt.destroy(group);
      const limb: Limb = { plan, bone, body, link: p.link(body), keep: own.clone().invert().multiply(bone.getWorldQuaternion(new THREE.Quaternion())),
        joint: a.clone().sub(middle).applyQuaternion(own.clone().invert()) };
      made.set(plan.bone, limb);
      limbs.push(limb);
      const heavy = body.GetCenterOfMassPosition(), mass = new THREE.Vector3(heavy.GetX(), heavy.GetY(), heavy.GetZ());
      const old = was.get(plan.bone)!, now = bone.getWorldQuaternion(new THREE.Quaternion()), moved = now.multiply(old.q.clone().invert());
      if (moved.w < 0) moved.set(-moved.x, -moved.y, -moved.z, -moved.w);
      const spin = new THREE.Vector3(moved.x, moved.y, moved.z).multiplyScalar(2 / dt);
      body.SetAngularVelocity(p.vec(spin));
      body.SetLinearVelocity(p.vec(a.clone().sub(old.p).divideScalar(dt).add(spin.clone().cross(mass.sub(a)))));
      if (!plan.from) return;
      const parent = made.get(plan.from)!;
      const torso = made.get(plan.from)!.body === body ? facing : frame(parent.bone);
      const other = PLAN.indexOf(parent.plan);
      filter.DisableCollision(i, other);
      // Neighbours of neighbours overlap in the standing pose (thighs, arms against the ribs, hands at the thighs).
      for (let j = 0; j < i; j++) if (PLAN[j].from === plan.from || PLAN[j].bone === parent.plan.from || (plan.joint === 'elbow' && !PLAN[j].bone.endsWith('Arm'))) filter.DisableCollision(i, j);
      if (plan.joint === 'ball') {
        const s = new jolt.SwingTwistConstraintSettings();
        s.mPosition1 = s.mPosition2 = p.pos(a);
        // The middle of what the joint can do, from the parent: spine and head on, thighs down and forward, arms out, down and forward.
        const out = plan.bone.startsWith('Left') ? 1 : -1;
        const mid = new THREE.Vector3(...(plan.bone.endsWith('UpperArm') ? [out, -.5, .55] : plan.bone.endsWith('UpperLeg') ? [out * .1, -1, .6] : [0, 1, .1]) as [number, number, number]).normalize().applyQuaternion(torso);
        const plane = side.clone().addScaledVector(mid, -side.dot(mid)).normalize();
        s.mTwistAxis1 = p.vec(mid); s.mPlaneAxis1 = p.vec(plane);
        s.mTwistAxis2 = p.vec(along); s.mPlaneAxis2 = p.vec(plane.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(mid, along)));
        s.mNormalHalfConeAngle = s.mPlaneHalfConeAngle = plan.swing!;
        s.mTwistMinAngle = -plan.twist!; s.mTwistMaxAngle = plan.twist!;
        s.mMaxFrictionTorque = plan.bone === 'Spine' ? 30 : plan.bone === 'Neck' ? 1 : plan.bone.endsWith('Arm') ? 1 : 4;
        const c = s.Create(parent.body, body); jolt.destroy(s); joints.push(p.join(c));
        limb.muscle = muscle(jolt.castObject(c, jolt.SwingTwistConstraint), parent, plan.muscle!);
      } else {
        const s = new jolt.HingeConstraintSettings();
        s.mPoint1 = s.mPoint2 = p.pos(a);
        // The axis the limb is bent about now; a straight one bends about their left.
        const upper = a.clone().sub(parent.bone.getWorldPosition(at)).normalize(), sign = plan.joint === 'knee' ? 1 : -1;
        const axis = upper.clone().cross(along).multiplyScalar(sign);
        if (axis.length() < .2) axis.copy(side).addScaledVector(along, -side.dot(along));
        axis.normalize();
        s.mHingeAxis1 = s.mHingeAxis2 = p.vec(axis);
        s.mNormalAxis1 = p.vec(upper.addScaledVector(axis, -upper.dot(axis)).normalize());
        s.mNormalAxis2 = p.vec(at.copy(along).addScaledVector(axis, -along.dot(axis)).normalize());
        // About their left: a knee folds back (+), an elbow forward (−).
        if (plan.joint === 'knee') { s.mLimitsMin = -.02; s.mLimitsMax = 2.2; } else { s.mLimitsMin = -2.2; s.mLimitsMax = .1; }
        s.mMaxFrictionTorque = plan.joint === 'knee' ? 6 : .4;
        const c = s.Create(parent.body, body); jolt.destroy(s); joints.push(p.join(c));
        limb.muscle = muscle(jolt.castObject(c, jolt.HingeConstraint), parent, plan.muscle!);
      }
    });
  }
  /** How a trunk bone is turned from upright and facing +z, whatever its own axes are. */
  function frame(bone: THREE.Object3D) { return bone.getWorldQuaternion(new THREE.Quaternion()).multiply(bone === bones.Hips ? restHips : rest(bone)); }
  function rest(bone: THREE.Object3D) {
    let skin: any; model.traverse((o: any) => { if (o.isSkinnedMesh) skin ??= o; });
    const m = new THREE.Matrix4().copy(skin.skeleton.boneInverses[skin.skeleton.bones.indexOf(bone)]);
    return new THREE.Quaternion().setFromRotationMatrix(m.extractRotation(m));
  }
  function muscle(c: any, parent: Limb, torque: number): Muscle {
    const ball = !!c.SetSwingMotorState, all = ball ? [c.GetSwingMotorSettings(), c.GetTwistMotorSettings()] : [c.GetMotorSettings()];
    for (const m of all) { m.mSpringSettings.mFrequency = 5; m.mSpringSettings.mDamping = .9; }
    const on = jolt.EMotorState_Position;
    if (ball) { c.SetSwingMotorState(on); c.SetTwistMotorState(on); } else c.SetMotorState(on);
    const strength = (k: number) => { for (const m of all) { m.mMinTorqueLimit = -torque * k; m.mMaxTorqueLimit = torque * k; } };
    strength(1);
    return { parent, strength, aim: (q) => c.SetTargetOrientationBS(p.quat(q)) };
  }
  /** The muscles pull towards the pose the bones are in now (the clip's). */
  function aim(k: number) {
    for (const l of limbs) {
      if (!l.muscle) continue;
      const up = l.muscle.parent;
      up.bone.getWorldQuaternion(pq).multiply(turn.copy(up.keep).invert()).invert();
      l.muscle.aim(pq.multiply(l.bone.getWorldQuaternion(new THREE.Quaternion())).multiply(turn.copy(l.keep).invert()));
      l.muscle.strength(l.plan.bone === 'Neck' ? Math.max(k, .08) : k);
    }
  }
  function clear() {
    for (const c of joints) p.part(c);
    for (const l of limbs) { p.unlink(l.link); p.remove(l.body); }
    joints = []; limbs = [];
  }
  const snap = (into: typeof clean) => { for (const o of order) { const s = into.get(o) ?? { q: new THREE.Quaternion(), p: new THREE.Vector3() }; s.q.copy(o.quaternion); s.p.copy(o.position); into.set(o, s); } };
  const blend = (from: typeof clean, k: number) => { for (const o of order) { const s = from.get(o); if (s) { o.quaternion.slerpQuaternions(s.q, turn.copy(o.quaternion), k); o.position.lerpVectors(s.p, at.copy(o.position), k); } } };

  function pose() {
    // Parents first (PLAN's order): each bone's own turn from its body, the hips' place too.
    for (const l of limbs) {
      p.pose(l.link, at, turn);
      const parent = l.bone.parent!;
      parent.updateWorldMatrix(true, false);
      if (l.plan.bone === 'Hips') l.bone.position.copy(at).add(a.copy(l.joint).applyQuaternion(turn)).applyMatrix4(pm.copy(parent.matrixWorld).invert());
      turn.multiply(l.keep);
      l.bone.quaternion.copy(parent.getWorldQuaternion(pq).invert().multiply(turn));
    }
  }
  /** Lying → the get-up that starts nearest to how they lie, shifted and turned to that place. */
  function getUp() {
    snap(down);
    model.updateWorldMatrix(true, true);
    const heading = () => { bones.Neck.getWorldPosition(b).sub(bones.Hips.getWorldPosition(a)); return Math.atan2(b.x, b.z); };
    const hips = bones.Hips.getWorldPosition(new THREE.Vector3()), head = heading(), lies = bones.Hips.getWorldQuaternion(new THREE.Quaternion());
    let best = Infinity;
    for (const clip of [clips.back, clips.belly]) {
      play(clip, 0);
      const yaw = near(head - heading());
      const from = bones.Hips.getWorldPosition(new THREE.Vector3()), off = bones.Hips.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw)).angleTo(lies);
      if (off < best) { best = off; rise = clip; lying.yaw = yaw; lying.from.copy(from); lying.by.copy(hips).sub(from).setY(0); }
    }
    // The last frame's hips over the model's own place, facing its way.
    play(rise, rise.length);
    bones.Hips.getWorldPosition(standing.from);
    standing.by.copy(model.getWorldPosition(a)).sub(standing.from).setY(0);
    standing.yaw = near(turned(model.getWorldQuaternion(new THREE.Quaternion())) - turned(frame(bones.Hips)));
    phase = 'rise'; time = 0; clear();
  }
  /** Under the loading bar: one unseen fall cuts the solids and warms the code up. */
  function warm() {
    snap(clean);
    play(clips.slip, HANDOVER - 1 / 60); const was = where();
    play(clips.slip, HANDOVER);
    release(was, 1 / 60); aim(1); pose(); clear();
    restoreClean();
    model.updateWorldMatrix(true, true);
  }
  const restoreClean = () => { for (const [o, s] of clean) { o.quaternion.copy(s.q); o.position.copy(s.p); } };
  /** M-095: thrown. The bodies start in the pose the bones have now, moving as since `was`, plus a push on every part. */
  return {
    where,
    launch(was: ReturnType<typeof where>, dt: number, push: (bone: string, at: THREE.Vector3) => THREE.Vector3) {
      solids.clear();
      model.updateWorldMatrix(true, true);
      release(was, dt);
      for (const l of limbs) {
        const v = l.body.GetLinearVelocity(), by = push(l.plan.bone, l.bone.getWorldPosition(new THREE.Vector3()));
        by.x += v.GetX(); by.y += v.GetY(); by.z += v.GetZ();
        l.body.SetLinearVelocity(p.vec(by));
      }
    },
    /** Muscles toward the captured slip at `t`, `k` strong. Before the physics step. */
    drive(t: number, k: number) {
      play(clips.slip, Math.min(t, DOWN));
      for (const [o, q] of between) o.quaternion.copy(q);
      model.updateWorldMatrix(true, true);
      aim(k);
    },
    /** The bones as the bodies lie now. `level`: over one floor, the model's own (not on stairs). */
    read(level = true) {
      for (const [o, q] of between) o.quaternion.copy(q);
      pose(); model.updateWorldMatrix(true, true); if (level) { onFloor(); model.updateWorldMatrix(true, true); }
      return { hips: bones.Hips.position.toArray(), turns: Object.fromEntries(order.map((o) => [o.name, o.quaternion.toArray()])) as Record<string, number[]> };
    },
    clear,
    get limbs() { return limbs; },
  };
}
