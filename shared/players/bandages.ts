// M-173: the TV party. The caller keeps only the last death of each guest.
import * as THREE from 'three';
import type { Character } from '../constants.ts';
import CASTS from './casts.json' with { type: 'json' };

import { INJURY, type Death, type Injury } from './injury.ts';
export { INJURY, type Death, type Injury };

// Measurements of the TV meshes in bone space, in mm. +Y runs down a limb.
// The limbs in plaster are in casts.json (tools/bandages/fit.mjs).
interface Fit {
  // Bottom, top, centre, depth scale, then radii every 30 degrees from the forehead.
  head: [number, number, number, number, number[], number[]];
  // Centre on the closed lid, half width and half height.
  eye: [number, number, number, number, number];
}
const FIT: Record<Character, Fit> = {
  alex: {
    head: [95, 143, 26, 1.27, [94, 93, 86, 87, 94, 94, 92, 97, 98, 93, 89, 95], [80, 81, 78, 82, 90, 91, 82, 92, 95, 87, 80, 81]],
    eye: [33, 64, 123, 28, 21],
  },
  rada: {
    head: [110, 155, 28, 1.25, [116, 109, 105, 111, 110, 99, 98, 100, 113, 116, 108, 111], [84, 85, 90, 106, 113, 106, 107, 108, 116, 111, 93, 86]],
    eye: [34, 77, 158, 27, 21],
  },
  marica: {
    head: [90, 143, 39, 1.26, [105, 104, 94, 91, 100, 101, 97, 105, 107, 98, 97, 106], [87, 87, 86, 89, 96, 97, 90, 100, 104, 97, 90, 89]],
    eye: [34, 55, 150, 31, 24],
  },
  klax: {
    head: [86, 131, 18, 1.3, [94, 91, 83, 79, 87, 88, 87, 95, 99, 93, 90, 95], [78, 76, 76, 77, 85, 86, 78, 91, 96, 91, 84, 82]],
    eye: [29, 56, 116, 26, 20],
  },
};

const { lerp } = THREE.MathUtils;
type Point = [number, number, number];
function surface(cols: number, rows: number, point: (u: number, v: number) => Point) {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols, v = j / rows, a = j * (cols + 1) + i, b = a + cols + 1;
    pos.push(...point(u, v));
    uv.push(u, v);
    if (i < cols && j < rows) index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.scale(.001, .001, .001);
  geo.computeVertexNormals();
  return geo;
}

// Turn the ends in over the clothing. The last ring is hidden inside the limb.
function wrap(ring: (a: number, t: number, inset: number) => Point) {
  const rim = .07;
  const edge = [[rim, .31], [0, .055], [rim, 0], [.12, 0], [.25, 0], [.38, 0], [.5, 0]];
  return surface(36, 12, (u, v) => {
    const [t, inset] = edge[Math.round(12 * Math.min(v, 1 - v))];
    return ring((u - .5) * 2 * Math.PI, v > .5 ? 1 - t : t, inset);
  });
}

function headband(who: Character) {
  const [low, high, z, depth, bottom, top] = FIT[who].head;
  return wrap((a, t, inset) => {
    const at = (a * 6 / Math.PI + 12) % 12, i = Math.floor(at);
    const radius = (r: number[]) => lerp(r[i], r[(i + 1) % 12], at - i);
    const r = lerp(radius(bottom), radius(top), t) * (1 - inset);
    // Wrap the crown above Rada's sloping brim, which hides the forehead.
    const tilt = who === 'rada' ? .42 * r * Math.cos(a) : 5 * Math.sin(a);
    return [r * Math.sin(a), lerp(low, high, t) + tilt, z + depth * r * Math.cos(a)];
  });
}

