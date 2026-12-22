// M-032 "Scara blocului": the landing outside the front door, the looks of the three floors, the top floor's
// anomalies and the grandmother's TV. Everything is built when the flat loads and only shown, hidden or tinted later,
// so nothing compiles mid-round. The floors are the flat itself: a tint (look.ts) and these overlays.
import * as THREE from 'three';
import { HZ, STAIRS } from './constants.ts';
import { frontDoor, FRONT_OPEN, furniture, LANDING, mountPoint, mounts, roomAt, rooms, stairPoints, WALL_HEIGHT, type RoomId } from './level/apartment.ts';
import { flickerLevel, setTheme, STEADY_DIM } from './level/look.ts';
import { torchPatch, type ApartmentModel } from './level/model.ts';
import { ANOMALIES, floorOf, HOME, TOP, type Floor } from './level/stairs.ts';
import { NIGHT_TV, solid } from './lowpoly.ts';
import { createPuzzles } from './puzzles.ts';
import { canvas, face, prop } from './redroom.ts';
import type { Snapshot } from './protocol.ts';
import { liftDoors } from './adita/story.ts';
import { stairwell as text } from './strings.ro.ts';

type Ctx = CanvasRenderingContext2D;
type Theme = Floor['id'];

/** The stairwell's timer light, 0…1 from the tick (all screens agree without sending it). */
export function timerLight(tick: number, since: number) {
  const t = Math.max(0, tick - since) / HZ % (STAIRS.lightOn + STAIRS.lightOff);
  return t < STAIRS.lightOn ? 1 : .12;
}

const LAMP = { value: 1 };

