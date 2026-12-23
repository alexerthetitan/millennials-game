// M-075: the top carton of the balcony's stack, built in code in place of the modelled one: four walls, four flaps, a
// strip of tape that peels, packing paper, dust. The server opens it at once; this only draws how. Its things stand
// where the pictures want them, USE still aims at the server's spots.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ApartmentModel, PieceSkin } from './level/model.ts';
import type { ItemKind } from './level/items.ts';
import { ro } from './strings.ro.ts';

type Vec2 = [number, number];
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
/** A damped spring from 0 to 1, `t` seconds after it is let go. */
const spring = (t: number, f: number, k: number) => t <= 0 ? 0 : 1 - Math.exp(-k * t) * (Math.cos(f * t) + k / f * Math.sin(f * t));
/** The same scatter on every screen. */
const scatter = (i: number, k: number) => { const s = Math.sin(i * 91.7 + k * 47.3) * 43758.5; return s - Math.floor(s); };

/** Card thickness; the walls stop this much under the old carton's top (its own flaps stood up a little). */
const T = .005, UNDER = .012;
/** How far a flap is from flat at its free edge. */
const WAVY = .008;
/** Degrees past lying shut, by side: back, front, +x, -x. */
const OPEN_BY = [152, 230, 196, 206] as const;
/** Seconds after USE. `first`: with the tape; `again`: without; `shut`: folding in. */
export const TIMES = {
  first: { peel: [.02, .32], flaps: [.54, .6, .34, .43], spring: [[14, 6.5], [13, 6], [15, 6.5], [14, 6]], plank: .62, bucket: .46, shows: .36, end: 2.1 },
  again: { flaps: [.09, .12, 0, .05], spring: [[17, 13], [16, 13], [18, 13], [17, 13]], plank: .1, bucket: .06, shows: .05, end: .65 },
  shut: { flaps: [[.08, .24], [.05, .21], [.19, .35], [.16, .32]], sink: .18, hides: .2, end: .35 },
} as const;
export type Way = keyof typeof TIMES;

/** How far flap `i` is open (0 shut, 1 hanging, a little more on the swing) `t` seconds into `way`, from `from`. */
export function flapAt(way: Way, i: number, t: number, from = way === 'shut' ? 1 : 0) {
  if (t >= TIMES[way].end) return way === 'shut' ? 0 : 1;
  if (way === 'shut') { const [a, b] = TIMES.shut.flaps[i]; return from * (1 - ease((t - a) / (b - a))); }
  const { flaps, spring: springs } = TIMES[way], e = spring(t - flaps[i], springs[i][0], springs[i][1]);
  // Straining against the tape before it gives.
  const strain = way === 'first' ? clamp((t - .1) / .24) * .035 * (1 - clamp(e)) : 0;
  return from + (1 - from) * e + strain;
}
/** The plank (13, 7) and the bucket (10, 7): how far up out of the box. */
function riseAt(way: Way, what: 'plank' | 'bucket', t: number, from: number) {
  if (t >= TIMES[way].end) return way === 'shut' ? 0 : 1;
  if (way === 'shut') return from * (1 - ease(t / TIMES.shut.sink));
  const f = what === 'plank' ? 13 : 10, k = way === 'first' ? 7 : 12;
  return from + (1 - from) * spring(t - TIMES[way][what], f, k);
}
/** Are the things in it drawn? Only once the flaps move, and not in a shut box. */
export const inSight = (way: Way, t: number) => way === 'shut' ? t < TIMES.shut.hides : t >= TIMES[way].shows;

export interface CartonView {
  open: boolean;
  /** Somebody has opened it this round: the tape is off. */
  untaped: boolean;
  /** Milliseconds. */
  now: number;
  /** The first picture, or the page was away: straight to how it ends. */
  snap: boolean;
  dark: boolean; horror: boolean;
  /** Another flat's box (the climb) has no note from Sebi. */
  note: boolean;
}
export type Carton = ReturnType<typeof createCarton>;

