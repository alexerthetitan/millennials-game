// M-087: the Proprietara's armchair, her Electronica television and its stand, after photographs of Romanian flats of the
// seventies and eighties. One picture for all of it (parlour.webp): cloth, lace, the set's panel, two woods. Everything is
// built once, when the flat loads. Metres; +z is the front; the floor is y 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type V = [number, number, number];
/** The picture's parts in its pixels (1024 wide): left, top, width, height, and how many pixels a metre is. */
const PART = {
  cloth: { x: 0, y: 0, w: 1024, h: 640, metre: 1067 }, veneer: { x: 640, y: 640, w: 384, h: 256, metre: 560 },
  mahogany: { x: 0, y: 896, w: 1024, h: 128, metre: 1000 }, panel: { x: 512, y: 640, w: 128, h: 256, metre: 0 }, lace: { x: 0, y: 640, w: 512, h: 256, metre: 0 },
} as const;
type Part = keyof typeof PART;
/** `u`, `v`: 0 to 1 across the part, from its lower left corner; two pixels stay free along its edge. */
const place = (part: Part, u: number, v: number): [number, number] => {
  const p = PART[part], in01 = (t: number) => Math.max(0, Math.min(1, t));
  return [(p.x + 2 + (p.w - 4) * in01(u)) / 1024, 1 - (p.y + 2 + (p.h - 4) * (1 - in01(v))) / 1024];
};

