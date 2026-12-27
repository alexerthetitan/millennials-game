// M-148: the windows' light lies on the floor, on walls and furniture, in the shape of the window: the moon's in act 3, by day a pale winter
// sun's. When the flat has loaded, one small picture is taken from outside through each window, along its light: how far it gets
// before something stands in the way. After that a surface only looks up whether the light reached it, so the window's bars, a
// table and the wall round the balcony's door give their shadows for the price of a few lookups. What moves gives none. The light goes
// the way the wedge in the air does (shafts.ts). Numbers only at the flip.
import * as THREE from 'three';
import { balconyDoorway, rooms, windows, type RoomId } from './apartment.ts';
import { LIGHT } from './lighting.ts';

/** How far in and how far down the light in the air goes by there, metres (shafts.ts). */
const REACH = 2.7, FALL = 1.35;
export const CAST = {
  /** One window's picture, dots across; how far it looks, metres; what counts as in the way, metres. */
  size: 320, far: 8, bias: .1,
  /** At night, how soft its edge is, dots: at the window, and for each metre further. */
  soft: [.6, .45],
  /** By day it is softer than five lookups can draw without steps: one lookup in a blurred copy of the pictures (`mist`). Its dots across, the
   *  dots round it (its outermost again), and the least it takes for a surface's own depth to vary (of `far`, squared). */
  mist: { size: 160, edge: 10, least: (.05 / 8) ** 2,
    /** The window's own outline fades over this much of its picture, in and out; and light rarer than `leak` by chance is none. */
    fade: .04, leak: .2 },
  /** What looks a little away from the light still gets some: a rug's tufts had black specks. */
  round: .3,
  /** Its light on a surface that looks to it. */
  day: { colour: '#ffeccf', level: .8, /** With the room's lamps off: there the eye sees by it, and all of it glared. */ dark: .2 }, night: { colour: '#8fb0ea', level: .42 },
  /** So much of the moon's on the cameras' wall, which shows the night brighter (a player's page has a share of its own). */
  wall: .7,
} as const;

const flat = windows.map(({ box }) => box.x), middle = (Math.min(...flat) + Math.max(...flat)) / 2;
/** The glass of each window: the wall's inner face, which way is in, from where to where. */
export const panes = windows.map(({ room, box, sill, top }) => {
  const inward = box.x > middle ? -1 : 1;
  // Sebi's is on the shut balcony: its light in the air ends at the wall between that and his room.
  const reach = room === 'sebi' ? Math.abs(balconyDoorway.x - box.x - box.w) : REACH;
  return { room: room as RoomId, inward, reach, fall: FALL * reach / REACH, x: inward < 0 ? box.x : box.x + box.w, z0: box.z + .07, z1: box.z + box.d - .07, sill: sill + .07, top: top - .07 };
});
export type Pane = (typeof panes)[number];
/** Which way a window's light goes, in the room. */
export const travel = (p: Pane) => new THREE.Vector3(p.inward * p.reach, -p.fall, 0).normalize();

/** One for each room, shared by its materials. `into`: from the flat to the window's picture (across and up in the common one, and how far
 *  along); `light`: black where there is none; `way`: where it goes. */
export interface RoomCast { into: { value: THREE.Matrix4 }; light: { value: THREE.Color }; way: { value: THREE.Vector3 }; tile: { value: THREE.Vector2 } }
const casts = new Map<RoomId | undefined, RoomCast>([...rooms.map((r) => r.id), undefined].map((id) =>
  [id, { into: { value: new THREE.Matrix4() }, light: { value: new THREE.Color(0, 0, 0) }, way: { value: new THREE.Vector3(0, -1, 0) }, tile: { value: new THREE.Vector2(0, 1) } }]));
export const roomCast = (room: RoomId | undefined) => casts.get(room)!;
/** Dots that the edge is soft by at night: at the window, and for each metre further. By day -1: `CAST_MIST` instead. */
export const CAST_SOFT = { value: new THREE.Vector2(...CAST.soft) };

/** All the pictures side by side, a window a tile. One for the page; nothing is lit by it before it is taken. After a lost context it is taken
 *  again with the flat as it then is: a window that is open stays open in it. */
