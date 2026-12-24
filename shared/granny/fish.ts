// Every Romanian television had one: a fish of blown glass, 33 cm, after the ones still sold second-hand. Milky glass with
// cobalt and oxblood streaks, inside a clear skin; clear fins; it rests on the two at its belly. Nose to -x, its feet at 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const LONG = .27, MID = .072;
/** Mouth to tail: how far along, half its height, half its thickness, its middle's lift. */
const RIBS = [[0, .021, .013, .006], [.025, .016, .012, .005], [.07, .023, .018, .003], [.15, .035, .026, .001], [.26, .046, .034, 0], [.38, .0505, .037, 0], [.5, .047, .034, 0], [.62, .038, .028, .001], [.74, .028, .021, .003], [.86, .019, .015, .005], [.95, .0125, .011, .007], [1, .006, .006, .008]] as const;
/** The rib at `t`, smooth between those. */
function rib(t: number) {
  let i = 0;
  while (i < RIBS.length - 2 && t > RIBS[i + 1][0]) i++;
  const at = (k: number) => RIBS[Math.max(0, Math.min(RIBS.length - 1, k))], a = at(i), b = at(i + 1), span = b[0] - a[0], f = (t - a[0]) / span;
  return [1, 2, 3].map((k) => {
    const m0 = i ? (b[k] - at(i - 1)[k]) / (b[0] - at(i - 1)[0]) * span : b[k] - a[k], m1 = i < RIBS.length - 2 ? (at(i + 2)[k] - a[k]) / (at(i + 2)[0] - a[0]) * span : b[k] - a[k];
    return (2 * f ** 3 - 3 * f * f + 1) * a[k] + (f ** 3 - 2 * f * f + f) * m0 + (3 * f * f - 2 * f ** 3) * b[k] + (f ** 3 - f * f) * m1;
  });
}
/** A sheet of `u` by `v` steps, closed or not, with smooth normals. */
function sheet(nu: number, nv: number, at: (u: number, v: number) => [number, number, number], round = false) {
  const p: number[] = [], uv: number[] = [], ix: number[] = [], row = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { p.push(...at(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * row + j, b = a + row; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  g.computeVertexNormals();
  if (round) { const n = g.getAttribute('normal'); for (let i = 0; i <= nu; i++) { const a = i * row, b = a + nv, m = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); } }
  return g;
}
const X = (t: number) => (t - .5) * LONG;
/** `fat`: metres added all round. */
const body = (nu: number, nv: number, fat = 0) => sheet(nu, nv, (u, v) => {
  const [h, w, y] = rib(u), a = v * 2 * Math.PI - Math.PI / 2;
  // The mouth: two lips drawn forward, open between.
  const lip = Math.max(0, 1 - u / .06), up = Math.sin(a);
  return [X(u) - lip * .011 * Math.abs(up) ** 1.5, MID + y + up * (h + fat), -Math.cos(a) * (w + fat)];
}, true);
/** A drop of clear glass pulled out from `a` to `b`: `wide` in the plane of `side`, thin across it. */
function paddle(a: THREE.Vector3, b: THREE.Vector3, side: THREE.Vector3, wide: number, thin: number, root = .35, nu = 10, nv = 10) {
  const along = b.clone().sub(a), flat = side.clone().addScaledVector(along, -side.dot(along) / along.lengthSq()).normalize(), across = along.clone().cross(flat).normalize(), v3 = new THREE.Vector3();
  return sheet(nu, nv, (q, v) => {
    // Closer together at the round end.
    const u = Math.sin(q * Math.PI / 2), s = Math.sqrt(Math.max(0, 1 - (Math.max(0, u - .62) / .38) ** 2)) * (root + (1 - root) * Math.sin(Math.min(1, u / .62) * Math.PI / 2)), t = v * 2 * Math.PI;
    v3.copy(a).addScaledVector(along, u).addScaledVector(flat, Math.cos(t) * wide * s).addScaledVector(across, -Math.sin(t) * thin * (.45 + .55 * s) * Math.min(1, s * 3));
    return v3.toArray();
  }, true);
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** `milk`: the coloured glass (its picture: glass_fish.webp); `clear`: the fins; `skin`: the shine over the body. */
export function glassFish() {
  const milk = body(22, 18), skin = body(20, 18, .0012);
  // The back's fin: a strip pinched into ridges.
  const crest = [1, -1].map((s) => sheet(48, 3, (u, v) => {
    const t = .17 + .6 * u, [h, , y] = rib(t), tall = .021 * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - .72 * u) * Math.min(1, (1 - u) * 6 + .15);
    const k = v, ridge = Math.sin(u * 62 + v * 1.6) * .0032 * k * (u < .97 ? 1 : 0), z = s * (.0042 * (1 - k * .55)) * (v === 1 ? .15 : 1) + ridge;
    return [X(t) + k * .008, MID + y + h - .003 + k * (tall + .003), s > 0 ? z : z];
  }));
  crest[0].index!.array.reverse();
  const tail = X(1), clear = mergeGeometries([...crest,
    paddle(V(tail - .012, MID + .006, 0), V(tail + .066, MID + .056, .004), V(0, 1, 0), .017, .005, .5), paddle(V(tail - .012, MID + .009, 0), V(tail + .046, MID - .036, -.004), V(0, 1, 0), .0165, .005, .5),
    // It stands on these two.
    ...[1, -1].map((s) => paddle(V(-.022, MID - .04, s * .014), V(-.006, .003, s * .036), V(1, 0, 0), .019, .005, .55)),
    ...[1, -1].map((s) => paddle(V(-.034, MID + .002, s * .034), V(.004, MID + .001, s * .043), V(0, 1, 0), .014, .004, .5)),
    ...[1, -1].map((s) => new THREE.SphereGeometry(.0085, 10, 8).scale(1, 1, .6).translate(X(.17), MID + .012, s * .0265)),
  ].map((g) => { const f = g.toNonIndexed(); return f; }))!;
  milk.setAttribute('color', new THREE.BufferAttribute(new Float32Array(milk.getAttribute('position').count * 3).fill(1), 3));
  return { milk, skin, clear };
}

/** What clear glass shows of a lit room, drawn: no picture to load. `fin`: with its own dark edge; else light only. */
export function shine(fin: boolean, n = 128) {
  const data = new Uint8Array(n * n * 4), step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1, r = Math.min(1, Math.hypot(x, y));
    // A window up on the left, with its bar; the lamp above; the table's light from below; the bright rim.
    const pane = step(-.62, -.55, x) * step(-.12, -.2, x) * step(.3, .37, y) * step(.72, .64, y) * (1 - .8 * step(.03, .015, Math.abs(x + .36)));
    const lamp = step(.2, .04, Math.hypot(x - .3, (y - .72) * 1.6)), low = step(.55, .85, r) * step(-.1, -.7, y) * .3, rim = step(.8, .97, r);
    const v = fin ? .8 + .7 * pane + .7 * lamp + low + .3 * y - .55 * step(.5, .82, r) + .75 * rim : .85 * pane + .7 * lamp + low * .5 + .32 * rim;
    data.set([v * 236, v * 248, v * 244].map((c) => Math.max(0, Math.min(255, c))).concat(255), (j * n + i) * 4);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.colorSpace = THREE.SRGBColorSpace; map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}
