// Floor 3's code (M-105, Xer: carved into the wall, whatever it is made of, and burnt in like something demonic). A digit is a few
// jagged knife cuts and, under it, one to three burnt holes: its place in the code. When it can be read, a glowing edge runs along the
// cuts; behind it they are charred, with embers in them that never quite go out. No shader and no new picture while it burns: one
// atlas made at load, small shards of it in the order they burn, draw ranges.
import * as THREE from 'three';
import { DIGIT } from './level/digits.ts';
import { canvas, prop } from './redroom.ts';

type Ctx = CanvasRenderingContext2D;
type P = readonly [x: number, y: number];
/** The cuts of each digit, in a box one wide and one high, from its top left corner. */
const CUTS: readonly (readonly (readonly P[])[])[] = [
  [[[.52, 0], [.9, .2], [.93, .76], [.5, 1], [.1, .8], [.07, .22], [.56, -.02]]],
  [[[.2, .24], [.6, 0], [.56, 1.02]], [[.28, .98], [.86, .96]]],
  [[[.08, .22], [.48, 0], [.9, .2], [.72, .52], [.05, .99]], [[.02, .96], [.96, .95]]],
  [[[.1, .06], [.9, .03], [.42, .43]], [[.4, .4], [.92, .66], [.55, 1], [.06, .86]]],
  [[[.66, -.02], [.05, .68], [.98, .64]], [[.72, .3], [.68, 1.02]]],
  [[[.92, .02], [.2, .05], [.14, .47]], [[.12, .45], [.68, .38], [.92, .68], [.56, 1], [.06, .88]]],
  [[[.82, -.01], [.34, .26], [.09, .7], [.42, 1], [.88, .84], [.8, .54], [.12, .66]]],
  [[[.03, .06], [.96, .02], [.38, 1.02]]],
  [[[.52, .46], [.15, .25], [.5, 0], [.86, .22], [.5, .46], [.08, .76], [.5, 1], [.93, .74], [.48, .44]]],
  [[[.88, .36], [.32, .5], [.12, .2], [.5, 0], [.9, .15], [.86, .4], [.6, 1.02]]],
];
/** Where the digit's box is on its piece of wall, metres from the top left corner, and the holes under it. */
const BOX = { x: .085, y: .045, w: .25, h: .36 }, HOLE = { y: .485, r: .02, apart: .085 };
/** Pixels a metre; the atlas: ten digits, then the three rows of holes. */
const PX = 600, W = Math.round(DIGIT.w * PX), H = Math.round(DIGIT.h * PX), COLUMNS = 5, ROWS = 3;
/** A shard, metres; how far from a cut there is anything to see. */
const SHARD = .0105, REACH = .042;
/** Seconds: the edge has run over all of it; how wide it glows (a share of the way); how fast the embers settle. */
export const CARVES = 1.4;
const EDGE = .16, SETTLE = 1.6, SPARKS = 44;
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const place = ([x, y]: P): P => [BOX.x + x * BOX.w, BOX.y + y * BOX.h];
const holes = (n: number): P[] => Array.from({ length: n }, (_, k) => [DIGIT.w / 2 + (k - (n - 1) / 2) * HOLE.apart, HOLE.y]);
/** Every straight cut of a digit, in metres, with its share of the whole way. */
export function cutsOf(digit: number) {
  const all = CUTS[digit].flatMap((line) => line.slice(1).map((b, i) => ({ a: place(line[i]), b: place(b) }))), long = all.map(({ a, b }) => Math.hypot(b[0] - a[0], b[1] - a[1])), sum = long.reduce((x, y) => x + y, 0);
  let gone = 0;
  return all.map((cut, i) => { const from = gone; gone += long[i] / sum; return { ...cut, from, to: gone }; });
}
/** How far a point is from the nearest cut, and when the fire is there, 0 to 1. The holes come last. */
function burnsAt(cuts: ReturnType<typeof cutsOf>, dots: readonly P[], x: number, y: number) {
  let far = Infinity, when = 1;
  for (const { a, b, from, to } of cuts) {
    const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))), d = Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k);
    if (d < far) { far = d; when = (from + (to - from) * k) * .84; }
  }
  dots.forEach(([hx, hy], i) => { const d = Math.max(0, Math.hypot(x - hx, y - hy) - HOLE.r * .6); if (d < far) { far = d; when = .86 + i * .04; } });
  return { far, when: when + far * .9 };
}