const target = new THREE.WebGLRenderTarget(CAST.size * panes.length, CAST.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
target.texture.name = 'cast';
export const CAST_MAP = { value: target.texture };
/** Before its renderer goes: the page keeps the target, and it would hold on to that. The next one sets it up again. */
export const freeCast = () => { target.dispose(); mist.dispose(); };

const { size: DOTS, edge: EDGE } = CAST.mist, TILE = DOTS + 2 * EDGE, WIDE = TILE * panes.length;
/** How far the light gets round each dot, on average, and that squared, for `shadow by chance` (Chebyshev): it can be smoothed like a photograph
 *  and still says how much of the light reaches a place. Halves of a number have few steps, so both count from the middle (.5). */
const moments = new Uint16Array(WIDE * TILE * 2), mist = new THREE.DataTexture(moments, WIDE, TILE, THREE.RGFormat, THREE.HalfFloatType);
mist.minFilter = mist.magFilter = THREE.LinearFilter;
mist.name = 'cast-mist';
export const CAST_MIST = { value: mist };
/** Three plain averages in a row, so many dots to each side, come close to a bell (2.8 dots). Each is a running sum: a true bell held a page up for
 *  .15 s on the Mac. */
const SPREAD = [2, 3, 2];
/** One window (`tile`) from the pictures' bytes (`down`: their first row is the top one). Outside a window its outermost dots go on: with a wall there, whatever lay
 *  in the light's way at the edge let some through, a ring of light on the floor behind Sebi's bed. The outline is faded on its own. */
export function blurCast(bytes: ArrayLike<number>, down: boolean, tile: number) {
  const row = CAST.size * panes.length, twice = CAST.size / DOTS;
  let far: Float32Array = new Float32Array(TILE * TILE), square: Float32Array = new Float32Array(TILE * TILE);
  for (let y = 0; y < DOTS; y++) for (let x = 0; x < DOTS; x++) {
    let a = 0, b = 0;
    for (let v = 0; v < twice; v++) for (let u = 0; u < twice; u++) {
      const line = y * twice + v, at = ((down ? CAST.size - 1 - line : line) * row + tile * CAST.size + x * twice + u) * 4, z = Math.min(1, (bytes[at]! + bytes[at + 1]! / 255) / 255) - .5;
      a += z; b += z * z;
    }
    const to = (y + EDGE) * TILE + x + EDGE;
    far[to] = a / twice ** 2; square[to] = b / twice ** 2;
  }
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const into = (at: number) => Math.max(EDGE, Math.min(EDGE + DOTS - 1, at)), from = into(y) * TILE + into(x), to = y * TILE + x;
    far[to] = far[from]!; square[to] = square[from]!;
  }
  let spare: Float32Array = new Float32Array(TILE * TILE);
  const smooth = (from: Float32Array) => {
    for (const [step, next] of [[1, TILE], [TILE, 1]] as const) for (const r of SPREAD) {
      for (let line = 0; line < TILE; line++) {
        const first = line * next, last = first + (TILE - 1) * step;
        let sum = from[first]! * r;
        for (let k = 0; k <= r; k++) sum += from[first + k * step]!;
        for (let k = 0; k < TILE; k++) {
          spare[first + k * step] = sum / (2 * r + 1);
          sum += from[Math.min(last, first + (k + r + 1) * step)]! - from[Math.max(first, first + (k - r) * step)]!;
        }
      }
      [from, spare] = [spare, from];
    }
    return from;
  };
  far = smooth(far); square = smooth(square);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const from = y * TILE + x, to = (y * WIDE + tile * TILE + x) * 2;
    moments[to] = THREE.DataUtils.toHalfFloat(far[from]!); moments[to + 1] = THREE.DataUtils.toHalfFloat(square[from]!);
  }
}
/** Until the pictures are read back (some frames) no window's light is there by day. */
function clearMist() {
  const none = [THREE.DataUtils.toHalfFloat(-.5), THREE.DataUtils.toHalfFloat(.25)];
  for (let i = 0; i < moments.length; i++) moments[i] = none[i % 2]!;
  mist.needsUpdate = true;
}
clearMist();

