// M-115b: a body with its back against the door, or sitting with it against the knees of who stands there. What it does is in
// pushing.ts; here the shoulders are put on the wood, the soles on the floor, the palms flat on the leaf, and the joints in between
// follow, each only as it can bend. In model space: it faces +z, +x is its left, the door is at z = 0 behind it. It works on a small skeleton
// of its own (turns and places, no matrices), so that four of them cost a phone little; the rig is only handed the result.
import * as THREE from 'three';
import type { PlayerRig } from '../rig.ts';

/** Every parent before its children. */
export const BONES = ['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head', 'LeftShoulder', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand', 'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'LeftToes', 'RightShoulder', 'RightUpperArm', 'RightLowerArm', 'RightHand', 'RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'RightToes'] as const;
export type Side = 'Left' | 'Right';
export const SIDES = ['Left', 'Right'] as const;
const { Quaternion: Q, Vector3: V } = THREE;
type Quat = THREE.Quaternion;
type Vec = THREE.Vector3;
const X = new V(1, 0, 0), NONE = new Q();
const RAD = 180 / Math.PI;
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const INDEX = new Map<string, number>(BONES.map((name, i) => [name, i]));
export type Turn = readonly [number, number, number];
export interface Stand {
  /** Pitch, yaw, roll of the pelvis, the chest and the head; `lean`: the trunk's own, back against the wood; `curl`: how round the back is. */
  pelvis: Turn; chest: Turn; head: Turn; lean: number; curl: number;
  /** The hips: to the side, how high in legs; how far the wood has come in. */
  sway: number; high: number; wall: number;
  /** x, z, how high it is lifted, its pitch (heel up is positive). */
  feet: Record<Side, readonly [number, number, number, number]>;
  /** Where the wrists are on the leaf, how far off it, how far the fingers point outwards. */
  hands: Record<Side, { x: number; y: number; off: number; turn: number; /** How far the elbow keeps off the wood. */ poke: number }>;
  /** On the floor instead: what the shoulders lean on, how high the hips are; the palms are on the floor then, `off` before the hips. */
  seat?: { plane: number; hip: number };
  /** Half of the room for each elbow; the side wall; the wood at `x`. */
  room: Record<Side, number>; side: number; at: (x: number) => number;
}

interface Point { low: boolean; /** Bone, offset, weight, one after the other. */ parts: number[] }

const grips = new WeakMap<object, Record<Side, Point[]>>();
const skins = new WeakMap<object, Record<'hips' | 'blades' | 'skull' | 'under', Point[]>>();
export function createBracer(rig: Pick<PlayerRig, 'born' | 'meshes'>) {
  const { born } = rig, count = BONES.length;
  // ── the skeleton ──
  const restP: Vec[] = [], restQ: Quat[] = [], parents: number[] = [], localP: Vec[] = [], localQ: Quat[] = [];
  const size = new V();
  const restAt = (name: string) => new V().setFromMatrixPosition(born.bones.get(name)!);
  for (const name of BONES) {
    const p = new V(), q = new Q();
    born.bones.get(name)!.decompose(p, q, size);
    restP.push(p); restQ.push(q);
    parents.push(INDEX.get(born.parents.get(name)!) ?? -1);
  }
  BONES.forEach((_, i) => {
    const up = parents[i], back = (up < 0 ? NONE : restQ[up]).clone().invert();
    localP.push(up < 0 ? new V() : restP[i].clone().sub(restP[up]).applyQuaternion(back));
    localQ.push(back.multiply(restQ[i]));
  });
  const world = restQ.map((q) => q.clone()), place = restP.map((p) => p.clone()), local = localQ.map((q) => q.clone());
  const id = (name: string) => INDEX.get(name)!, at = (name: string) => place[id(name)], turned = (name: string) => world[id(name)], rest = (name: string) => restP[id(name)];
  /** Everything below follows what has been turned. (BONES has every parent before its children.) */
  function follow() {
    for (let i = 0; i < count; i++) {
      const up = parents[i];
      if (up < 0) { world[i].copy(local[i]); continue; }
      world[i].multiplyQuaternions(world[up], local[i]);
      place[i].copy(localP[i]).applyQuaternion(world[up]).add(place[up]);
    }
  }
  const back = new Q();
  function put(name: string, q: Quat) {
    const i = id(name), up = parents[i];
    world[i].copy(q);
    if (up < 0) local[i].copy(q); else local[i].multiplyQuaternions(back.copy(world[up]).invert(), q);
  }

  // ── its skin: the hindmost points of the hips, of the shoulders and of the head ──
  const v = new V(), m = new THREE.Matrix4();
  // Read once a rig: a lost door begins again at once.
  const read = () => {
    const points: (Point & { z: number; y: number; bone: string })[] = [];
    /** The bone of the small skeleton that another one hangs on. */
    const holder = (name: string | undefined): number => name === undefined ? 0 : INDEX.get(name) ?? holder(born.parents.get(name));
    for (const mesh of rig.meshes) {
      if (!mesh.isSkinnedMesh) continue;
      const { skinIndex, skinWeight, position } = mesh.geometry.attributes, step = Math.max(1, Math.floor(position.count / 9000));
      for (let i = 0; i < position.count; i += step) {
        let best = 0;
        for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
        const bone = mesh.skeleton.bones[skinIndex.getComponent(i, best)].name;
        if (!/^(Hips|Chest|UpperChest|LeftShoulder|RightShoulder|Head|(Left|Right)UpperLeg(Twist)?)$/.test(bone)) continue;
        const point = { low: bone === 'Hips', bone, z: 0, y: 0, parts: [] as number[] };
        for (let k = 0; k < 4; k++) {
          const w = skinWeight.getComponent(i, k), n = skinIndex.getComponent(i, k);
          if (!w) continue;
          const { name } = mesh.skeleton.bones[n], b = holder(name);
          v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(m.multiplyMatrices(born.bones.get(name)!, mesh.skeleton.boneInverses[n]));
          point.z += v.z * w;
          point.y += v.y * w;
          v.sub(restP[b]).applyQuaternion(back.copy(restQ[b]).invert());
          point.parts.push(b, v.x, v.y, v.z, w);
        }
        points.push(point);
      }
    }
    const hindmost = (of: (p: typeof points[number]) => boolean, most: number): Point[] => points.filter(of).sort((a, b) => a.z - b.z).slice(0, most);
    const above = (rest('Chest').y + rest('Neck').y) / 2 - .06;
    return { hips: hindmost((p) => p.low, 160), blades: hindmost((p) => /Chest|Shoulder/.test(p.bone) && p.y > above, 160), skull: hindmost((p) => p.bone === 'Head', 160), under: hindmost((p) => /UpperLeg/.test(p.bone) && p.y > rest('Hips').y * .72 || p.low && p.y < rest('Hips').y + .04, 260) };
  };
  let skin = skins.get(rig);
  if (!skin) skins.set(rig, skin = read());
  const { hips, blades, skull, under } = skin;
  const rows = new Float64Array(count * 3);
  /** The furthest back any of them is; or, on the floor, the lowest. */
  function hind(of: readonly Point[], axis: 'z' | 'y' = 'z') {
    world.forEach(({ x, y, z, w }, i) => {
      if (axis === 'z') { rows[i * 3] = 2 * (x * z - y * w); rows[i * 3 + 1] = 2 * (y * z + x * w); rows[i * 3 + 2] = 1 - 2 * (x * x + y * y); }
      else { rows[i * 3] = 2 * (x * y + z * w); rows[i * 3 + 1] = 1 - 2 * (x * x + z * z); rows[i * 3 + 2] = 2 * (y * z - x * w); }
    });
    let least = Infinity;
    for (const { parts } of of) {
      let d = 0;
      for (let k = 0; k < parts.length; k += 5) { const b = parts[k]; d += parts[k + 4] * (place[b][axis] + rows[b * 3] * parts[k + 1] + rows[b * 3 + 1] * parts[k + 2] + rows[b * 3 + 2] * parts[k + 3]); }
      least = Math.min(least, d);
    }
    return least;
  }

  const leg = rest('LeftUpperLeg').distanceTo(rest('LeftLowerLeg')) + rest('LeftLowerLeg').distanceTo(rest('LeftFoot')), sole = rest('LeftFoot').y;
  const frame = (y: Vec, z: Vec) => new Q().setFromRotationMatrix(m.makeBasis(z, y, z.clone().cross(y)));
  const across = (a: Vec, along: Vec) => a.addScaledVector(along, -a.dot(along)).normalize();
  const basis = (f: Vec, a: Vec) => { f.normalize(); across(a, f); return new Q().setFromRotationMatrix(m.makeBasis(f, a, f.clone().cross(a))); };
  const palms = Object.fromEntries(SIDES.map((s) => [s, basis(restAt(s + 'MiddleProximal').sub(rest(s + 'Hand')), restAt(s + 'IndexProximal').sub(restAt(s + 'LittleProximal'))).invert()])) as Record<Side, Quat>;

  /** From one step to the next: the plane each limb folds in, how far the elbow has left it, the forearms' turn, how much further the palms have to go. */
  const planes = new Map<string, Vec>(), leaning = new Map<string, number>(), wrist = new Map<Side, number>(), press: Record<Side, number> = { Left: 0, Right: 0 };
  let propped = false;
  /** Two bones to a point; `pole`: where the knee or elbow points; `bad`: how much is in the elbow's way at (x, z). */
  function reach(a: string, mid: string, end: string, goal: Vec, pole: Vec, bad?: (x: number, z: number) => number) {
    follow();
    const A = at(a).clone(), l1 = rest(a).distanceTo(rest(mid)), l2 = rest(mid).distanceTo(rest(end)), to = goal.clone().sub(A), L = l1 + l2, far = to.length(), arm = a.endsWith('Arm');
    // An arm is never quite straight; a leg almost, and an arm somebody leans on.
    const soft = propped ? .94 : .88, play = propped ? .05 : .095, d = !arm ? Math.min(far, L * .995) : far > soft * L ? (soft + play * (1 - Math.exp(-(far / L - soft) / play))) * L : far;
    to.normalize();
    const p = pole.clone().normalize();
    p.addScaledVector(to, -p.dot(to));
    const clear = smooth(.2, .6, p.length());
    p.normalize();
    // The pole almost on the limb's own line says nothing: the plane of the step before stays.
    const was = planes.get(a)?.clone();
    if (was) { across(was, to); if (clear < 1) p.copy(was.lerp(p, .06 + .94 * clear)).normalize(); }
    planes.set(a, p.clone());
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(1e-6, l1 * l1 - x * x));
    // The elbow leaves its plane only as far as wall, wood and neighbour ask for, and never at once.
    if (bad) {
      const cx = A.x + to.x * x, cz = A.z + to.z * x, side = to.clone().cross(p);
      let best = 0, cost = Infinity;
      // Two ways round are often as good as each other: it stays with the one it has.
      const before = leaning.get(a) ?? 0;
      for (let i = -65; i <= 65; i++) {
        const o = i / 65 * 1.8, c = Math.cos(o) * h, s = Math.sin(o) * h, price = o * o * .02 + (o - before) ** 2 * .04 + 1000 * bad(cx + p.x * c + side.x * s, cz + p.z * c + side.z * s);
        if (price < cost) { cost = price; best = o; }
      }
      const now = leaning.has(a) ? before + clamp((best - before) * .6, -.26, .26) : best;
      leaning.set(a, now);
      p.applyAxisAngle(to, now);
    }
    const M = A.clone().addScaledVector(to, x).addScaledVector(p, h), E = A.clone().addScaledVector(to, d), up = M.sub(A).normalize(), fold = across(p.clone().negate(), up);
    if (arm) {
      // The elbow is a hinge: the upper arm's roll comes from the plane it folds in, the forearm only swings in it.
      const out = a.startsWith('Left') ? 1 : -1, y0 = localP[id(mid)].clone().normalize(), w = frame(up, fold).multiply(frame(y0, across(new V(out, 0, 0), y0)).invert());
      // More roll than a shoulder has: the elbow's own play takes the rest of it, and all of it where the arm is all but straight.
      const u0 = rest(mid).clone().sub(rest(a)).normalize(), dq = restQ[id('UpperChest')].clone().multiply(turned('UpperChest').clone().invert()).multiply(w).multiply(restQ[id(a)].clone().invert());
      const roll = (((2 * Math.atan2(dq.x * u0.x + dq.y * u0.y + dq.z * u0.z, dq.w) * RAD * out + 90) % 360 + 360) % 360 - 90), bent = Math.acos(clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)) * RAD, much = clamp(roll - 86, 0, 39 + 60 * (1 - smooth(27, 44, bent)));
      if (much) w.premultiply(back.setFromAxisAngle(up, -much * out / RAD));
      put(a, w);
    } else {
      // The knee is a hinge too: it folds the shin backwards.
      const y0 = rest(mid).clone().sub(rest(a)).normalize();
      put(a, frame(up, fold).multiply(frame(y0, across(new V(0, 0, -1), y0)).invert()).multiply(restQ[id(a)]));
    }
    local[id(mid)].copy(localQ[id(mid)]);
    follow();
    put(mid, new Q().setFromUnitVectors(at(end).clone().sub(at(mid)).normalize(), E.sub(at(mid)).normalize()).multiply(turned(mid)));
  }

  /** Standing: the shoulders on the wood, the feet well out in front, the palms flat on the leaf. */
  function stand(o: Stand) {
    local.forEach((q, i) => q.copy(localQ[i]));
    const trunk = (low: Turn, k: number, more = 0) => new Q().setFromEuler(new THREE.Euler(low[0] * k - o.lean + more, low[1] * k, low[2] * k, 'YXZ'));
    const pelvis = trunk(o.pelvis, 1), chest = trunk(o.chest, 1, o.curl);
    for (const n of BONES) {
      const i = id(n);
      if (n === 'Neck' || n === 'Head') {
        const k = n === 'Head' ? 1 : .5, up = new Q().setFromEuler(new THREE.Euler(o.head[0] * k - o.lean * (1 - k) * .6, o.head[1] * k, o.head[2] * k, 'YXZ'));
        put(n, up.multiply(restQ[i]));
      } else if (n === 'Hips') put(n, pelvis.clone().multiply(restQ[i]));
      else if (/Spine|Chest|Shoulder/.test(n)) put(n, pelvis.clone().slerp(chest, n === 'Spine' ? .33 : n === 'Chest' ? .7 : 1).multiply(restQ[i]));
      else { world[i].multiplyQuaternions(world[parents[i]], local[i]); }
    }
    place[0].copy(restP[0]);
    follow();
    const crotch = rest('Hips').y - rest('LeftUpperLeg').y, want = new V(o.sway, o.high * leg + sole + crotch, place[0].z - Math.min(hind(blades), hind(hips)) + o.wall);
    // On the floor: the upper back on the knees behind it.
    if (o.seat) { want.y = o.seat.hip; want.z = place[0].z - hind(blades) + o.seat.plane; }
    // Never a leg stretched to its end: the knee would snap.
    if (!o.seat) for (const s of SIDES) {
      const j = at(s + 'UpperLeg').clone().sub(place[0]).add(want), [fx, fz, up] = o.feet[s], over = j.y - (sole + up + Math.sqrt(Math.max(.01, (.985 * leg) ** 2 - (fx - j.x) ** 2 - (fz - j.z) ** 2)));
      want.y -= over > .03 ? over : over > -.03 ? (over + .03) ** 2 / .12 : 0;
    }
    place[0].copy(want);
    follow();
    if (!o.seat) for (let k = 0; k < 4; k++) {
      const deep = o.wall + .008 - hind(skull);
      if (deep <= 0) break;
      put('Neck', new Q().setFromAxisAngle(X, Math.min(.5, deep / .3)).multiply(turned('Neck')));
      follow();
    }
    const legs = () => {
      for (const s of SIDES) {
        const [x, z, up, pitch] = o.feet[s], out = s === 'Left' ? 1 : -1, f = s + 'Foot', toes = s + 'Toes', t = new Q().setFromEuler(new THREE.Euler(pitch, out * .2, 0, 'YXZ'));
        // The ankle's place for a sole that lies or stands on its heel or ball: whatever is lowest touches the floor.
        const heel = new V(0, -sole, -.05).applyQuaternion(t), ball = rest(toes).clone().sub(rest(f)).setY(-sole).applyQuaternion(t), low = Math.min(heel.y, ball.y);
        reach(s + 'UpperLeg', s + 'LowerLeg', f, new V(x, up - low, z), o.seat ? new V(out * .25, 1, .1) : new V(out * .16, .3, 1));
        put(f, t.clone().multiply(restQ[id(f)]));
        // On its ball the toes stay flat.
        put(toes, new Q().setFromEuler(new THREE.Euler(pitch > 0 ? pitch * .25 : pitch, out * .2, 0, 'YXZ')).multiply(restQ[id(toes)]));
      }
      follow();
    };
    legs();
    // Its weight is on the floor: down, or up, until it touches.
    if (o.seat) for (let k = 0; k < 2; k++) { place[0].y -= hind(under, 'y') + .004; follow(); legs(); }
    propped = !!o.seat;
    for (const s of SIDES) {
      const out = s === 'Left' ? 1 : -1, h = o.hands[s], wood = o.at(h.x), near = press[s], goal = o.seat ? new V(h.x, h.y - near, at(s + 'UpperArm').z + h.off) : new V(h.x, h.y, wood + .042 + h.off - near);
      reach(s + 'UpperArm', s + 'LowerArm', s + 'Hand', goal, new V(out, -.1, h.poke), (x, z) => {
        const side = out === 1 ? Math.max(0, x - o.side + .065) : 0, next = Math.max(0, out * x - o.room[s]), deep = o.seat ? 0 : Math.max(0, o.at(x) + .075 - z);
        return side * side + next * next + deep * deep;
      });
      follow();
      // Arms too short for the flat palm lean on the fingers.
      const c = Math.cos(h.turn), n = Math.sin(h.turn), tip = .3 + clamp((near - .02) * 14, 0, 1), palm = (o.seat ? basis(new V(out * n, -tip, c), new V(-out * c, 0, n)) : basis(new V(out * n, -c, .02), new V(-out * c, -n, 0))).multiply(palms[s]).multiply(restQ[id(s + 'Hand')]);
      const fore = at(s + 'Hand').clone().sub(at(s + 'LowerArm')).normalize(), lower = id(s + 'LowerArm'), f0 = rest(s + 'Hand').clone().sub(restP[lower]).normalize();
      const dq = restQ[lower].clone().multiply(world[lower].clone().invert()).multiply(palm).multiply(restQ[id(s + 'Hand')].clone().invert());
      const twist = (((2 * Math.atan2(dq.x * f0.x + dq.y * f0.y + dq.z * f0.z, dq.w) * RAD * out + 150) % 360 + 360) % 360) - 150, off = clamp(twist, -88, 88) - twist, was = wrist.get(s) ?? off;
      wrist.set(s, was + clamp(off - was, -14, 14));
      put(s + 'Hand', palm.premultiply(back.setFromAxisAngle(fore, wrist.get(s)! * out / RAD)));
      follow();
      // The next step puts the skin itself on it: short arms and thick hands leave no gap. Out of it at once, onto it slower.
      press[s] = clamp(near + clamp((o.seat ? hind(grip![s], 'y') : hind(grip![s]) - wood - h.off) * .8, -.08, .02), -.05, o.seat ? .1 : .2);
    }
  }

  const hipsLocal = new V();
  /** An open hand, flat for the wood: every joint of a finger on one line in the plane of the palm. */
  const open = SIDES.flatMap((s) => {
    const spot = (name: string) => restAt(s + name), across = spot('IndexProximal').sub(spot('LittleProximal')).normalize(), normal = spot('MiddleProximal').sub(spot('Hand')).cross(across).normalize();
    const flat = (d: Vec) => d.addScaledVector(normal, -d.dot(normal)).normalize();
    return ['Index', 'Middle', 'Ring', 'Little', 'Thumb'].flatMap((finger) => {
      const names = ['Metacarpal', 'Proximal', 'Intermediate', 'Distal'].map((part) => s + finger + part).filter((name) => born.bones.has(name)), first = names.findIndex((name) => name.endsWith('Proximal'));
      const way = finger === 'Thumb' ? undefined : flat(restAt(names[first + 1]).sub(restAt(names[first])).normalize().addScaledVector(across, { Index: .12, Middle: .02, Ring: -.08, Little: -.2 }[finger]!));
      let above = new Q().setFromRotationMatrix(m.copy(born.bones.get(born.parents.get(names[0])!)!).multiply(new THREE.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z))), last = new Q();
      return names.map((bone, k) => {
        const next = names[k + 1], q = new Q(), p = new V();
        born.bones.get(bone)!.decompose(p, q, size);
        // A last joint has nothing behind it: it goes on along its own middle line.
        const now = next ? restAt(next).sub(p).normalize() : new V(0, 1, 0).applyQuaternion(q);
        if (k >= first || !way) last = new Q().setFromUnitVectors(now, way ?? flat(now.clone()));
        const world = last.clone().multiply(q), here = above.clone().invert().multiply(world);
        above = world;
        return { bone, q: here.toArray() };
      });
    });
  });
  // The palms' own skin with the fingers laid open: what of it comes nearest to wood, wall or floor. Rigid, in the hand's space.
  let grip = grips.get(rig);
  if (!grip) {
    grip = { Left: [], Right: [] };
    const posed = new Map<string, THREE.Matrix4>(), turns = new Map(open.map(({ bone, q }) => [bone, q])), l = new V(), q = new Q(), scale = new V();
    const pose = (name: string): THREE.Matrix4 => {
      const own = turns.get(name), rested = born.bones.get(name)!, up = born.parents.get(name);
      if (!own) return rested;
      let it = posed.get(name);
      if (!it) {
        const under = pose(up!).clone();
        born.bones.get(up!)!.clone().invert().multiply(rested).decompose(l, q, scale);
        posed.set(name, it = under.multiply(new THREE.Matrix4().compose(l, q.fromArray(own), scale)));
      }
      return it;
    };
    for (const s of SIDES) {
      const from = restAt(s + 'Hand'), to = new Q().copy(restQ[id(s + 'Hand')]).invert(), hand = id(s + 'Hand'), fingers = new RegExp(`^${s}(Hand|Thumb|Index|Middle|Ring|Little)`);
      // Towards the palm.
      const down = restAt(s + 'MiddleProximal').sub(from).cross(restAt(s + 'IndexProximal').sub(restAt(s + 'LittleProximal'))).normalize().multiplyScalar(s === 'Left' ? 1 : -1);
      const ahead = restAt(s + 'MiddleProximal').sub(from).normalize(), all: Vec[] = [];
      for (const mesh of rig.meshes) {
        if (!mesh.isSkinnedMesh) continue;
        const { skinIndex, skinWeight, position } = mesh.geometry.attributes, names = mesh.skeleton.bones.map((b) => b.name), ours = names.map((name) => fingers.test(name));
        for (let i = 0; i < position.count; i++) {
          let much = 0;
          for (let k = 0; k < 4; k++) if (ours[skinIndex.getComponent(i, k)]) much += skinWeight.getComponent(i, k);
          if (much < .9) continue;
          const p = new V();
          for (let k = 0; k < 4; k++) {
            const w = skinWeight.getComponent(i, k), n = skinIndex.getComponent(i, k);
            if (w && ours[n]) p.addScaledVector(v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(m.multiplyMatrices(pose(names[n]), mesh.skeleton.boneInverses[n])), w / much);
          }
          p.sub(from);
          all.push(p);
        }
      }
      // Whatever touches first: laid flat, and tilted to any side.
      const wide = down.clone().cross(ahead), first = new Set<Vec>(), way = new V();
      for (let i = 0; i < 13; i++) {
        way.copy(down);
        if (i) way.addScaledVector(ahead, .6 * Math.cos(i * Math.PI / 6)).addScaledVector(wide, .6 * Math.sin(i * Math.PI / 6));
        for (const p of all.map((p) => ({ p, deep: p.dot(way) })).sort((a, b) => b.deep - a.deep).slice(0, i ? 12 : 60)) first.add(p.p);
      }
      grip[s] = [...first].map((p) => ({ low: false, parts: [hand, ...p.applyQuaternion(to).toArray(), 1] }));
    }
    grips.set(rig, grip);
  }
  return {
    open, stand, leg, tallest: rest('LeftUpperArm').y,
    /** Where a joint is, in the model's space. */
    at,
    /** The bones' own turns, in the order of BONES, and the place of the hips, as the rig's nodes want them. */
    write(to: Float32Array) {
      local.forEach((q, i) => (i ? q : back.copy(born.rootQ).invert().multiply(q)).toArray(to, i * 4));
      hipsLocal.copy(place[0]).applyMatrix4(born.root).toArray(to, count * 4);
    },
  };
}
export type Bracer = ReturnType<typeof createBracer>;
/** Numbers of one pose: a turn a bone, and the place of the hips. */
export const POSE_SIZE = BONES.length * 4 + 3;