// ── Pictures ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** A soft change from one colour to the other, in bands (`across`: left to right). */
function fade(c: Ctx, x: number, y: number, w: number, h: number, from: string, to: string, across = false) {
  const a = new THREE.Color(from), b = new THREE.Color(to), n = 16;
  for (let i = 0; i < n; i++) {
    c.fillStyle = '#' + a.clone().lerp(b, i / (n - 1)).getHexString();
    if (across) c.fillRect(x + w * i / n, y, w / n + 1, h); else c.fillRect(x, y + h * i / n, w, h / n + 1);
  }
}
/** M-040: the landing's oil-painted wall (1.22 m wide, the full height; repeats sideways only) and terrazzo (.8 m). */
const WALL_PICTURE = [new URL('./stairwell/stair_wall.jpg', import.meta.url).href, new URL('./stairwell/stair_wall_phone.jpg', import.meta.url).href];
const FLOOR_PICTURE = [new URL('./stairwell/stair_floor_terrazzo.jpg', import.meta.url).href, new URL('./stairwell/stair_floor_terrazzo_phone.jpg', import.meta.url).href];
const WALL_WIDE = 1.22, FLOOR_WIDE = .8;
/** M-040: Xer's pictures for the two lived-in floors; `wide` and `high` in metres (a wallpaper: one tile). */
const PICTURE = {
  persian: { files: [new URL('./stairwell/persian_rug.webp', import.meta.url).href, new URL('./stairwell/persian_rug_phone.webp', import.meta.url).href], wide: 2.8, high: 1.89 },
  serai: { files: [new URL('./stairwell/rapirea_din_serai.webp', import.meta.url).href, new URL('./stairwell/rapirea_din_serai_phone.webp', import.meta.url).href], wide: 1.2, high: .805 },
  doily: { files: [new URL('./stairwell/doily.webp', import.meta.url).href, new URL('./stairwell/doily_phone.webp', import.meta.url).href], wide: .46, high: .46 },
  poster: { files: [new URL('./stairwell/unicorn_poster.webp', import.meta.url).href, new URL('./stairwell/unicorn_poster_phone.webp', import.meta.url).href], wide: .62, high: .82 },
  roses: { files: [new URL('./stairwell/wallpaper_bunica.webp', import.meta.url).href, new URL('./stairwell/wallpaper_bunica_phone.webp', import.meta.url).href], wide: .75, high: .75 },
  fur: { files: [new URL('./stairwell/rug_fur.webp', import.meta.url).href, new URL('./stairwell/rug_fur_phone.webp', import.meta.url).href], wide: 1, high: 1 },
  unicorns: { files: [new URL('./stairwell/wallpaper_unicorn.webp', import.meta.url).href, new URL('./stairwell/wallpaper_unicorn_phone.webp', import.meta.url).href], wide: .75, high: .63 },
} as const;
/** A room's painted walls as one sheet, 4 mm in front of them, its picture `wide` by `high` metres a tile. */
export function wallSheet(parts: readonly THREE.BufferGeometry[], wide: number, high: number) {
  const at: number[] = [], uv: number[] = [];
  const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (const part of parts) {
    const flat = part.index ? part.toNonIndexed() : part, p = flat.getAttribute('position');
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      n.copy(b).sub(a).cross(new THREE.Vector3().copy(c).sub(a)).normalize();
      if (!(Math.abs(n.y) < .3)) continue;
      const alongX = Math.abs(n.z) > Math.abs(n.x);
      for (const v of [a, b, c]) {
        at.push(v.x + n.x * .004, v.y, v.z + n.z * .004);
        uv.push((alongX ? v.x * Math.sign(n.z) : -v.z * Math.sign(n.x)) / wide, v.y / high);
      }
    }
    if (flat !== part) flat.dispose();
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  sheet.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return sheet;
}
/** Two shut lift doors with a paper sign taped over them. */
function lift(c: Ctx) {
  c.fillStyle = '#3f4447'; c.fillRect(0, 0, 128, 256);
  for (const x of [8, 66]) {
    fade(c, x, 10, 27, 246, '#6d7478', '#959da1', true);
    fade(c, x + 27, 10, 27, 246, '#959da1', '#5f666a', true);
  }
  c.save(); c.translate(64, 104); c.rotate(-.07);
  c.fillStyle = '#efe9d6'; c.fillRect(-48, -22, 96, 44);
  c.fillStyle = '#b3151d'; c.font = '800 23px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(text.lift, 0, 9);
  c.restore();
}
/** The enamel floor number. */
const number = (label: string) => (c: Ctx) => {
  c.fillStyle = '#e9e4d2'; c.fillRect(0, 0, 160, 160);
  c.strokeStyle = '#1d3f6e'; c.lineWidth = 9; c.strokeRect(9, 9, 142, 142);
  c.fillStyle = '#1d3f6e'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '800 104px system-ui, sans-serif'; c.fillText(label, 80, 86);
};
/** Stylised: flat red paint shapes, no detail. */
const stain = (seed: number) => (c: Ctx) => {
  const at = (i: number) => { const n = Math.sin((i + seed) * 127.1) * 43758.5; return n - Math.floor(n); };
  c.fillStyle = '#8e0f16';
  c.beginPath(); c.ellipse(128, 118, 62, 44, at(1), 0, 7); c.fill();
  for (let i = 0; i < 20; i++) {
    const a = at(i * 3) * 7, r = 50 + at(i * 3 + 1) * 66;
    c.beginPath(); c.arc(128 + r * Math.cos(a), 118 + r * .8 * Math.sin(a), 3 + at(i * 3 + 2) * 15, 0, 7); c.fill();
  }
  for (let i = 0; i < 5; i++) c.fillRect(80 + i * 22, 118, 6 + at(i) * 6, 50 + at(i + 40) * 80);
};
function hand(c: Ctx) {
  c.fillStyle = '#9b1119';
  c.beginPath(); c.ellipse(64, 86, 25, 28, 0, 0, 7); c.fill();
  for (const [x, y, a] of [[36, 58, -.5], [52, 40, -.15], [70, 38, .1], [87, 48, .3], [98, 82, .95]]) {
    c.beginPath(); c.ellipse(x, y, 7, 21, a, 0, 7); c.fill();
  }
}
function clock(c: Ctx) {
  c.fillStyle = '#0a0000'; c.fillRect(0, 0, 128, 60);
  c.fillStyle = '#ff2a1a'; c.font = '700 46px ui-monospace, Menlo, monospace'; c.textAlign = 'center'; c.fillText('23:00', 64, 46);
}
/** A door where home has none. */
function oddDoor(c: Ctx) {
  c.fillStyle = '#241512'; c.fillRect(0, 0, 128, 384);
  c.fillStyle = '#7a1a1e'; c.fillRect(9, 9, 110, 375);
  c.strokeStyle = '#3d0b0e'; c.lineWidth = 6; c.strokeRect(26, 34, 76, 130); c.strokeRect(26, 196, 76, 150);
  c.fillStyle = '#d8b04a'; c.beginPath(); c.arc(106, 206, 8, 0, 7); c.fill();
}
function oldScreen(c: Ctx) {
  c.fillStyle = '#9fc7d8'; c.fillRect(0, 0, 128, 96);
  for (let y = 0; y < 96; y += 3) { c.fillStyle = y % 2 ? 'rgba(255,255,255,.35)' : 'rgba(10,20,40,.3)'; c.fillRect(0, y, 128, 1); }
  c.fillStyle = '#2b3c56'; c.beginPath(); c.arc(64, 44, 20, 0, 7); c.fill(); c.fillRect(38, 66, 52, 30);
}