type Ring = readonly number[];
/** The centre and the radius at `a` of the measured rings, `t` of the way through them. */
function measured(rows: readonly Ring[], t: number, a: number): [x: number, z: number, r: number] {
  const at = THREE.MathUtils.clamp(t, 0, 1) * (rows.length - 1), i = Math.min(Math.floor(at), rows.length - 2), around = rows[0].length - 2;
  const turn = THREE.MathUtils.euclideanModulo(a / (2 * Math.PI) * around, around), j = Math.floor(turn), k = turn - j;
  const of = (row: Ring) => lerp(row[2 + j], row[2 + (j + 1) % around], k);
  return [lerp(rows[i][0], rows[i + 1][0], at - i), lerp(rows[i][1], rows[i + 1][1], at - i), lerp(of(rows[i]), of(rows[i + 1]), at - i)];
}
/** By hand, not by machine: a millimetre or two of thumb marks. */
const uneven = (a: number, along: number) => .9 * Math.sin(2 * a + along / 47) + .8 * Math.sin(3 * a - along / 38 + 1.3);

/** The way over an end: how far along from it, and how far out: from inside, round the roll of cotton, onto the plaster. */
const ROLL = [[14, -9], [1, -6], [-3, -2.5], [-4, 1], [-1, 3.4], [4, 3.6], [8, 2], [10, 0]];
/** A shell along a limb; `point`: at angle `a`, `along` mm of the way, `out` of its surface. */
function shell(length: number, cols: number, body: number, point: (a: number, along: number, out: number) => Point) {
  const way = [...ROLL];
  for (let i = 1; i < body; i++) way.push([lerp(10, length - 10, i / body), 0]);
  for (const [along, out] of [...ROLL].reverse()) way.push([length - along, out]);
  const last = way.length - 1;
  const geo = surface(cols, last, (u, v) => { const [along, out] = way[Math.round(v * last)]; return point((u - .5) * 2 * Math.PI, along, out); });
  const { uv, normal } = geo.attributes;
  for (let j = 0; j <= last; j++) {
    const a = j * (cols + 1), b = a + cols, n = new THREE.Vector3();
    for (let i = a; i <= b; i++) uv.setY(i, THREE.MathUtils.clamp(way[j][0] / length, 0, 1));
    // One skin where it closes.
    n.set(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
    for (const i of [a, b]) normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}
const smooth = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);

/** Under the elbow, over the wrist and the hand to the knuckles, on the palm to its crease; the thumb comes out at the side. */
function armCast(who: Character) {
  const { from, to, slant, rows, wrist } = CASTS[who].arm, length = to - from - 4, under = 'cuff' in CASTS[who].arm ? 18 : 0;
  return shell(length - under, 28, 24, (a, way, out) => {
    const along = way + under, t = along / length, [x, z, r] = measured(rows, t, a);
    // The plaster bridges the hollows of the hand, and is thicker there.
    const palm = smooth((from + along - wrist + 10) / 40), flat = palm * 23 * Math.abs(Math.cos(a));
    const R = Math.max(r, flat) + 6 + uneven(a, along) + out, side = Math.sin(a), deep = Math.cos(a);
    // The end follows the knuckles, and gives way to the fingers inside.
    const end = t * t * t * (slant * side / 2 - (deep < 0 ? 22 * smooth(-deep * 1.6) : 0));
    return [x + R * side, from + along + end, z + R * deep];
  });
}

/** Where the foot in plaster is, in mm from the ankle: its heel, the edge at the toes and the tips of them (the front is -Z). */
const FOOT = { heel: 68, edge: -146, toes: -196, wide: 47, middle: 6 };
/** Under the knee, over the heel at a right angle, to the toes. */
function legCast(who: Character) {
  const { from, ankle, sole, rows } = CASTS[who].leg, bend = .84 * ankle, shin = bend - from;
  // Round the front of the ankle the rings turn like the pages of a book.
  const crease = [ankle - 12, -34], turn = 130, foot = crease[1] - FOOT.edge, length = shin + turn + foot, floor = ankle + sole;
  // Under a rolled trouser leg it begins out of sight.
  const under = 'cuff' in CASTS[who].leg ? 28 : 0;
  return shell(length - under, 32, 40, (a, way, out) => {
    const along = way + under;
    const side = Math.sin(a), back = Math.cos(a), rough = uneven(a, along);
    const calf = (t: number): Point => { const [x, z, r] = measured(rows, t, a), R = r + 7 + rough + out; return [x + R * side, from + shin * t, z + R * back]; };
    if (along <= shin - 25) return calf(along / shin);
    // Its shape as a ring: across, and from the crease (0) to the back of the heel or the sole (1).
    const book = (share: number): Point => {
      const f = share * Math.PI / 2, deep = 1 / ((Math.cos(f) / (FOOT.heel - crease[1])) ** 5 + (Math.sin(f) / (floor - crease[0])) ** 5) ** .2;
      const d = (deep / 2 + 3) * (1 + back) + (rough + out) * back - 6, w = 45 - 4 * Math.sin(Math.PI * share) + rough + out;
      return [FOOT.middle + w * side, crease[0] + d * Math.sin(f), crease[1] + d * Math.cos(f)];
    };
    if (along < shin + turn) {
      const share = (along - shin) / turn, [x, y, z] = book(Math.max(share, 0));
      if (along > shin + 25) return [x, Math.min(y, floor + out), z];
      const k = smooth((along - shin + 25) / 50), it = calf(along / shin);
      return [lerp(it[0], x, k), lerp(it[1], y, k), lerp(it[2], z, k)];
    }
    const t = (along - shin - turn) / foot, [, y0] = book(1), top = lerp(crease[0] - 6, floor - 53, t ** .8), h = (floor - top) / 2;
    const box = (n: number) => Math.sign(n) * Math.abs(n) ** .8, wide = lerp(45, FOOT.wide + 3, smooth(t));
    const y = floor - h + (h + rough * .5 + out) * box(back), k = smooth(t * 5);
    // The sole reaches further than the back of the foot.
    return [FOOT.middle + (wide + rough + out) * box(side), Math.min(lerp(y0, y, k), floor + Math.min(out, 0)), crease[1] - t * foot + t * t * (6 - 16 * back)];
  });
}

/** The end of the cloth that was cut or pushed up, rolled over once. */
function cuff(who: Character, limb: 'arm' | 'leg') {
  const it = CASTS[who][limb] as { cuff?: { from: number; to: number; rows: number[][] } };
  if (!it.cuff) return;
  const { from, to, rows } = it.cuff, long = to - from;
  const way = [[0, -3], [.03, 3], [.12, 6], [.35, 7], [.5, 5.5], [.62, 7.5], [.85, 7.5], [.97, 5], [1, 0], [.94, -9], [.8, -22]];
  return surface(28, way.length - 1, (u, v) => {
    const a = u * 2 * Math.PI, [t, out] = way[Math.round(v * (way.length - 1))], [x, z, r] = measured(rows, t, a);
    const R = r + out + 1.6 * Math.sin(3 * a + 5 * t) + 1.1 * Math.sin(7 * a - 9 * t);
    return [x + R * Math.sin(a), from + long * t + 3 * Math.sin(2 * a + 1), z + R * Math.cos(a)];
  });
}

/** The toes that look out of it: the big one is on the inside. */
function toes(who: Character) {
  const { ankle, sole } = CASTS[who].leg, floor = ankle + sole - 7;
  const parts = ([[-27, 11.5, -196], [-6, 8.5, -195], [10, 8, -189], [25, 7.7, -181], [39, 7.5, -171]] as const).map(([x, r, tip]) =>
    new THREE.SphereGeometry(1, 12, 8).scale(r, r * .95, 27).rotateX(.1).translate(FOOT.middle + x, floor - r - 2, tip + 27));
  parts.push(new THREE.SphereGeometry(1, 16, 8).scale(43, 17, 34).translate(FOOT.middle, floor - 19, FOOT.edge + 6));
  return joined(parts);
}
function joined(parts: THREE.BufferGeometry[]) {
  const pos: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  for (const part of parts) {
    const base = pos.length / 3, { position, normal: n, uv: t } = part.attributes;
    pos.push(...position.array); normal.push(...n.array); uv.push(...t.array);
    index.push(...Array.from(part.index!.array, (i) => i + base));
    part.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo.scale(.001, .001, .001);
}
/** What the plaster is in the place of: the shoe and the trouser leg, or the sleeve, and the skin of the forearm. Not drawn: their triangles go to the
 *  end of the list. */
function undress(model: THREE.Object3D, limb: 'arm' | 'leg', from: number) {
  const lower = limb === 'arm' ? 'LeftLowerArm' : 'LeftLowerLeg', back: (() => void)[] = [];
  let cloth: { mesh: THREE.SkinnedMesh; uv: [number, number] } | undefined;
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const { index, attributes: { position, skinIndex, skinWeight, uv } } = mesh.geometry, bones = mesh.skeleton.bones;
    const skin = /Hands|_Arms|Skin/.test(mesh.name + (mesh.material as THREE.Material).name), own = bones.findIndex((b) => b.name === lower);
    // The hand itself stays; a sleeve may hang on it.
    const under = limb === 'leg' ? /^Left(LowerLeg|Foot|Toes)/ : skin ? /^LeftLowerArm/ : /^Left(LowerArm|Hand)/, its = bones.map((b) => under.test(b.name));
    if (!index || own < 0 || mesh.geometry.drawRange.count !== Infinity) return;
    const space = mesh.skeleton.boneInverses[own].clone().multiply(mesh.bindMatrix), p = new THREE.Vector3();
    const off = Array.from({ length: position.count }, (_, i) => {
      let mine = 0;
      for (let k = 0; k < 4; k++) if (its[skinIndex.getComponent(i, k)]) mine += skinWeight.getComponent(i, k);
      if (mine < (skin ? .9 : .3)) return false;
      const y = p.fromBufferAttribute(position, i).applyMatrix4(space).y * 1000;
      if (!cloth && uv && !skin && Math.abs(y - from) < 40) cloth = { mesh, uv: [uv.getX(i), uv.getY(i)] };
      // At a bent elbow the skin would come through the plaster's edge.
      return y > (skin && limb === 'arm' ? 56 : from);
    });
    const keep: number[] = [], hide: number[] = [], was = index.array.slice();
    for (let i = 0; i < index.count; i += 3) {
      const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      (t.some((v) => off[v]) ? hide : keep).push(...t);
    }
    if (!hide.length) return;
    index.array.set([...keep, ...hide]); index.needsUpdate = true;
    mesh.geometry.setDrawRange(0, keep.length);
    back.push(() => { index.array.set(was); index.needsUpdate = true; mesh.geometry.setDrawRange(0, Infinity); });
  });
  return { cloth, dress() { for (const one of back) one(); } };
}

