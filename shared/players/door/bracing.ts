// M-115b: a body with its back against the door, or sitting with it against the knees of who stands there. From films of a man who is
// pulled and fights it (films.ts); then the trunk is turned as a whole until the back lies on the wood, the feet stand on the floor and
// the hands stop at the wood. In model space: it faces +z, +x is its left, the door is at z = 0 behind it. It works on a small skeleton
// of its own (turns and places, no matrices), so that four of them cost a phone little; the rig is only handed the result.
import * as THREE from 'three';
import type { PlayerRig } from '../rig.ts';
import { BONES, FILMS, TURNS } from './films.ts';

type Bone = typeof BONES[number];
export type Side = 'Left' | 'Right';
export const SIDES = ['Left', 'Right'] as const;
type Film = keyof typeof FILMS;
const { Quaternion: Q, Vector3: V } = THREE;
type Quat = THREE.Quaternion;
type Vec = THREE.Vector3;
const X = new V(1, 0, 0), Y = new V(0, 1, 0), NONE = new Q();
const RAD = 180 / Math.PI;
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const INDEX = new Map<string, number>(BONES.map((name, i) => [name, i]));
const NEXT: Record<string, string> = { UpperArm: 'LowerArm', LowerArm: 'Hand', UpperLeg: 'LowerLeg', LowerLeg: 'Foot' };
const other = (name: string) => name.startsWith('Left') ? 'Right' + name.slice(4) : name.startsWith('Right') ? 'Left' + name.slice(5) : name;

let turns: Int16Array | undefined;
/** The film's turn of a bone from its rest at `frame`; `mirrored`: the other side's. */
function filmed(film: Film, name: string, frame: number, mirrored: boolean) {
  turns ??= new Int16Array(Uint8Array.from(atob(TURNS), (c) => c.charCodeAt(0)).buffer);
  const { from, frames, at } = FILMS[film], f = clamp(frame - from, 0, frames - 1.001), k = Math.floor(f), bone = INDEX.get(mirrored ? other(name) : name)!;
  const read = (n: number) => new Q().fromArray(turns!, (at + (k + n) * BONES.length + bone) * 4).normalize();
  const q = read(0).slerp(read(1), f - k);
  return mirrored ? q.set(q.x, -q.y, -q.z, q.w) : q;
}
/** How high its hips are, in legs. */
function tall(film: Film, frame: number) {
  const { from, hip, leg } = FILMS[film], f = clamp(frame - from, 0, hip.length - 1.001), k = Math.floor(f);
  return (hip[k] + (hip[k + 1] - hip[k]) * (f - k)) / leg;
}

export interface Brace {
  /** The film it strains by and the one of a blow, their frames, and how much of the second there is. */
  hold: Film; f: number; blow: Film; g: number; mix: number; mirrored: boolean;
  /** How far the wood has come in behind them. */
  wall: number;
  /** The blow throws the shoulders forward (radians), the back off the wood (metres), the head (`nod`). */
  whip: number; off: number; nod: number;
  /** How round the back may be, 0 to 1; hollow (metres); turned; how far the knees give. */
  own: number; arch: number; twist: number; drop: number; breath: number;
  /** Where the ankles stand: x, z, and how high the foot is lifted. */
  feet: Record<Side, readonly [number, number, number]>;
  /** The head's turn and nod. */
  look: readonly [number, number];
  /** Half of the room there is for the arms. */
  lane: number;
  /** The arm on this side (1 their left, -1 their right) is next to somebody's; `tight`: the left one is next to the wall. */
  inner: number; tight: boolean;
  /** How far to their left the side wall is, and the leaf's end. */
  side: number; south?: number;
  /** How far the wood has come in at `x`. */
  at?: (x: number) => number;
  /** How much the arms are thrown forward. */
  fling: Record<Side, number>;
  /** On the floor: what the back leans on, how far back, how high the hips are. */
  seat?: { plane: number; lean: number; hip: number };
}