export function createStairwell(model: ApartmentModel, phone: boolean) {
  const group = new THREE.Group();
  group.name = 'stairwell';
  const made: THREE.Mesh[] = [];
  const textures: THREE.Texture[] = [];
  const picture = (w: number, h: number, draw: (c: Ctx) => void) => { const t = canvas(w, h, draw); textures.push(t); return t; };

  // ── The landing ────────────────────────────────────────────────────────────────────────────────────────────────
  const landing = new THREE.Group();
  group.add(landing);
  /** TV: the timer light scales the materials' colours; phones: a uniform, so the torch still finds the paint. */
  const lit: { material: THREE.MeshBasicMaterial; base: THREE.Color }[] = [];
  function hallMaterial(options: THREE.MeshBasicMaterialParameters) {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...options });
    if (phone) {
      material.onBeforeCompile = (shader) => {
        torchPatch(shader);
        shader.uniforms.stairLamp = LAMP;
        shader.fragmentShader = shader.fragmentShader.replace('uniform float torch;', 'uniform float torch;\nuniform float stairLamp;')
          .replace('outgoingLight += diffuseColor.rgb * torch', 'outgoingLight *= stairLamp * 0.62;\n\toutgoingLight += diffuseColor.rgb * torch');
      };
      material.customProgramCacheKey = () => 'stair-lamp';
    } else lit.push({ material, base: material.color.clone().multiplyScalar(NIGHT_TV) });
    return material;
  }
  const put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0, 'YXZ');
    parent.add(mesh);
    made.push(mesh);
    return mesh;
  };
  const plane = (w: number, h: number, repeatX = 1, repeatY = 1) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY);
    return g;
  };
  /** A picture from a file, tiled. Its plain colour stands in until it is there (and if it never comes). */
  const loading: Promise<void>[] = [];
  const photo = ([tv, small]: readonly string[], plain: string) => {
    const texture = picture(4, 4, (c) => { c.fillStyle = plain; c.fillRect(0, 0, 4, 4); });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    if (typeof Image !== 'undefined') loading.push(new Promise((done) => {
      const image = new Image();
      // dispose: a picture of another size needs a new upload.
      image.onload = () => { texture.dispose(); (texture as THREE.Texture).image = image; texture.needsUpdate = true; done(); };
      image.onerror = () => done();
      image.src = phone ? small : tv;
    }));
    return texture;
  };
  const { x: X, z: Z, w: W, d: D } = LANDING, H = WALL_HEIGHT, east = X + W, south = Z + D, far = east + 2.9;
  const wall = hallMaterial({ map: photo(WALL_PICTURE, '#7f8a6c') });
  const floor = hallMaterial({ map: photo(FLOOR_PICTURE, '#8d867b') });
  const door0 = frontDoor.x, door1 = frontDoor.x + frontDoor.w, lintel = 2.13;
  // North wall around the doorway (.012 in front of the flat's own door frame's plane), then west, south, floor, ceiling.
  const north = Z + .012;
  put(landing, plane(east - door1, H, (east - door1) / WALL_WIDE), wall, (door1 + east) / 2, H / 2, north);
  put(landing, plane(door0 - X, H, (door0 - X) / WALL_WIDE), wall, (X + door0) / 2, H / 2, north);
  put(landing, plane(door1 - door0, H - lintel, .4, .18), hallMaterial({ color: '#9a9276' }), (door0 + door1) / 2, (H + lintel) / 2, north);
  put(landing, plane(D, H, D / WALL_WIDE), wall, X, H / 2, Z + D / 2, Math.PI / 2);
  put(landing, plane(W, H, W / WALL_WIDE), wall, X + W / 2, H / 2, south, Math.PI);
  put(landing, plane(W, D, W / FLOOR_WIDE, D / FLOOR_WIDE), floor, X + W / 2, .004, Z + D / 2, 0, -Math.PI / 2);
  put(landing, plane(W, D), hallMaterial({ color: '#8d8875' }), X + W / 2, H, Z + D / 2, 0, Math.PI / 2);
  // The well around the two flights: plain, darker, open upwards and downwards.
  const well = hallMaterial({ color: '#6b6a58' });
  put(landing, plane(2.9, 6), well, east + 1.45, 1, north);
  put(landing, plane(2.9, 6), well, east + 1.45, 1, south, Math.PI);
  put(landing, plane(D, 6), hallMaterial({ color: '#4a4a3e' }), far, 1, Z + D / 2, -Math.PI / 2);
  // Flights, railing, lift frame, the lamp's base: one merged mesh.
  const parts: Parameters<typeof solid>[0] = [];
  const run = .28, rise = .17, flight = D / 2 - .08, upZ = Z + flight / 2, downZ = south - flight / 2;
  for (let i = 0; i < 10; i++) {
    parts.push({ at: [east + run * (i + .5), rise * (i + 1) / 2, upZ], size: [run, rise * (i + 1), flight], color: i ? '#a39c8a' : '#c2b48c' });
    parts.push({ at: [east + run * (i + .5), -rise * (i + 1) - .1, downZ], size: [run, .2, flight], color: '#8b8576' });
  }
  const slope = Math.atan2(rise, run), middle = Z + D / 2;
  parts.push({ at: [east + 1.4, .95 + 1.4 * rise / run, middle], size: [3.3, .05, .06], color: '#7a3b22', tilt: slope });
  parts.push({ at: [east - .02, .5, middle], size: [.07, 1, .07], color: '#7a3b22' });
  for (let i = 0; i < 9; i++) parts.push({ at: [east + .15 + i * .3, .45 + (.15 + i * .3) * rise / run, middle], size: [.025, .9, .025], color: '#2f3b36' });
  const liftX = 9.35;
  parts.push({ at: [liftX, 2.07, north + .03], size: [1.0, .1, .08], color: '#2f3335' }, { at: [liftX - .48, 1, north + .03], size: [.07, 2.05, .08], color: '#2f3335' },
    { at: [liftX + .48, 1, north + .03], size: [.07, 2.05, .08], color: '#2f3335' }, { at: [liftX + .6, 1.1, north + .02], size: [.1, .17, .04], color: '#20262a' });
  put(landing, solid(parts), hallMaterial({ vertexColors: true, side: THREE.FrontSide }), 0, 0, 0);
  // Two halves over black: they open once, in one of Adiță's endings (M-039). Each slides behind itself, into its outer
  // edge (there is no room in the wall for it).
  const liftArt = hallMaterial({ map: picture(128, 256, lift) });
  put(landing, plane(.9, 2.02), new THREE.MeshBasicMaterial({ color: '#010101' }), liftX, 1.01, north + .012);
  const halves = [-1, 1].map((side) => {
    const half = plane(.45, 2.02), uv = half.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (side < 0 ? 0 : .5));
    return put(landing, half.translate(-side * .225, 0, 0), liftArt, liftX + side * .45, 1.01, north + .02);
  });
  const signs = ['P', '1', '2', '3', '23', 'P'].map((label) => picture(160, 160, number(label)));
  const sign = hallMaterial({ map: signs[0] });
  put(landing, plane(.4, .4), sign, 8.53, 1.75, north + .015);
  const bulb = new THREE.MeshBasicMaterial({ color: '#fff0c0' });
  put(landing, new THREE.CylinderGeometry(.16, .13, .08, 16), bulb, X + W / 2, H - .04, Z + D / 2);

  // ── The front door's leaf: it hangs from its hinge and swings out against the landing's west wall ──────────────
  const pivot = new THREE.Group();
  const leaf = model.leaves.get('front');
  if (leaf) {
    model.leaves.delete('front');
    leaf.visible = true;
    pivot.position.set(door0 + .02, 0, Z);
    group.add(pivot);
    leaf.updateWorldMatrix(true, true);
    pivot.updateWorldMatrix(true, false);
    pivot.attach(leaf);
    leaf.updateMatrix();
  }

  // ── The floors' looks ──────────────────────────────────────────────────────────────────────────────────────────
  const themes = new Map<Theme, Map<RoomId, THREE.Group>>();
  function theme(id: Theme, build: (room: RoomId, holder: THREE.Group, i: number) => void) {
    const byRoom = new Map<RoomId, THREE.Group>();
    rooms.forEach(({ id: room }, i) => {
      const holder = new THREE.Group();
      holder.visible = false;
      build(room, holder, i);
      group.add(holder);
      byRoom.set(room, holder);
    });
    themes.set(id, byRoom);
  }
  const decal = (options: THREE.MeshBasicMaterialParameters, glow = .16, tv = NIGHT_TV) => {
    const m = prop({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...options }, phone, glow);
    if (!phone) m.color.multiplyScalar(tv);
    return m;
  };
  /** M-048: the bath's free wall is the narrow stretch between its corner and the open door's leaf; metres. */
  const BATH = { wide: .52, along: .07 };
  /** The free stretch of wall in every room (the thermostat's mounts); `lift` metres above its middle. */
  const onWall = (holder: THREE.Group, room: RoomId, material: THREE.Material, w: number, h: number, y: number, along = 0) => {
    const at = mountPoint(room), n = mounts[room].normal, fit = room === 'bath' ? Math.min(1, BATH.wide / w) : 1;
    if (room === 'bath') along = BATH.along;
    return put(holder, plane(w * fit, h * fit), material, at.x + n.x * .03 + Math.abs(n.z) * along, y, at.z + n.z * .03 + Math.abs(n.x) * along, Math.atan2(n.x, n.z));
  };
  /** The living room's mount is behind a shelf: its pictures go between the shelves, narrower. */
  const shelf = (room: RoomId) => room === 'living' ? 1.47 : 0;
  const largest = (room: RoomId) => [...rooms.find((r) => r.id === room)!.areas].sort((a, b) => b.w * b.d - a.w * a.d)[0];
  const onFloor = (holder: THREE.Group, room: RoomId, material: THREE.Material, long: number, short: number, dx = 0, dz = 0, tile = 0) => {
    // The hall: its stretch from the front door to the kitchen (the divider wall stands in its middle).
    const a = room === 'hall' ? { x: 7.35, z: 7, w: 1.05, d: 3 } : largest(room), wide = a.w >= a.d;
    // Smaller in a small room, never squeezed.
    const fit = Math.min(1, (wide ? a.w : a.d) * .8 / long, (wide ? a.d : a.w) * .72 / short), w = long * fit, d = short * fit;
    put(holder, plane(w, d, tile ? w / tile : 1, tile ? d / tile : 1).rotateX(-Math.PI / 2), material, a.x + a.w / 2 + dx, .035, a.z + a.d / 2 + dz, wide ? 0 : Math.PI / 2);
  };
  const top = (id: string) => { const p = furniture.find((f) => f.id === id)!; return { x: p.box.x + p.box.w / 2, y: (p.height ?? .5) + .012, z: p.box.z + p.box.d / 2 }; };

  /** Wallpaper on a room's painted walls. It multiplies what is drawn behind it, so the bake, the floor's tint and the
   *  torch light it like the wall itself. `paper`: brings the picture's ground back to white, or every wall turns dark. */
  const paper = (id: Theme, { files, wide, high }: { files: readonly string[]; wide: number; high: number }, ground: number) => {
    const material = new THREE.MeshBasicMaterial({ map: photo(files, '#e8e0d8'), transparent: true, depthWrite: false, fog: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    material.color.setScalar(ground);
    // Before the posters and carpets that hang on it.
    for (const [room, parts] of model.walls) put(themes.get(id)!.get(room)!, wallSheet(parts, wide, high), material, 0, 0, 0).renderOrder = -1;
    for (const parts of themes.get(id)!.values()) parts.name = 'floor-' + id;
  };
  const poster = decal({ map: photo(PICTURE.poster.files, '#f0b8dc') }, .3, .1);
  // Plain: the toys lie on it, and every one has to be seen (M-042).
  const pinkRug = decal({ map: photo(PICTURE.fur.files, '#c8c8c8'), color: '#ffa6dc' }, .16, .1);
  const plush = prop({ vertexColors: true }, phone, .2);
  if (!phone) plush.color.multiplyScalar(NIGHT_TV);
  theme('unicorn', (room, holder) => {
    onWall(holder, room, poster, room === 'living' ? .52 : .62, room === 'living' ? .7 : .82, room === 'living' ? 1.75 : 1.62, shelf(room));
    onFloor(holder, room, pinkRug, 2.6, 1.7, 0, 0, PICTURE.fur.wide);
  });
  {
    // One plush unicorn, on the coffee table: blocky, so it reads from the camera.
    const at = top('coffeeTable');
    const body = solid([{ at: [0, .24, 0], size: [.34, .18, .16], color: '#ffffff' }, { at: [.2, .42, 0], size: [.18, .16, .13], color: '#ffffff' },
      { at: [.2, .6, 0], size: [.035, .2, .035], color: '#ffd23c' }, { at: [.1, .42, 0], size: [.07, .24, .1], color: '#c86bff' },
      { at: [-.2, .24, 0], size: [.08, .2, .08], color: '#ff8fd0' }, ...[[-.12, -.05], [-.12, .05], [.12, -.05], [.12, .05]].map(([x, z]) =>
        ({ at: [x, .08, z] as [number, number, number], size: [.05, .16, .05] as [number, number, number], color: '#ffd9f0' }))]);
    put(themes.get('unicorn')!.get('living')!, body, plush, at.x, at.y, at.z, .5);
  }
  const { persian, serai } = PICTURE;
  // The rug lies back a little: Bunica, her TV and the remote stand out from it.
  const rug = decal({ map: photo(persian.files, '#7a2a26'), color: '#b9aca6' }, .16, .6), carpet = decal({ map: photo(serai.files, '#5a3a30') }, .16, .6);
  const lace = decal({ map: photo(PICTURE.doily.files, '#e9e0cc') }, .24);
  theme('bunica', (room, holder) => {
    onFloor(holder, room, rug, persian.wide, persian.high);
    // "Răpirea din serai", whole: on the living room's empty west wall (between the shelves is no room for it).
    if (room === 'living') {
      // Where that wall stands (Xer's layout moves walls).
      const wall = new THREE.Mesh(wallSheet(model.walls.get(room) ?? [], 1, 1)), z = 3.5;
      const hit = new THREE.Raycaster(new THREE.Vector3(8.3, 1.62, z), new THREE.Vector3(-1, 0, 0)).intersectObject(wall)[0];
      if (hit) put(holder, plane(serai.wide, serai.high), carpet, hit.point.x + .025, 1.62, z, Math.PI / 2);
      wall.geometry.dispose();
    } else onWall(holder, room, carpet, serai.wide, serai.high, 1.65);
  });
  paper('bunica', PICTURE.roses, 1.2);
  paper('unicorn', PICTURE.unicorns, 1.2);
  for (const [id, room] of [['coffeeTable', 'living'], ['kitchenTable', 'kitchen'], ['sebiDresser', 'sebi'], ['gamingDesk', 'gaming'], ['shoeCabinet', 'hall'], ['shoeCabinet2', 'hall'], ['livingDesk', 'living']] as [string, RoomId][]) {
    const at = top(id);
    put(themes.get('bunica')!.get(room)!, plane(.46, .46).rotateX(-Math.PI / 2), lace, at.x, at.y, at.z, .3);
  }
  const stains = [1, 7, 13].map((seed) => decal({ map: picture(256, 256, stain(seed)) }, .16, .8)), palm = decal({ map: picture(128, 160, hand) }, .16, .8);
  theme('gore', (room, holder, i) => {
    onWall(holder, room, stains[i % 3], 1.1, 1.1, 1.45);
    onWall(holder, room, palm, .22, .27, room === 'bath' ? .95 : 1.2, .62);
    onFloor(holder, room, stains[(i + 1) % 3], 2, 1.7, .15 * (i % 3 - 1), .3);
  });

  // ── The top floor's anomalies, the grandmother's TV ────────────────────────────────────────────────────────────
  const shapes = new Map<string, THREE.BufferGeometry>();
  shapes.set('up:stairs', new THREE.BoxGeometry(run * 3, rise * 3, flight).translate(east + run * 1.5, rise * 1.5, stairPoints.up.z));
  const odd = new Map(ANOMALIES.map((a) => {
    const draw = a.id === 'portrait' ? picture(128, 288, face) : a.id === 'clock' ? picture(128, 60, clock) : picture(128, 384, oddDoor);
    const material = a.id === 'clock' ? new THREE.MeshBasicMaterial({ map: draw }) : prop({ map: draw }, phone, .22);
    if (!phone) material.color.multiplyScalar(NIGHT_TV);
    const mesh = put(group, plane(a.w, a.h), material, a.x + a.normal.x * .03, a.y, a.z + a.normal.z * .03, Math.atan2(a.normal.x, a.normal.z));
    mesh.visible = false;
    shapes.set('anomaly:' + a.id, new THREE.BoxGeometry(a.normal.x ? .05 : a.w, a.h, a.normal.x ? a.w : .05).translate(a.x + a.normal.x * .03, a.y, a.z + a.normal.z * .03));
    return [a.id as string, { mesh, room: a.room }];
  }));
  const set = new THREE.Group();
  set.visible = false;
  group.add(set);
  put(set, solid([{ at: [0, .3, 0], size: [.56, .44, .4], color: '#6b4327' }, { at: [0, .04, 0], size: [.4, .08, .3], color: '#2a1a10' },
    { at: [.12, .66, 0], size: [.015, .34, .015], color: '#b9b9b9', tilt: -.5 }, { at: [-.12, .66, 0], size: [.015, .34, .015], color: '#b9b9b9', tilt: .5 }]),
  prop({ vertexColors: true }, phone, .3), 0, 0, 0);
  put(set, plane(.44, .33), new THREE.MeshBasicMaterial({ map: picture(128, 96, oldScreen) }), 0, .31, .205);

  // M-042: the floors' puzzles.
  const puzzles = createPuzzles(phone);
  group.add(puzzles.group);
  textures.push(...puzzles.textures);

  let floorNow: number | undefined, themeNow: Theme | undefined, anomaly: string | undefined, setRoom: RoomId | undefined, open = 0, last = 0, lamp = 1;

  function update(state: Snapshot, now: number) {
    const s = state.stairs;
    // The door leaf eases open (a slow creak) and shut.
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    open = Math.max(0, Math.min(1, open + (state.closed.includes(FRONT_OPEN) ? dt : -dt) / .9));
    pivot.rotation.y = -open * open * (3 - 2 * open) * 1.62;
    if (s?.floor !== floorNow) {
      floorNow = s?.floor;
      sign.map = signs[floorNow ?? 0];
      themeNow = floorNow === undefined ? undefined : floorOf(floorNow)?.id;
    }
    anomaly = s?.floor === TOP ? s.anomaly : undefined;
    // M-039: out at the first moment of the scare, back on when the plan says so.
    const into = s?.scare ? (state.tick - s.scare.tick) / HZ : 0;
    const level = !s ? 1 : s.scare ? into < s.scare.dark ? 0 : 1 : timerLight(state.tick, s.since);
    const doors = s?.scare ? liftDoors(s.scare, into) : 0;
    for (const half of halves) half.scale.x = 1 - .93 * doors;
    lamp = level;
    LAMP.value = level;
    for (const { material, base } of lit) material.color.copy(base).multiplyScalar(level);
    bulb.color.set('#fff0c0').multiplyScalar(level);
    setTheme(themeNow, themeNow === 'gore' ? flickerLevel(now, state.calm && STEADY_DIM.floor) : 1);
    const tv = state.items?.oldTv;
    setRoom = tv && roomAt(tv);
    if (tv) set.position.set(tv.x, 0, tv.z);
    puzzles.update(state);
    show(undefined, true);
  }

  /** What is drawn: `seen` = the rooms in this camera's picture (undefined: the phone, everything). */
  function show(seen: ReadonlySet<RoomId> | undefined, onLanding: boolean) {
    landing.visible = floorNow !== undefined && onLanding;
    for (const [id, byRoom] of themes) for (const [room, holder] of byRoom) holder.visible = id === themeNow && (!seen || seen.has(room));
    for (const [id, { mesh, room }] of odd) mesh.visible = id === anomaly && (!seen || seen.has(room));
    set.visible = setRoom !== undefined && (!seen || seen.has(setRoom));
    puzzles.show(seen);
  }
  /** world.prepare(): everything on, to compile and upload. */
  function prepare() { group.traverse((o) => { o.visible = true; }); }

  function dispose() {
    setTheme(undefined);
    puzzles.dispose();
    for (const mesh of made) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
    for (const texture of textures) texture.dispose();
    for (const shape of shapes.values()) shape.dispose();
  }
  return { group, landing, shapes, pictures: Promise.all(loading), tell: puzzles.tell, parlour: puzzles.parlour, textures, get lamp() { return lamp; }, update, show, prepare, dispose, get climbing() { return floorNow !== undefined; }, get home() { return floorNow === undefined || floorNow === HOME; } };
}
