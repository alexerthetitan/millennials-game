// M-128: a hand that closes round somebody's forearm (M-165: or their ankle): the palm on the skin, each finger and the thumb bent joint by joint until it lies on
// it. The arm is measured from their own mesh, so it fits every character. After both bodies are posed, before the clothes follow.
import * as THREE from 'three';
import type { Handwork } from './arms.ts';
import type { Side } from './fingers.ts';

type Bones = Record<string, THREE.Object3D>;
type V3 = readonly [number, number, number];
/** `limb`: M-165, what is held: from this bone to that one (`LowerLeg`, `Foot`: the ankle); else the forearm. */
export interface Arm { bones: Bones; meshes: readonly THREE.Object3D[]; side: Side; limb?: readonly [string, string] }
const FOREARM = ['LowerArm', 'Hand'] as const;
export interface Clasping {
  /** M-168: which of his hands, else the right one. */
  hand?: Side;
  /** 0 to 1: how far the hand has gone to the arm; the fingers close over the last part. */
  closed: number;
  /** The way the palm faces, else as the clip has it. */
  palm?: V3;
  /** Radians the palm goes on round the arm from there, against the clock seen from the wrist. */
  round?: number;
  /** Which way over the arm the fingers go, else as the clip has it. */
  over?: V3;
  /** Which way round the hand turns as it comes, an axis of its own; else the shorter way, which may change on the way there. */
  turn?: V3;
  /** How far from elbow (0) to wrist (1), else where the clip's hand is. */
  along?: number;
  /** Metres the knuckles go past the middle of the arm: further, and the fingers come round it rather than lie on it. */
  past?: number;
  /** Radians between its fingers and the arm at least, else SLANT: less where the two arms lie nearly in one line, as a wrist gives only
   *  some 28 degrees sideways and the hand would stay off the arm. */
  slant?: number;
  /** Metres the palm is off the skin again, straight outward: letting go, once the fingers are open (`closed` .6). */
  away?: number;
  /** M-165: the side his elbow is on, else as the clip has it. An arm that hangs nearly straight has none of its own, and it would flip. */
  elbow?: V3;
  /** M-165: how much further than round a forearm the thumb may come over: an ankle is thinner, and it stood off it. */
  thumb?: number;
  /** M-165: the name of the shot. The fingers are laid anew at its cut and then stay, however the leg turns a little: laid anew in the middle of a close picture, a thumb jumped. */
  firm?: string;
}
const FINGERS = ['Index', 'Middle', 'Ring', 'Little', 'Thumb'], JOINTS = ['Proximal', 'Intermediate', 'Distal'];
/** Metres from a finger's bone to its skin, a little pressed in; how far the knuckles go past the middle of the arm, and
 *  the palm into its own flesh. */
const THICK = .0075, THUMB = .0095, PAST = .012, DEEP = .008;
/** Where on the forearm a hand may close; radians between its fingers and the arm at least. */
const PLACE = [.45, .84], SLANT = 72 * Math.PI / 180;
/** How far past the clip's fist a joint may go; degrees the thumb's joints may come over to the arm, and it may
 *  be spread away from it. */
const CURL = 1.24, OVER = [39, 21, 24], SPREAD = 45;
/** Boxes the skin is measured in: along the forearm, and round it. */
const LONG = 12, ROUND = 20;