interface Point { low: boolean; /** Bone, offset, weight, one after the other. */ parts: number[] }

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
  const points: (Point & { z: number; y: number; bone: string })[] = [];
  /** The bone of the small skeleton that another one hangs on. */
  const holder = (name: string | undefined): number => name === undefined ? 0 : INDEX.get(name) ?? holder(born.parents.get(name));
  const v = new V(), m = new THREE.Matrix4();
  for (const mesh of rig.meshes) {
    if (!mesh.isSkinnedMesh) continue;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes, step = Math.max(1, Math.floor(position.count / 9000));
    for (let i = 0; i < position.count; i += step) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      const bone = mesh.skeleton.bones[skinIndex.getComponent(i, best)].name;
      if (!/^(Hips|Chest|UpperChest|LeftShoulder|RightShoulder|Head)$/.test(bone)) continue;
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
  const hips = hindmost((p) => p.low, 160), blades = hindmost((p) => !p.low && p.bone !== 'Head' && p.y > above, 160), skull = hindmost((p) => p.bone === 'Head', 160);
  points.length = 0;
  const rows = new Float64Array(count * 3);
  /** The furthest back any of them is. */
  function hind(of: readonly Point[]) {
    world.forEach(({ x, y, z, w }, i) => { rows[i * 3] = 2 * (x * z - y * w); rows[i * 3 + 1] = 2 * (y * z + x * w); rows[i * 3 + 2] = 1 - 2 * (x * x + y * y); });
    let least = Infinity;
    for (const { parts } of of) {
      let z = 0;
      for (let k = 0; k < parts.length; k += 5) { const b = parts[k]; z += parts[k + 4] * (place[b].z + rows[b * 3] * parts[k + 1] + rows[b * 3 + 1] * parts[k + 2] + rows[b * 3 + 2] * parts[k + 3]); }
      least = Math.min(least, z);
    }
    return least;
  }

  const leg = rest('LeftUpperLeg').distanceTo(rest('LeftLowerLeg')) + rest('LeftLowerLeg').distanceTo(rest('LeftFoot')), sole = rest('LeftFoot').y;
  /** What takes this body's limb at rest to where the filmed man's points at rest. */
  const aligned = new Map<string, Quat>();
  function align(film: Film, name: string, mirrored: boolean) {
    const key = film + name + mirrored;
    let q = aligned.get(key);
    if (!q) {
      const part = /(UpperArm|LowerArm|UpperLeg|LowerLeg)$/.exec(name);
      q = new Q();
      if (part) {
        const joints = FILMS[film].rest, theirs = (n: string) => { const p = joints[(mirrored ? other(n) : n) as Bone]; return new V(mirrored ? -p[0] : p[0], p[1], p[2]); };
        const next = name.replace(part[1], NEXT[part[1]]);
        q.setFromUnitVectors(rest(next).clone().sub(rest(name)).normalize(), theirs(next).sub(theirs(name)).normalize());
      }
      aligned.set(key, q);
    }
    return q;
  }
  const frame = (y: Vec, z: Vec) => new Q().setFromRotationMatrix(m.makeBasis(z, y, z.clone().cross(y)));
  const across = (a: Vec, along: Vec) => a.addScaledVector(along, -a.dot(along)).normalize();
  const basis = (f: Vec, a: Vec) => { f.normalize(); across(a, f); return new Q().setFromRotationMatrix(m.makeBasis(f, a, f.clone().cross(a))); };
  const palms = Object.fromEntries(SIDES.map((s) => [s, basis(restAt(s + 'MiddleProximal').sub(rest(s + 'Hand')), restAt(s + 'IndexProximal').sub(restAt(s + 'LittleProximal'))).invert()])) as Record<Side, Quat>;

  /** From one step to the next: the plane each limb folds in, how far the elbow has left it, the forearms' turn. */
  const planes = new Map<string, Vec>(), leaning = new Map<string, number>(), wrist = new Map<Side, number>();
  /** Two bones to a point; `pole`: where the knee or elbow points; `bad`: how much is in the elbow's way at (x, z). */
  function reach(a: string, mid: string, end: string, goal: Vec, pole: Vec, bad?: (x: number, z: number) => number) {
    follow();
    const A = at(a).clone(), l1 = rest(a).distanceTo(rest(mid)), l2 = rest(mid).distanceTo(rest(end)), to = goal.clone().sub(A), L = l1 + l2, far = to.length(), arm = a.endsWith('Arm');
    // An arm is never quite straight; a leg almost.
    const d = !arm ? Math.min(far, L * .995) : far > .88 * L ? (.88 + .095 * (1 - Math.exp(-(far / L - .88) / .095))) * L : far;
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
      // More roll than a shoulder has: the elbow's own play takes the rest of it.
      const u0 = rest(mid).clone().sub(rest(a)).normalize(), dq = restQ[id('UpperChest')].clone().multiply(turned('UpperChest').clone().invert()).multiply(w).multiply(restQ[id(a)].clone().invert());
      const roll = (((2 * Math.atan2(dq.x * u0.x + dq.y * u0.y + dq.z * u0.z, dq.w) * RAD + 180) % 360 + 360) % 360 - 180) * out, much = clamp(roll - 86, 0, 39);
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

  function pose(o: Brace) {
    local.forEach((q, i) => q.copy(localQ[i]));
    // ── the filmed body ──
    const own = {} as Record<Bone, Quat>;
    for (const n of BONES) {
      // Both arms from the free one of the film.
      const mirrored = /Arm|Hand/.test(n) ? n.startsWith('Right') : o.mirrored;
      own[n] = filmed(o.hold, n, o.f, mirrored).multiply(align(o.hold, n, mirrored));
      if (o.mix) own[n].slerp(filmed(o.blow, n, o.g, mirrored).multiply(align(o.blow, n, mirrored)), o.mix);
    }
    {
      const e = new THREE.Euler().setFromQuaternion(own.Hips, 'YXZ'), was = own.Hips.clone().invert();
      own.Hips.setFromEuler(e.set(e.x, e.y * .5, e.z * .3, 'YXZ'));
      const fix = own.Hips.clone().multiply(was);
      for (const n of BONES) if (n !== 'Hips' && !/Neck|Head/.test(n)) own[n].premultiply(fix);
    }
    // A back against wood is straight: the film's round back only comes through as far as `own`.
    for (const n of ['Spine', 'Chest', 'UpperChest', 'LeftShoulder', 'RightShoulder'] as const) own[n] = own.Hips.clone().slerp(own[n], n.endsWith('Shoulder') ? Math.max(.4, o.own) : o.own);

    // ── the trunk against the wood ──
    const lay = (tilt: number, up: number) => {
      const twisted = (k: number) => new Q().setFromAxisAngle(Y, o.twist * k), low = new Q().setFromAxisAngle(X, tilt);
      const high = twisted(1).multiply(new Q().setFromAxisAngle(X, tilt + up)), half = twisted(.5).multiply(new Q().setFromAxisAngle(X, tilt + up * .6));
      for (const n of BONES) {
        const r = restQ[id(n)];
        if (n === 'Neck' || n === 'Head') {
          // The head stays up: most of the trunk's turn is taken back.
          const k = n === 'Head' ? 1 : .4, look = new Q().setFromEuler(new THREE.Euler(o.look[1] * k, o.look[0] * k, 0, 'YXZ'));
          put(n, look.multiply(new Q().setFromAxisAngle(X, (tilt + up) * .5 + o.nod * (n === 'Head' ? 1 : .55))).multiply(own[n].clone().slerp(NONE, .55)).multiply(r));
        } else put(n, (n === 'Hips' || /Leg|Foot|Toes/.test(n) ? low : n === 'Spine' ? half : high).clone().multiply(own[n]).multiply(r));
      }
      follow();
    };
    const height = (tall(o.hold, o.f) * (1 - o.mix) + tall(o.blow, o.g) * o.mix) * leg, spine = rest('UpperChest').y - rest('Hips').y, crotch = rest('Hips').y - rest('LeftUpperLeg').y;
    place[0].copy(restP[0]);
    // The back flat: hips and shoulder blades at the same depth.
    let tilt = 0;
    for (let k = 0; k < 6; k++) { lay(tilt, 0); tilt -= Math.atan2(hind(blades) - hind(hips) + o.arch, spine) * .9; }
    lay(tilt - (o.seat?.lean ?? 0), o.breath * .012 + o.whip);
    const want = new V(0, Math.min(height, leg * .97) - o.drop + crotch + sole, 0);
    if (o.seat) {
      // On the floor: the upper back lies on what is behind it (the knees of the first row).
      want.y = o.seat.hip + crotch - o.drop * .2;
      want.z = place[0].z - hind(blades) + o.seat.plane;
    } else {
      want.z = place[0].z - Math.min(hind(hips), hind(blades)) + o.wall + o.off;
      // Never a leg stretched to its end: the knee would snap.
      const d = rest('LeftUpperLeg').clone().sub(rest('Hips'));
      for (const s of SIDES) {
        const [fx, fz, up] = o.feet[s], dx = fx - (s === 'Left' ? d.x : -d.x), dz = fz - want.z, over = want.y - (sole + up + Math.sqrt(Math.max(.01, (.965 * leg) ** 2 - dx * dx - dz * dz)) - d.y);
        want.y -= over > .03 ? over : over > -.03 ? (over + .03) ** 2 / .12 : 0;
      }
    }
    place[0].copy(want);
    follow();
    // The back of the head (and of a hat) stops at the wood too.
    if (!o.seat) for (let k = 0; k < 4; k++) {
      const deep = o.wall + .012 - hind(skull);
      if (deep <= 0) break;
      put('Neck', new Q().setFromAxisAngle(X, Math.min(.5, deep / .3)).multiply(turned('Neck')));
      follow();
    }

    // ── the legs ──
    for (const s of SIDES) {
      const [x, z, up] = o.feet[s], out = s === 'Left' ? 1 : -1;
      reach(s + 'UpperLeg', s + 'LowerLeg', s + 'Foot', new V(x, sole + up, z), o.seat ? new V(out * .3, 1, .1) : new V(out * .22, .25, 1));
      put(s + 'Foot', new Q().setFromEuler(new THREE.Euler(up * 3, out * .16, 0, 'YXZ')).multiply(restQ[id(s + 'Foot')]));
      put(s + 'Toes', new Q().setFromAxisAngle(Y, out * .16).multiply(restQ[id(s + 'Toes')]));
    }
    follow();

    // ── the hands: they stop at the wood, inside their own lane, palms to it ──
    for (const s of SIDES) {
      const out = s === 'Left' ? 1 : -1, hand = at(s + 'Hand'), hip = at('Hips'), low = hip.y - .05, close = out === 1 && o.side < .4;
      const goal = new V(out * Math.max(.19, o.lane + clamp((Math.abs(hand.x) - .3) * .2, -.03, .02)), low + clamp((hand.y - low) * .35, -.05, .12), o.wall + .06 + Math.max(0, o.off) * .5);
      // No room for a flung arm next to the wall.
      const thrown = o.fling[s] * (o.seat && close ? .25 : 1);
      // The arm next to the neighbour hangs long and close, its hand low on the wood: no elbow in anybody.
      const near = o.inner === out || o.tight && out === 1;
      if (near) { goal.x = out * .25; goal.y -= .2; } else goal.y -= .05;
      if (o.south !== undefined) goal.x = Math.min(goal.x, o.south);
      if (o.at) goal.z = o.at(goal.x) + .064 + Math.max(0, o.off) * .4;
      if (o.seat) goal.set(out * (near ? .2 : o.lane + .05), .08, hip.z - .06);
      goal.z += (o.seat ? .3 : .2) * thrown;
      goal.y += (o.seat ? .22 : .16) * thrown;
      if (!near) goal.x += out * .05 * thrown;
      if (out === 1) goal.x = Math.min(goal.x, o.side - (o.seat ? .09 : .06));
      reach(s + 'UpperArm', s + 'LowerArm', s + 'Hand', goal, near ? new V(out * (o.seat ? .3 : .12), 0, -.3) : new V(out * .8, 0, .12), (x, z) => {
        const side = out === 1 ? Math.max(0, x - o.side + .065) : 0, next = near ? Math.max(0, out * x - .27) : 0, wood = o.seat || !o.at ? 0 : Math.max(0, o.at(x) + .068 - z);
        return side * side + next * next + wood * wood;
      });
      follow();
      // The palm on the wood, fingers down, thumb towards the body; on the floor the fingers forward.
      const fore = at(s + 'Hand').clone().sub(at(s + 'LowerArm')).normalize();
      const fingers = o.seat ? new V(out * (close ? .1 : .7), -.62, 1).normalize().lerp(fore, Math.min(1, thrown * 1.6) * .85) : new V(fore.x * .6 + out * .05, -1, .08);
      const palm = basis(fingers, new V(-out, 0, .06)).multiply(palms[s]).multiply(restQ[id(s + 'Hand')]);
      // A forearm turns 85 degrees and no more: the rest of the turn is left out, the palm comes off the flat.
      const lower = id(s + 'LowerArm'), f0 = rest(s + 'Hand').clone().sub(restP[lower]).normalize();
      const dq = restQ[lower].clone().multiply(world[lower].clone().invert()).multiply(palm).multiply(restQ[id(s + 'Hand')].clone().invert());
      const twist = (((2 * Math.atan2(dq.x * f0.x + dq.y * f0.y + dq.z * f0.z, dq.w) * RAD * out + 150) % 360 + 360) % 360) - 150, off = clamp(twist, -85, 85) - twist, was = wrist.get(s) ?? off;
      wrist.set(s, was + clamp(off - was, -14, 14));
      put(s + 'Hand', palm.premultiply(back.setFromAxisAngle(fore, wrist.get(s)! * out / RAD)));
    }
    follow();
  }

  const hipsLocal = new V();
  return {
    pose,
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