// Depth relative to the shut lid, from cheek to brow. The pad follows the hollow
// beside the nose and rises a few mm in two soft rolls either side of the crease.
const LID = [
  [29, 14, 4, 0, -3, -4, -7, -12, -20],
  [23, 6, -2, -3, -4, -5, -8, -14, -23],
  [16, -1, -4, -1, 0, 0, -4, -11, -22],
  [14, 11, 9, 6, 4, 2, -2, -9, -24],
  [13, 12, 10, 7, 4, 0, -5, -14, -30],
];
function swelling(who: Character) {
  const [x, y, z, w, h] = FIT[who].eye;
  return surface(16, 12, (u, v) => {
    const i = Math.min(7, Math.floor(8 * u)), j = Math.min(3, Math.floor(4 * v));
    const at = (row: number[]) => lerp(row[i], row[i + 1], 8 * u - i);
    const depth = lerp(at(LID[j]), at(LID[j + 1]), 4 * v - j);
    const a = u * 2 - 1, b = v * 2 - 1, fold = b + .09 - .28 * a * a;
    const puff = Math.max(0, 1 - a * a - b * b) * (6 - 3 * Math.exp(-60 * fold * fold));
    return [x + a * w, y + b * h, z + depth + 1.5 + puff];
  });
}

/** Dried plaster: strips laid slantwise over each other, chalky and rubbed off here and there, cotton at both ends, and a friend's quick smiley
 *  in blue ink. 512 for a third of a metre each way. */
