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
  /** How soft its edge is, dots: at the window, and for each metre further. */
  soft: [.6, .45], hazy: 2.6,
  /** What looks a little away from the light still gets some: a rug's tufts had black specks. */
  round: .3,
  /** Its light on a surface that looks to it. */
  day: { colour: '#ffeccf', level: .8 }, night: { colour: '#8fb0ea', level: .42 },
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
/** Dots that the edge is soft by, now: at the window, and for each metre further. */
export const CAST_SOFT = { value: new THREE.Vector2(...CAST.soft) };

/** All the pictures side by side, a window a tile. One for the page; nothing is lit by it before it is taken. After a lost context it is taken
 *  again with the flat as it then is: a window that is open stays open in it. */
const target = new THREE.RenderTarget(CAST.size * panes.length, CAST.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
target.texture.name = 'cast';
export const CAST_MAP = { value: target.texture };
/** Before its renderer goes: the page keeps the target, and it would hold on to that. The next one sets it up again. */
export const freeCast = () => target.dispose();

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

/** The light of window `pane` now, `level` times; the kitchen's blind and dark pages are in it. */
export function shine(pane: Pane, night: boolean, level: number) {
  const { colour, level: full } = night ? CAST.night : CAST.day;
  roomCast(pane.room).light.value.set(colour).multiplyScalar(LIGHT.window.value * full * level);
  CAST_SOFT.value.set(CAST.soft[0], CAST.soft[1]).multiplyScalar(night ? 1 : CAST.hazy);
}
export function shineNone() { for (const { light } of casts.values()) light.value.setRGB(0, 0, 0); }

/** WebGL's material for the pictures: how far along the light a dot is (0 to 1), in every channel. */
export const depthShader = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false,
  vertexShader: '#include <common>\nvarying float vFar;\nvoid main() {\n#include <begin_vertex>\n#include <project_vertex>\nvFar = - mvPosition.z; }',
  fragmentShader: `varying float vFar;\nvoid main() { float far = clamp( vFar / ${CAST.far.toFixed(1)}, 0.0, 1.0 ); gl_FragColor = vec4( floor( far * 255.0 ) / 255.0, fract( far * 255.0 ), 0.0, 1.0 ); }` });

interface Drawer { autoClear: boolean; getRenderTarget(): THREE.RenderTarget | null; setRenderTarget(target: THREE.RenderTarget | null): void; getClearColor(to: THREE.Color): THREE.Color; getClearAlpha(): number;
  setClearColor(colour: THREE.Color | number, alpha?: number): void; clear(): void; render(scene: THREE.Scene, camera: THREE.Camera): void }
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
}

/** Where the lookups lie round the middle one. */
export const CAST_TAPS = [[0, 0], [.94, .34], [-.34, .94], [-.94, -.34], [.34, -.94]] as const;
export function castUniforms(room: RoomId | undefined) {
  const cast = roomCast(room);
  return { castMap: CAST_MAP, castInto: cast.into, castLight: cast.light, castWay: cast.way, castTile: cast.tile, castSoft: CAST_SOFT };
}
export const CAST_GLSL = `uniform sampler2D castMap;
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
	vec2 wide = vec2( castSoft.x + castSoft.y * p.z * ${CAST.far.toFixed(1)} ) / ${CAST.size}.0;
	if ( any( lessThan( p.xy, - wide ) ) || any( greaterThan( p.xy, 1.0 + wide ) ) ) return vec3( 0.0 );
	float sum = 0.0;
	${CAST_TAPS.map(([x, y]) => `{ vec2 q = p.xy + vec2( ${x.toFixed(2)}, ${y.toFixed(2)} ) * wide; vec2 inside = step( vec2( 0.0 ), q ) * step( q, vec2( 1.0 ) ); vec2 seen = textureLod( castMap, vec2( castTile.x + clamp( q.x, 0.002, 0.998 ) * castTile.y, q.y ), 0.0 ).rg; sum += inside.x * inside.y * step( p.z - ${(CAST.bias / CAST.far).toFixed(5)}, seen.r + seen.g / 255.0 ); }`).join('\n\t')}
	return castLight * facing * sum / ${CAST_TAPS.length}.0;
}
`;