/** A cut from `a` to `b` in pixels: a long thin splinter with torn sides, deepest in its first half. */
function gash(c: Ctx, a: P, b: P, wide: number, seed: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy), ux = dx / long, uy = dy / long, n = Math.max(4, Math.round(long / 9)), sides: P[][] = [[], []];
  for (let i = 0; i <= n; i++) {
    const k = i / n, w = wide * Math.min(1, k * 7 + .25, (1 - k) * 4 + .12) * (1 - k * .25);
    for (const s of [0, 1]) { const out = (s ? 1 : -1) * w * (.6 + .65 * hash(seed + i * 2.3 + s * 71)), along = long * k + (hash(seed + i * 5.1 + s) - .5) * 6; sides[s].push([a[0] + ux * along - uy * out, a[1] + uy * along + ux * out]); }
  }
  c.beginPath();
  [...sides[0], ...sides[1].reverse()].forEach(([x, y], i) => { if (i) c.lineTo(x, y); else c.moveTo(x, y); });
  c.closePath();
  c.fill();
}
const px = ([x, y]: P): P => [x * PX, y * PX];
const each = (c: Ctx, draw: (cuts: { a: P; b: P }[], dots: readonly P[], seed: number) => void) => {
  for (let i = 0; i < 13; i++) {
    c.save();
    c.translate(i % COLUMNS * W, Math.floor(i / COLUMNS) * H);
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    // Every cut goes a little too far, as with a knife.
    draw(i < 10 ? cutsOf(i).map(({ a, b }) => { const [ax, ay] = px(a), [bx, by] = px(b), l = Math.hypot(bx - ax, by - ay), o = 5 / l; return { a: [ax - (bx - ax) * o, ay - (by - ay) * o], b: [bx + (bx - ax) * o, by + (by - ay) * o] }; }) : [], i < 10 ? [] : holes(i - 9).map(px), i * 1000);
    c.restore();
  }
};
function charred(c: Ctx) {
  each(c, (cuts, dots, seed) => {
    const hole = ([x, y]: P, r: number, s: number) => { c.beginPath(); for (let k = 0; k <= 14; k++) { const t = k / 14 * Math.PI * 2, q = r * (.85 + .3 * hash(s + k % 14)); c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } c.fill(); };
    const all = (wide: number, r: number, at: P = [0, 0]) => { cuts.forEach(({ a, b }, i) => gash(c, [a[0] + at[0], a[1] + at[1]], [b[0] + at[0], b[1] + at[1]], wide, seed + i * 37)); dots.forEach((p, i) => hole([p[0] + at[0], p[1] + at[1]], r, seed + i * 19)); };
    // Soot round it, the broken edge that catches the light (from above: below the cut), the shade above, and the deep.
    c.save(); c.shadowColor = 'rgba(12,5,3,.9)'; c.shadowBlur = 20; c.fillStyle = 'rgba(16,7,4,.55)'; all(9, HOLE.r * PX * 1.1); all(9, HOLE.r * PX * 1.1); c.restore();
    c.fillStyle = '#c9b193'; all(11.5, HOLE.r * PX * 1.12, [1.5, 3.5]);
    c.fillStyle = '#3a1a10'; all(11, HOLE.r * PX * 1.08, [-.5, -1.5]);
    c.fillStyle = '#070303'; all(9, HOLE.r * PX * .95);
    // The knife slipped here and there.
    c.fillStyle = 'rgba(22,9,6,.85)';
    cuts.forEach(({ a, b }, i) => { for (const s of [-1, 1]) { const o = s * (11 + 7 * hash(seed + i + s)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * o, ny = (b[0] - a[0]) / l * o, k = .1 + .3 * hash(seed + i * 3 + s); gash(c, [a[0] + (b[0] - a[0]) * k + nx, a[1] + (b[1] - a[1]) * k + ny], [a[0] + (b[0] - a[0]) * (k + .45) + nx * .7, a[1] + (b[1] - a[1]) * (k + .45) + ny * .7], 1.8, seed + i * 11 + s); } });
  });
}
function embers(c: Ctx) {
  each(c, (cuts, dots, seed) => {
    const all = (wide: number, r: number) => { cuts.forEach(({ a, b }, i) => gash(c, a, b, wide, seed + i * 37 + 5)); dots.forEach(([x, y]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }); };
    c.save(); c.shadowColor = 'rgba(255,50,8,.8)'; c.shadowBlur = 16; c.fillStyle = 'rgba(200,34,6,.5)'; all(8, HOLE.r * PX * .8); c.restore();
    c.fillStyle = '#e2400c'; all(5, HOLE.r * PX * .6);
    c.fillStyle = '#ffa63a'; all(2, HOLE.r * PX * .28);
    // Not everywhere the same: it is dying out in places, and the charred crust over it is cracked, along and across.
    c.globalCompositeOperation = 'destination-out';
    cuts.forEach(({ a, b }, i) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long, h = (k: number) => hash(seed + i * 53 + k * 7.7);
      for (let k = 0; k < long / 30; k++) {
        const d = long * h(k + 300);
        c.fillStyle = `rgba(0,0,0,${.13 + .13 * h(k + 400)})`;
        for (let r = 18; r > 3; r -= 3) { c.beginPath(); c.arc(a[0] + ux * d, a[1] + uy * d, r, 0, 7); c.fill(); }
      }
      c.fillStyle = 'rgba(0,0,0,.9)';
      for (let k = 0; k < long / 6; k++) {
        const d = long * h(k), out = (h(k + 100) - .5) * 9, turn = k % 3 ? (h(k + 200) - .5) * .7 : 1 + h(k + 200), l = k % 3 ? 7 + 9 * h(k + 500) : 5, cos = Math.cos(turn), sin = Math.sin(turn), x = a[0] + ux * d - uy * out, y = a[1] + uy * d + ux * out, vx = (ux * cos - uy * sin) * l, vy = (uy * cos + ux * sin) * l;
        gash(c, [x - vx, y - vy], [x + vx, y + vy], 1.5, seed + k * 13 + i);
      }
    });
    c.globalCompositeOperation = 'source-over';
  });
}