function plasterPicture(c: CanvasRenderingContext2D, w: number, h: number, kind: Injury) {
  let seed = 7;
  const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.fillStyle = '#f0eee7'; c.fillRect(0, 0, w, h);
  for (let y = -60; y < h + 60; y += 52) {
    // The edge of a strip: a soft shadow under a frayed line.
    const shade = c.createLinearGradient(0, y, 0, y + 22);
    shade.addColorStop(0, '#b9b5aa66'); shade.addColorStop(1, '#b9b5aa00');
    c.save(); c.transform(1, 52 / w, 0, 1, 0, 0); c.fillStyle = shade; c.fillRect(0, y, w, 22);
    for (let x = 0; x < w; x += 5) { c.fillStyle = chance() < .5 ? '#fffefa' : '#cfcbc0'; c.fillRect(x, y - 1 + chance() * 3, 6, 1.5); }
    c.restore();
  }
  for (let i = 0; i < 700; i++) {
    c.fillStyle = chance() < .55 ? '#ffffff30' : '#a29d9020';
    c.beginPath(); c.ellipse(chance() * w, chance() * h, 2 + chance() * 16, 1 + chance() * 5, chance() * 3, 0, 7); c.fill();
  }
  for (const y of [0, h - 15]) { c.fillStyle = '#fffdf8'; c.fillRect(0, y, w, 15); for (let x = 0; x < w; x += 7) { c.fillStyle = '#d9d3c755'; c.fillRect(x, y, 2 + chance() * 2, 15); } }
  const leg = kind === 'leg';
  // On the outside: for the arm half way to the wrist, for the leg on the shin.
  c.translate(leg ? w * .87 : w * .56, h * (leg ? .7 : .63)); c.rotate(Math.PI + (leg ? .16 : -.2)); c.scale(leg ? 1.35 : 1.5, leg ? 1 : 1.35);
  c.strokeStyle = '#426594'; c.lineWidth = 3.4; c.lineCap = 'round';
  c.beginPath(); c.ellipse(0, 0, 27, 26, .17, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(0, 0, 16, .35, 2.7); c.stroke();
  for (const x of [-9, 7]) { c.beginPath(); c.moveTo(x, -12); c.lineTo(x, -6); c.stroke(); }
}

function picture(kind: Injury) {
  // Geometry and lifecycle tests also run in Node without a DOM.
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'), eye = kind === 'eye', head = kind === 'head';
  const w = canvas.width = eye ? 128 : 512, h = canvas.height = eye ? 128 : head ? 64 : 512;
  const c = canvas.getContext('2d')!;
  if (eye) {
    c.translate(64, 64);
    // Blood under the skin: brown and dark red more than violet, blotched, deepest under the eye and by the nose, yellowish at its edge.
    const spot = (x: number, y: number, r: number, colour: string, alpha: string) => {
      const shade = c.createRadialGradient(x, y, 0, x, y, r);
      shade.addColorStop(0, colour + alpha); shade.addColorStop(1, colour + '00');
      c.fillStyle = shade; c.fillRect(-64, -64, 128, 128);
    };
    spot(0, 0, 66, '#8a6242', 'a0');
    spot(4, 2, 52, '#6d3436', 'd0');
    for (const [x, y, r, colour, alpha] of [[-16, 15, 30, '#3a1a22', 'e0'], [14, 19, 25, '#4a2230', 'c8'], [26, -10, 22, '#5c2a30', 'b0'], [-27, -8, 21, '#472033', 'b8'], [2, -18, 20, '#54283a', 'a0'],
      [-4, 33, 15, '#5b2b2c', '90'], [36, 14, 13, '#4c2126', '80'], [-38, 20, 12, '#6b3a2c', '80']] as const) spot(x, y, r, colour, alpha);
    // It runs out before the patch ends.
    const edge = c.createRadialGradient(0, 0, 34, 0, 0, 62);
    edge.addColorStop(0, '#000f'); edge.addColorStop(1, '#0000');
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = edge; c.fillRect(-64, -64, 128, 128);
    c.globalCompositeOperation = 'source-over';
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(-37, 0); c.quadraticCurveTo(0, 12, 37, 0);
    c.strokeStyle = '#1f1215'; c.lineWidth = 6; c.stroke();
  } else if (!head) plasterPicture(c, w, h, kind);
  else {
    c.fillStyle = '#faf9f3'; c.fillRect(0, 0, w, h);
    // Fine cotton weave, overlapping turns and a folded edge.
    c.fillStyle = '#999ead22';
    for (let x = 0; x < w; x += 3) c.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    for (let y = -24; y < h + 24; y += 24) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 24);
      c.strokeStyle = '#b8bec888'; c.lineWidth = 2; c.stroke();
      c.translate(0, 2); c.strokeStyle = 'white'; c.stroke(); c.translate(0, -2);
    }
    for (const y of [0, h - 10]) {
      c.fillStyle = '#c9cdd4'; c.fillRect(0, y, w, 10);
      c.fillStyle = '#fffefa'; c.fillRect(0, y + 1, w, 8);
    }
    // Two strips of tape holding down the loose end.
    c.translate(w * .59, h / 2); c.rotate(.28);
    for (const x of [-10, 4]) {
      c.fillStyle = '#b9b4a9'; c.fillRect(x, -19, 9, 40);
      c.fillStyle = '#f2e7cd'; c.fillRect(x, -20, 8, 39);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const SHUT = { blink_L: 1 } as const, OPEN = {} as const;
/** Make it while the model is at rest. */
export function createBandages(model: THREE.Object3D, who: Character) {
  const bone = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error('Bandages: missing ' + name + ' on ' + who);
    return found;
  };
  const head = bone('Head'), arm = bone('LeftLowerArm'), leg = bone('LeftLowerLeg'), hand = bone('LeftHand');
  const straight = new THREE.Quaternion(...CASTS[who].arm.hand as [number, number, number, number]).normalize();
  // The thumb is in the plaster up to its middle: it keeps still.
  const thumb = ['Proximal', 'Intermediate'].flatMap((part) => model.getObjectByName('LeftThumb' + part) ?? []).map((it) => ({ it, q: it.quaternion.clone() }));
  let active: Injury | undefined, meshes: THREE.Mesh[] = [], own: THREE.Material[] = [], dress: (() => void) | undefined;
  function clear() {
    for (const mesh of meshes) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    for (const material of own as THREE.MeshStandardMaterial[]) { material.map?.dispose(); material.dispose(); }
    dress?.();
    meshes = []; own = []; dress = undefined;
  }
  function add(name: string, to: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name; to.add(mesh); meshes.push(mesh);
  }
  /** In the one colour of a place on the player's own picture. */
  function like(name: string, to: THREE.Object3D, geometry: THREE.BufferGeometry, { mesh, uv }: { mesh: THREE.SkinnedMesh; uv: [number, number] }) {
    const at = geometry.attributes.uv;
    for (let i = 0; i < at.count; i++) at.setXY(i, ...uv);
    add(name, to, geometry, mesh.material as THREE.Material);
  }
  function show(next: Injury | undefined) {
    if (next === active) return;
    clear();
    active = next;
    if (!next) return;
    const eye = next === 'eye', material = new THREE.MeshStandardMaterial({ map: picture(next), roughness: .92, transparent: eye, depthWrite: !eye });
    own.push(material);
    if (next === 'eye' || next === 'head') { add('Bandage_' + next, head, eye ? swelling(who) : headband(who), material); return; }
    const to = next === 'arm' ? arm : leg, rolled = cuff(who, next);
    add('Bandage_' + next, to, next === 'arm' ? armCast(who) : legCast(who), material);
    const { cloth, dress: again } = undress(model, next, next === 'arm' ? 70 : 100);
    dress = again;
    if (rolled && cloth) like('Bandage_cuff', to, rolled, cloth); else rolled?.dispose();
    if (next === 'leg') {
      const skin = palmOf(model);
      if (skin) like('Bandage_toes', to, toes(who), skin);
    }
  }

  const V = () => new THREE.Vector3(), turned = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion()), where = (o: THREE.Object3D) => o.getWorldPosition(V());
  /** The stiff leg: a foot at a right angle stands flat only under an upright shin. Near `floor` the shin comes upright and the thigh follows from the
   *  hip, as somebody in plaster stands and sits; a foot in the air stays as it was. Never through the floor. */
  function stand(floor: number) {
    const thigh = leg.parent!, foot = bone('LeftFoot'), { ankle, sole } = CASTS[who].leg, size = where(leg).distanceTo(where(foot)) / (ankle / 1000);
    const corners = [[-45, FOOT.heel], [55, FOOT.heel], [-45, FOOT.edge - 20], [55, FOOT.edge - 20]].map(([x, z]) => V().set(x, sole, z).multiplyScalar(size / 1000));
    const deepest = (q: THREE.Quaternion) => Math.min(...corners.map((p) => p.clone().applyQuaternion(q).y));
    const now = turned(leg), hip = where(thigh), knee = where(leg), low = where(foot).y + deepest(now) - floor;
    const planted = 1 - THREE.MathUtils.smoothstep(low, .02, .12);
    if (planted <= 0) return;
    const back = V().set(0, 0, 1).applyQuaternion(now).setY(0), down = V().set(0, -1, 0);
    if (back.lengthSq() < 1e-4) back.set(0, 1, 0).applyQuaternion(now).setY(0);
    back.normalize();
    const upright = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(down.clone().cross(back), down, back));
    const q = now.clone().slerp(upright, planted), rest = floor - deepest(q);
    const ankleY = Math.max(THREE.MathUtils.lerp(where(foot).y, rest, planted), rest);
    const kneeY = ankleY - V().set(0, 1, 0).applyQuaternion(q).y * ankle / 1000 * size;
    const old = knee.clone().sub(hip), long = old.length(), drop = THREE.MathUtils.clamp(hip.y - kneeY, -long, long), out = old.clone().setY(0);
    // A knee goes forward, never back: else it would jump from one side of the hip to the other.
    const ahead = V().set(0, 0, 1).applyQuaternion(turned(model)).setY(0).normalize(), forward = out.dot(ahead);
    out.addScaledVector(ahead, Math.max(forward, .1) - forward);
    out.normalize().multiplyScalar(Math.sqrt(long * long - drop * drop)).setY(-drop);
    const swing = new THREE.Quaternion().setFromUnitVectors(old.normalize(), out.normalize());
    thigh.quaternion.copy(turned(thigh.parent!).invert().multiply(swing.multiply(turned(thigh))));
    thigh.updateMatrixWorld(true);
    leg.quaternion.copy(turned(thigh).invert().multiply(q));
    leg.updateMatrixWorld(true);
  }
  return {
    show,
    /** After every pose of the body, before its clothes settle (Body.done): what is in plaster does not bend. `floor`: its height in the world. */
    settle(floor = 0) {
      if (active === 'arm') {
        hand.quaternion.copy(straight);
        for (const { it, q } of thumb) it.quaternion.copy(q);
        hand.updateMatrixWorld(true);
      } else if (active === 'leg') stand(floor);
    },
    /** Pass as Body.feel's over on every frame, after any other expression. */
    get over(): Readonly<Record<string, number>> { return active === 'eye' ? SHUT : OPEN; },
    dispose() { show(undefined); },
  };
}
/** The back of the left hand: the colour of the toes. */
function palmOf(model: THREE.Object3D) {
  let found: { mesh: THREE.SkinnedMesh; uv: [number, number] } | undefined;
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (found || !mesh.isSkinnedMesh || !/Hands/.test(mesh.name)) return;
    const { position, skinIndex, skinWeight, uv } = mesh.geometry.attributes, own = mesh.skeleton.bones.findIndex((b) => b.name === 'LeftHand');
    const space = mesh.skeleton.boneInverses[own].clone().multiply(mesh.bindMatrix), p = new THREE.Vector3();
    let best = -Infinity;
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) !== own || skinWeight.getX(i) < .8) continue;
      p.fromBufferAttribute(position, i).applyMatrix4(space);
      const good = p.z - Math.abs(p.y - .07) - Math.abs(p.x + .01);
      if (good > best) { best = good; found = { mesh, uv: [uv.getX(i), uv.getY(i)] }; }
    }
  });
  return found;
}
