// M-126: whoever has the saxophone wears it on their back, on a strap. To play it (ACTS.sax) the right hand takes hold of it, brings it round
// the right side to the lips, and puts it back the same way, also when they walk off in the middle. At the lips it follows chest, head and
// mouth as it did when the clip was made (tools/sax/play.ts, which prints FIT).
import * as THREE from 'three';
import type { Character } from '../constants.ts';
import { saxophone } from '../items/models.ts';
import type { PlayerRig } from './rig.ts';

type V3 = readonly [number, number, number];
type V4 = readonly [number, number, number, number];
/** `chest`, `head`: its turn in those bones; `lips`: the mouthpiece in the head's bone; `at`, `turn`: the whole thing in the right hand's. */
const chest: V4 = [-.1195, -.8265, -.0547, .5474];
const FIT: Record<Character, { chest: V4; head: V4; lips: V3; at: V3; turn: V4 }> = {
  klax: { chest, head: [-.1589, -.8283, .0055, .5373], lips: [.001, -.0109, .139], at: [.0569, .0994, -.1812], turn: [.4796, .0711, .5188, .7041] },
  alex: { chest, head: [-.1524, -.8283, -.0046, .5392], lips: [.0007, -.0133, .1488], at: [.1057, .1115, -.1429], turn: [.3034, .0003, .6226, .7214] },
  rada: { chest, head: [-.1589, -.8283, .0055, .5373], lips: [-.0011, .0029, .1705], at: [.1247, .0646, -.1199], turn: [.2096, -.0505, .5963, .7733] },
  marica: { chest, head: [-.1589, -.8283, .0055, .5373], lips: [.0003, -.0263, .1718], at: [.1083, .1759, -.0989], turn: [.1778, -.0512, .8242, .5351] },
};
/** The mouthpiece's tip in the model, and how much of the head's turn it takes. */
const TIP = new THREE.Vector3(-.16417, .6547, .07309), HEAD = .15;
/** Metres from the middle of the body in its rest pose: `back`, `side`: to the clothes; `hips`: how high those are. */
const BODY: Record<Character, { back: number; side: number; hips: number; shoulder: number }> = {
  klax: { back: .19, side: .2, hips: .87, shoulder: 1.38 }, alex: { back: .16, side: .19, hips: .93, shoulder: 1.45 },
  rada: { back: .17, side: .2, hips: .97, shoulder: 1.53 }, marica: { back: .19, side: .245, hips: 1, shoulder: 1.55 },
};
/** Seconds: the hand to it, then round the body, which starts slowly while the hand closes (`HELD` of its way); together ITEMS.saxLead; `back`: round it again, no hurry. `gone`: the hand lets go of it when somebody lays hands on them. */
const TAKE = .3, SWING = .8, BACK = 1.15, GONE = .12, HELD = .66;
/** On the saxophone: where the strap hooks in, the wrist of the hand that takes hold beside the bell, and the way its palm looks. */
const RING = new THREE.Vector3(-.034, .4, 0), BELL = new THREE.Vector3(.2, .265, .01), INTO = new THREE.Vector3(-1, -.1, 0).normalize();
const D = Math.PI / 180, mix = THREE.MathUtils.lerp, soft = THREE.MathUtils.smoothstep;
/** `fold`: how high over it the cloth beside it counts as a fold that lifts it. */
const STRAP = { points: 44, wide: .013, off: .011, fold: .034 };