export function createClasp<B extends THREE.Object3D>(bones: Record<string, B>, clips: readonly THREE.AnimationClip[], arms: (work: Handwork, weight: number) => void) {
  const last = (name: string) => new Map((clips.find((clip) => clip.name === name)?.tracks ?? []).filter((track) => track.name.endsWith('.quaternion'))
    .map((track) => [track.name.split('.')[0], new THREE.Quaternion().fromArray(track.values, track.values.length - 4).normalize()]));
  const hands = Object.fromEntries((['Left', 'Right'] as const).map((side) => {
    const open = last(`HandOpen_${side[0]}`), grip = last(`HandGrip_${side[0]}`);
    return [side, FINGERS.map((finger) => JOINTS.flatMap((joint, i) => {
      const name = side + finger + joint, bone = bones[name], next = bones[side + finger + JOINTS[i + 1]], a = open.get(name), b = grip.get(name);
      // (The last joint has no bone after it: its tip lies the way the finger goes, a little shorter.)
      return bone && a && b ? [{ bone, open: a, grip: b, tip: next ? next.position.clone() : bone.position.clone().multiplyScalar(.85), thick: finger === 'Thumb' ? THUMB : THICK }] : [];
    }))];
  })) as Record<Side, { bone: B; open: THREE.Quaternion; grip: THREE.Quaternion; tip: THREE.Vector3; thick: number }[][]>;
  // The open hand spreads its fingers, and round a thick arm the knuckles hardly bend: they would stay spread. So each is brought beside
  // the middle one first, in the plane of the palm.
  for (const side of ['Left', 'Right'] as const) {
    const [index, middle, , little] = hands[side].map((finger) => finger[0]);
    if (!index || !middle || !little) continue;
    const way = (it: typeof middle) => it.tip.clone().applyQuaternion(it.open), flat = index.bone.position.clone().sub(little.bone.position).cross(way(middle)).normalize();
    const aim = way(middle).addScaledVector(flat, -flat.dot(way(middle)));
    for (const finger of hands[side].slice(0, 4)) if (finger[0]) {
      const is = way(finger[0]); is.addScaledVector(flat, -flat.dot(is));
      const angle = Math.atan2(is.clone().cross(aim).dot(flat), is.dot(aim));
      finger[0].open = new THREE.Quaternion().setFromAxisAngle(flat, angle).multiply(finger[0].open);
    }
  }
  const elbow = new THREE.Vector3(), wrist = new THREE.Vector3(), a = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), q = new THREE.Quaternion();
  let long = 1, skin!: Float32Array;
  /** One hand's hold. `turned`: which way round the arm its fingers go; `lay`: how it lay there when they closed. They close anew when it
   *  lies otherwise: in the first picture one of the two may still stand elsewhere. */
  interface Hold { arm: Bones; side: Side; skin: Float32Array; turned: number; kept?: THREE.Quaternion[];
    /** The thumb spread, clear of the arm: it goes by that, its loose rest lies on the other side of a thick arm. */
    wide: (THREE.Quaternion | undefined)[]; lay: { angle: number; lean: number; short: number }; firm?: string }
  const holds: Partial<Record<Side, Hold>> = {};

  function frame({ bones: B, side, limb = FOREARM }: Arm) {
    const lower = B[side + limb[0]];
    lower.getWorldPosition(elbow); B[side + limb[1]].getWorldPosition(wrist);
    a.copy(wrist).sub(elbow); long = a.length(); a.divideScalar(long);
    // Any direction across the forearm that turns with it.
    const m = lower.matrixWorld.elements;
    u.set(m[0], m[1], m[2]); if (Math.abs(u.normalize().dot(a)) > .8) u.set(m[8], m[9], m[10]);
    u.addScaledVector(a, -u.dot(a)).normalize(); w.crossVectors(a, u);
  }
  const cell = (at: number, angle: number) => Math.max(0, Math.min(LONG - 1, Math.floor(at * LONG))) * ROUND + (Math.floor((angle / (2 * Math.PI) + 1) * ROUND) % ROUND);
  function measure({ meshes, side, limb = FOREARM }: Arm) {
    const own = new RegExp(`^${side}${limb[0]}`), out = new Float32Array(LONG * ROUND);
    for (const mesh of meshes) mesh.traverse((it) => {
      const m = it as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh || !m.visible) return;
      const { position, skinIndex, skinWeight } = m.geometry.attributes, mine = m.skeleton.bones.map((bone) => own.test(bone.name));
      for (let i = 0; i < position.count; i++) {
        let part = 0;
        for (let k = 0; k < 4; k++) if (mine[skinIndex.getComponent(i, k)]) part += skinWeight.getComponent(i, k);
        if (part < .5) continue;
        m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld).sub(elbow);
        const at = p.dot(a) / long, x = p.dot(u), y = p.dot(w), n = cell(at, Math.atan2(y, x));
        if (at > 0 && at < 1) out[n] = Math.max(out[n], Math.hypot(x, y));
      }
    });
    // A box without a point takes its neighbours'.
    for (let turn = 0; turn < 8 && out.includes(0); turn++) { const was = out.slice(); for (let n = 0; n < out.length; n++) if (!was[n]) {
      const row = Math.floor(n / ROUND) * ROUND, near = [was[row + (n + 1) % ROUND], was[row + (n - row + ROUND - 1) % ROUND], was[n - ROUND] ?? 0, was[n + ROUND] ?? 0].filter(Boolean);
      if (near.length) out[n] = near.reduce((x, y) => x + y) / near.length;
    } }
    return out;
  }
  /** Metres from the skin, outward. */
  function off(point: THREE.Vector3) {
    p.copy(point).sub(elbow);
    const at = p.dot(a) / long, x = p.dot(u), y = p.dot(w), angle = Math.atan2(y, x), step = Math.PI / ROUND;
    return Math.hypot(x, y) - (skin[cell(at, angle - step)] + skin[cell(at, angle)] + skin[cell(at, angle + step)]) / 3;
  }
  return {
    /** Every bone it turns, for whoever puts them back. */
    turned: (side: Side) => hands[side].flat().map(({ bone }) => bone),
    /** Gives how many metres the arm was too short. */
    hold(side: Side, arm: Arm, { closed, palm, round: further = 0, over, turn, along, past = PAST, slant = SLANT, away = 0, elbow: bow, thumb: comes = 1, firm }: Clasping) {
      if (closed <= 0) { delete holds[side]; return 0; }
      const hand = bones[side + 'Hand'], middle = bones[side + 'MiddleProximal'], index = bones[side + 'IndexProximal'], little = bones[side + 'LittleProximal'];
      hand.updateWorldMatrix(true, true); arm.bones[arm.side + (arm.limb ?? FOREARM)[0]].updateWorldMatrix(true, true);
      frame(arm);
      let it = holds[side];
      if (!it || it.arm !== arm.bones || it.side !== arm.side) it = holds[side] = { arm: arm.bones, side: arm.side, skin: measure(arm), turned: 0, wide: [], lay: { angle: 0, lean: 0, short: 0 } };
      skin = it.skin;
      const at = middle.getWorldPosition(new THREE.Vector3()), fingers = at.clone().sub(hand.getWorldPosition(from)).normalize();
      const across = index.getWorldPosition(new THREE.Vector3()).sub(little.getWorldPosition(from)), faces = side === 'Left' ? fingers.clone().cross(across) : across.clone().cross(fingers);
      if (palm) faces.set(...palm);
      faces.addScaledVector(a, -faces.dot(a)).normalize().applyAxisAngle(a, further);
      const angle = Math.atan2(faces.dot(w), faces.dot(u)), rolled = Math.abs(Math.atan2(Math.sin(angle - it.lay.angle), Math.cos(angle - it.lay.angle)));
      const round = a.clone().cross(faces), dir = over ? to.set(...over) : fingers;
      // Two arms in one line: the fingers go over on the little finger's side, where a wrist gives most. Said once in a grip,
      // unless the two stood otherwise then.
      if (closed >= 1 && (rolled > .5 || it.lay.short > .03)) it.turned = 0;
      it.turned ||= (over || Math.abs(dir.dot(round)) > .3 ? dir.dot(round) < 0 : across.dot(round) > 0) ? -1 : 1;
      round.multiplyScalar(it.turned);
      // As the hand comes, but across the arm rather than along it.
      const lean = Math.max(-Math.cos(slant), Math.min(Math.cos(slant), fingers.dot(a)));
      const way = round.clone().multiplyScalar(Math.sqrt(1 - lean * lean)).addScaledVector(a, lean);
      const place = along ?? Math.max(PLACE[0], Math.min(PLACE[1], at.sub(elbow).dot(a) / long)), on = elbow.clone().addScaledVector(a, place * long);
      let thick = 0;
      for (const step of [-.02, 0, .02]) { const far = on.clone().addScaledVector(a, step).addScaledVector(faces, -.2); thick = Math.max(thick, .2 - off(far)); }
      const goal = on.addScaledVector(faces, DEEP - thick - away).addScaledVector(way, past), share = THREE.MathUtils.smoothstep(closed, 0, .65);
      // Solved as if it were there already; the arm comes to that from the clip's own pose, joint by joint.
      const limb = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'].flatMap((part) => bones[side + part] ?? []), before = limb.map((bone) => bone.quaternion.clone());
      arms({ upright: 0, hands: { [side]: { share: 1, grasp: { at: goal.toArray() as V3, fingers: way.toArray() as V3, palm: faces.toArray() as V3, ...(bow && { elbow: bow }) } } }, holds: {} }, 1);
      hand.updateWorldMatrix(true, true);
      const short = Math.max(0, middle.getWorldPosition(to).distanceTo(goal) - .03);
      const list = hands[side].flat(), was = list.map(({ bone }) => bone.quaternion.clone());
      const other = firm && it.firm ? it.firm !== firm : (rolled > .12 || Math.abs(lean - it.lay.lean) > .08 || Math.abs(short - it.lay.short) > .01);
      if (!it.kept || other) {
        // Open, then the whole finger towards the fist until some of it is on the skin, then what is left of it, down to the tip.
        const found: THREE.Quaternion[] = [], wide: Hold['wide'] = [];
        for (const finger of hands[side]) {
          const thumb = finger[0]?.thick === THUMB, out = new THREE.Quaternion();
          const at = finger.map(() => 0), bend = () => { finger.forEach(({ bone, open, grip }, i) => bone.quaternion.copy(open).slerp(grip, at[i])); if (thumb) finger[0].bone.quaternion.premultiply(out); finger[0]?.bone.updateWorldMatrix(false, true); };
          /** Which way round a joint turns to bring what is after it to the arm. */
          const inwards = ({ bone, tip }: typeof finger[number]) => {
            from.setFromMatrixPosition(bone.matrixWorld); to.copy(tip).applyMatrix4(bone.matrixWorld).sub(from);
            const inward = p.copy(from).add(to).sub(elbow); inward.addScaledVector(a, -inward.dot(a)).negate();
            bone.parent!.getWorldQuaternion(q); return to.cross(inward).normalize().applyQuaternion(q.invert());
          };
          const free = () => finger.every(({ bone, tip, thick: flesh }) => { from.setFromMatrixPosition(bone.matrixWorld); return [.4, .7, 1].every((part) => off(to.copy(tip).applyMatrix4(bone.matrixWorld).lerp(from, 1 - part)) >= flesh); });
          bend();
          // An arm as thick as this one spreads the thumb first.
          for (let turn = 0; thumb && turn < SPREAD && !free(); turn += 3) { out.premultiply(q.setFromAxisAngle(inwards(finger[0]), -Math.PI / 60)); bend(); }
          while (!free() && at[0] > -.4) { at.fill(at[0] - .04); bend(); }
          wide.push(...finger.map(({ bone }) => thumb ? bone.quaternion.clone() : undefined));
          for (let first = 0; first < finger.length; first++) while (at[first] < CURL) {
            const was = at.slice(); for (let i = first; i < at.length; i++) at[i] += .04;
            bend(); if (!free()) { at.splice(0, at.length, ...was); bend(); break; }
          }
          // The fist of the clip leaves the thumb beside it: here it comes over to the arm.
          if (thumb) finger.forEach((joint, i) => { for (let turn = 0; turn < OVER[i] * comes; turn += 3) {
            const { bone } = joint, was = bone.quaternion.clone(), axis = inwards(joint);
            bone.quaternion.premultiply(q.setFromAxisAngle(axis, Math.PI / 60)); bone.updateWorldMatrix(false, true);
            if (!free()) { bone.quaternion.copy(was); bone.updateWorldMatrix(false, true); break; }
          } });
          found.push(...finger.map(({ bone }) => bone.quaternion.clone()));
        }
        it.kept = found;
        it.wide = wide;
        it.lay = { angle, lean, short };
      }
      it.firm = closed >= 1 || it.firm === firm ? firm : undefined;
      const bent = it.kept, spread = it.wide, fist = THREE.MathUtils.smoothstep(closed, .6, 1), near = THREE.MathUtils.smoothstep(closed, 0, .3);
      list.forEach(({ bone }, i) => { bone.quaternion.copy(was[i]); if (spread[i]) bone.quaternion.slerp(spread[i], near); bone.quaternion.slerp(bent[i], fist); });
      if (share < 1) limb.forEach((bone, i) => {
        const by = before[i].clone().invert().multiply(bone.quaternion), sign = (turn && bone === hand ? by.x * turn[0] + by.y * turn[1] + by.z * turn[2] : by.w) < 0 ? -1 : 1;
        const axis = p.set(by.x, by.y, by.z).multiplyScalar(sign), sin = axis.length();
        bone.quaternion.copy(before[i]);
        if (sin > 1e-6) bone.quaternion.multiply(q.setFromAxisAngle(axis.divideScalar(sin), 2 * Math.atan2(sin, by.w * sign) * share));
      });
      limb[0].updateWorldMatrix(false, true);
      return short;
    },
    /** Nothing held any more: the next arm is measured anew. */
    loose() { delete holds.Left; delete holds.Right; },
  };
}