/** Undefined if the stack is not the one this was made for (the old lid stays). */
export function createCarton(model: Pick<ApartmentModel, 'surfaces' | 'coat' | 'relight'>, skin: PieceSkin) {
  const old = skin.top, b = skin.box;
  if (!old) return undefined;
  const stack = model.surfaces('sebi'), card = stack.find((s) => /^sebi_cardboard$/.test(s.name)), strip = stack.find((s) => /^sebi_packing_tape$/.test(s.name));
  if (!card || !strip) return undefined;
  const group = new THREE.Group(), box = new THREE.Group(), puffs = new THREE.Group();
  group.name = 'carton';
  group.add(box, puffs);
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - UNDER - b.min.y, top = b.max.y - UNDER;
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, home = new THREE.Vector3(cx, b.min.y, cz);
  box.position.copy(home);
  const geometries: THREE.BufferGeometry[] = [], textures: THREE.Texture[] = [], materials: THREE.Material[] = [];
  const keep = <G extends THREE.BufferGeometry>(g: G) => { geometries.push(g); return g; };

  // ── Its light: one texel of the old carton's baked light for each panel ──
  old.updateWorldMatrix(true, true);
  const triangles: { normal: THREE.Vector3; centre: THREE.Vector3; uv1: Vec2 }[] = [];
  old.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh) || !mesh.geometry.attributes.uv1) return;
    const { position, uv1 } = mesh.geometry.attributes, index = mesh.geometry.index, v = [0, 1, 2].map(() => new THREE.Vector3());
    for (let t = 0; t < (index ? index.count : position.count); t += 3) {
      const ids = [0, 1, 2].map((n) => index ? index.getX(t + n) : t + n);
      ids.forEach((id, n) => v[n].fromBufferAttribute(position, id).applyMatrix4(mesh.matrixWorld));
      const normal = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])), area = normal.length();
      if (area < 1e-5) continue;
      triangles.push({ normal: normal.divideScalar(area), centre: v[0].clone().add(v[1]).add(v[2]).divideScalar(3),
        uv1: [(uv1.getX(ids[0]) + uv1.getX(ids[1]) + uv1.getX(ids[2])) / 3, (uv1.getY(ids[0]) + uv1.getY(ids[1]) + uv1.getY(ids[2])) / 3] });
    }
  });
  const lit = (normal: THREE.Vector3, at: THREE.Vector3): Vec2 => {
    let best = Infinity, uv: Vec2 = skin.uv1 ?? [0, 0];
    for (const t of triangles) { const far = t.centre.distanceTo(at); if (far < best && t.normal.dot(normal) > .85) { best = far; uv = t.uv1; } }
    return uv;
  };
  const above = lit(new THREE.Vector3(0, 1, 0), new THREE.Vector3(cx, top, cz));
  /** The whole of `g` in one texel's light, and white where it has no shade of its own. */
  const shine = (g: THREE.BufferGeometry, at: Vec2) => {
    const n = g.attributes.position.count, uv1 = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv1[i * 2] = at[0]; uv1[i * 2 + 1] = at[1]; }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    return g;
  };
  // How large the card's picture lies on the stack: texture units to a metre.
  const scale = (() => {
    const g = card.mesh.geometry, { position, uv } = g.attributes, index = g.index, a = new THREE.Vector3(), c = new THREE.Vector3(), found: number[] = [];
    card.mesh.updateWorldMatrix(true, false);
    for (let t = 0; t < Math.min(600, index ? index.count : position.count) - 1; t += 3) {
      const i = index ? index.getX(t) : t, j = index ? index.getX(t + 1) : t + 1;
      const far = a.fromBufferAttribute(position, i).applyMatrix4(card.mesh.matrixWorld).distanceTo(c.fromBufferAttribute(position, j).applyMatrix4(card.mesh.matrixWorld));
      if (far > .1) found.push(Math.hypot(uv.getX(i) - uv.getX(j), uv.getY(i) - uv.getY(j)) / far);
    }
    return found.sort((x, y) => x - y)[found.length >> 1] || 1.5;
  })();
  const cardboard = model.coat('sebi', { vertexColors: true, side: THREE.FrontSide }, card.mesh.material as THREE.Material);
  const sticky = model.coat('sebi', { vertexColors: true, side: THREE.DoubleSide }, strip.mesh.material as THREE.Material);
  const packing = model.coat('sebi', { vertexColors: true, color: '#cfc8ba', roughness: .9 });

  /** A sheet of card `wide` along x, `high` along y, its back towards -z; `foot`, `head`: the shade of its back there. */
  function sheet(wide: number, high: number, out: Vec2, back: Vec2, foot: number, head: number, shift: number, wavy = 0) {
    const g = new THREE.BoxGeometry(wide, high, T, 8, 6, 1);
    g.translate(0, high / 2, -T / 2);
    const { position: p, normal, uv } = g.attributes, uv1 = new Float32Array(p.count * 2), color = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), inside = normal.getZ(i) < -.5, edge = Math.abs(normal.getZ(i)) < .5;
      uv.setXY(i, (x + shift) * scale, (y + shift * .7) * scale);
      uv1.set(inside ? back : out, i * 2);
      const c = inside ? foot + (head - foot) * (y / high) : edge ? 1.12 : 1;
      color.set([c, c * (inside ? .97 : 1), c * (inside ? .92 : 1)], i * 3);
      if (wavy) p.setZ(i, p.getZ(i) + wavy * (y / high) * (Math.sin(x * 17 + shift * 9) * .5 + (y / high) * .7));
    }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.computeVertexNormals();
    return keep(g);
  }

  // ── Walls and flaps ── by side: yaw of its outward normal, length, middle.
  const sides = [[0, w, 0, d / 2], [Math.PI, w, 0, -d / 2], [Math.PI / 2, d, w / 2, 0], [-Math.PI / 2, d, -w / 2, 0]] as const;
  const walls: THREE.BufferGeometry[] = [];
  let front: Vec2 = above;
  const flaps = sides.map(([yaw, length, x, z], i) => {
    const n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), out = lit(n, new THREE.Vector3(cx + x, b.min.y + h / 2, cz + z));
    if (i === 1) front = out;
    walls.push(sheet(length, h, out, above, .22, .8, i * .37).rotateY(yaw).translate(x, 0, z));
    // The long two lie on top.
    const long = i > 1, mesh = new THREE.Mesh(sheet(length - (long ? .004 : .012), w / 2 - .001, above, above, .88, .95, i * .37 + .31, WAVY), cardboard);
    const hinge = new THREE.Group();
    hinge.rotation.order = 'YXZ';
    hinge.position.set(x, h + (long ? .004 : -.002), z);
    hinge.rotation.y = yaw;
    hinge.add(mesh);
    box.add(hinge);
    // It bends as it swings.
    mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, w / 4, 0), length);
    return { hinge, mesh, flat: mesh.geometry.attributes.position.clone() };
  });
  const sidesOf = new THREE.Mesh(keep(mergeGeometries(walls)!), cardboard);
  box.add(sidesOf);
  // Nearly always it stands still, shut or open: then its card is one mesh, not five.
  const atRest = [0, 1].map((at) => {
    const parts = flaps.map(({ hinge, mesh }, i) => {
      hinge.rotation.x = THREE.MathUtils.degToRad(-90 + OPEN_BY[i] * at);
      hinge.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(hinge.matrix);
    });
    const mesh = new THREE.Mesh(keep(mergeGeometries([sidesOf.geometry, ...parts])!), cardboard);
    for (const g of parts) g.dispose();
    box.add(mesh);
    return mesh;
  });

  // ── The tape over the seam ── a ribbon on the -x flap: peels off from the front and stays there, curled.
  const N = 60, ribbon = keep(shine(new THREE.PlaneGeometry(1, 1, 1, N), above)), seam = d - .004;
  const tape = new THREE.Mesh(ribbon, sticky);
  ribbon.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, w / 2, 0), d);
  flaps[3].hinge.add(tape);
  let peeled = -1;
  /** The two flaps under it are not flat: how high the card stands there. */
  const wave = (x: number, shift: number) => WAVY * (Math.sin(x * 17 + shift * 9) * .5 + .7);
  const ground = (x: number) => Math.max(wave(x, 3 * .37 + .31), wave(-x, 2 * .37 + .31));
  /** `q`: metres of it off. In the flap's frame: x along the seam, y to its free edge, z out of its face. */
  function peel(q: number) {
    if (q === peeled) return;
    peeled = q;
    const { position: p, color: c } = ribbon.attributes;
    for (let i = 0; i < p.count; i++) {
      const s = (i >> 1) / N * seam, loose = q - s;
      let along = s, up = .0012, shade = 1;
      if (loose > 0) { const r = .021 + loose * .035, a = loose / r; along = q - r * Math.sin(a); up += r * (1 - Math.cos(a)); shade = .72 + .38 * Math.abs(Math.cos(a / 2)); }
      p.setXYZ(i, along - seam / 2, w / 2 + (i % 2 ? .0125 : -.0125), up + ground(along - seam / 2));
      c.setXYZ(i, shade, shade, shade);
    }
    p.needsUpdate = c.needsUpdate = true;
  }

  // ── Crumpled packing paper ── the things lie on it. Every facet has its own shade: phones have no lights.
  const REST = .1;
  let paper: THREE.Mesh;
  {
    const g = new THREE.PlaneGeometry(w - .014, d - .014, 30, 40).toNonIndexed();
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, color = new Float32Array(p.count * 3), rnd = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const folds = Array.from({ length: 60 }, (_, i) => ({ x: (rnd(i, 1) - .5) * w, z: (rnd(i, 2) - .5) * d, h: rnd(i, 3) * .035, a: (rnd(i, 4) - .5) * 1.1, b: (rnd(i, 5) - .5) * 1.1 }));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      let sum = 0, all = 1e-9;
      for (const f of folds) { const k = Math.exp(-((f.x - x) ** 2 + (f.z - z) ** 2) / .00035); sum += k * (f.h + f.a * (x - f.x) + f.b * (z - f.z)); all += k; }
      p.setY(i, sum / all);
    }
    const [A, B, C] = [0, 1, 2].map(() => new THREE.Vector3()), sun = new THREE.Vector3(-.55, .8, -.25).normalize();
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
      const x = (A.x + B.x + C.x) / 3, y = (A.y + B.y + C.y) / 3, z = (A.z + B.z + C.z) / 3;
      const edge = clamp(Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)) / .07), n = B.sub(A).cross(C.sub(A)).normalize();
      const v = Math.max(.12, (n.dot(sun) * .62 + .02) * (.5 + .5 * edge) * (.8 + y * 7));
      for (let q = i; q < i + 3; q++) color.set([v * 1.02, v * .95, v * .82], q * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.computeVertexNormals();
    paper = new THREE.Mesh(keep(shine(g, above)), packing);
    paper.position.y = REST;
    box.add(paper);
  }

  // ── The note on the front ── (no page to draw on in the tests)
  const drawing = (width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) => {
    if (typeof document === 'undefined') return undefined;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    draw(canvas.getContext('2d')!);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.push(texture);
    return texture;
  };
  const words = drawing(512, 256, (g) => {
    g.textAlign = 'center';
    g.fillStyle = 'rgba(28, 26, 30, .86)';
    g.translate(256, 128);
    g.rotate(-.05);
    g.font = '700 78px Nunito, "DejaVu Sans", sans-serif';
    g.fillText(ro.boxNote[0], 0, 0);
    g.font = '600 60px Nunito, "DejaVu Sans", sans-serif';
    g.fillText(ro.boxNote[1], 20, 82);
  });
  let note: THREE.Mesh | undefined;
  if (words) {
    note = new THREE.Mesh(keep(shine(new THREE.PlaneGeometry(.29, .145), front)), model.coat('sebi', { map: words, decal: true }));
    note.position.set(0, .17, -d / 2 - .0015);
    note.rotation.y = Math.PI;
    box.add(note);
  }

  // ── Dust and crumbs of card, the first time only ──
  const round = drawing(64, 64, (g) => {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, .9], [.4, .35], [1, 0]]) fade.addColorStop(at, `rgba(255, 255, 255, ${a})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  });
  // A few strengths, shared: a material for each of the 34 would be 34 to compile.
  const haze = Array.from({ length: 8 }, (_, i) => new THREE.SpriteMaterial({ map: round ?? null, color: '#d9cfbd', transparent: true, depthWrite: false, opacity: .55 * (i + 1) / 8 }));
  materials.push(...haze);
  const HAZE = new THREE.Color('#d9cfbd');
  const dust = Array.from({ length: 34 }, (_, i) => {
    const r = (k: number) => scatter(i, k), sprite = new THREE.Sprite(haze[i % haze.length]);
    puffs.add(sprite);
    return { sprite, x: (r(1) - .5) * w * .8, z: (r(2) - .5) * d * .8, vx: (r(3) - .5) * .5, vz: (r(4) - .6) * .45, vy: .25 + r(5) * .5, at: .3 + r(6) * .3, life: .7 + r(7) * .7, size: .05 + r(8) * .1 };
  });
  const crumb = keep(shine(new THREE.BoxGeometry(1, 1, .15), above));
  const crumbs = Array.from({ length: 16 }, (_, i) => {
    const r = (k: number) => scatter(i, k), mesh = new THREE.Mesh(crumb, cardboard);
    mesh.scale.set(.006 + r(1) * .009, .005 + r(2) * .006, .006);
    puffs.add(mesh);
    return { mesh, z: (r(3) - .5) * d * .8, vx: (r(4) - .5) * 1.1, vz: -r(5) * .7, vy: .9 + r(6) * 1.1, at: .1 + r(7) * .3, spin: 8 + r(8) * 14 };
  });
  /** `t` seconds into the first opening; none: all put away. */
  function scatterAll(t = -1) {
    for (const q of dust) {
      const a = (t - q.at) / q.life, s = Math.max(0, t - q.at), drag = (1 - Math.exp(-3 * s)) / 3;
      q.sprite.visible = a > 0 && a < 1;
      if (!q.sprite.visible) continue;
      q.sprite.position.set(cx + q.x + q.vx * drag, top - .05 + q.vy * drag, cz + q.z + q.vz * drag);
      q.sprite.scale.setScalar(q.size * (1 + 2.2 * a));
      const strength = Math.min(1, a * 8) * (1 - a) ** 1.4;
      q.sprite.material = haze[Math.min(haze.length - 1, Math.floor(strength * haze.length))];
    }
    for (const q of crumbs) {
      const s = t - q.at, y = top + .01 + q.vy * s - 4.9 * s * s;
      q.mesh.visible = s > 0 && y > .35;
      if (!q.mesh.visible) continue;
      q.mesh.position.set(cx + q.vx * s, y, cz + q.z + q.vz * s);
      q.mesh.rotation.set(q.spin * s, q.spin * .7 * s, 0);
    }
  }

  // ── What lies in it ──
  const lying = { at: new THREE.Vector3(cx, b.min.y + .25, cz), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI - .92, 0)) };
  const leaning = { at: new THREE.Vector3(cx + .02, b.min.y + .36, b.min.z + .1), turn: new THREE.Quaternion() };
  {
    const along = new THREE.Vector3(-.5, .86, .06).normalize(), up = new THREE.Vector3(0, .1, -1);
    up.addScaledVector(along, -up.dot(along)).normalize();
    leaning.turn.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, along.clone().cross(up)));
  }

  /** Opened again before it had shut: its things never went. */
  let kept = false;
  let way: Way = 'shut', since = -Infinity, opened = false, taped = true, still = false, drawn = false, t = Infinity;
  const now = { flaps: [0, 0, 0, 0], plank: 0, bucket: 0 }, from = { flaps: [0, 0, 0, 0], plank: 0, bucket: 0 };
  /** What is drawn: the moving parts, or the one mesh of a box at rest. No paper in a shut one. Dust apart. */
  function parts() {
    const shut = still && way === 'shut';
    sidesOf.visible = !still;
    for (const f of flaps) f.mesh.visible = !still;
    atRest[0].visible = shut;
    atRest[1].visible = still && !shut;
    paper.visible = !shut;
  }
  function pose() {
    const { end } = TIMES[way], first = way === 'first' && t < end;
    peel(taped ? 0 : first ? Math.min(.86, clamp((t - TIMES.first.peel[0]) / (TIMES.first.peel[1] - TIMES.first.peel[0])) ** 1.6) * d : .86 * d);
    const jolt = !first || t < .02 ? 0 : t < .34 ? Math.sin(t * 95) * .006 : Math.exp(-(t - .34) * 7) * Math.sin((t - .34) * 34) * .022;
    box.rotation.set(jolt * .7, 0, jolt);
    box.position.y = home.y + Math.abs(jolt) * .12;
    flaps.forEach(({ hinge, mesh, flat }, i) => {
      const at = now.flaps[i] = flapAt(way, i, t, from.flaps[i]);
      hinge.rotation.x = THREE.MathUtils.degToRad(-90 + OPEN_BY[i] * at);
      const speed = t < end ? (flapAt(way, i, t + .012, from.flaps[i]) - flapAt(way, i, t - .012, from.flaps[i])) / .024 : 0;
      const p = mesh.geometry.attributes.position, bend = speed * (way === 'shut' ? .004 : .0085);
      for (let v = 0; v < p.count; v++) { const y = flat.getY(v) / (w / 2); p.setZ(v, flat.getZ(v) - bend * y * y); }
      p.needsUpdate = true;
    });
    now.plank = riseAt(way, 'plank', t, from.plank);
    now.bucket = riseAt(way, 'bucket', t, from.bucket);
    scatterAll(first ? t : -1);
  }

  function update(view: CartonView) {
    // No tape to put back but in a new round: that is a new picture too.
    if (view.snap || !drawn || taped === view.untaped && !view.open && !opened) {
      drawn = true; kept = false; opened = view.open; taped = !view.untaped; still = false;
      way = view.open ? 'again' : 'shut'; since = -Infinity;
      from.flaps.fill(view.open ? 0 : 1);
    } else if (view.open !== opened) {
      Object.assign(from, { flaps: [...now.flaps], plank: now.plank, bucket: now.bucket });
      kept = view.open && inSight(way, (view.now - since) / 1000);
      way = !view.open ? 'shut' : taped ? 'first' : 'again';
      opened = view.open; taped = false; still = false; since = view.now;
    }
    t = Math.max(0, (view.now - since) / 1000);
    if (note) note.visible = view.note;
    // Every frame: the world draws every prop once at load, to compile it.
    if (still) { scatterAll(); parts(); return; }
    for (const m of haze) m.color.copy(HAZE).multiplyScalar(view.dark ? .3 : view.horror ? .5 : 1);
    pose();
    still = t >= TIMES[way].end;
    parts();
  }
  /** Puts one of its things where it stands now; false: not in sight. The others do not move for it. */
  function place(kind: ItemKind, o: THREE.Object3D) {
    if (!kept && !inSight(way, t)) return false;
    const first = way === 'first' && t < TIMES.first.end;
    if ((o as THREE.Sprite).isSprite) o.position.set(cx + (kind === 'scandura' ? .08 : -.05), top + .05, cz);
    else if (kind === 'scandura') {
      o.quaternion.copy(lying.turn).slerp(leaning.turn, Math.min(1.12, now.plank));
      o.position.copy(lying.at).lerp(leaning.at, now.plank);
      if (first) o.position.y += Math.max(0, Math.sin(clamp((t - TIMES.first.plank) / .3) * Math.PI)) * .05;
    } else if (kind === 'galeata') {
      const rock = first && t > .4 ? Math.exp(-(t - .4) * 5) * Math.sin((t - .4) * 24) * .1 : 0;
      o.position.set(cx + .015, b.min.y + REST + Math.abs(rock) * .1 - .1 * (1 - Math.min(1, now.bucket)), cz + .085);
      o.rotation.set(-.16 + rock, .5, .1 + rock * .7);
    } else o.position.set(cx, b.min.y + REST + .08, cz + .04);
    return true;
  }
  /** M-044: a page stands at the back, over the bucket, its face to whoever opened the box. */
  function placePage(o: THREE.Object3D) {
    if (!kept && !inSight(way, t)) return false;
    o.position.set(cx + .08, top + .05, b.max.z - .035);
    o.rotation.set(-.3, Math.PI, .1);
    return true;
  }
  function dispose() {
    for (const g of geometries) g.dispose();
    for (const texture of textures) texture.dispose();
    for (const m of materials) m.dispose();
  }
  model.relight();
  // The world hides nothing of the old one by itself. The red room's copy was made before, and keeps it.
  old.removeFromParent();
  old.traverse((mesh) => { if (mesh instanceof THREE.Mesh) geometries.push(mesh.geometry); });
  return { group, update, place, placePage, dispose, flaps: now.flaps };
}
/** How big its things are drawn, across (itemModel). */
export const CARTON_SIZE: Partial<Record<ItemKind, number>> = { scandura: .56, galeata: .3 };