interface Block {
  at: V; size: V;
  /** The rounding of its edges, and in how many steps. */
  r?: number; steps?: number;
  /** Cuts across each side between the roundings: a side that bends needs some. */
  cuts?: V;
  part: Part | 'plain'; color?: string;
  /** Turns the grain a quarter: it runs up instead of across. */
  up?: boolean;
  /** Moves the picture on the thing, in metres. */
  shift?: [number, number];
  bend?: (p: THREE.Vector3) => void;
  /** Light where something else is close: 0 to 1. */
  shade?: (p: THREE.Vector3) => number;
  /** Sides nobody sees: any of 'xXyYzZ' (small: the lower one). */
  without?: string;
}
/** A block with round edges, smooth all over, its picture laid flat on each side. */
function block({ at, size, r = .01, steps = 2, cuts = [1, 1, 1], part, color = '#ffffff', up = false, shift = [0, 0], bend, shade, without = '' }: Block) {
  const half = size.map((s) => s / 2), round = Math.min(r, ...half.map((h) => h * .98)), inner = half.map((h) => h - round);
  const line = (axis: number) => {
    const edge = Array.from({ length: steps }, (_, i) => round * Math.tan(Math.PI / 4 * (1 - i / steps))), flat = cuts[axis];
    return [...edge.map((e) => -inner[axis] - e), ...Array.from({ length: flat + 1 }, (_, i) => -inner[axis] + 2 * inner[axis] * i / flat), ...edge.reverse().map((e) => inner[axis] + e)];
  };
  const position: number[] = [], uv: number[] = [], normal: number[] = [], index: number[] = [], p = new THREE.Vector3(), n = new THREE.Vector3(), lines = [line(0), line(1), line(2)];
  // Each side: its own axis, then the picture's across and up.
  for (const [axis, a, b, names] of [[0, 2, 1, 'xX'], [1, 0, 2, 'yY'], [2, 0, 1, 'zZ']] as const) for (const sign of [-1, 1]) {
    if (without.includes(names[sign < 0 ? 0 : 1])) continue;
    const from = position.length / 3, across = lines[a], high = lines[b];
    for (const vb of high) for (const va of across) {
      const q: V = [0, 0, 0];
      q[axis] = sign * half[axis]; q[a] = va; q[b] = vb;
      const core = q.map((v, i) => Math.max(-inner[i], Math.min(inner[i], v)));
      n.set(q[0] - core[0], q[1] - core[1], q[2] - core[2]).normalize();
      p.set(core[0], core[1], core[2]).addScaledVector(n, round);
      p.x += at[0]; p.y += at[1]; p.z += at[2];
      const { metre, w, h } = part === 'plain' ? { metre: 0, w: 1, h: 1 } : PART[part], s = up ? vb : va, t = up ? va : vb;
      uv.push(...part === 'plain' ? [0, 0] : metre ? place(part, .5 + (s + shift[0]) * metre / w, .5 + (t + shift[1]) * metre / h) : place(part, va / size[a] + .5, vb / size[b] + .5));
      bend?.(p);
      position.push(p.x, p.y, p.z);
      normal.push(0, 0, 0);
    }
    const wide = across.length, flip = (axis === 2) === sign > 0;
    for (let y = 0; y + 1 < high.length; y++) for (let x = 0; x + 1 < wide; x++) {
      const i = from + y * wide + x;
      if (flip) index.push(i, i + 1, i + wide + 1, i, i + wide + 1, i + wide); else index.push(i, i + wide + 1, i + 1, i, i + wide, i + wide + 1);
    }
  }
  return finish(position, uv, index, new THREE.Color(color), part === 'plain', shade);
}
/** Normals joined where points meet, and colours. */
function finish(position: number[], uv: number[], index: number[], color: THREE.Color, plain: boolean, shade?: (p: THREE.Vector3) => number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const n = g.getAttribute('normal'), sums = new Map<string, THREE.Vector3>(), key = (i: number) => [0, 1, 2].map((k) => Math.round(position[i * 3 + k] * 5000)).join(), v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) { const k = key(i); if (!sums.has(k)) sums.set(k, new THREE.Vector3()); sums.get(k)!.add(v.fromBufferAttribute(n, i)); }
  const colors = new Float32Array(n.count * 3), c = new THREE.Color();
  for (let i = 0; i < n.count; i++) {
    v.copy(sums.get(key(i))!).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    // The room's light comes from above; the picture has none of its own.
    const s = (.8 + .2 * v.y) * (shade?.(v.fromArray(position, i * 3)) ?? 1);
    c.copy(color).multiplyScalar(s).toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // A thing without a picture takes the white patch in the picture's corner.
  if (plain) { const at = [1008 / 1024, 1 - 1008 / 1024]; const t = g.getAttribute('uv'); for (let i = 0; i < t.count; i++) t.setXY(i, at[0], at[1]); }
  return g;
}
/** One of three's own round shapes in one colour, as the blocks are. */
function knob(g: THREE.BufferGeometry, color: string) {
  const list = (name: string) => Array.from(g.getAttribute(name).array), out = finish(list('position'), list('uv'), Array.from(g.index!.array), new THREE.Color(color), true);
  g.dispose();
  return out;
}
const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A strip of lace over `path` (points in y and z, from its front edge to its back one), `wide` across x. */
function lace(path: readonly [number, number][], wide: number, x = 0) {
  const length = [0], position: number[] = [], uv: number[] = [], index: number[] = [], across = 6;
  for (let i = 1; i < path.length; i++) length.push(length[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  path.forEach(([y, z], i) => {
    for (let k = 0; k <= across; k++) {
      const u = k / across;
      position.push(x + (u - .5) * wide, y, z);
      uv.push(...place('lace', u, length[i] / length[length.length - 1]));
      if (i && k) { const a = i * (across + 1) + k; index.push(a - 1, a - across - 2, a - across - 1, a - 1, a - across - 1, a); }
    }
  });
  return finish(position, uv, index, new THREE.Color('#ffffff'), false);
}

/** The armchair: its seat at .45 m and the front of its back at z -.28, as the clips were made for. */
export function armchair() {
  const parts: THREE.BufferGeometry[] = [], add = (b: Block) => { parts.push(block(b)); };
  const LEAN = .1, back = (p: THREE.Vector3) => { p.z -= Math.max(0, p.y - .42) * LEAN; };
  // The seat: full in front, a little crushed where she sits.
  add({ at: [0, .315, .005], size: [.664, .27, .59], r: .055, steps: 2, cuts: [4, 1, 3], part: 'cloth', without: 'yz',
    bend: (p) => { const u = p.x / .33; p.y += p.y > .4 ? -.014 * u * u : 0; if (p.z > .2) p.z += .022 * Math.cos((p.y - .31) * 9) * (1 - .4 * u * u); },
    shade: (p) => (.5 + .5 * ease(-.3, -.12, p.z)) * (.68 + .32 * ease(.335, .27, Math.abs(p.x))) * (.62 + .38 * ease(.17, .3, p.y)) });
  // The back leans, its top is round.
  add({ at: [0, .69, -.35], size: [.664, .63, .14], r: .05, steps: 2, cuts: [4, 4, 1], part: 'cloth', shift: [0, .02], without: 'y',
    bend: (p) => { const u = p.x / .33; if (p.y > .9) p.y -= .012 * u * u; if (p.z > -.34) p.z += .012 * (1 - u * u) * Math.sin(Math.max(0, Math.min(1, (p.y - .45) / .5)) * Math.PI); back(p); },
    shade: (p) => p.z > -.42 ? .55 + .45 * ease(.42, .62, p.y) : .9 });
  add({ at: [0, .27, -.385], size: [.664, .32, .05], r: .01, steps: 1, part: 'cloth', shift: [0, -.12], without: 'yYZ', shade: (p) => .55 + .45 * ease(.1, .45, p.y) });
  for (const k of [-1, 1]) {
    // The side: stuffed, with two buttons; the wooden arm over it, rising to the front; its post and foot.
    const x = k * .367, buttons = [[.35, -.21], [.35, .06]] as const, rise = (z: number) => (z + .06) * .085;
    add({ at: [x, .345, -.075], size: [.062, .43, .67], r: .022, steps: 1, cuts: [1, 6, 10], part: 'cloth', shift: [k * .1, 0], without: 'yY',
      bend: (p) => { if ((p.x - x) * k > 0) { const deep = Math.max(...buttons.map(([y, z]) => Math.exp(-((p.y - y) ** 2 + (p.z - z) ** 2) / .0032))); p.x += k * (.012 - .024 * deep); } if (p.y > .5) p.y += rise(p.z); },
      shade: (p) => { const deep = Math.max(...buttons.map(([y, z]) => Math.exp(-((p.y - y) ** 2 + (p.z - z) ** 2) / .0022))); return (1 - .38 * deep) * (.6 + .4 * ease(.13, .3, p.y)) * (.72 + .28 * ease(.58, .5, p.y)) * ((p.x - x) * k > 0 ? 1 : .72); } });
    for (const [y, z] of buttons) parts.push(knob(new THREE.SphereGeometry(.0135, 10, 6).scale(.5, 1, 1).translate(x + k * .021, y, z), '#7d5a40'));
    add({ at: [x, .583, -.055], size: [.082, .036, .72], r: .013, steps: 1, cuts: [1, 1, 5], part: 'mahogany', up: true, color: '#ffffff', shift: [0, k * .01],
      bend: (p) => { p.y += rise(p.z) - .02 * ease(.24, .31, p.z); } });
    add({ at: [x, .335, .285], size: [.066, .5, .046], r: .008, steps: 1, part: 'mahogany', up: true, shift: [.1, k * .02], color: '#d8c8c0' });
    // The carved leaves on the post.
    for (const y of [.52, .165]) for (const [dy, s] of [[.014, .8], [-.012, 1.1]] as const) add({ at: [x, y + dy, .308], size: [.036 * s, .03 * s, .02], r: .0098, steps: 1, part: 'mahogany', color: '#8a7a74', shift: [.2, 0], without: 'z' });
    add({ at: [x, .05, .283], size: [.05, .104, .05], r: .016, steps: 1, cuts: [1, 4, 1], part: 'mahogany', color: '#a89a94', without: 'yY',
      bend: (p) => { const t = p.y / .1, w = .62 + .5 * t + .5 * Math.exp(-((t - .1) ** 2) / .03); p.x = x + (p.x - x) * w; p.z = .283 + (p.z - .283) * w + .02 * (1 - t) ** 2 - .008 * Math.sin(t * Math.PI); } });
    add({ at: [k * .32, .06, -.36], size: [.045, .13, .045], r: .008, steps: 1, part: 'mahogany', color: '#a89a94', without: 'Y', bend: (p) => { p.z -= .02 * (1 - p.y / .13); } });
  }
  add({ at: [0, .155, .262], size: [.67, .06, .04], r: .008, steps: 1, part: 'mahogany', color: '#a89a94' });
  // The crocheted cloth over its head: down the front, over the top, a hand's width behind.
  const over: [number, number][] = [], top = 1.0, front = -.2805, thick = .14, off = .005, bow = (y: number) => .012 * Math.sin(Math.max(0, Math.min(1, (y - .45) / .5)) * Math.PI), at = (y: number, z: number): [number, number] => [y, z - Math.max(0, y - .42) * LEAN];
  for (const y of [.74, .79, .84, .89, .94]) over.push(at(y, front + bow(y) + off + .001));
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI, r = .055; over.push(at(top - r + .004 + Math.sin(a) * (r + off * .5), -.35 + Math.cos(a) * (thick / 2 + off))); }
  for (const y of [.88, .82]) over.push(at(y, -.35 - thick / 2 - off));
  return { solid: mergeGeometries(parts)!, lace: lace(over, .5) };
}

/** The set, its foot at y 0: a Diamant, .66 by .45. `screen`: the middle of its glass, .43 by .3225. */
export const SET_SCREEN = { x: -.078, y: .2315, z: .158 } as const;
export function television() {
  const parts: THREE.BufferGeometry[] = [], add = (b: Block) => { parts.push(block(b)); }, { x: sx, y: sy } = SET_SCREEN;
  add({ at: [0, .2325, -.005], size: [.66, .43, .32], r: .007, steps: 1, part: 'veneer', shade: (p) => p.z > .15 ? .92 : 1 });
  // Its deep back.
  add({ at: [-.03, .235, -.2], size: [.5, .34, .13], r: .03, steps: 1, part: 'plain', color: '#241f1c', without: 'Z', bend: (p) => { if (p.z < -.2) { p.x = -.03 + (p.x + .03) * .72; p.y = .22 + (p.y - .235) * .72; } } });
  for (const x of [-.26, .26]) add({ at: [x, .009, .05], size: [.05, .02, .16], r: .004, steps: 1, part: 'plain', color: '#17110e' });
  // The dark frame round the glass: a ring with round corners, higher than the front it lies on.
  const ring = (outer: boolean, i: number, n: number): [number, number] => {
    const hw = outer ? .236 : .2125, hh = outer ? .184 : .1585, r = outer ? .05 : .034, q = Math.floor(i / n * 4) % 4, a = (i / n * 4 - Math.floor(i / n * 4)) * Math.PI / 2 * (n / 4) / (n / 4 - 1) + q * Math.PI / 2;
    const cx = [1, -1, -1, 1][q] * (hw - r), cy = [1, 1, -1, -1][q] * (hh - r);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const n = 24, position: number[] = [], uv: number[] = [], index: number[] = [], levels: [boolean, number, number][] = [[true, 0, .152], [true, -.004, .172], [false, .012, .178], [false, 0, .157]];
  levels.forEach(([outer, grow, z], l) => { for (let i = 0; i < n; i++) { const [x, y] = ring(outer, i, n), d = Math.hypot(x, y); position.push(sx + x * (1 + grow / d), sy + y * (1 + grow / d), z); uv.push(0, 0); if (l) { const j = (i + 1) % n, a = (l - 1) * n + i, b = (l - 1) * n + j; index.push(a, b, l * n + j, a, l * n + j, l * n + i); } } });
  parts.push(finish(position, uv, index, new THREE.Color('#131110'), true));
  add({ at: [.247, sy, .156], size: [.115, .36, .016], r: .004, steps: 1, part: 'plain', color: '#33302d' });
  // The panel's picture, and its two real knobs.
  const face = new THREE.PlaneGeometry(.11, .352), t = face.getAttribute('uv');
  const pp = Array.from(face.getAttribute('position').array), pu: number[] = [];
  for (let i = 0; i < t.count; i++) { pu.push(...place('panel', t.getX(i), t.getY(i))); pp[i * 3] += .247; pp[i * 3 + 1] += sy; pp[i * 3 + 2] = .1645; }
  parts.push(finish(pp, pu, Array.from(face.index!.array), new THREE.Color('#ffffff'), false));
  face.dispose();
  // (M-208: the upper one is the tuning knob: a mesh of its own, `tuner`.)
  for (const y of [sy + .0385]) {
    const round = new THREE.CylinderGeometry(.0135, .0155, .02, 14).rotateX(Math.PI / 2).translate(.2625, y, .173);
    parts.push(knob(round, '#4a4642'));
    add({ at: [.2625, y, .184], size: [.004, .024, .004], r: .001, steps: 1, part: 'plain', color: '#cfc9bb', without: 'z' });
  }
  return mergeGeometries(parts)!;
}

/** M-208: the tuning knob of the set, its middle in the origin, its mark up; and where it sits. */
export const TUNER = { x: .2625, y: SET_SCREEN.y + .114, z: .173 } as const;
export function tuner() {
  return mergeGeometries([knob(new THREE.CylinderGeometry(.022, .025, .022, 24).rotateX(Math.PI / 2), '#8f8678'), knob(new THREE.CylinderGeometry(.027, .027, .005, 24).rotateX(Math.PI / 2).translate(0, 0, -.006), '#1d1a18'),
    knob(new THREE.BoxGeometry(.004, .018, .004).translate(0, .011, .0115), '#f4efe2')])!;
}

/** M-119: the aerial on the set, its foot at y 0: a round foot and two rods. */
export function aerial() {
  const parts = [knob(new THREE.CylinderGeometry(.052, .064, .022, 20).translate(0, .011, 0), '#1b1715'), knob(new THREE.SphereGeometry(.03, 14, 8).scale(1, .9, 1).translate(0, .03, 0), '#2a2522')];
  for (const k of [-1, 1]) {
    const lean = k * .62, up = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0).rotateZ(-lean).translate(k * .008, .034, 0);
    parts.push(knob(up(new THREE.CylinderGeometry(.0042, .0048, .24, 7), .12), '#b9b4a8'), knob(up(new THREE.CylinderGeometry(.0028, .0034, .22, 6), .35), '#d6d2c8'), knob(up(new THREE.SphereGeometry(.0075, 8, 6), .465), '#e4e0d6'));
  }
  return mergeGeometries(parts)!;
}
/** M-119: the key to her cabinet, its ring in the origin, its bit towards +x. */
export function key() {
  const brass = '#d9a441';
  return mergeGeometries([knob(new THREE.TorusGeometry(.017, .0042, 7, 16), brass), knob(new THREE.CylinderGeometry(.0042, .0042, .062, 7).rotateZ(Math.PI / 2).translate(.048, 0, 0), brass),
    knob(new THREE.BoxGeometry(.008, .02, .005).translate(.066, -.011, 0), brass), knob(new THREE.BoxGeometry(.007, .014, .005).translate(.053, -.008, 0), brass)])!;
}
/** M-119: red wool from `points` first to last, `thick` metres. */
export function wool(points: readonly V[], thick = .0038, steps = 48) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return { curve, thread: knob(new THREE.TubeGeometry(curve, steps, thick, 5), '#d3221c') };
}