export interface Mark { digit: number; place: number; x: number; y: number; z: number; normal: { x: number; z: number } }
/** The three digits, by their place in the code. */
export function createCarved(phone: boolean, dim: number) {
  const group = new THREE.Group(), bright = phone ? 1 : .35, atlas = [charred, embers].map((draw) => canvas(W * COLUMNS, H * ROWS, draw));
  for (const map of atlas) { map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 4; }
  const nx = Math.round(DIGIT.w / SHARD), ny = Math.round(DIGIT.h / SHARD), most = nx * ny;
  const burn = prop({ map: atlas[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }, phone, .5);
  if (!phone) burn.color.multiplyScalar(dim);
  const spark = new THREE.BufferGeometry(), hot = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), dummy = new THREE.Object3D(), hue = new THREE.Color();
  spark.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.4, 0, 0, .6, 0], 3));
  const marks = [1, 2, 3].map(() => {
    const root = new THREE.Group(), geometry = new THREE.BufferGeometry(), index = new Uint16Array(most * 6);
    for (let i = 0; i < most; i++) index.set([0, 2, 1, 1, 2, 3].map((k) => i * 4 + k), i * 6);
    const position = new THREE.BufferAttribute(new Float32Array(most * 12), 3), uv = new THREE.BufferAttribute(new Float32Array(most * 8), 2);
    geometry.setAttribute('position', position); geometry.setAttribute('uv', uv); geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .4);
    // The same shards three times, each with a range of its own.
    const layer = (material: THREE.Material, order: number) => {
      const own = new THREE.BufferGeometry(), mesh = new THREE.Mesh(own, material);
      own.setAttribute('position', position); own.setAttribute('uv', uv); own.setIndex(geometry.index); own.boundingSphere = geometry.boundingSphere;
      own.setDrawRange(0, 6);
      mesh.renderOrder = order;
      root.add(mesh);
      return mesh;
    };
    const light = () => new THREE.MeshBasicMaterial({ map: atlas[1], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 });
    const char = layer(burn, 1), ember = layer(light(), 1.1), edge = layer(light(), 1.2), sparks = new THREE.InstancedMesh(spark, hot, SPARKS);
    sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sparks.setColorAt(0, hue.set('#ffffff'));
    sparks.frustumCulled = false;
    root.add(sparks);
    group.add(root);
    return { root, position, uv, char, ember, edge, sparks, whens: [] as number[], from: [] as P[], key: '', since: 0 };
  });
  /** The shards of `mark`, first to burn first. */
  function carve(m: typeof marks[number], { digit, place: n, x, y, z, normal }: Mark) {
    const cuts = cutsOf(digit), dots = holes(n), list: { i: number; j: number; when: number }[] = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const at = burnsAt(cuts, dots, (i + .5) / nx * DIGIT.w, (j + .5) / ny * DIGIT.h);
      if (at.far < REACH) list.push({ i, j, when: Math.min(1, at.when + .035 * hash(i * 7.3 + j * 91)) });
    }
    list.sort((a, b) => a.when - b.when);
    // Torn corners, the same for the shards that share one.
    const corner = (i: number, j: number): P => { const free = i > 0 && j > 0 && i < nx && j < ny ? .7 : 0; return [(i + free * (hash(i * 3.7 + j * 57) - .5)) / nx, (j + free * (hash(i * 11.1 + j * 23) - .5)) / ny]; };
    list.forEach(({ i, j }, k) => {
      // The holes' rows are in the atlas's last row: the lower part of the wall takes them.
      const tile = (j + .5) / ny * DIGIT.h > HOLE.y - .05 ? 9 + n : digit;
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b], v) => {
        const [u, w] = corner(i + a, j + b);
        m.position.setXYZ(k * 4 + v, (u - .5) * DIGIT.w, (.5 - w) * DIGIT.h, 0);
        m.uv.setXY(k * 4 + v, (tile % COLUMNS + u) / COLUMNS, 1 - (Math.floor(tile / COLUMNS) + w) / ROWS);
      });
    });
    m.position.needsUpdate = m.uv.needsUpdate = true;
    m.whens = list.map(({ when }) => when);
    m.from = Array.from({ length: SPARKS }, (_, i) => { const when = i / SPARKS * .84, cut = cuts.find(({ to }) => when <= to * .84) ?? cuts[cuts.length - 1], k = (when / .84 - cut.from) / (cut.to - cut.from); return [cut.a[0] + (cut.b[0] - cut.a[0]) * k - DIGIT.w / 2, DIGIT.h / 2 - cut.a[1] - (cut.b[1] - cut.a[1]) * k]; });
    m.root.position.set(x, y, z);
    m.root.rotation.y = Math.atan2(normal.x, normal.z);
  }
  const before = (whens: readonly number[], p: number) => { let a = 0, b = whens.length; while (a < b) { const c = (a + b) >> 1; if (whens[c] <= p) a = c + 1; else b = c; } return a; };
  const range = (mesh: THREE.Mesh, from: number, to: number) => { mesh.geometry.setDrawRange(from * 6, (to - from) * 6); mesh.visible = to > from; };
  return {
    group, textures: atlas,
    /** `list`: those that can be read now. `time`: seconds. */
    update(list: readonly Mark[], time: number) {
      marks.forEach((m, i) => {
        const mark = list.find((it) => it.place === i + 1), key = mark ? [mark.digit, mark.x, mark.y, mark.z].join() : '';
        if (key !== m.key) { m.key = key; m.since = time; if (mark) carve(m, mark); }
        if (!mark) return;
        if (time < m.since) m.since = time;
        const t = time - m.since, p = t / CARVES * (1 + EDGE), n = before(m.whens, p);
        range(m.char, 0, n);
        range(m.ember, 0, n);
        range(m.edge, before(m.whens, p - EDGE), n);
        // They breathe, each in its own time.
        const old = Math.max(0, t - CARVES * .6), glow = (.34 + .85 * Math.exp(-old / SETTLE)) * (1 + .16 * Math.sin(time * 2.3 + i * 2) + .06 * Math.sin(time * 11 + i));
        (m.ember.material as THREE.MeshBasicMaterial).color.setScalar(glow * bright);
        (m.edge.material as THREE.MeshBasicMaterial).color.setRGB(2.6 * bright, 1.9 * bright, 1.2 * bright);
        m.sparks.visible = t < CARVES + .9;
        if (!m.sparks.visible) return;
        for (let k = 0; k < SPARKS; k++) {
          const age = t - k / SPARKS * .84 * CARVES / (1 + EDGE), life = age / (.35 + .55 * hash(k)), [fx, fy] = m.from[k];
          if (life < 0 || life > 1) dummy.scale.setScalar(0);
          else {
            dummy.position.set(fx + (hash(k + 20) - .5) * .5 * age, fy + (hash(k + 40) - .3) * .35 * age - 1.3 * age * age, .004 + (.08 + .25 * hash(k + 60)) * age);
            dummy.rotation.set(age * 9 + k, age * 7, k);
            dummy.scale.setScalar((.004 + .006 * hash(k + 80)) * (1 - life * life));
          }
          dummy.updateMatrix();
          m.sparks.setMatrixAt(k, dummy.matrix);
          m.sparks.setColorAt(k, hue.setRGB((2.4 - 1.9 * life) * bright, (1.1 - life) * bright, .15 * bright * (1 - life)));
        }
        m.sparks.instanceMatrix.needsUpdate = m.sparks.instanceColor!.needsUpdate = true;
      });
    },
    /** `drawn`: is the wall of this place in the code in the picture? */
    show(drawn: (place: number) => boolean) { marks.forEach((m, i) => { m.root.visible = !!m.key && drawn(i + 1); }); },
    dispose() {
      for (const m of marks) { for (const mesh of [m.char, m.ember, m.edge]) mesh.geometry.dispose(); (m.ember.material as THREE.Material).dispose(); (m.edge.material as THREE.Material).dispose(); m.sparks.dispose(); }
      burn.dispose(); spark.dispose(); hot.dispose();
    },
  };
}