/** The camera of a window's picture, and the numbers that find a place in it. */
function looksIn(p: Pane) {
  const way = travel(p), up = new THREE.Vector3(p.inward * p.fall, p.reach, 0).normalize(), side = way.clone().cross(up);
  const across = (p.z1 - p.z0) / 2, tall = (p.top - p.sill) / 2 * up.y, from = new THREE.Vector3(p.x, (p.sill + p.top) / 2, (p.z0 + p.z1) / 2).addScaledVector(way, -.45);
  const camera = new THREE.OrthographicCamera(-across, across, tall, -tall, 0, CAST.far);
  camera.position.copy(from);
  camera.up.copy(up);
  camera.lookAt(from.clone().add(way));
  camera.updateMatrixWorld();
  const row = (v: THREE.Vector3, size: number, add: number) => [v.x * size, v.y * size, v.z * size, add - from.dot(v) * size];
  const into = new THREE.Matrix4().set(...[...row(side, .5 / across, .5), ...row(up, .5 / tall, .5), ...row(way, 1 / CAST.far, 0), 0, 0, 0, 1] as Parameters<THREE.Matrix4['set']>);
  return { camera, into, way };
}
panes.forEach((p, i) => {
  const { into, way } = looksIn(p), cast = roomCast(p.room);
  cast.into.value.copy(into);
  cast.way.value.copy(way);
  cast.tile.value.set(i / panes.length, 1 / panes.length);
});
/** How much of a room's window light gets to a place if nothing stands in the way: 0 or 1. */
export function reaches(room: RoomId, at: THREE.Vector3) {
  const { x, y, z } = at.clone().applyMatrix4(roomCast(room).into.value);
  return panes.some((p) => p.room === room) && x > 0 && x < 1 && y > 0 && y < 1 && z > 0 && z < 1 ? 1 : 0;
}

/** The light of window `pane` now, `level` times; the kitchen's blind and dark pages are in it. `dark`: the room's lamps are off. */
export function shine(pane: Pane, night: boolean, level: number, dark = false) {
  const { colour, level: full } = night ? CAST.night : dark ? { ...CAST.day, level: CAST.day.dark } : CAST.day;
  roomCast(pane.room).light.value.set(colour).multiplyScalar(LIGHT.window.value * full * level);
  if (night) CAST_SOFT.value.set(CAST.soft[0], CAST.soft[1]); else CAST_SOFT.value.set(-1, 0);
}
export function shineNone() { for (const { light } of casts.values()) light.value.setRGB(0, 0, 0); }

/** WebGL's material for the pictures: how far along the light a dot is (0 to 1), in every channel. */
export const depthShader = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false,
  vertexShader: '#include <common>\nvarying float vFar;\nvoid main() {\n#include <begin_vertex>\n#include <project_vertex>\nvFar = - mvPosition.z; }',
  fragmentShader: `varying float vFar;\nvoid main() { float far = clamp( vFar / ${CAST.far.toFixed(1)}, 0.0, 1.0 ); gl_FragColor = vec4( floor( far * 255.0 ) / 255.0, fract( far * 255.0 ), 0.0, 1.0 ); }` });

interface Drawer { autoClear: boolean; getRenderTarget(): THREE.RenderTarget | null; setRenderTarget(target: THREE.RenderTarget | null): void; getClearColor(to: THREE.Color): THREE.Color; getClearAlpha(): number;
  setClearColor(colour: THREE.Color | number, alpha?: number): void; clear(): void; render(scene: THREE.Scene, camera: THREE.Camera): void;
  isWebGPURenderer?: boolean; readRenderTargetPixelsAsync(target: THREE.RenderTarget, x: number, y: number, w: number, h: number, into?: Uint8Array): Promise<ArrayLike<number>> }