/** Its stand, `high` metres: a low cabinet with two sliding doors on thin splayed legs. */
export function stand(high: number) {
  const parts: THREE.BufferGeometry[] = [], add = (b: Block) => { parts.push(block(b)); }, y = high - .16;
  add({ at: [0, high - .011, 0], size: [.7, .022, .42], r: .006, steps: 1, part: 'veneer', color: '#e8d8cc' });
  add({ at: [0, y, -.005], size: [.66, .27, .38], r: .005, steps: 1, part: 'veneer', color: '#cdb9ad', without: 'Y' });
  for (const k of [-1, 1]) {
    add({ at: [k * .155, y, .187 + k * .004], size: [.315, .235, .012], r: .003, steps: 1, part: 'veneer', shift: [k * .12, .02], color: '#f2e0d2', without: 'z' });
    add({ at: [k * .27, y, .196 + k * .004], size: [.02, .06, .006], r: .0028, steps: 1, part: 'plain', color: '#1c120c', without: 'z' });
    for (const d of [-1, 1]) add({ at: [k * .28, (y - .135) / 2, d * .14], size: [.036, y - .13, .036], r: .012, steps: 1, part: 'mahogany', color: '#c8b0a4', without: 'Y',
      bend: (p) => { const t = 1 - p.y / (y - .13), w = 1 - .45 * t; p.x = k * .28 + (p.x - k * .28) * w + k * .035 * t; p.z = d * .14 + (p.z - d * .14) * w + d * .03 * t; } });
  }
  return mergeGeometries(parts)!;
}

