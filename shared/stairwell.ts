// M-032 "Scara blocului": the landing outside the front door, the looks of the three floors, the top floor's
// anomalies and the grandmother's TV. Everything is built when the flat loads and only shown, hidden or tinted later,
// so nothing compiles mid-round. The floors are the flat itself: a tint (look.ts) and these overlays.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { eyesKit } from './level/eyes.ts';
import { HZ, STAIRS } from './constants.ts';
import { frontDoor, FRONT_OPEN, LANDING, onStairs, stairPoints, STEP, WALL_HEIGHT, WELL, type RoomId } from './level/apartment.ts';
import { leafOpen } from './level/house.ts';
import { eyesNight, flickerLevel, setCleanFloor, setTheme, SOAKED_NOW, STEADY_DIM, WET } from './level/look.ts';
import { dimOwnLight, DOOR_LEVEL, ownLightKey, torchPatch, type ApartmentModel } from './level/model.ts';
import { ANOMALIES, floorOf, HOME, SOFA, TOP, type Floor } from './level/stairs.ts';
import { NIGHT_TV, solid } from './lowpoly.ts';
import { createCrawlers } from './crawlers.ts';
import { createPuzzles } from './puzzles.ts';
import { createHideouts } from './hideouts.ts';
import { createWrong } from './wrong.ts';
import { createReal } from './real/models.ts';
import { createPieces } from './story/pieces.ts';
import { createDecor } from './decor/decor.ts';
import { createPlushes } from './plush/model.ts';
import { plushCloth } from './decor/pictures.ts';
import { plushSofa } from './decor/shapes.ts';
import { createStreet } from './santas/door.ts';
import { canvas } from './redroom.ts';
import type { Intent, Snapshot } from './protocol.ts';
import { LIFT, liftDoors, liftLight, liftShake } from './adita/story.ts';
import { stairwell as text } from './strings.ro.ts';
import { chaseOf } from './moment.ts';
import { BUTTON, inWell, SPILL, stairsLamp } from './act4/stage.ts';

type Ctx = CanvasRenderingContext2D;
type Theme = Floor['id'] | 'home';

/** The stairwell's timer light, 0…1 from the tick (all screens agree without sending it). */
export function timerLight(tick: number, since: number) {
  const t = Math.max(0, tick - since) / HZ % (STAIRS.lightOn + STAIRS.lightOff);
  return t < STAIRS.lightOn ? 1 : .12;
}