let taken = 0;
/** Take the pictures. `root`: the flat; `solid`: whether a mesh stands in the light's way. */
export function takeCast(renderer: unknown, root: THREE.Object3D, material: THREE.Material, solid: (mesh: THREE.Mesh) => boolean) {
  const r = renderer as Drawer, scene = new THREE.Scene(), parent = root.parent, hidden: THREE.Object3D[] = [], before = r.getRenderTarget(), auto = r.autoClear;
  const colour = r.getClearColor(new THREE.Color()).clone(), alpha = r.getClearAlpha();
  root.traverse((it) => { if ((it as THREE.Mesh).isMesh && it.visible && !solid(it as THREE.Mesh)) { it.visible = false; hidden.push(it); } });
  scene.add(root);
  scene.overrideMaterial = material;
  try {
    r.setClearColor(0xffffff, 1);
    r.setRenderTarget(target);
    r.autoClear = false;
    target.viewport.set(0, 0, target.width, target.height);
    r.clear();
    panes.forEach((p, i) => {
      target.viewport.set(i * CAST.size, 0, CAST.size, CAST.size);
      target.scissor.set(i * CAST.size, 0, CAST.size, CAST.size);
      target.scissorTest = true;
      r.setRenderTarget(target);
      r.render(scene, looksIn(p).camera);
    });
  } finally {
    target.scissorTest = false;
    r.autoClear = auto;
    r.setRenderTarget(before);
    r.setClearColor(colour, alpha);
    for (const it of hidden) it.visible = true;
    scene.remove(root);
    if (parent) parent.add(root);
    material.dispose();
  }
  const gpu = !!r.isWebGPURenderer, read = gpu ? r.readRenderTargetPixelsAsync(target, 0, 0, target.width, target.height)
    : r.readRenderTargetPixelsAsync(target, 0, 0, target.width, target.height, new Uint8Array(target.width * target.height * 4));
  // A window a turn, so no frame waits for all five. A page that lost its context meanwhile takes them again.
  const mine = ++taken, blur = (bytes: ArrayLike<number>, tile = 0) => {
    if (mine !== taken) return;
    blurCast(bytes, gpu, tile);
    if (tile + 1 < panes.length) setTimeout(blur, 0, bytes, tile + 1); else mist.needsUpdate = true;
  };
  void read.then((bytes) => blur(bytes), (error: unknown) => console.warn('cast: no light from the windows by day', error));
}

/** Where the lookups lie round the middle one. */
export const CAST_TAPS = [[0, 0], [.94, .34], [-.34, .94], [-.94, -.34], [.34, -.94]] as const;
export function castUniforms(room: RoomId | undefined) {
  const cast = roomCast(room);
  return { castMap: CAST_MAP, castMist: CAST_MIST, castInto: cast.into, castLight: cast.light, castWay: cast.way, castTile: cast.tile, castSoft: CAST_SOFT };
}
export const CAST_GLSL = `uniform sampler2D castMap;
uniform sampler2D castMist;
uniform mat4 castInto;
uniform vec3 castLight;
uniform vec3 castWay;
uniform vec2 castTile;
uniform vec2 castSoft;
vec3 windowCast( const in vec3 at, const in vec3 n ) {
	if ( castLight.b <= 0.0 ) return vec3( 0.0 );
	vec3 p = ( castInto * vec4( at, 1.0 ) ).xyz;
	float facing = ( ${CAST.round.toFixed(2)} - dot( n, castWay ) ) / ${(1 + CAST.round).toFixed(2)};
	if ( facing <= 0.0 || p.z >= 1.0 ) return vec3( 0.0 );
	if ( castSoft.x < 0.0 ) {
		vec2 q = clamp( ( p.xy * ${DOTS}.0 + ${EDGE}.0 ) / ${TILE}.0, 0.004, 0.996 );
		vec2 seen = textureLod( castMist, vec2( castTile.x + q.x * castTile.y, q.y ), 0.0 ).rg;
		float past = max( p.z - 0.5 - seen.r, 0.0 ), varies = max( seen.g - seen.r * seen.r, ${CAST.mist.least.toExponential(4)} );
		vec2 on = smoothstep( vec2( - ${CAST.mist.fade} ), vec2( ${CAST.mist.fade} ), 0.5 - abs( p.xy - 0.5 ) );
		return castLight * facing * on.x * on.y * smoothstep( ${CAST.mist.leak}, 1.0, varies / ( varies + past * past ) );
	}
	vec2 wide = vec2( castSoft.x + castSoft.y * p.z * ${CAST.far.toFixed(1)} ) / ${CAST.size}.0;
	if ( any( lessThan( p.xy, - wide ) ) || any( greaterThan( p.xy, 1.0 + wide ) ) ) return vec3( 0.0 );
	float sum = 0.0;
	${CAST_TAPS.map(([x, y]) => `{ vec2 q = p.xy + vec2( ${x.toFixed(2)}, ${y.toFixed(2)} ) * wide; vec2 inside = step( vec2( 0.0 ), q ) * step( q, vec2( 1.0 ) ); vec2 seen = textureLod( castMap, vec2( castTile.x + clamp( q.x, 0.002, 0.998 ) * castTile.y, q.y ), 0.0 ).rg; sum += inside.x * inside.y * step( p.z - ${(CAST.bias / CAST.far).toFixed(5)}, seen.r + seen.g / 255.0 ); }`).join('\n\t')}
	return castLight * facing * sum / ${CAST_TAPS.length}.0;
}
`;