/** A spot on the skin: in a triangle, `w` of each corner. */
type Skin = { mesh: THREE.SkinnedMesh; i: readonly number[]; w: readonly number[] };
type Laid = Skin & { folds: Skin[] };
const corner = new THREE.Vector3();
/** Where it is now, in the world. */
function skinAt({ mesh, i, w }: Skin, into: THREE.Vector3) {
  into.set(0, 0, 0);
  for (let k = 0; k < 3; k++) if (w[k]) into.addScaledVector(mesh.getVertexPosition(i[k], corner), w[k]);
  return into.applyMatrix4(mesh.matrixWorld);
}
/** Down from the left shoulder, under the right arm and back up: the outermost cloth all the way round. `stands`: from the world to the body as it stands upright. */
function strapOn(rig: PlayerRig, who: Character, stands: THREE.Matrix4) {
  const { side, hips, shoulder } = BODY[who], top = new THREE.Vector3(.1, shoulder, 0), low = new THREE.Vector3(-side, hips + .16, 0);
  const along = low.clone().sub(top).normalize(), across = new THREE.Vector3(-along.y, along.x, 0), middle = top.clone().add(low).multiplyScalar(.5), p = new THREE.Vector3(), of = new THREE.Matrix4();
  // Cuts through the clothes, side by side over the strap's width; round each of them twice as many spots as the strap has.
  const cuts = [0, -STRAP.wide, -STRAP.wide / 2, STRAP.wide / 2, STRAP.wide], steps = STRAP.points * 2, best = cuts.map(() => [] as (Skin & { r: number })[]);
  for (const mesh of rig.meshes) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes, corners = mesh.geometry.index, us: number[] = [], vs: number[] = [], zs: number[] = [], fits: boolean[] = [];
    of.multiplyMatrices(stands, mesh.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      let w = 0, bone = '';
      for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > w) { w = skinWeight.getComponent(i, k); bone = mesh.skeleton.bones[skinIndex.getComponent(i, k)].name; }
      fits.push(/^(Hips|Spine|Chest|UpperChest|LeftShoulder|RightShoulder|LeftUpperArm|RightUpperArmTwist|Neck)$/.test(bone));
      mesh.getVertexPosition(i, p).applyMatrix4(of).sub(middle);
      us.push(p.dot(along)); vs.push(p.dot(across)); zs.push(p.z);
    }
    for (let t = 0; t < (corners?.count ?? position.count); t += 3) {
      const i = [0, 1, 2].map((k) => corners ? corners.getX(t + k) : t + k);
      if (!i.every((k) => fits[k])) continue;
      cuts.forEach((cut, c) => {
        // Where two of its sides cross the cut.
        const ends: { w: number[]; u: number; z: number }[] = [];
        for (let k = 0; k < 3; k++) {
          const a = i[k], b = i[(k + 1) % 3], da = vs[a] - cut, db = vs[b] - cut;
          if (da < 0 === db < 0) continue;
          const f = da / (da - db), w = [0, 0, 0];
          w[k] = 1 - f; w[(k + 1) % 3] = f;
          ends.push({ w, u: mix(us[a], us[b], f), z: mix(zs[a], zs[b], f) });
        }
        if (ends.length < 2) return;
        const [a, b] = ends, from = Math.atan2(a.z, a.u), turn = Math.atan2(Math.sin(Math.atan2(b.z, b.u) - from), Math.cos(Math.atan2(b.z, b.u) - from)), one = Math.PI * 2 / steps;
        for (let n = Math.ceil(Math.min(from, from + turn) / one); n * one <= Math.max(from, from + turn); n++) {
          const x = Math.cos(n * one), y = Math.sin(n * one), da = a.u * y - a.z * x, db = b.u * y - b.z * x, f = da === db ? 0 : da / (da - db), r = mix(a.u, b.u, f) * x + mix(a.z, b.z, f) * y, at = (n + steps * 2) % steps;
          if (r > (best[c][at]?.r ?? 0)) best[c][at] = { mesh, i, w: a.w.map((v, k) => mix(v, b.w[k], f)), r };
        }
      });
    }
  }
  const skin: Laid[] = [];
  for (let n = 0; n < steps; n += 2) if (best[0][n]) skin.push({ ...best[0][n], folds: [...best.slice(1).map((cut) => cut[n]), best[0][n + 1], best[0][(n + steps - 1) % steps]].filter(Boolean) });
  return { across, skin };
}

/** Past the right arm: a little lower, further out and behind it (`by`), nearly upright (`lean`, degrees), the elbow away from it (from `rest` to `elbow`); from `lips` of the way on to the mouth.
 *  Tried out in numbers: on the short way it went 7 cm deep through the elbow. */