/** The landing's light, and the lamp in the lift's cabin (M-052). */
const LAMP = { value: 1 }, CABIN = { value: 1 }, /** On the front door's leaf, for a player. */ FRONT = { value: 1 };
/** How bright the landing's paint is under them for a player, on phones and laptops (the TV: NIGHT_TV). */
const HALL_PHONE = .62;
export function hallPaint(options: THREE.MeshBasicMaterialParameters, by: { value: number }) {
  const eyes = eyesKit();
  if (eyes) return eyes.plain({ side: THREE.DoubleSide, ...options }, () => by.value * HALL_PHONE);
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...options });
  material.onBeforeCompile = (shader) => {
    torchPatch(shader);
    dimOwnLight(shader, by, HALL_PHONE);
  };
  material.customProgramCacheKey = () => ownLightKey(HALL_PHONE);
  return material;
}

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
/** Two shut lift doors with a paper sign taped over them. */
function lift(c: Ctx, sign = true) {
  c.fillStyle = '#3f4447'; c.fillRect(0, 0, 128, 256);
  for (const x of [8, 66]) {
    fade(c, x, 10, 27, 246, '#6d7478', '#959da1', true);
    fade(c, x + 27, 10, 27, 246, '#959da1', '#5f666a', true);
  }
  if (!sign) return;
  c.save(); c.translate(64, 104); c.rotate(-.07);
  c.fillStyle = '#efe9d6'; c.fillRect(-48, -22, 96, 44);
  c.fillStyle = '#b3151d'; c.font = '800 23px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(text.lift, 0, 9);
  c.restore();
}
/** M-052: the same doors on the last landing: the sign is torn down its middle, one half on each. */
function tornLift(c: Ctx) {
  lift(c, false);
  const edge = [3, 9, 4, 11, 6, 13, 5, 10, 3, 12, 6];
  for (const side of [-1, 1]) {
    c.save(); c.translate(64, 104); c.rotate(side < 0 ? -.05 : .09);
    c.beginPath(); c.moveTo(side * 46, -22); c.lineTo(side * 46, 22);
    for (let i = edge.length - 1; i >= 0; i--) c.lineTo(side < 0 ? -edge[i] + 2 : 15 - edge[i], -22 + 44 * i / (edge.length - 1));
    c.closePath(); c.fillStyle = '#e6dfc8'; c.fill(); c.clip();
    c.fillStyle = '#b3151d'; c.font = '800 23px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(text.lift, 0, 9);
    c.restore();
    c.save(); c.translate(64 + side * 44, 83 + side * 3); c.fillStyle = '#b9a77a'; c.fillRect(-6, -3, 12, 8); c.restore();
  }
}
/** The cabin's walls: dull metal under one weak lamp. `back`: with its light on it. */
const metal = (back: boolean) => (c: Ctx) => {
  fade(c, 0, 0, 64, 128, '#7f8f8a', '#454f4c');
  if (back) for (let r = 30; r > 1; r--) { c.fillStyle = 'rgba(214,245,228,.028)'; c.beginPath(); c.arc(32, 16, r, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(10,14,14,.35)';
  for (const y of [42, 86]) c.fillRect(0, y, 64, 1);
  if (!back) c.fillRect(32, 0, 1, 128);
  // Scratches.
  c.fillStyle = 'rgba(190,205,200,.16)';
  for (let i = 0; i < 26; i++) c.fillRect(i * 37 % 64, i * 53 % 122, 1, 2 + i * 7 % 9);
};
/** The enamel floor number. */
const number = (label: string) => (c: Ctx) => {
  c.fillStyle = '#e9e4d2'; c.fillRect(0, 0, 160, 160);
  c.strokeStyle = '#1d3f6e'; c.lineWidth = 9; c.strokeRect(9, 9, 142, 142);
  c.fillStyle = '#1d3f6e'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '800 104px system-ui, sans-serif'; c.fillText(label, 80, 86);
};
/** `small`: the phones' smaller pictures (redroom.ts). */
export function createStairwell(model: ApartmentModel, phone: boolean, small = phone) {
  const group = new THREE.Group();
  group.name = 'stairwell';
  const made: THREE.Mesh[] = [];
  const textures: THREE.Texture[] = [];
  const picture = (w: number, h: number, draw: (c: Ctx) => void) => { const t = canvas(w, h, draw); textures.push(t); return t; };

  // ── The landing ────────────────────────────────────────────────────────────────────────────────────────────────
  const landing = new THREE.Group();
  group.add(landing);
  /** TV: the timer light scales the materials' colours; phones: a uniform, so the torch still finds the paint. */
  const lit: { material: THREE.MeshBasicMaterial; base: THREE.Color; by: typeof LAMP }[] = [];
  /** `by`: the light that is on it. */
  function hallMaterial(options: THREE.MeshBasicMaterialParameters, by = LAMP) {
    if (phone) return hallPaint(options, by);
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...options });
    lit.push({ material, base: material.color.clone().multiplyScalar(NIGHT_TV), by });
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
  const photo = ([large, lite]: readonly string[], plain: string, data = false) => {
    const texture = picture(4, 4, (c) => { if (plain !== 'transparent') { c.fillStyle = plain; c.fillRect(0, 0, 4, 4); } });
    if (data) texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    if (typeof Image !== 'undefined') loading.push(new Promise((done) => {
      const image = new Image();
      // dispose: a picture of another size needs a new upload.
      image.onload = () => { texture.dispose(); (texture as THREE.Texture).image = image; texture.needsUpdate = true; done(); };
      image.onerror = () => done();
      image.src = small ? lite : large;
    }));
    return texture;
  };
  const { x: X, z: Z, w: W, d: D } = LANDING, H = WALL_HEIGHT, east = X + W, south = Z + D, far = east + WELL.run + WELL.half;
  const wall = hallMaterial({ map: photo(WALL_PICTURE, '#7f8a6c') });
  const floor = hallMaterial({ map: photo(FLOOR_PICTURE, '#8d867b') });
  const door0 = frontDoor.x, door1 = frontDoor.x + frontDoor.w, lintel = 2.13;
  // North wall around the doorway (.012 in front of the flat's own door frame's plane), then west, south, floor, ceiling.
  const north = Z + .012;
  // Around the lift too (M-052): its cabin is behind the wall, outside the flat.
  const liftX = 9.35, gate = .455, liftTop = 2.03;
  const bit = (from: number, to: number, low: number, high: number) => {
    const g = plane(to - from, high - low), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (from + uv.getX(i) * (to - from) - door1) / WALL_WIDE, (low + uv.getY(i) * (high - low)) / H);
    put(landing, g, wall, (from + to) / 2, (low + high) / 2, north);
  };
  bit(door1, liftX - gate, 0, H);
  bit(liftX + gate, east, 0, H);
  bit(liftX - gate, liftX + gate, liftTop, H);
  put(landing, plane(door0 - X, H, (door0 - X) / WALL_WIDE), wall, (X + door0) / 2, H / 2, north);
  put(landing, plane(door1 - door0, H - lintel, .4, .18), hallMaterial({ color: '#9a9276' }), (door0 + door1) / 2, (H + lintel) / 2, north);
  // In front of the flat's skirting, which came 12 mm through it as a white strip (M-050).
  put(landing, plane(D, H, D / WALL_WIDE), wall, X + .02, H / 2, Z + D / 2, Math.PI / 2);
  put(landing, plane(W, H, W / WALL_WIDE), wall, X + W / 2, H / 2, south, Math.PI);
  put(landing, plane(W, D, W / FLOOR_WIDE, D / FLOOR_WIDE), floor, X + W / 2, .004, Z + D / 2, 0, -Math.PI / 2);
  put(landing, plane(W, D), hallMaterial({ color: '#8d8875' }), X + W / 2, H, Z + D / 2, 0, Math.PI / 2);
  // The well around the two flights. M-102: two storeys of it each way, so that the walk between two floors looks the same from both: the
  // picture moves by one storey on the half-landing, and nothing in it changes. The landing's paint goes up along the steps.
  const { storey, rise: half } = WELL, shaft = new THREE.Group();
  landing.add(shaft);
  const paint: number[] = [], paintAt: number[] = [];
  /** A strip of wall between two points, whose foot follows the steps (`y0` to `y1`), up to the foot of the next one. */
  const strip = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, along: number) => {
    const wide = Math.hypot(x1 - x0, z1 - z0) / WALL_WIDE;
    for (const [low, high, v0, v1] of [[-.2, 0, .01, .01], [0, H, .01, .99], [H, storey - .2, .9, .99]]) {
      const corners = [[x0, y0 + low, z0, along, v0], [x1, y1 + low, z1, along + wide, v0], [x1, y1 + high, z1, along + wide, v1], [x0, y0 + high, z0, along, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const [x, y, z, u, v] = corners[k]; paint.push(x, y, z); paintAt.push(u, v); }
    }
  };
  const bend = east + WELL.run;
  for (let base = -3 * storey; base < 3 * storey; base += storey) {
    strip(east, north, base, bend, north, base + half, 0);
    strip(bend, north, base + half, far, north, base + half, WELL.run / WALL_WIDE);
    strip(far, north, base + half, far, south, base + half, .3);
    strip(far, south, base + half, bend, south, base + half, .1);
    strip(bend, south, base + half, east, south, base + storey, .1 + WELL.half / WALL_WIDE);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(paint, 3));
  shell.setAttribute('uv', new THREE.Float32BufferAttribute(paintAt, 2));
  shell.computeVertexNormals();
  put(shaft, shell, wall, 0, 0, 0);
  // Flights, railing, lift frame, the lamp's base: one merged mesh.
  const parts: Parameters<typeof solid>[0] = [];
  const { run, rise } = STEP, flight = D / 2 - .08, upZ = Z + flight / 2, downZ = south - flight / 2;
  const slope = Math.atan2(rise, run), middle = Z + D / 2, turn = far - east - WELL.run;
  for (const base of [-2, -1, 0, 1].map((k) => k * storey)) {
    // From the floor at `base` up to its half-landing on the north side, and from there up to the next floor on the south side.
    for (let i = 0; i < STEP.count; i++) {
      const x = east + run * (i + .5), color = i ? '#a39c8a' : '#c2b48c';
      parts.push({ at: [x, base + rise * (i + 1) - .1, upZ], size: [run, .2, flight], color });
      parts.push({ at: [x, base + storey - rise * (i + 1) - .1, downZ], size: [run, .2, flight], color: '#8b8576' });
    }
    parts.push({ at: [far - turn / 2, base + half - .1, middle], size: [turn, .2, D], color: '#8d867b' });
    // The edge of the floor above, between its ceiling and its own floor.
    parts.push({ at: [east + .02, base + (storey + H) / 2 + .003, middle], size: [.04, storey - H - .004, D], color: '#7f7a68' });
    // The railings of both flights.
    for (const [z, foot, way] of [[middle - .035, base, 1], [middle + .035, base + storey, -1]] as const) {
      parts.push({ at: [east + WELL.run / 2, foot + .95 + way * half / 2, z], size: [Math.hypot(WELL.run, half), .05, .05], color: '#7a3b22', tilt: way * slope });
      for (let i = 0; i < 9; i++) parts.push({ at: [east + .15 + i * .3, foot + .45 + way * (.15 + i * .3) * rise / run, z], size: [.025, .9, .025], color: '#2f3b36' });
    }
    parts.push({ at: [east + WELL.run + .02, base + half + .5, middle], size: [.07, 1, .07], color: '#7a3b22' }, { at: [east - .02, base + .5, middle], size: [.07, 1, .07], color: '#7a3b22' });
  }
  put(shaft, solid(parts.splice(0)), hallMaterial({ vertexColors: true, side: THREE.FrontSide }), 0, 0, 0);
  parts.push({ at: [liftX, 2.07, north + .03], size: [1.0, .1, .08], color: '#2f3335' }, { at: [liftX - .48, 1, north + .03], size: [.07, 2.05, .08], color: '#2f3335' },
    { at: [liftX + .48, 1, north + .03], size: [.07, 2.05, .08], color: '#2f3335' }, { at: [liftX + .6, 1.1, north + .02], size: [.1, .17, .04], color: '#20262a' });
  put(landing, solid(parts), hallMaterial({ vertexColors: true, side: THREE.FrontSide }), 0, 0, 0);
  // Its two leaves hang behind the wall. On the last landing they slide apart (M-052), on the others they never open.
  const liftArt = picture(128, 256, lift), tornArt = picture(256, 512, (c) => { c.scale(2, 2); tornLift(c); });
  const doorsLook = hallMaterial({ map: liftArt });
  const leaves = [-1, 1].map((side) => {
    const half = plane(.47, 2.05), uv = half.getAttribute('uv');
    // Their outer 2 cm are behind the frame.
    for (let i = 0; i < uv.count; i++) uv.setX(i, side < 0 ? Math.max(0, uv.getX(i) * .47 - .02) / .9 : Math.min(.45, uv.getX(i) * .47) / .9 + .5);
    return put(landing, half, doorsLook, liftX + side * .235, 1.025, north - .014 - (side > 0 ? .002 : 0));
  });
  // The cabin behind them, 1.0 m wide, 1.12 m deep, 2.2 m high.
  const cabin = new THREE.Group(), deep = 1.12, tall = 2.2;
  cabin.position.set(liftX, 0, north - .02);
  landing.add(cabin);
  const inside = (options: THREE.MeshBasicMaterialParameters) => hallMaterial({ side: THREE.FrontSide, ...options }, CABIN);
  const sheet = (back: boolean) => picture(256, 512, (c) => { c.scale(4, 4); metal(back)(c); });
  const panel = inside({ map: sheet(false) });
  put(cabin, plane(1, tall), inside({ map: sheet(true) }), 0, tall / 2, -deep);
  put(cabin, plane(deep, tall), panel, -.5, tall / 2, -deep / 2, Math.PI / 2);
  put(cabin, plane(deep, tall), panel, .5, tall / 2, -deep / 2, -Math.PI / 2);
  put(cabin, plane(1, deep + .03), inside({ color: '#4a4440' }), 0, .004, -deep / 2 + .015, 0, -Math.PI / 2);
  put(cabin, plane(1, deep), inside({ color: '#59635f' }), 0, tall, -deep / 2, 0, Math.PI / 2);
  put(cabin, solid([{ at: [0, .9, -deep + .035], size: [.9, .04, .03], color: '#8d9693' }, { at: [-.4, .9, -deep + .012], size: [.03, .03, .03], color: '#5d6462' },
    { at: [.4, .9, -deep + .012], size: [.03, .03, .03], color: '#5d6462' }]), inside({ vertexColors: true }), 0, 0, 0);
  // Its lamp, weak and greenish, and the call button on the panel beside the doors.
  const tube = new THREE.MeshBasicMaterial({ color: '#d8ffe6' });
  put(cabin, plane(.34, .16), tube, 0, tall - .008, -deep / 2, 0, Math.PI / 2);
  const button = new THREE.MeshBasicMaterial({ color: '#ff5a22' });
  const call = put(landing, plane(.045, .045), button, liftX + .6, 1.12, north + .042);
  // M-166: the lamp's button on the half-landing above the first floor, with its small light: a plate on the wall they run up beside.
  const lampAt = inWell('lower', BUTTON.x, BUTTON.z);
  put(shaft, solid([{ at: [lampAt.x, WELL.rise + BUTTON.y, lampAt.z + .01], size: [.085, .085, .024], color: '#cfc8b4' }, { at: [lampAt.x, WELL.rise + BUTTON.y, lampAt.z + .026], size: [.05, .05, .012], color: '#e9e2cc' }]), hallMaterial({ vertexColors: true, side: THREE.FrontSide }), 0, 0, 0);
  put(shaft, plane(.012, .012), new THREE.MeshBasicMaterial({ color: '#ff7a2a' }), lampAt.x, WELL.rise + BUTTON.y, lampAt.z + .0335);
  // M-166: with the lamp out in the chase a little light comes up the stairwell onto that wall alone: whoever stands before it is a dark shape on it, not black on black.
  const spill = phone ? undefined : (() => {
    const { z: [z0, z1], y: [y0, y1], colour } = SPILL, sheet = new THREE.PlaneGeometry(1, 1, 16, 12), at = sheet.getAttribute('position') as THREE.BufferAttribute, shade = new Float32Array(at.count * 3), soft = (v: number) => THREE.MathUtils.smoothstep(v, 0, 1);
    for (let i = 0; i < at.count; i++) {
      const z = z0 + (z1 - z0) * (at.getX(i) + .5), y = y0 + (y1 - y0) * (at.getY(i) + .5), spot = inWell('lower', BUTTON.x - .003, z), k = soft((z - z0) / 1.1) * soft((y - y0) / .5) * soft((y1 - y) / .2);
      at.setXYZ(i, spot.x, WELL.rise + y, spot.z);
      colour.forEach((c, n) => { shade[i * 3 + n] = c * k; });
    }
    sheet.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    return put(shaft, sheet, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0, 0, 0);
  })();
  const signs = ['P', '1', '2', '3', '23', 'P'].map((label) => picture(160, 160, number(label)));
  const sign = hallMaterial({ map: signs[0] });
  const plate = put(landing, plane(.4, .4), sign, 8.53, 1.75, north + .015);
  const bulb = new THREE.MeshBasicMaterial({ color: '#fff0c0' });
  put(landing, new THREE.CylinderGeometry(.16, .13, .08, 16), bulb, X + W / 2, H - .04, Z + D / 2);

  // M-050: the sofa of the last landing, and the dark under it.
  const sofa = new THREE.Group(), plush = plushSofa(), weave = plushCloth();
  textures.push(weave);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  sofa.position.set(SOFA.x, 0, SOFA.z);
  landing.add(sofa);
  put(sofa, plush.cloth, hallMaterial({ map: weave, vertexColors: true, side: THREE.FrontSide }), 0, 0, 0);
  put(sofa, plush.wood, hallMaterial({ vertexColors: true, side: THREE.FrontSide }), 0, 0, 0);
  // Darker towards the middle, in ten steps.
  const under = picture(128, 64, (c) => { c.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 10; i++) c.fillRect(i, i, 128 - 2 * i, 64 - 2 * i); });
  put(sofa, plane(2.5, 1.1), hallMaterial({ map: under, transparent: true, opacity: .6, depthWrite: false, side: THREE.FrontSide }), 0, .012, -.06, 0, -Math.PI / 2);

  // M-127: the building's door, half a floor down.
  const street = createStreet({ put, paint: hallMaterial, picture });
  shaft.add(street.group);

  // The shape of the lift's doors, for the USE outline.
  const liftShape = new THREE.BoxGeometry(.9, 2.02, .03).translate(liftX, 1.01, north + .02);

  // ── The front door's leaf: it hangs from its hinge and swings out against the landing's west wall ──────────────
  const pivot = new THREE.Group(), worn: { mesh: THREE.Mesh; day: THREE.Material; night: THREE.Material }[] = [];
  const leaf = model.leaves.get('front');
  if (leaf) {
    model.leaves.delete('front');
    leaf.visible = true;
    pivot.position.set(door0 + .02, 0, Z);
    group.add(pivot);
    leaf.updateWorldMatrix(true, true);
    pivot.updateWorldMatrix(true, false);
    pivot.attach(leaf);
    // M-086: it is not baked and belongs to no room: for a player it takes the light of the side they stand on (update()).
    if (phone) leaf.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const was = node.material as THREE.MeshBasicMaterial;
      const night = hallPaint({ map: was.map, color: was.color, side: was.side }, FRONT);
      // A laptop's leaf takes the room's measured light in acts 1-2 and keeps it; a phone's looks the same in both.
      worn.push({ mesh: node, day: eyesKit() ? was : night, night });
      node.material = worn.at(-1)!.day;
    });
    leaf.updateMatrix();
  }

  // M-086: its frame is in the hall's bake, bright whatever the lamp does: a player sees one of the landing's own over it.
  let grain: THREE.Texture | null = null;
  if (phone) model.leaves.get('sebi')?.traverse((node) => { if (node instanceof THREE.Mesh) grain ??= (node.material as THREE.MeshBasicMaterial).map; });
  if (grain) {
    const board = (w: number, h: number, d: number, x: number, y: number, z: number, lying = false) => {
      const g = new THREE.BoxGeometry(w, h, d), uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) { const u = .1 + uv.getX(i) * .08, v = uv.getY(i); if (lying) uv.setXY(i, .1 + v * .08, uv.getX(i) * .45); else uv.setXY(i, u, v); }
      return g.translate(x, y, z);
    };
    const x = (door0 + door1) / 2, w = .444, boards = [
      ...[-1, 1].flatMap((k) => [board(.073, 2.152, .018, x + k * w, 1.076, 10.327), board(.018, 2.08, .072, x + k * .4016, 1.04, 10.2835)]),
      board(.821, .073, .018, x, 2.115, 10.327, true), board(.79, .004, .072, x, 2.0785, 10.2835, true)];
    put(landing, mergeGeometries(boards)!, hallMaterial({ map: grain, side: THREE.FrontSide }, FRONT), 0, 0, 0);
    // M-074: it takes the light of the side they stand on, like the leaf (from inside it was a bright line around the shut door), and
    // the slit in the corner beside it, inside the wall, lets no lamp through.
    put(landing, new THREE.BoxGeometry(.32, WALL_HEIGHT, .06).translate(door1 + .24, WALL_HEIGHT / 2, Z - .035), hallMaterial({ color: '#17131a' }, FRONT), 0, 0, 0);
    for (const g of boards) g.dispose();
  }

  // ── M-102: the landing at the other end of the flight, for a player's own eyes: the next one up, or the one they are leaving ──
  const other = new THREE.Group(), kept = [shaft, cabin, sofa, call, plate] as THREE.Object3D[];
  other.visible = false;
  const twin = new Map(landing.children.filter((o) => !kept.includes(o)).map((o) => [o, o.clone()] as const));
  const otherSign = hallMaterial({ map: signs[1] }), otherLeaf = pivot.clone(), otherDoors = hallMaterial({ map: liftArt });
  other.add(...twin.values(), otherLeaf);
  put(other, plate.geometry, otherSign, plate.position.x, plate.position.y, plate.position.z);
  for (const o of leaves) (twin.get(o) as THREE.Mesh).material = otherDoors;
  // Behind its lift's doors, where they stand open.
  put(other, plane(.92, 2.04), new THREE.MeshBasicMaterial({ color: '#050606' }), liftX, 1.02, north - .03);
  if (phone) {
    const nights = worn.map(({ night }) => night);
    let n = 0;
    otherLeaf.traverse((o) => { if (o instanceof THREE.Mesh) o.material = nights[n++]; });
  }
  group.add(other);

  // ── The floors' looks (M-050) ──────────────────────────────────────────────────────────────────────────────────
  const real = createReal(small);
  const decor = createDecor(model, phone, ({ files, plain, data }) => photo(files, plain, data), (t) => { textures.push(t); return t; }, real);
  group.add(decor.group);

  // ── Floor 23's wrong things, the grandmother's TV ────────────────────────────────────────────────────────────
  const shapes = new Map<string, THREE.BufferGeometry>();
  shapes.set('lift:lift', liftShape);
  shapes.set('entrance:street', street.shape);
  shapes.set('up:stairs', new THREE.BoxGeometry(run * 3, rise * 3, flight).translate(east + run * 1.5, rise * 1.5, stairPoints.up.z));
  // M-051: the seven wrong things, the way they burn, and the glow of a hint; the signs of the hiding places on the floors below.
  const wrong = createWrong(model, phone, real, photo, decor.texture('smiley')), hideouts = createHideouts(phone);
  group.add(wrong.group, hideouts.group);
  textures.push(...wrong.textures, ...hideouts.textures);
  for (const a of ANOMALIES) shapes.set('anomaly:' + a.id, wrong.shape(a));
  shapes.set('down:stairs', new THREE.BoxGeometry(run * 2, .12, flight).translate(east + run, .02, stairPoints.top.z));
  shapes.set('front:front', new THREE.BoxGeometry(frontDoor.w, 2.05, .05).translate(frontDoor.x + frontDoor.w / 2, 1.02, frontDoor.z + frontDoor.d / 2));
  // M-042: the floors' puzzles.
  const puzzles = createPuzzles(phone, decor.texture, real, model.leaves.get('bath'));
  for (const [key, shape] of puzzles.shapes) shapes.set(key, shape);
  group.add(puzzles.group);
  puzzles.parlour.porch(landing);
  for (const [key, shape] of puzzles.parlour.shapes()) shapes.set(key, shape);
  textures.push(...puzzles.textures);

  // M-056: the plush animals of floor 1.
  const plushes = createPlushes(phone, real);
  group.add(plushes.group);
  // Before a player's own eyes. The world's camera moves them, so they are not in this group.
  const crawlers = phone ? createCrawlers(real) : undefined;
  textures.push(...plushes.textures);
  loading.push(...real.loaded);

  // M-118: each floor's piece of the story.
  const pieces = createPieces(phone);
  group.add(pieces.group);
  textures.push(...pieces.textures);

  let floorNow: number | undefined, themeNow: Theme | undefined, open = 0, last = 0, lamp = 1, called = false;
  /** The snapshots' ticks in seconds, made smooth between two of them; 0: nothing has begun. */
  let time = 0;

  /** `eye`: this phone's player, alive. */
  function update(state: Snapshot, now: number, eye?: Intent & { pitch?: number }) {
    const s = state.stairs;
    // The door leaf eases open (a slow creak) and shut.
    const dt = Math.min(.1, (now - last) / 1000);
    const tick = state.tick / HZ;
    time += Math.min(.2, (now - last) / 1000);
    time = !last || Math.abs(tick - time) > .4 ? tick : time + (tick - time) * .06;
    last = now;
    // M-052: on another landing they come to another door; nobody sees the one of the floor below swing shut.
    if (floorNow !== undefined && state.stairs && state.stairs.floor !== floorNow) open = state.closed.includes(FRONT_OPEN) ? 1 : 0;
    // M-051: the door of 23 slams behind them.
    const slam = s?.floor === TOP && s.shut && s.hello !== undefined || state.visit?.phase === 'slam' || state.house?.crawl?.out !== undefined && state.sebi?.door !== 'front';
    // M-096: open for Proprietara, M-108: and for Sebi: a picture only, nobody walks out past them.
    // M-112: and for the one on the ceiling.
    const fled = state.phase === 'playing' ? state.house?.crawl?.out : undefined, his = state.sebi?.door === 'front' || fled !== undefined && leafOpen(time - fled / HZ);
    called = !!state.visit && state.visit.phase !== 'knock' || !s && (his || called && open > .01);
    open = Math.max(0, Math.min(1, open + (state.closed.includes(FRONT_OPEN) || state.visit?.phase === 'talk' || his ? dt / .9 : -dt / (slam ? .16 : .9))));
    pivot.rotation.y = -open * open * (3 - 2 * open) * 1.62;
    if (s?.floor !== floorNow) {
      floorNow = s?.floor;
      sign.map = signs[floorNow ?? 0];
      if (floorNow === HOME) { decor.release(); pieces.release(); }
    }
    // M-033: at home in act 3 the flat is as it was left. Floor 23 stays clean: its wrong things must be the only ones.
    setCleanFloor(floorNow !== undefined && floorNow !== HOME && floorOf(floorNow)?.id !== 'gore');
    themeNow = floorNow === undefined || floorNow === HOME ? WET.value ? 'home' : undefined : floorOf(floorNow)?.id;
    // M-102: what is at the other end of the flight. Up there already while they wait at its foot; behind them after the half-landing.
    const walk = s?.walk, down = (walk?.way ?? (s?.floor === TOP ? 'down' : 'up')) === 'down';
    const far = s ? s.floor + (walk?.turned ? -1 : 1) : undefined, away = (down ? -1 : 1) * (walk?.turned ? -1 : 1) * WELL.storey;
    other.visible = !!eye && onStairs(eye) && far !== undefined && far <= HOME;
    if (other.visible && far !== undefined) { other.position.y = away; otherSign.map = signs[far]; }
    street.group.visible = s?.floor === 0 || s?.floor === HOME;
    /** Where the last landing is drawn, if it is. */
    const top = s?.floor === TOP ? 0 : other.visible && far === TOP ? away : undefined;
    sofa.visible = top !== undefined;
    sofa.position.y = cabin.position.y = top ?? 0;
    // M-052: the lift: its doors, its cabin, and the landing's light while he comes out of it.
    const lift = s?.lift ?? walk?.lift, from = lift?.from, t = from === undefined ? undefined : time - from / HZ, doors = liftDoors(t);
    const shake = lift && t === undefined ? liftShake(s!.since, time - s!.since / HZ) : 0;
    cabin.visible = !!lift && top !== undefined;
    call.visible = !!s?.lift;
    button.color.set(t !== undefined && t < LIFT.doorsTo ? '#ffc59a' : '#ff5a22').multiplyScalar(phone ? 1 : .7);
    if (doorsLook.map !== (s?.lift ? tornArt : liftArt)) doorsLook.map = s?.lift ? tornArt : liftArt;
    if (other.visible) otherDoors.map = far === TOP ? tornArt : liftArt;
    leaves.forEach((leaf, i) => {
      const side = i ? 1 : -1, at = (share: number) => liftX + side * (.235 + .425 * share);
      leaf.position.x = at(s?.lift ? doors : 0) + shake * (i ? 1 : .6);
      twin.get(leaf)!.position.x = at(far === TOP ? doors : 0);
    });
    CABIN.value = lift ? 1 : 0;
    tube.color.set('#d8ffe6').multiplyScalar(CABIN.value * (phone ? 1 : .8));
    wrong.update(state, time);
    hideouts.update(state, time);
    // The timer starts again when he is out.
    const scripted = t === undefined ? undefined : liftLight(t, !!state.calm);
    const level = !s ? state.visit?.phase === 'slam' ? flickerLevel(now, state.calm && STEADY_DIM.floor) : 1 : scripted ?? stairsLamp(chaseOf(state.moment), state.tick) ?? timerLight(state.tick, Math.max(s.since, walk?.since ?? 0, from === undefined ? 0 : from + LIFT.light * HZ));
    lamp = level;
    if (spill) spill.visible = stairsLamp(chaseOf(state.moment), state.tick) === BUTTON.dark;
    // M-113: for a player the lamp is weaker than it was painted.
    LAMP.value = phone ? level * eyesNight('stairs') : level;
    // Outside, the lamp; inside, the dark hall's level, as every other door (model.ts lightDoors); by day its own colour.
    FRONT.value = s && !(eye && !onStairs(eye)) ? LAMP.value : (SOAKED_NOW.value && state.dark.includes('hall') ? DOOR_LEVEL.night * eyesNight('doors') : 1) / HALL_PHONE;
    for (const { mesh, day, night } of worn) mesh.material = s || SOAKED_NOW.value ? night : day;
    for (const { material, base, by } of lit) material.color.copy(base).multiplyScalar(by.value);
    bulb.color.set('#fff0c0').multiplyScalar(level);
    setTheme(themeNow === 'home' ? undefined : themeNow, themeNow === 'gore' ? flickerLevel(now, state.calm && STEADY_DIM.floor) : 1);
    decor.update(now, state.items?.things ?? []);
    puzzles.update(state, time);
    plushes.update(state, eye, now);
    pieces.update(state);
    show(undefined, true);
  }

  /** What is drawn: `seen` = the rooms in this camera's picture (undefined: the phone, everything). */
  function show(seen: ReadonlySet<RoomId> | undefined, onLanding: boolean) {
    landing.visible = (floorNow !== undefined || called) && onLanding;
    decor.wear(themeNow);
    decor.show(seen);
    wrong.show(seen);
    hideouts.show(seen);
    puzzles.show(seen);
    plushes.show(seen);
    pieces.show(seen);
  }
  /** world.prepare(): everything on, to compile and upload. */
  function prepare() { group.traverse((o) => { o.visible = true; }); decor.prepare(); puzzles.prepare(); wrong.bare(); crawlers?.prepare(); }

  /** After prepare(), which uploads every picture: a screen that comes back when the climb is over needs none of the floors'. */
  function rest() { if (floorNow === HOME) { decor.release(); pieces.release(); } }
  /** The flat as it is until the next update(), to take its reflections. */
  function bare() { decor.wear(undefined); decor.show(undefined); wrong.bare(); }

  function dispose() {
    setTheme(undefined);
    setCleanFloor(false);
    real.dispose();
    puzzles.dispose();
    crawlers?.dispose();
    plushes.dispose();
    decor.dispose();
    wrong.dispose();
    hideouts.dispose();
    pieces.dispose();
    for (const mesh of made) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
    for (const { night } of worn) night.dispose();
    for (const texture of textures) texture.dispose();
    for (const shape of shapes.values()) shape.dispose();
  }
  return { group, crawlers, real, /** M-033: the red room's blood and what lies in it. */ redDecor: decor.red, landing, shapes, pictures: Promise.all(loading), parlour: puzzles.parlour, pieces, get plush() { return plushes.shown; }, /** Before and after a mirror's picture. */ reflect: (on: boolean) => { plushes.group.visible = on; }, get torch() { return puzzles.torch; }, textures, get lamp() { return lamp; }, /** M-095: how far the front door stands open, 0 to 1, until the next update(). */ swing(share: number) { pivot.rotation.y = -share * 1.62; }, /** M-052: the lamp in the lift. */ get cabin() { return CABIN.value; }, get clock() { return time; }, update, show, prepare, rest, bare, dispose, get climbing() { return floorNow !== undefined; }, get home() { return floorNow === undefined || floorNow === HOME; } };
}