/** An old valve radio for the cabinet by the wall, its foot at y 0, and the runner it stands on. */
export function radio() {
  const parts: THREE.BufferGeometry[] = [], add = (b: Block) => { parts.push(block(b)); };
  add({ at: [0, .158, 0], size: [.56, .3, .21], r: .03, steps: 1, part: 'veneer', color: '#e6d2c4' });
  add({ at: [0, .205, .103], size: [.48, .15, .01], r: .004, steps: 1, part: 'plain', color: '#a58c62', without: 'z' });
  for (let i = 0; i < 9; i++) add({ at: [-.2 + i * .05, .205, .108], size: [.004, .146, .004], r: .001, steps: 1, part: 'plain', color: '#6e5836', without: 'zyY' });
  add({ at: [0, .092, .104], size: [.3, .05, .01], r: .003, steps: 1, part: 'plain', color: '#d8cda0', without: 'z' });
  add({ at: [.04, .092, .11], size: [.004, .046, .002], r: .0008, steps: 1, part: 'plain', color: '#b0241c', without: 'z' });
  for (const y of [.083, .1]) add({ at: [0, y, .1095], size: [.27, .0025, .001], r: .0004, steps: 1, part: 'plain', color: '#57492c', without: 'z' });
  for (const x of [-.205, .205]) { const round = new THREE.CylinderGeometry(.024, .027, .026, 16).rotateX(Math.PI / 2).translate(x, .09, .115); parts.push(knob(round, '#dccfae')); }
  for (const x of [-.22, .22]) add({ at: [x, .006, 0], size: [.04, .016, .16], r: .003, steps: 1, part: 'plain', color: '#1c120c', without: 'Yy' });
  return mergeGeometries(parts)!;
}
/** A cloth lying flat, or with its front edge hanging `over` metres down in front of `edge`. */
export function runner(wide: number, front: number, behind: number, over = 0) {
  const path: [number, number][] = over ? [[-over, front + .004], [-over / 2, front + .005], [-.004, front + .004], [.003, front - .003]] : [[.003, front]];
  return lace([...path, [.003, (front + behind) / 2], [.003, behind]], wide);
}