const PASS = { from: .05, to: .72, by: new THREE.Vector3(-.025, -.14, .05), lean: 39, lips: .573, rest: new THREE.Vector3(-1, .1, -.45), elbow: new THREE.Vector3(-1, -.509, -.8) };
const passing = (k: number) => Math.sin(Math.PI * THREE.MathUtils.clamp((k - PASS.from) / (PASS.to - PASS.from), 0, 1)) ** 2;
const CURLED = ['Index', 'Middle', 'Ring', 'Little'].flatMap((finger) => ['Proximal', 'Intermediate'].map((part) => `Right${finger}${part}`));
/** The right hand's own axes, turned to: across, along the fingers, out of the palm. */
function holdOf(bones: Record<string, THREE.Object3D>) {
  const { RightMiddleProximal: middle, RightIndexProximal: index, RightLittleProximal: little } = bones;
  const along = middle.position.clone().normalize(), side = index.position.clone().sub(little.position), out = side.cross(along).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along.clone().cross(out), along, out)).invert();
}

/** There is one in the flat, so one here. */
/** On its way round he holds it by the tube, high up, and no arm is left inside the bell: where his wrist is and the way his palm looks, in the saxophone's own space, from when to when, and how far his wrist turns for it (degrees). */
const TUBE = { at: new THREE.Vector3(.002, .56, .067), palm: new THREE.Vector3(-.442, .069, -.241).normalize(), from: [-.151, .269], to: [.44, .967], wrist: 116 };
const held = new THREE.Vector3(), into = new THREE.Vector3();
export function createSaxing() {
  const horn = new THREE.Group(), leather = new THREE.MeshStandardMaterial({ color: '#6b4426', roughness: .7, side: THREE.DoubleSide });
  const band = new THREE.BufferGeometry(), rows = STRAP.points + 1, spots = new Float32Array(rows * 6), outs = new Float32Array(rows * 6), index: number[] = [];
  for (let i = 0; i < STRAP.points; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  band.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  band.setAttribute('normal', new THREE.BufferAttribute(outs, 3));
  band.setIndex(index);
  const strap = new THREE.Mesh(band, leather), rope = new THREE.CylinderGeometry(.0035, .0035, 1, 6), cord = new THREE.Mesh(rope, leather);
  horn.name = 'saxophone'; strap.name = 'saxophone-strap'; cord.name = 'saxophone-cord';
  strap.frustumCulled = false;
  for (const it of [strap, cord]) it.userData.noCast = true;
  const parts = [horn, strap, cord] as const;

  const to = new THREE.Matrix4(), it = new THREE.Matrix4(), body = new THREE.Matrix4(), one = new THREE.Vector3(), basis = new THREE.Matrix4();
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), s = new THREE.Quaternion(), tip = new THREE.Vector3();
  const spot = new THREE.Vector3(), turn = new THREE.Quaternion(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), wrist = new THREE.Vector3(), goal = new THREE.Vector3(), pole = new THREE.Vector3(), way = new THREE.Vector3();
  let holder: PlayerRig | undefined, worn: ReturnType<typeof strapOn> | undefined;
  /** `hand`: the right hand's hold of it; `round`: from the back (0) to the lips (1); `last`: when it was drawn. */
  let hand = 0, round = 0, last = 0;
  /** Just picked up, `bare`: when somebody was last seen without it. */
  let fresh = false, turns = -1;
  const bare = new WeakMap<PlayerRig, number>(), straps = new WeakMap<PlayerRig, ReturnType<typeof strapOn>>(), holds = new WeakMap<PlayerRig, THREE.Quaternion>();
  const fill = () => { if (!horn.children.length) { const model = saxophone(); if (model) horn.add(model); } };
  function away() { for (const part of parts) part.removeFromParent(); holder = undefined; }

  /** On its way round the body, `k` of it, in the rest pose's space: +z their front, +x their left. */
  function carried(who: Character, k: number) {
    const { back, side, hips, shoulder: top } = BODY[who], a = Math.PI - (Math.PI - 35 * D) * k, sideways = Math.max(0, a - Math.PI / 2);
    // Flat on the body, the bell ahead; on its way it stays nearly upright, outside the arm.
    z.set(-Math.cos(sideways), 0, -Math.sin(sideways));
    x.set(-Math.sin(sideways), 0, Math.cos(sideways));
    const lean = mix(8, PASS.lean, Math.sin(Math.min(1, k * 1.45) * Math.PI / 2)) * D;
    y.set(0, Math.cos(lean), 0).addScaledVector(x, Math.sin(lean));
    x.crossVectors(y, z);
    turn.setFromRotationMatrix(basis.makeBasis(x, y, z));
    spot.set(-Math.sin(a) * (side + .085) - .05 * (1 - k) ** 2, mix(Math.min(hips + .27, top - .3), hips + .17, Math.sin(Math.min(1, k * 1.45) * Math.PI / 2)), -.02 + Math.cos(a) * (back + mix(-.005, .06, Math.min(1, k * 2))));
    spot.addScaledVector(PASS.by, passing(k));
    spot.sub(tip.copy(RING).setX(0).applyQuaternion(turn));
  }
  /** Turns a bone by `by`, a turn of the world. */
  function twist(bone: THREE.Object3D, by: THREE.Quaternion) {
    bone.parent!.getWorldQuaternion(r);
    bone.quaternion.premultiply(s.copy(r).invert().multiply(by).multiply(r));
    bone.updateWorldMatrix(false, true);
  }
  /** The right hand to `goal` (world), the elbow towards `pole` from the shoulder; `share`: how much of the arm is ours, not the clip's. */
  function reach(rig: PlayerRig, share: number) {
    const { RightUpperArm: upper, RightLowerArm: lower, RightHand: palm } = rig.bones;
    const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(wrist), far = Math.min((a + b) * .985, Math.max(Math.abs(a - b) * 1.05, way.copy(goal).sub(shoulder).length()));
    way.normalize();
    const cos = (a * a + far * far - b * b) / (2 * a * far);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    x.copy(way).multiplyScalar(cos).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - cos * cos)));
    twist(upper, turn.setFromUnitVectors(y.copy(elbow).sub(shoulder).normalize(), x));
    lower.getWorldPosition(elbow);
    palm.getWorldPosition(wrist);
    twist(lower, turn.setFromUnitVectors(y.copy(wrist).sub(elbow).normalize(), z.copy(way).multiplyScalar(far).add(shoulder).sub(elbow).normalize()));
    // The upper arm rolls about its own length until the elbow folds the way an elbow does; forearm and hand stay where they are.
    x.copy(elbow).sub(shoulder).normalize();
    y.copy(palm.getWorldPosition(wrist)).sub(elbow).normalize();
    const bend = Math.acos(THREE.MathUtils.clamp(x.dot(y), -1, 1)) / D;
    y.transformDirection(it.multiplyMatrices(upper.matrixWorld, rig.stands.arm).invert());
    const angle = Math.atan2(y.y, y.z) / D, off = angle > 120 ? angle - 360 : angle, limit = mix(20, 8, share);
    const roll = (THREE.MathUtils.clamp(off, -limit, limit) - off) * soft(bend, 5, 18) * soft(share, 0, .15);
    if (Math.abs(roll) < .01) return;
    // (An arm to their right: about its length, up goes to the front.)
    twist(upper, turn.setFromAxisAngle(x, -roll * D));
    twist(lower, turn.invert());
  }
  /** The palm onto the bell or the tube, the fingers round it: from the clip's turn by `share`. */
  function grip(rig: PlayerRig, share: number) {
    const { bones } = rig, palm = bones.RightHand, from = holds.get(rig) ?? holdOf(bones);
    holds.set(rig, from);
    // Along the forearm as far as what it holds allows.
    z.copy(into).applyQuaternion(horn.quaternion).transformDirection(horn.parent!.matrixWorld);
    y.copy(palm.getWorldPosition(wrist)).sub(bones.RightLowerArm.getWorldPosition(elbow)).normalize();
    y.addScaledVector(z, -y.dot(z)).normalize();
    q.setFromRotationMatrix(basis.makeBasis(x.crossVectors(y, z), y, z)).multiply(from);
    palm.parent!.getWorldQuaternion(r).invert().multiply(q);
    // A wrist turns only so far.
    palm.quaternion.slerp(r, share * Math.min(1, TUBE.wrist * D / Math.max(.01, palm.quaternion.angleTo(r))));
    palm.updateWorldMatrix(false, true);
    const curl = share * (1 - rig.saxing) * 32 * D;
    if (curl < .01) return;
    for (const name of CURLED) {
      const bone = bones[name];
      if (!bone) continue;
      rig.keep(bone);
      // About the line across the palm, towards what it holds.
      twist(bone, turn.setFromAxisAngle(way.set(1, 0, 0).applyQuaternion(r.copy(from).invert()).applyQuaternion(palm.getWorldQuaternion(s)), curl));
    }
  }
  /** The strap round the body as it stands, and the cord from it to the saxophone. */
  function buckle() {
    if (!worn?.skin.length) return;
    const { skin, across } = worn, n = skin.length, at = loop;
    for (let i = 0; i < n; i++) skinAt(skin[i], at[i]).applyMatrix4(to);
    for (let i = 0; i < n; i++) skins[i].copy(at[i]);
    // Taut over the folds.
    for (let pass = 0; pass < 3; pass++) {
      const first = p.copy(at[0]), was = x.copy(at[n - 1]);
      for (let i = 0; i < n; i++) { const next = i === n - 1 ? first : at[i + 1], own = y.copy(at[i]); at[i].multiplyScalar(2).add(was).add(next).multiplyScalar(.25); was.copy(own); }
    }
    way.copy(across).transformDirection(body);
    elbow.set(0, 0, 0);
    for (let i = 0; i < n; i++) elbow.addScaledVector(at[i], 1 / n);
    let near = Infinity;
    tip.copy(RING).applyQuaternion(horn.quaternion).add(horn.position);
    for (let j = 0; j < n; j++) {
      const up = ups[j].crossVectors(x.copy(at[(j + 1) % n]).sub(at[(j + n - 1) % n]), way).normalize();
      if (up.dot(x.copy(at[j]).sub(elbow)) < 0) up.negate();
      // Never under what it lies on, nor under a fold beside it.
      lifts[j] = Math.max(0, x.copy(skins[j]).sub(at[j]).dot(up));
      for (const fold of skin[j].folds) {
        const high = skinAt(fold, x).applyMatrix4(to).sub(at[j]).dot(up);
        if (high > lifts[j] && high < STRAP.fold) lifts[j] = high;
      }
    }
    // It goes up to a fold and down again, no step.
    for (let pass = 0; pass < 4; pass++) for (let j = 0; j < n; j++) lifts[j] = Math.max(lifts[j], (lifts[(j + 1) % n] + lifts[(j + n - 1) % n]) / 2);
    for (let i = 0; i < rows; i++) {
      const j = Math.min(i, n) % n;
      z.copy(ups[j]);
      y.copy(at[j]).addScaledVector(z, STRAP.off + lifts[j]);
      const far = y.distanceTo(tip);
      if (far < near) { near = far; goal.copy(y); }
      for (let k = 0; k < 6; k += 3) { p.copy(y).addScaledVector(way, k ? STRAP.wide : -STRAP.wide).toArray(spots, i * 6 + k); z.toArray(outs, i * 6 + k); }
    }
    band.attributes.position.needsUpdate = band.attributes.normal.needsUpdate = true;
    cord.position.copy(goal).add(tip).multiplyScalar(.5);
    cord.quaternion.setFromUnitVectors(y.set(0, 1, 0), z.copy(tip).sub(goal).normalize());
    cord.scale.set(1, Math.max(.001, near), 1);
  }
  const loop = Array.from({ length: STRAP.points }, () => new THREE.Vector3()), skins = loop.map((at) => at.clone()), ups = loop.map((at) => at.clone()), lifts = loop.map(() => 0);

  return {
    parts,
    /** The model, once it is in (before the shaders are compiled). */
    fill,
    /** After a body has moved on. `has`: it is theirs; `now`: ms. */
    follow(who: Character, rig: PlayerRig, has: boolean, now: number) {
      if (!has) { bare.set(rig, now); if (rig === holder) away(); return; }
      if (rig !== holder) {
        away();
        fill();
        holder = rig;
        worn = straps.get(rig);
        if (!worn) straps.set(rig, worn = rig.standing(() => strapOn(rig, who, body.multiplyMatrices(rig.bones.UpperChest.matrixWorld, rig.stands.chest).invert())));
        for (const part of parts) { part.visible = true; rig.meshes[0].parent!.add(part); }
        // (Somebody who is seen again in the middle of a tune.)
        hand = round = rig.saxing > .9 ? 1 : 0;
        // Just picked up: from beside them, in the hand, onto the back.
        fresh = now - (bare.get(rig) ?? -Infinity) < 300;
        if (fresh) round = .5;
        last = now;
        turns = -1;
      }
      // (Their model may come in before the saxophone does.)
      fill();
      strap.visible = cord.visible = !!horn.children.length;
      if (!horn.children.length) return;
      // Nobody sees them: they keep still, and it with them.
      if (rig.turns === turns) return;
      turns = rig.turns;
      const dt = Math.min(.1, Math.max(0, now - last) / 1000), plays = rig.sounding;
      last = now;
      if (plays) {
        if (hand >= HELD) round = Math.min(1, round + dt / SWING);
        hand = Math.min(1, hand + dt / TAKE);
      }
      else {
        if (fresh) hand = Math.min(1, hand + dt / GONE);
        if (round) round = Math.max(0, round - dt / BACK);
        else fresh = false;
        if (!round || rig.struck) hand = Math.max(0, hand - dt / (rig.struck ? GONE : TAKE));
      }

      const { bones } = rig, fit = FIT[who], parent = horn.parent!;
      parent.updateWorldMatrix(true, false);
      to.copy(parent.matrixWorld).invert();
      const bone = (name: string, into: THREE.Quaternion) => { bones[name].updateWorldMatrix(true, false); it.multiplyMatrices(to, bones[name].matrixWorld).decompose(p, into, one); };
      const k = soft(round, 0, 1), lips = soft(k, PASS.lips, 1);
      bone('UpperChest', q);
      body.multiplyMatrices(it, rig.stands.chest);
      if (lips < 1) {
        carried(who, Math.min(1, k * 1.15));
        spot.applyMatrix4(body);
        body.decompose(p, r, one);
        turn.premultiply(r);
      }
      if (lips) {
        q.multiply(s.fromArray(fit.chest));
        bone('Head', r);
        q.slerp(r.multiply(s.fromArray(fit.head)), HEAD).normalize();
        p.fromArray(fit.lips).applyMatrix4(it).sub(tip.copy(TIP).applyQuaternion(q));
        if (lips === 1) { spot.copy(p); turn.copy(q); }
        else { spot.lerp(p, lips); turn.slerp(q, lips); }
      }
      horn.position.copy(spot);
      horn.quaternion.copy(turn);
      // The arm goes along: at the lips it is the clip's again.
      const hold = soft(hand, 0, 1);
      if (hold && round < 1) {
        const { RightUpperArm: upper, RightLowerArm: lower, RightHand: palm } = bones;
        for (const each of [upper, lower, palm]) rig.keep(each);
        upper.updateWorldMatrix(true, true);
        upper.getWorldPosition(shoulder); lower.getWorldPosition(elbow); palm.getWorldPosition(wrist);
        // The wrist in the saxophone's own space: at the bell first, then where the clip has it on the keys.
        q.fromArray(fit.turn).invert();
        p.fromArray(fit.at).negate().applyQuaternion(q);
        const tube = soft(k, TUBE.from[0], TUBE.from[1]) * (1 - soft(k, TUBE.to[0], TUBE.to[1]));
        held.copy(BELL).lerp(p, soft(k, .3, .9)).lerp(TUBE.at, tube);
        into.copy(INTO).lerp(TUBE.palm, tube).normalize();
        goal.copy(held).applyQuaternion(horn.quaternion).add(horn.position).applyMatrix4(parent.matrixWorld);
        goal.lerpVectors(wrist, way.copy(goal), hold);
        const own = hold * (1 - lips);
        pole.copy(elbow).sub(shoulder).normalize().multiplyScalar(1 - own).addScaledVector(way.copy(PASS.rest).lerp(PASS.elbow, passing(k)).transformDirection(body).transformDirection(parent.matrixWorld), own);
        reach(rig, own);
        grip(rig, own);
        if (lips) {
          // The palm on the keys: its turn is the saxophone's.
          parent.getWorldQuaternion(q).multiply(horn.quaternion).multiply(s.fromArray(fit.turn).invert());
          palm.parent!.getWorldQuaternion(r).invert().multiply(q);
          palm.quaternion.slerp(r, lips * hold);
        }
        rig.settle();
      }
      rig.root.updateMatrixWorld(true);
      buckle();
    },
    /** Their body is out of the picture. */
    drop(rig?: PlayerRig) { if (rig && rig === holder) away(); },
    /** Their hand is on it, also on its way there and back. */
    holds: (rig: PlayerRig) => rig === holder && (hand > 0 || round > 0),
    away,
    // (The saxophone's shapes are shared with the flat's items.)
    dispose() { away(); band.dispose(); rope.dispose(); leather.dispose(); },
  };
}
