// The realistic apartment (M-019): the Blender-built, lightmap-baked GLB from tools/ (see tools/rooms/README.md),
// packed by tools/gltf/pack.mjs into shared/apartment/. Two profiles:
//   tv     full PBR materials (MeshStandard: base colour, normal, roughness) + baked lightmap + HDRI reflections
//   phone  base colour + baked lightmap only (MeshBasic: no lights, no shading cost), half-size lightmaps
// Each room has two lightmaps (lights on / off); setDark() swaps them when a switch is flipped.
// Gameplay never reads this file: colliders, doors, hide spots and USE targets stay in apartment.ts.
import * as THREE from 'three';
import { closeCorners } from './corners.ts';
import { loadFx, type Fx } from '../fx/textures.ts';
import type { WebGPURenderer } from 'three/webgpu';
import {
  aimProbes, boxProject, PHONE_PROBE_TOOLS, phoneReflect, mirrorBox, probeBox, renderProbes, type ProbeBox, type ProbeState, type ProbeTools, type Probes,
} from './probes.ts';
import { lampOf, surfaceKey, surfacePatch } from './surfaces.ts';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BALCONY, RED, CLOTHES_FROM, DOOR_ROOMS, doors, PLAN, rooms, straddlers, taps, unwiden, WIDEN, widen, type RoomId } from './apartment.ts';
import { hideSpots } from './motion.ts';
import { PC_SEAT, seats } from './seats.ts';
import { COFFEE_TABLE, onCoffeeTable } from '../act2/stage.ts';
import { hingeCase } from '../act3/case.ts';
import { hingeFridge } from '../act5/fridge/prop.ts';
import { hinges } from './swing.ts';
import { containers } from './items.ts';
import { fitKitchen } from './kitchen.ts';
import { loadView, NIGHT_PICTURE, VIEW_NIGHT, viewMaterial, viewSheets } from './view.ts';
import { depthShader, shineNone, takeCast } from './cast.ts';
import { screensOff } from './screens.ts';
import { TORCH_CONE, torchUniforms, AMBIENT, CAMERA_LIT, GLASS_NIGHT, BEAM, BEAM_GLSL, beamUniforms, BOUNCE, BOUNCE_GLSL, WET, DETAIL, LANTERN, LANTERN_GLSL, CURVE_PARS, curved, curveUniforms, currentLook, DOOR_LIGHT, eyesNight, oldLook, roomLight, SOAKED_NOW, setCameras, setLook, setOldLook, setTaking, TONE, type RoomLight, TORCH_TINT } from './look.ts';
import { doorLight } from '../characters/light.ts';
import { centreOf, currentLayout, defaultBox, LOCKED, pending, type Layout } from './layout.ts';
import { CURTAINS, DOORED } from './hiding.ts';
import { isAired } from '../windows.ts';
import { slides } from '../balcony/outside.ts';
import { CARTON } from './items.ts';

const ROOM_IDS: ReadonlySet<string> = new Set(rooms.map((r) => r.id));

/** On the balcony's boxes. */
const BALCONY_BAG = 'sebi__decor__balcony_bag';

export type Profile = 'tv' | 'phone';

/** The TV draws with WebGL 2 or WebGPU (M-021 step 5); the phones with WebGL. */
export type ThreeRenderer = THREE.WebGLRenderer | WebGPURenderer;

/** TV on WebGPU (shared/gpu/kit.ts): node materials for the apartment and the capture tools for the probes. Injected,
 *  so this file never imports three/webgpu (the phones load it too). The node materials keep MeshStandardMaterial's
 *  property names (color, lightMap, emissiveIntensity, envMapIntensity...), which is all this file touches. */
export interface TvKit {
  fx?: Fx['material'];
  /** Baked surface: lightmap for diffuse light, reflections from its room's probe only (box-projected). */
  /** `light`: the room's lightmap curve (look.ts), read every render. */
  /** `door`: a door's jamb, which the bake left black behind the shut leaf. */
  baked(source: THREE.MeshStandardMaterial, box: ProbeBox, light: RoomLight, door?: DoorLight, moves?: boolean): THREE.MeshStandardMaterial;
  /** M-040: the view outside the windows (view.ts). */
  view(map: THREE.Texture, night: THREE.Texture): THREE.Material;
  /** Unbaked part (door leaf, no lightmap UV): diffuse light and reflections from a room's probe. */
  probeLit(source: THREE.MeshStandardMaterial, door?: DoorLight): THREE.MeshStandardMaterial;
  /** Point a kit material at a probe (a uniform swap: no shader rebuild after the first one). */
  setProbe(material: THREE.Material, texture: THREE.Texture): void;
  /** The studio environment (RoomEnvironment) for what has no room: the actors. */
  environment(renderer: ThreeRenderer): THREE.Texture;
  /** M-148: how far along the light a dot of a window's picture is (cast.ts depthShader). */
  depth(): THREE.Material;
  tools: ProbeTools;
}

/** M-040, acts 1-2: a door stands between two rooms, so each of its sides has its own light (the measured one,
 *  shared/characters/light.ts). `plane`: above 0 on the side of the second room.
 *  A face belongs to the room it looks into (M-130: a third of the hall's light was on the inside of a shut door). */
export interface DoorLight { first: { value: THREE.Vector3 }; second: { value: THREE.Vector3 }; plane: THREE.Vector4;
  /** Phones, act 3: how much of its own colour a leaf shows without the torch. */
  night: { value: number } }
const DOOR_PARS = 'uniform vec3 doorFirst;\nuniform vec3 doorSecond;\nvarying float vDoorSide;\n';
const DOOR_NOW = 'mix( doorFirst, doorSecond, smoothstep( -0.05, 0.05, vDoorSide ) )';
function doorSides(shader: THREE.WebGLProgramParametersWithUniforms, door: DoorLight, normals = true) {
  Object.assign(shader.uniforms, { doorFirst: door.first, doorSecond: door.second, doorPlane: { value: door.plane } });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform vec4 doorPlane;\nvarying float vDoorSide;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvDoorSide = dot( doorPlane, modelMatrix * vec4( transformed, 1.0 ) )' + (normals ? ' + 0.06 * dot( doorPlane.xyz, normalize( mat3( modelMatrix ) * normal ) )' : '') + ';');
}

/** MeshStandardMaterial or a TV kit's node material with the same properties. */
export function isStandard(m: THREE.Material): m is THREE.MeshStandardMaterial {
  return !!(m as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial
    || !!(m as { isMeshStandardNodeMaterial?: boolean }).isMeshStandardNodeMaterial;
}

export interface Manifest {
  rooms: Partial<Record<RoomId, { scale: number; size: number }>>;
  bytes: Record<string, number>;
}

/** Where the packed files are served from (Vite-hashed URLs, so the browser may cache them forever). */
export interface Sources {
  glb: string;
  manifest: Manifest;
  lightmap(room: RoomId, state: 'on' | 'off'): string | undefined;
  /** Folder with basis_transcoder.js/.wasm (three's KTX2 transcoder), ending in '/'. */
  transcoder: string;
}

export interface ApartmentModel {
  fx?: Fx;
  root: THREE.Group;
  /** Door leaves by door id (shown while the door is closed). */
  leaves: Map<string, THREE.Object3D>;
  /** Repaint a door's leaf (the red door), or give it its own colour back with no colour. Only colour values
   *  change: no new material, nothing to compile. */
  /** `glow`: how much of its own light it has (1: to be seen on the TV in the dark hall). */
  paintDoor(door: string, colour?: THREE.ColorRepresentation, glow?: number): void;
  /** Outline target shapes from the real meshes, in world space, keyed like shapeKey() in highlight.ts. */
  shapes: Map<string, THREE.BufferGeometry>;
  /** Top-level nodes by the room they belong to (door leaves are not in it: they stay drawn). TV feeds draw only
   *  their room and the rooms behind its doors (M-021). */
  byRoom: Map<RoomId, THREE.Object3D[]>;
  /** The bathroom mirrors' glass, as world boxes (phones put a real reflection on them). */
  mirrors: { room: RoomId; box: THREE.Box3; arch: boolean }[];
  /** Loaded with `editable` (the F2 editor): every piece the editor may move, not merged into its room's batch. */
  movables: Movable[];
  /** The meshes of the thermostat on Sebi's wall (hidden while it is behind the red door). */
  thermostat: THREE.Mesh[];
  /** M-073: the chairs that come out from under a table for who sits on them, by seat id. */
  chairs: Map<string, THREE.Object3D>;
  /** M-145: the gaming room's bookcase with all that stands on it, on its hinge. */
  bookcase?: THREE.Object3D;
  /** M-169: the fridge with what stands on it, on the foot it goes over. */
  fridge?: THREE.Object3D;
  /** M-115a: the bowls on the kitchen's table and the plates in its rack, which jump as Sebi hits the floor. */
  jumpers: THREE.Object3D[];
  /** M-115b: Sebi's dresser and what stands on it. */
  dresser: THREE.Object3D[];
  /** M-030 step 7: the moving parts of the pieces that open (by container id), and the skin of a piece without any. */
  openParts: OpenPart[];
  skins: Map<string, PieceSkin>;
  /** Every room's on and off lightmap, to upload before the first switch is flipped. */
  lightmaps: THREE.Texture[];
  setDark(dark: readonly string[]): void;
  /** TV: render the per-room reflection probes (both switch states) and give every baked material its room's
   *  probe; setDark then swaps them with the lightmaps. `environment` lights what is not baked (door leaves). */
  useProbes(renderer: ThreeRenderer, environment?: THREE.Texture, background?: THREE.Color, again?: boolean): void;
  /** M-040: the photo of the blocks behind every window, or the plain background colour. False: there is no photo. */
  /** `dark`: the same street by night. */
  showView(on: boolean, dark?: boolean): boolean;
  /** Their textures, sent to the GPU under the loading bar. */
  views: THREE.Texture[];
  dispose(): void;
  /** M-050: what the bake lights in a room, by the name of its material in Blender. */
  surfaces(room: RoomId): Surface[];
  /** M-050: a new material in a room's baked light (it follows the switches, the probes, the phone's torch and the climb's
   *  tint like the rest of the room): `from` in other colours, or a plain one. Call relight() after the last one. */
  coat(room: RoomId, skin: Skin, from?: THREE.Material): THREE.Material;
  relight(): void;
}

export interface Surface { name: string; mesh: THREE.Mesh }
/** `map` null: the plain colour (the weave and shine stay). A new `map` lies in its own way, so the old weave goes. */
export interface Skin {
  map?: THREE.Texture | null; color?: THREE.ColorRepresentation; tint?: THREE.ColorRepresentation; gain?: number;
  roughness?: number; metalness?: number; vertexColors?: boolean; side?: THREE.Side;
  /** A see-through picture lying on the surface behind it. */
  decal?: boolean;
  /** M-033, blood: phones: bumps and roughness in one picture; the TV: bumps, and roughness apart. */
  wet?: { bumps: THREE.Texture; rough?: THREE.Texture };
  /** TV: this much of the picture shows without any light, for a camera in a dark room. */
  glow?: number;
}

/** M-030: a moving part of a piece that opens, as loaded (its extras are in userData: open_kind, open_axis, open_max). */
export interface OpenPart { id: string; node: THREE.Object3D }
/** A piece's own material, with the uv / uv1 of one texel of its front (its colour and its baked light). */
export interface PieceSkin { id: string;
  /** M-100: texture units to a metre, and the light of its front beside the part that opens. */
  scale?: number; face?: [number, number]; material: THREE.Material; uv?: [number, number]; uv1?: [number, number]; box: THREE.Box3;
  /** M-075: the balcony stack's top carton, apart from the stack: carton.ts builds one that opens in its place. */
  top?: THREE.Object3D }

/** Fetch with progress (0..1) over the response body. */
/** M-030 step 11: GLBs fetched ahead (the TV, while the loading screen is up), taken once by loadApartment. */
const fetched = new Map<string, Promise<ArrayBuffer>>();

export async function prefetchApartment(sources: Sources, progress: (done: number) => void = () => {}) {
  const glbShare = .85;
  if (!fetched.has(sources.glb)) fetched.set(sources.glb, download(sources.glb, (done) => progress(done * glbShare)));
  const glb = fetched.get(sources.glb)!;
  glb.catch(() => fetched.delete(sources.glb));
  await glb;
  const urls = rooms.flatMap((room) => (['on', 'off'] as const).map((state) => sources.lightmap(room.id, state)))
    .filter((url): url is string => !!url);
  let done = 0;
  await Promise.all(urls.map((url) => fetch(url).then((r) => r.arrayBuffer()).catch(() => undefined)
    .finally(() => progress(glbShare + (1 - glbShare) * ++done / urls.length))));
  progress(1);
}

/** M-030 step 11 follow-up: a phone's flat loaded whole (downloaded, parsed, its lightmaps decoded) while the how-to
 *  pages are up, so the round starts on it with no loading bar over the HUD. Taken once by startApartment. A
 *  throwaway WebGL context only tells the KTX2 decoder which formats this GPU reads; nothing is uploaded with it. */
const ahead = new Map<string, { model: Promise<ApartmentModel>; progress: (done: number) => void }>();

export function preloadApartment(profile: Profile, sources: Sources, progress: (done: number) => void, { kit, eyes = false }: { kit?: TvKit; eyes?: boolean } = {}) {
  const known = ahead.get(sources.glb);
  if (known) { known.progress = progress; return known.model; }
  let probe: THREE.WebGLRenderer;
  try {
    probe = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false });
  } catch (error) {
    return Promise.reject(error);
  }
  const entry = { progress, model: Promise.resolve(undefined as unknown as ApartmentModel) };
  entry.model = loadApartment(profile, sources, probe, (done) => entry.progress(done), kit, { eyes }).finally(() => {
    probe.dispose();
    probe.forceContextLoss();
  });
  entry.model.catch(() => { if (ahead.get(sources.glb) === entry) ahead.delete(sources.glb); });
  ahead.set(sources.glb, entry);
  return entry.model;
}

export function takePreloaded(sources: Sources) {
  const entry = ahead.get(sources.glb);
  ahead.delete(sources.glb);
  return entry?.model;
}

/** Back to the lobby or out of the room: what was loaded ahead is let go. */
export function dropPreloaded() {
  ahead.clear();
  fetched.clear();
}

async function download(url: string, progress: (done: number) => void) {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    if (total) progress(Math.min(1, received / total));
  }
  const bytes = new Uint8Array(received);
  let at = 0;
  for (const part of parts) { bytes.set(part, at); at += part.length; }
  progress(1);
  return bytes.buffer;
}

const SEAT_IDS = new Set(seats.map((seat) => seat.piece));
const HIDE_IDS = new Set(hideSpots.map((spot) => spot.id));
const TAP_IDS = new Set(taps.map((piece) => piece.id));

/** Door leaf brightness: lit when either side has its light on, dim when both are dark. */
export const DOOR_LEVEL = { lit: .9, dark: .3, night: .045, red: .4 };

/** Name conventions from tools/rooms/README.md and tools/blender/shell.py. */
const BALCONY_FRAME = 'sebi__decor__balcony_door';
export function targetKeyOf(name: string, extras: Record<string, unknown>): string[] {
  const keys: string[] = [];
  const door = /^door__([a-z0-9]+)(?:__|$)/i.exec(name);
  if (door) keys.push(`door:${door[1]}:closed`);
  const frame = /^shell__[a-z0-9]+__(?:frame|jamb)_([a-z0-9]+)_/i.exec(name);
  if (frame && frame[1] !== 'front') keys.push(`door:${frame[1]}:open`);
  if (name === BALCONY_FRAME) keys.push(`door:${BALCONY}:open`);
  const light = /^shell__([a-z0-9]+)__switch(?:_rocker)?$/i.exec(name);
  if (light) keys.push(`light:${light[1]}`);
  if (/thermostat/i.test(name)) keys.push('thermostat:sebi');
  const radiator = /^shell__([a-z0-9]+)__window\d+_radiator$/i.exec(name);
  if (radiator) keys.push(`radiator:${radiator[1]}`);
  const pane = /^shell__([a-z0-9]+)__window\d+_(?:frame|glass)$/i.exec(name);
  if (pane) keys.push(`window:${pane[1]}`);
  if (typeof extras.furniture === 'string' && HIDE_IDS.has(extras.furniture)) keys.push(`hide:${extras.furniture}`);
  if (typeof extras.furniture === 'string' && SEAT_IDS.has(extras.furniture)) keys.push(`sit:${extras.furniture}`);
  if (typeof extras.furniture === 'string' && TAP_IDS.has(extras.furniture)) keys.push(`tap:${extras.furniture}`);
  // M-080: the curtains one can stand behind.
  if (/^bath__bathtub_curtain/.test(name)) keys.push('hide:bathCurtain');
  if (/^sebi__decor__curtain_south/.test(name)) keys.push('hide:sebiCurtain');
  if (name === 'sebi__decor__tv') keys.push('tv:sebi');
  if (extras.furniture === CLOTHES_FROM) keys.push(`clothes:${CLOTHES_FROM}`);
  return keys;
}

/** The room whose lightmap a mesh uses: the nearest 'room' extra up the tree (glTF puts an object's extras on
 *  the node, its primitives become child meshes such as 'shell__living__walls_1'), else the name's prefix. */
export function roomOf(node: THREE.Object3D, root: THREE.Object3D): RoomId | undefined {
  for (let n: THREE.Object3D | null = node; n && n !== root; n = n.parent) {
    if (typeof n.userData?.room === 'string' && ROOM_IDS.has(n.userData.room)) return n.userData.room as RoomId;
  }
  for (let n: THREE.Object3D | null = node; n && n !== root; n = n.parent) {
    const prefix = /^(?:shell__)?([a-z0-9]+)__/i.exec(n.name)?.[1];
    if (prefix && ROOM_IDS.has(prefix)) return prefix as RoomId;
  }
  return undefined;
}

/** Phone torch (horror act). The phones draw with MeshBasic (no lights), so the beam is a term in every apartment
 *  material's shader: a cone along the view axis that fades with distance, added on top of the dark lightmap.
 *  One shared uniform: 0 off, 1 on. Compiled in from the start, so the flip changes a number, not a program. */
export const TORCH = { value: 0 };
/** M-055: with the torch dead, the outline of what is within about a metre and a half. */
export const AFTERGLOW = { value: 0 };
/** M-040, acts 1-2: the white light every surface sends back beside its colour (fitted on the living room's blue wall).
 *  Without it the phones' blue wall and red cupboards came out much stronger than in the Cycles pictures. Shiny
 *  surfaces have their room's reflection for it. */
export const SHEEN = { matte: .012, glossy: .015, metal: 0 } as const;
const sheenOf = (m: THREE.MeshStandardMaterial) => m.metalness >= .5 ? SHEEN.metal : glossy(m) ? SHEEN.glossy : SHEEN.matte;
/** M-040 B4: how strongly the phones' fine grain shows, by what a surface is; glossy ones have none. */
const grainOf = (m: THREE.MeshStandardMaterial) => glossy(m) || glows(m) || m.transparent ? 0 : /rug|tuft/i.test(m.name) ? .5
  : /cloth|coat|knit|fabric|duvet|blanket|sheet|towel|curtain|sofa|shirt|bedding|pillow/i.test(m.name) || m.userData?.pbr_kind === 'fabric' ? .28 : .1;
let grain: THREE.DataTexture | undefined;
/** Plaster and weave: a tileable grey noise, half a metre a tile (made once, kept for every round). */
export function grainTexture() {
  if (grain) return grain;
  const size = 128, sum = new Float32Array(size * size), data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number, seed: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
  // Coarse to fine; each wraps at the tile's edge.
  for (const [cells, share] of [[8, .22], [32, .33], [128, .45]]) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x * cells / size, v = y * cells / size, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), n = (a: number, b: number) => at(a % cells, b % cells, cells);
      sum[y * size + x] += share * ((n(i, j) * (1 - sx) + n(i + 1, j) * sx) * (1 - sy) + (n(i, j + 1) * (1 - sx) + n(i + 1, j + 1) * sx) * sy);
    }
  }
  sum.forEach((n, i) => { const g = Math.round(255 * n); data.set([g, g, g, 255], i * 4); });
  grain = new THREE.DataTexture(data, size, size);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.anisotropy = 2;
  grain.needsUpdate = true;
  return grain;
}
/** M-033, act 3 on phones: the torch's own reflection (GGX), in view space. The torch is in the right hand, so its highlight
 *  slides over a surface as the player turns; it is as wide as a real lens, so even a mirror shows a spot, not a point. */
export const TORCH_SHINE = `${TORCH_CONE}uniform float wet;
float torchShine( const in vec3 at, const in vec3 n, const in float rough ) {
	vec3 v = normalize( - at ), l = normalize( vec3( 0.16, - 0.2, 0.05 ) - at ), h = normalize( l + v );
	float a = max( rough * rough, 0.012 ), a2 = a * a, nh = saturate( dot( n, h ) ), lh = saturate( dot( l, h ) );
	float d = nh * nh * ( a2 - 1.0 ) + 1.0;
	float fresnel = 0.04 + 0.96 * pow( 1.0 - lh, 5.0 );
	return min( 1.35 * a2 / max( d * d, 1e-7 ) * fresnel / ( 4.0 * max( 0.1, lh * lh ) * ( rough + 0.5 ) ) * saturate( dot( n, l ) ), 1.6 );
}
`;
/** M-033: blood on phones: `map` holds the bumps in red and green and the roughness in blue, laid out like the picture. */
function wetPatch(shader: THREE.WebGLProgramParametersWithUniforms, map: THREE.Texture) {
  shader.uniforms.wetMap = { value: map };
  shader.fragmentShader = shader.fragmentShader
    .replace('uniform float torch;', 'uniform sampler2D wetMap;\nuniform float torch;')
    // Thick, wet blood is nearly black; its dry edge keeps the picture's colour.
    .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb *= mix( 1.0, mix( 0.34, 1.0, smoothstep( 0.1, 0.5, texture2D( wetMap, vMapUv ).b ) ), wet );')
    .replace('#include <envmap_fragment>', `if ( wet * torch > 0.0 ) {
		vec3 wetTexel = texture2D( wetMap, vMapUv ).rgb;
		vec3 wetX = dFdx( vTorch ), wetY = dFdy( vTorch );
		vec2 wetU = dFdx( vMapUv ), wetV = dFdy( vMapUv );
		vec3 wetN = normalize( cross( wetX, wetY ) );
		vec3 wetA = cross( wetY, wetN ), wetB = cross( wetN, wetX );
		vec3 wetT = wetA * wetU.x + wetB * wetV.x, wetO = wetA * wetU.y + wetB * wetV.y;
		float wetSize = inversesqrt( max( max( dot( wetT, wetT ), dot( wetO, wetO ) ), 1e-12 ) );
		vec2 bump = ( wetTexel.rg * 2.0 - 1.0 ) * 2.6;
		wetN = normalize( wetN + ( wetT * bump.x + wetO * bump.y ) * wetSize );
		outgoingLight += torchTint * torch * torchBeam * wet * torchShine( vTorch, wetN, max( 0.2, wetTexel.b ) ) * smoothstep( 0.1, 0.6, diffuseColor.a );
	}
	#include <envmap_fragment>`);
}

/** Where a shader's own light is done and the torch's not begun (dimOwnLight). */
const OWN_LIGHT = '// (own light)';
/** `room`: whose lightmap curve (look.ts) the material's lightmap goes through; none = as baked. */
export function torchPatch(shader: THREE.WebGLProgramParametersWithUniforms, room?: RoomId, sheen = 0, door?: DoorLight, weave = 0) {
  shader.uniforms.torch = TORCH;
  Object.assign(shader.uniforms, torchUniforms());
  shader.uniforms.afterglow = AFTERGLOW;
  shader.uniforms.detail = DETAIL;
  shader.uniforms.wet = WET;
  shader.uniforms.weave = { value: room ? weave : 0 };
  shader.uniforms.grainMap = { value: grainTexture() };
  shader.uniforms.newLook = TONE;
  shader.uniforms.sheen = { value: room ? sheen : 0 };
  shader.uniforms.torchTint = TORCH_TINT;
  Object.assign(shader.uniforms, beamUniforms());
  shader.uniforms.lanternAt = LANTERN.at;
  shader.uniforms.lanternColour = LANTERN.colour;
  curveUniforms(shader, room);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vTorch;\nvarying vec3 vGrain;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvTorch = mvPosition.xyz;\nvGrain = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz * 2.0;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float afterglow;\nuniform float torch;\nuniform float newLook;\nuniform float sheen;\nuniform vec3 torchTint;\nuniform float detail;\nuniform float weave;\nuniform sampler2D grainMap;\nvarying vec3 vTorch;\nvarying vec3 vGrain;\n' + BEAM_GLSL + LANTERN_GLSL + TORCH_SHINE + CURVE_PARS)
    .replace('lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI', curved('lightMapTexel.rgb') + ' * lightMapIntensity * RECIPROCAL_PI')
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0 ), sheen * newLook );')
    .replace('#include <map_fragment>', `#include <map_fragment>
	// Up close a plain wall is not smooth: gone 3.5 m away, where it would only shimmer.
	if ( weave * detail * newLook > 0.0 ) {
		// Laid flat on whichever way the surface looks most (matte parts have no normals here).
		vec3 grainN = abs( cross( dFdx( vGrain ), dFdy( vGrain ) ) );
		vec2 grainAt = grainN.y > max( grainN.x, grainN.z ) ? vGrain.xz : grainN.x > grainN.z ? vGrain.zy : vGrain.xy;
		float grain = texture2D( grainMap, grainAt ).r - 0.5;
		diffuseColor.rgb *= 1.0 + grain * 2.0 * weave * detail * newLook * ( 1.0 - smoothstep( 0.8, 3.5, - vTorch.z ) );
	}`)
    .replace('#include <envmap_fragment>', `${OWN_LIGHT}
	float torchDistance = length( vTorch );
	float torchBeam = torchCone( vTorch ) / ( 1.0 + 0.2 * torchDistance * torchDistance );
	// Dimmer on what is right in front of the lens: a wall at arm's length must not burn out to white.
	torchBeam *= mix( 0.42, 1.0, smoothstep( 0.3, 1.6, torchDistance ) );
	outgoingLight += diffuseColor.rgb * ( torch * ( torchBeam * ( 1.35 - 0.4 * wet ) + wet * 0.035 / ( 1.0 + 0.5 * torchDistance * torchDistance ) ) + afterglow * ( 1.0 - smoothstep( 0.3, 1.9, torchDistance ) ) ) * torchTint;
	// M-110: the others' torches.
	outgoingLight += diffuseColor.rgb * beamed( vGrain * 0.5, vec3( 0.0 ), 0.0 );
	// M-148: the light of the room's window and of its TV.
	outgoingLight += diffuseColor.rgb * ( windowCast( vGrain * 0.5, normalize( cross( dFdx( vGrain ), dFdy( vGrain ) ) ) ) + screenCast( vGrain * 0.5, normalize( cross( dFdx( vGrain ), dFdy( vGrain ) ) ) ) );
	// M-109: the coloured lamp. A little of it whatever the colour under it: a blue lamp shows on a yellow wall too.
	outgoingLight += lantern( vGrain * 0.5, normalize( cross( dFdx( vGrain ), dFdy( vGrain ) ) ) ) * ( diffuseColor.rgb * 0.75 + 0.25 * dot( diffuseColor.rgb, vec3( 0.3, 0.5, 0.2 ) ) );
	#include <envmap_fragment>`);
  if (!door) return;
  // A phone's matte parts have no normals: which way a face looks is taken from the picture.
  doorSides(shader, door, false);
  shader.uniforms.doorNight = door.night;
  shader.fragmentShader = shader.fragmentShader.replace('uniform float torch;', DOOR_PARS + 'uniform vec4 doorPlane;\nuniform float doorNight;\nuniform float torch;')
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n\treflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse * doorNight, ${DOOR_NOW.replace('vDoorSide', 'vDoorSide + 0.06 * dot( doorPlane.xyz, normalize( cross( dFdx( vGrain ), dFdy( vGrain ) ) ) )')}, newLook );`);
}

/** After torchPatch: the material's own light times `level` (read in every frame) and `share`, under the torch and the afterglow.
 *  Goes with ownLightKey as the material's customProgramCacheKey. */
export function dimOwnLight(shader: THREE.WebGLProgramParametersWithUniforms, level: { value: number }, share = 1) {
  // M-086: a replace() that finds nothing says nothing, and this one was off for two days.
  if (!shader.fragmentShader.includes(OWN_LIGHT) || !shader.fragmentShader.includes('uniform float torch;')) throw new Error('model: dimOwnLight needs torchPatch before it');
  shader.uniforms.ownLight = level;
  shader.fragmentShader = shader.fragmentShader.replace('uniform float torch;', 'uniform float ownLight;\nuniform float torch;')
    .replace(OWN_LIGHT, `outgoingLight *= ownLight * ${share.toFixed(3)};`);
}
export const ownLightKey = (share = 1) => 'own-light-' + share.toFixed(3);

/** M-040, acts 1-2: the bake already has the lamp's light, so on a baked surface the key light only takes light away
 *  where something that moves stands in it. `share`: how much of the light there can be the lamp's (at most `most`). */
export const KEY_SHADE = { half: .2, most: .75 } as const;
/** three's direct light chunk with that rule in its spot light loop (the flat has one light, the key). */
function keyShades() {
  const chunk = THREE.ShaderChunk.lights_fragment_begin, at = chunk.indexOf('( NUM_SPOT_LIGHTS > 0 )');
  const info = 'getSpotLightInfo( spotLight, geometryPosition, directLight );', apply = 'RE_Direct( directLight,';
  const spot = chunk.slice(at);
  if (at < 0 || !spot.includes(info) || !spot.includes(apply)) throw new Error('model: three changed lights_fragment_begin');
  return chunk.slice(0, at) + spot.replace(info, `${info}
		float keyFull = dot( directLight.color, vec3( 0.3333 ) );`)
    .replace(apply, `float keyShare = keyFull * max( dot( geometryNormal, directLight.direction ), 0.0 );
		keyShare = ${KEY_SHADE.most} * keyShare / ( keyShare + ${KEY_SHADE.half} );
		keyShade *= mix( 1.0, dot( directLight.color, vec3( 0.3333 ) ) / max( keyFull, 1e-5 ), keyShare * newLook );
		vec3 beforeKey = reflectedLight.directDiffuse;
		${apply}`)
    // Its highlight stays (the lamp's reflection on a floor); its diffuse light is in the bake.
    .replace(/(RE_Direct\( directLight,[^;]*;)/, '$1\n\t\treflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, beforeKey, newLook );');
}

export const IBL_DIFFUSE = 'iblIrradiance += getIBLIrradiance( geometryNormal );';
const ROUGH_SHARE = .32;
function bakedOnly(material: THREE.MeshStandardMaterial, room: RoomId, door?: DoorLight, box = probeBox(room)) {
  material.onBeforeCompile = (shader) => {
    curveUniforms(shader, room);
    shader.uniforms.newLook = TONE;
    Object.assign(shader.uniforms, { bounceAt: BOUNCE.at, bounceLevel: BOUNCE.level, lanternAt: LANTERN.at, lanternColour: LANTERN.colour }, beamUniforms());
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float newLook;\n' + BOUNCE_GLSL + CURVE_PARS)
      .replace('#include <lights_fragment_begin>', 'float keyShade = 1.0;\n' + keyShades())
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace(IBL_DIFFUSE, '')
        .replace('lightMapTexel.rgb * lightMapIntensity', curved('lightMapTexel.rgb') + ' * lightMapIntensity * keyShade + ( bounced( vProbeWorld, transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ) ) + windowCast( vProbeWorld, transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ) ) + screenCast( vProbeWorld, transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ) ) ) * PI'))
      // Rough paint and wood reflect a third of the room only, as on the WebGPU wall (kit.ts probeGain).
      .replace('#include <lights_fragment_end>', `radiance *= mix( 1.0, ${ROUGH_SHARE}, newLook * smoothstep( 0.4, 0.7, material.roughness ) );\n#include <lights_fragment_end>`);
    // M-021: reflections come from the room's own probe, box-projected onto its walls (probes.ts).
    boxProject(shader, box);
    // M-143: three takes the material's own reflection strength (1) here, and the scene's on WebGPU: hence the scene's in the numbers.
    if (box.glass) {
      shader.uniforms.glassDark = box.glass;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float glassDark;')
        .replace('#include <lights_fragment_end>', `radiance *= glassDark > 1.5 ? ${(GLASS_NIGHT.lit * CAMERA_LIT.people).toFixed(3)} : glassDark > .5 ? ${(GLASS_NIGHT.dark * AMBIENT.horrorEnvironment).toFixed(3)} * bounceLevel : 1.0;\n#include <lights_fragment_end>`);
    }
    if (door) onDoor(shader, door);
  };
  material.customProgramCacheKey = () => 'baked-probe' + (door ? '-door' : '') + (box.glass ? '-glass' : '');
}
/** The WebGL TV's door leaves and jambs: the measured light in place of every other diffuse light (newLook). */
function onDoor(shader: THREE.WebGLProgramParametersWithUniforms, door: DoorLight) {
  doorSides(shader, door);
  // A jamb is baked too and has the bounce's GLSL already.
  const known = shader.fragmentShader.includes('vec3 bounced(');
  Object.assign(shader.uniforms, { bounceAt: BOUNCE.at, bounceLevel: BOUNCE.level, lanternAt: LANTERN.at, lanternColour: LANTERN.colour }, beamUniforms());
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDoorAt;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvDoorAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
  const at = '#include <lights_fragment_end>';
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDoorAt;\n' + (known ? '' : BOUNCE_GLSL) + DOOR_PARS)
    .replace(at, `irradiance = mix( irradiance${known ? '' : ' + bounced( vDoorAt, transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ) ) * PI'}, ${DOOR_NOW} * PI * keyShade, newLook );\n\tirradiance += newLook * PI * beamed( vDoorAt, transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ), 1.0 );\n\tiblIrradiance *= 1.0 - newLook;\n${at}`);
}
function leafOnly(material: THREE.MeshStandardMaterial, door: DoorLight) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.newLook = TONE;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float newLook;')
      .replace('#include <lights_fragment_begin>', 'float keyShade = 1.0;\n' + keyShades());
    onDoor(shader, door);
  };
  material.customProgramCacheKey = () => 'door-leaf';
}

/** M-062: a laptop player's detailed flat. The phones' torch (torchPatch) on the lit materials, term for term, so it shows as
 *  far and as much; here it also finds the relief of the normal maps, and shines back from what is smooth. The fill light
 *  (world.ts: for people and things) stays off the flat, whose light is baked. */
function byTorch(material: THREE.MeshStandardMaterial) {
  const before = material.onBeforeCompile, key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey() : 'plain';
  const put = (text: string, at: string, by: string) => {
    if (!text.includes(at)) throw new Error(`model: no ${at}`);
    return text.replace(at, by);
  };
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { torch: TORCH, afterglow: AFTERGLOW, torchTint: TORCH_TINT, wet: WET }, torchUniforms());
    let out = shader.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin);
    const sun = 'getDirectionalLightInfo( directionalLight, directLight );', sky = 'irradiance += getHemisphereLightIrradiance(';
    out = put(out, sun, `${sun}\n\t\tdirectLight.color = vec3( 0.0 );`);
    out = put(out, sky, 'irradiance += 0.0 * getHemisphereLightIrradiance(');
    out = put(out, '#include <common>', `#include <common>\nuniform float torch;\nuniform float afterglow;\nuniform vec3 torchTint;\n${TORCH_SHINE}`);
    shader.fragmentShader = put(out, '#include <opaque_fragment>', `if ( torch + afterglow > 0.0 ) {
		vec3 torchAt = - vViewPosition, torchTo = normalize( vViewPosition );
		float torchDistance = length( torchAt );
		float torchBeam = torchCone( torchAt ) / ( 1.0 + 0.2 * torchDistance * torchDistance );
		torchBeam *= mix( 0.42, 1.0, smoothstep( 0.3, 1.6, torchDistance ) );
		float relief = clamp( ( dot( normal, torchTo ) + 0.3 ) / ( max( dot( nonPerturbedNormal, torchTo ), 0.0 ) + 0.3 ), 0.6, 1.4 );
		outgoingLight += diffuseColor.rgb * relief * ( torch * ( torchBeam * ( 1.35 - 0.4 * wet ) + wet * 0.035 / ( 1.0 + 0.5 * torchDistance * torchDistance ) ) + afterglow * ( 1.0 - smoothstep( 0.3, 1.9, torchDistance ) ) ) * torchTint;
		if ( wet > 0.0 ) outgoingLight += torchTint * torch * torchBeam * wet * 0.7 * ( 1.0 - smoothstep( 0.4, 0.62, roughnessFactor ) )
			* torchShine( torchAt, normal, clamp( roughnessFactor * 2.0, 0.22, 0.7 ) );
	}
	#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + '-torch';
}

const GLOSSY_ROUGHNESS = .45;
/** Mean roughness of the shared detail sets (tools/textures/detail.py, lib.pbr kind=): with a roughness map the
 *  material's roughness factor is 1, so the kind says how rough it really is. */
export const KIND_ROUGHNESS: Record<string, number> = {
  plastic_matte: .62, plastic_gloss: .28, painted: .55, ceramic: .1, metal_brushed: .34, rubber: .85, paper: .82,
  cardboard: .88, fabric: .9, leather: .5, glass: .05,
};
export function roughnessOf(m: THREE.MeshStandardMaterial) {
  const kind = m.userData?.pbr_kind as string | undefined;
  return kind && kind in KIND_ROUGHNESS ? KIND_ROUGHNESS[kind] : m.roughness;
}
/** Surfaces that visibly reflect: mirrors, chrome, glass, lacquer. */
export function glossy(m: THREE.MeshStandardMaterial) {
  return m.metalness >= .5 || roughnessOf(m) < GLOSSY_ROUGHNESS;
}
/** Emissive lamp shades and bulbs. */
export function glows(m: THREE.MeshStandardMaterial) {
  return m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b > .05 || !!m.emissiveMap);
}
/** M-040, acts 1-2: a lamp's glass without a glow of its own in the model hung dark in a lit room (the gaming room's). */
function shade(m: THREE.MeshStandardMaterial) {
  if (/lamp_glass$/.test(m.name) && !glows(m)) {
    m.emissive.set('#ffe0b0');
    m.emissiveIntensity = 1;
    m.userData.newGlow = true;
  }
}
/** Phone colour: MeshBasic shows no reflections, so metal and mirror glass (chrome, taps, mirrors) would come
 *  out as their dark base colour; they get a light grey as if they reflected the room. */
export function mirrorLike(m: THREE.MeshStandardMaterial) {
  // Light metal and mirror glass only: black metal (shelf frames, taps) stays its own dark colour.
  const light = m.color.r * .2126 + m.color.g * .7152 + m.color.b * .0722 > .35;
  return light && (m.metalness >= .5 || (roughnessOf(m) < .05 && !m.transparent && !m.userData?.pbr_kind));
}
export function phoneColour(m: THREE.MeshStandardMaterial) {
  return mirrorLike(m) ? m.color.clone().lerp(new THREE.Color(.62, .66, .7), .7) : m.color.clone();
}
/** M-040, acts 1-2 on phones: metal from the detail sets (taps, sink, pipes, frames) shows its room in its own colour, as in
 *  the reference pictures; act 3 keeps its flat grey (phoneReflect mixes by the look). */
export function phoneMetal(m: THREE.MeshStandardMaterial) {
  return m.metalness >= .5 && !!m.map && /^metal/.test(String(m.userData?.pbr_kind ?? '')) ? m.color : undefined;
}
/** Phone PBR-lite (M-021 step 6): MeshBasic has no lighting, so a glossy surface gets its room's probe directly.
 *  Mirrors and light metal show mostly the reflection (mix), dark metal a sheen of it, lacquer, tiles and glass add
 *  a Fresnel-sized share; rough surfaces read blurrier mips. undefined: matte, no reflection. */
export function phoneGloss(m: THREE.MeshStandardMaterial) {
  if (!glossy(m)) return undefined;
  const roughness = roughnessOf(m);
  const blur = Math.min(5, roughness * 10);
  const bare = !m.map;
  if (bare && mirrorLike(m)) return { combine: THREE.MixOperation, reflectivity: roughness < .05 ? .85 : .6, blur, fresnel: 0 };
  if (bare && m.metalness >= .5) return { combine: THREE.MixOperation, reflectivity: .3, blur, fresnel: 0 };
  // Dielectrics: the strength at grazing angles; Fresnel (phoneReflect) brings it to ~4 % of that head-on.
  const share = 1 - roughness / GLOSSY_ROUGHNESS;
  return { combine: THREE.AddOperation, reflectivity: (m.transparent ? .35 : .15) + .25 * share, blur, fresnel: 1 };
}
function glowColour(m: THREE.MeshStandardMaterial) {
  const c = m.emissive.clone().multiplyScalar(Math.max(1, m.emissiveIntensity));
  return new THREE.Color(Math.min(1, c.r + .55), Math.min(1, c.g + .55), Math.min(1, c.b + .5));
}

/** World-space float positions of a mesh (the GLB is quantized: normalized int attributes under a node scale). */
function worldPositions(mesh: THREE.Mesh) {
  const source = mesh.geometry.getAttribute('position');
  const out = new Float32Array(source.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < source.count; i++) {
    v.fromBufferAttribute(source, i).applyMatrix4(mesh.matrixWorld);
    out.set([v.x, v.y, v.z], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (mesh.geometry.index) geometry.setIndex(Array.from(mesh.geometry.index.array as ArrayLike<number>));
  return geometry;
}

/** Float copy of a mesh's geometry in world space (positions, normals; other attributes as floats). */
function bakedGeometry(mesh: THREE.Mesh, names: readonly string[]) {
  const source = mesh.geometry;
  const geometry = new THREE.BufferGeometry();
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const v = new THREE.Vector3();
  for (const name of names) {
    const attr = source.getAttribute(name);
    const out = new Float32Array(attr.count * attr.itemSize);
    for (let i = 0; i < attr.count; i++) {
      if (name === 'position' || name === 'normal') {
        v.fromBufferAttribute(attr, i);
        if (name === 'position') v.applyMatrix4(mesh.matrixWorld); else v.applyMatrix3(normalMatrix).normalize();
        out.set([v.x, v.y, v.z], i * 3);
      } else for (let c = 0; c < attr.itemSize; c++) out[i * attr.itemSize + c] = attr.getComponent(i, c);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(out, attr.itemSize));
  }
  geometry.setIndex(source.index ? Array.from(source.index.array as ArrayLike<number>)
    : Array.from({ length: source.getAttribute('position').count }, (_, i) => i));
  return geometry;
}

/** Cuts the triangles of a baked geometry along the planes x = cut (every attribute is interpolated), so that a
 *  stretch between two cuts stays between them: a floor that only reaches into the band keeps its baked light in
 *  place everywhere else. */
function sliceAt(geometry: THREE.BufferGeometry, cuts: readonly number[]) {
  const names = Object.keys(geometry.attributes);
  const attrs = names.map((name) => geometry.getAttribute(name) as THREE.BufferAttribute);
  const stride = attrs.reduce((sum, attr) => sum + attr.itemSize, 0);
  const offsets = attrs.map((_, i) => attrs.slice(0, i).reduce((sum, attr) => sum + attr.itemSize, 0));
  const px = offsets[names.indexOf('position')];
  const index = geometry.index!.array;
  const read = (i: number) => {
    const vertex = new Float32Array(stride);
    attrs.forEach((attr, a) => { for (let c = 0; c < attr.itemSize; c++) vertex[offsets[a] + c] = attr.getComponent(i, c); });
    return vertex;
  };
  /** One side of a convex polygon (Sutherland–Hodgman); sign 1 keeps x <= cut, -1 keeps x >= cut. */
  const clip = (polygon: Float32Array[], cut: number, sign: number) => {
    const kept: Float32Array[] = [];
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length];
      const ain = (a[px] - cut) * sign <= 0, bin = (b[px] - cut) * sign <= 0;
      if (ain) kept.push(a);
      if (ain !== bin) {
        const t = (cut - a[px]) / (b[px] - a[px]);
        const between = a.map((value, c) => value + (b[c] - value) * t);
        between[px] = cut;
        kept.push(between);
      }
    });
    return kept;
  };
  const out: number[] = [];
  const sliced = new THREE.BufferGeometry();
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: index.length, materialIndex: 0 }];
  for (const group of groups) {
    const start = out.length / stride;
    for (let t = group.start; t < group.start + group.count; t += 3) {
      let polygons: Float32Array[][] = [[read(index[t]), read(index[t + 1]), read(index[t + 2])]];
      for (const cut of cuts) {
        polygons = polygons.flatMap((polygon) => polygon.every((v) => v[px] <= cut + 1e-5) || polygon.every((v) => v[px] >= cut - 1e-5)
          ? [polygon] : [clip(polygon, cut, 1), clip(polygon, cut, -1)].filter((part) => part.length >= 3));
      }
      for (const polygon of polygons) {
        for (let k = 1; k < polygon.length - 1; k++) for (const vertex of [polygon[0], polygon[k], polygon[k + 1]]) out.push(...vertex);
      }
    }
    if (geometry.groups.length) sliced.addGroup(start, out.length / stride - start, group.materialIndex);
  }
  const count = out.length / stride;
  attrs.forEach((attr, a) => {
    const data = new Float32Array(count * attr.itemSize);
    for (let i = 0; i < count; i++) for (let c = 0; c < attr.itemSize; c++) data[i * attr.itemSize + c] = out[i * stride + offsets[a] + c];
    sliced.setAttribute(names[a], new THREE.BufferAttribute(data, attr.itemSize));
  });
  sliced.setIndex(Array.from({ length: count }, (_, i) => i));
  return sliced;
}

/** Gameplay v2 §6b: the model was built on the plan as measured; the game's flat has the thick hall wall
 *  (apartment.ts WIDEN). Everything east of the wall line moves east; what crosses the line (that wall, floors,
 *  ceilings, the mirror on the wall's end) is stretched vertex by vertex. Runs once, before anything reads world
 *  positions. Returns the meshes it stretched (now in world space, directly under `root`). */
export function widenModel(root: THREE.Group) {
  const from = (WIDEN.from - PLAN.origin.x) / PLAN.pxPerMetre, to = (WIDEN.to - PLAN.origin.x) / PLAN.pxPerMetre;
  const shift = WIDEN.by / PLAN.pxPerMetre;
  const meshes: THREE.Mesh[] = [];
  root.traverse((node) => { if (node instanceof THREE.Mesh) meshes.push(node); });
  // Decide from the positions as loaded: moving a parent must not move its children twice.
  const plans = meshes.map((mesh) => {
    const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute)
      .applyMatrix4(mesh.matrixWorld);
    const plan: { mesh: THREE.Mesh; world: THREE.Matrix4; east: boolean; across: boolean; by?: number } =
      { mesh, world: mesh.matrixWorld.clone(), east: box.min.x >= to, across: box.max.x > from && box.min.x < to };
    // Only the shell (walls, floors, ceilings, frames) and the mirror on the wall's end stretch. Furniture and
    // decor keep their shape: a piece that stands across the band stays or moves whole, as its collider does.
    let named: THREE.Object3D = mesh;
    while (named.parent && !named.name.includes('__') && named.parent !== root) named = named.parent;
    // (M-030 step 8 renamed it: hall__decor__mirror and its frame.)
    if (/^(?:shell|door)__/i.test(named.name) || /divider_mirror|^hall__decor__mirror/i.test(named.name)) return plan;
    // M-030: a piece the bake already stood where the layout says (and its riders) carry its `layout` extra; the bake
    // put it at unwiden(x), so it moves as one piece by x - unwiden(x) and lands on x.
    for (let node: THREE.Object3D | null = mesh; node && node !== root; node = node.parent) {
      const stamp = node.userData?.layout;
      if (Array.isArray(stamp) && stamp.length === 3) {
        const x = Number(stamp[0]);
        return { ...plan, across: false, east: false, by: x - unwiden(x) };
      }
    }
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const piece = straddlers.find((s) => cx >= s.x - .05 && cx <= s.x + s.w + .05 && cz >= s.z - .05 && cz <= s.z + s.d + .05);
    if (!piece && !plan.across) return plan;
    return { ...plan, across: false, east: piece ? piece.moved : cx >= (from + to) / 2 };
  });
  const stretched: THREE.Mesh[] = [];
  const inverse = new THREE.Matrix4();
  for (const { mesh, world, east, across, by } of plans) {
    const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh
      || Object.keys(mesh.geometry.morphAttributes).length > 0 || world.determinant() < 0;
    if (across && !skinned) {
      const whole = bakedGeometry(mesh, Object.keys(mesh.geometry.attributes).filter((name) => name !== 'tangent'));
      for (const group of mesh.geometry.groups) whole.addGroup(group.start, group.count, group.materialIndex);
      // Cut at the band's edges first: only what lies inside the band stretches (its texture and baked light too).
      const baked = sliceAt(whole, [from, to]);
      whole.dispose();
      const position = baked.getAttribute('position');
      for (let i = 0; i < position.count; i++) position.setX(i, widen(position.getX(i)));
      mesh.geometry = baked;
      world.identity();
      stretched.push(mesh);
    } else if (by !== undefined) {
      if (Math.abs(by) < 1e-9) continue;
      world.premultiply(inverse.makeTranslation(by, 0, 0));
    } else if (east || across) world.premultiply(inverse.makeTranslation(shift, 0, 0));
    else continue;
    mesh.matrix.copy(inverse.copy(mesh.parent!.matrixWorld).invert()).multiply(world);
    mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.updateMatrixWorld(true);
  }
  return stretched;
}

/** A piece of furniture or floor decor the F2 layout editor can move (M-025 step 0). `group` holds the model node
 *  and carries the move: position and rotation.y only, about `pivot` (the footprint centre as modelled). */
export interface Movable {
  /** Layout id: the furniture id for a piece with a collider, else the model node's name. */
  id: string;
  node: THREE.Object3D;
  group: THREE.Group;
  room: RoomId;
  pivot: { x: number; z: number };
  /** Gameplay furniture id, when the piece has a collider. */
  furniture?: string;
  /** Decor standing on this piece (books on a shelf, the laptop on a desk): moved with it. */
  riders: Movable[];
}

/** Decor that stands on the floor but belongs to a wall, window or door: never moved by the layout editor. */
const FIXED_DECOR = /curtain|door|pipe|radiator|blind|riser/i;

/** M-030 step 9: the bake (tools/blender/bake.py apply_layout) moved this piece already and says so in its
 *  `layout` extra [x, z, rot]: the same move is not applied twice (the colliders still take it from the file). */
function bakedIn(node: THREE.Object3D, entry: { x: number; z: number; rot: number }) {
  const baked = node.userData?.layout;
  if (!Array.isArray(baked) || baked.length !== 3) return false;
  const [x, z, rot] = baked.map(Number);
  return Math.abs(x - entry.x) < 1e-3 && Math.abs(z - entry.z) < 1e-3 && Math.abs(((rot - entry.rot) % 360 + 360) % 360) < 1e-3;
}

/** Place `group` so its node turns by `rot` degrees about `pivot` and that pivot lands on `to`. */
export function placeGroup(group: THREE.Object3D, pivot: { x: number; z: number }, to: { x: number; z: number }, rot: number) {
  const turn = rot * Math.PI / 180;
  const at = new THREE.Vector3(pivot.x, 0, pivot.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  group.position.set(to.x - at.x, 0, to.z - at.z);
  group.rotation.set(0, turn, 0);
  // The apartment is static: its matrices are not recomputed every frame (matrixAutoUpdate off below).
  group.updateMatrix();
  group.updateMatrixWorld(true);
}

/** M-025 step 0: wrap every movable piece in its own group and apply the layout in force (layout.ts). Furniture
 *  (named nodes with a `furniture` extra) moves about its collider's centre; decor on the floor about its own; decor
 *  standing on a piece rides with it; wall and ceiling decor, the shell and the doors never move. Runs after
 *  widenModel and before anything reads world positions. Hidden pieces are dropped, or only hidden when
 *  `editable` (the editor can bring them back). */
export function arrangeModel(root: THREE.Group, layout: Layout | undefined, editable: boolean): Movable[] {
  root.updateMatrixWorld(true);
  const entries = new Map((layout?.pieces ?? []).map((piece) => [piece.id, piece]));
  const all: (Movable & { bounds: THREE.Box3; source?: string; height?: number })[] = [];
  for (const node of [...root.children]) {
    const match = /^([a-z0-9]+)__(.+)$/i.exec(node.name);
    if (!match || !ROOM_IDS.has(match[1]) || /^(?:shell|door)$/i.test(match[1])) continue;
    const bounds = new THREE.Box3().setFromObject(node);
    if (bounds.isEmpty()) continue;
    const furniture = typeof node.userData?.furniture === 'string' ? node.userData.furniture as string : undefined;
    const box = furniture ? defaultBox(furniture) : undefined;
    const centre = bounds.getCenter(new THREE.Vector3());
    all.push({ id: furniture ?? node.name, node, group: new THREE.Group(), room: match[1] as RoomId,
      pivot: box ? centreOf(box) : { x: centre.x, z: centre.z }, furniture: box ? furniture : undefined, riders: [],
      bounds, source: typeof node.userData?.lightmap_from === 'string' ? node.userData.lightmap_from : undefined,
      height: box ? bounds.max.y : undefined });
  }
  const pieces = all.filter((m) => m.furniture);
  const free: typeof all = [];
  for (const m of all) {
    if (m.furniture) { if (!LOCKED.has(m.furniture)) free.push(m); continue; }
    // Decor baked from a piece's lightmap (rug tufts) is part of that piece.
    let host = m.source ? all.find((other) => other.node.name === m.source) : undefined;
    if (!host && m.bounds.min.y >= .05) {
      host = pieces.find((p) => {
        const box = defaultBox(p.furniture!)!;
        const c = m.bounds.getCenter(new THREE.Vector3());
        return c.x >= box.x - .02 && c.x <= box.x + box.w + .02 && c.z >= box.z - .02 && c.z <= box.z + box.d + .02
          && m.bounds.min.y <= p.height! + .15;
      });
    }
    if (host) host.riders.push(m);
    // Floor decor moves on its own; curtains, pipes and the balcony door belong to the walls and windows.
    else if (m.bounds.min.y < .3 && !FIXED_DECOR.test(m.node.name)) free.push(m);
  }
  const movables = free.filter((m) => !m.furniture || !LOCKED.has(m.furniture));
  for (const m of [...movables, ...movables.flatMap((x) => x.riders)]) {
    m.group.matrixAutoUpdate = false;
    root.add(m.group);
    m.group.add(m.node);
  }
  for (const m of movables) {
    const entry = entries.get(m.id);
    // Where the model really has the piece (not the collider's measured box): a rebuilt model that already stands
    // it at the target is not moved again. A turn alone cannot be recognised: a rebuild that bakes the layout in must
    // drop those entries from the file (docs/DECISIONS.md).
    const centre = m.bounds.getCenter(new THREE.Vector3());
    if (!entry || !pending(entry, { x: centre.x, z: centre.z }) || bakedIn(m.node, entry)) continue;
    for (const g of [m, ...m.riders]) placeGroup(g.group, m.pivot, entry, entry.rot);
    if (!entry.hidden) continue;
    for (const g of [m, ...m.riders]) {
      if (editable) g.group.visible = false;
      else {
        g.group.removeFromParent();
        g.group.traverse((mesh) => { if (mesh instanceof THREE.Mesh) mesh.geometry.dispose(); });
      }
    }
  }
  root.updateMatrixWorld(true);
  return movables.map(({ id, node, group, room, pivot, furniture, riders }) => ({ id, node, group, room, pivot, furniture,
    riders: riders.map((r) => ({ id: r.id, node: r.node, group: r.group, room: r.room, pivot: r.pivot, riders: [] })) }));
}

/** M-021: the apartment never moves, so every room's opaque meshes that share a material and attribute set are
 *  merged into one draw call (about 1600 draw calls a frame on the TV before). Door leaves, transparent and
 *  double-sided-blend pieces stay as they are. The room lists then hold the merged meshes. */
export function batch(root: THREE.Group, byRoom: Map<RoomId, THREE.Object3D[]>) {
  for (const [room, nodes] of byRoom) {
    const groups = new Map<string, { material: THREE.Material; names: string[]; meshes: THREE.Mesh[] }>();
    for (const node of nodes) {
      node.traverse((mesh) => {
        if (!(mesh instanceof THREE.Mesh) || Array.isArray(mesh.material) || mesh.material.transparent) return;
        // Kept apart on purpose (the thermostat leaves its wall in the horror act).
        if (mesh.userData.loose) return;
        // Not static or not plain: leave skinned, instanced, morphing and mirrored (negative scale) meshes alone.
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
        if (Object.keys(mesh.geometry.morphAttributes).length || mesh.matrixWorld.determinant() < 0) return;
        const names = Object.keys(mesh.geometry.attributes).sort();
        const key = mesh.material.uuid + '|' + names.join();
        if (!groups.has(key)) groups.set(key, { material: mesh.material, names, meshes: [] });
        groups.get(key)!.meshes.push(mesh);
      });
    }
    const kept: THREE.Object3D[] = [];
    for (const { material, names, meshes } of groups.values()) {
      if (meshes.length < 2) continue;
      const merged = mergeGeometries(meshes.map((mesh) => bakedGeometry(mesh, names)), false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `batch__${room}`;
      mesh.userData.room = room;
      mesh.matrixAutoUpdate = false;
      for (const part of meshes) { part.removeFromParent(); part.geometry.dispose(); }
      root.add(mesh);
      kept.push(mesh);
    }
    // Whatever was not merged (single meshes, transparent ones) stays under its original node.
    byRoom.set(room, [...nodes, ...kept]);
  }
}

/** M-075: the balcony's leaf was modelled as a part of its frame, standing open: shut, and a door like the others. */
export function hangBalcony(root: THREE.Object3D) {
  const leaf = root.getObjectByName(BALCONY_FRAME + '__open_leaf'), h = hinges.get(BALCONY)!;
  if (!leaf) return;
  const pivot = new THREE.Group();
  pivot.position.set(h.x, 0, h.z);
  root.add(pivot);
  pivot.updateWorldMatrix(true, false);
  pivot.attach(leaf);
  pivot.rotation.y = -Math.PI / 2;
  pivot.updateWorldMatrix(true, true);
  root.attach(leaf);
  pivot.removeFromParent();
  leaf.name = 'door__' + BALCONY;
  leaf.updateWorldMatrix(true, true);
}

/** M-130: the bathroom's door is solid wood (Xer): it takes the leaf of Baia 2's, of the same width; the flat's file still has one with a pane. */
export function woodDoor(root: THREE.Object3D) {
  const leaf = root.getObjectByName('door__bath'), other = root.getObjectByName('door__bath2');
  if (!leaf || !other || doors.find((d) => d.id === 'bath')!.glass) return;
  const box = new THREE.Box3().setFromObject(leaf), wood = other.clone(), at = new THREE.Box3().setFromObject(other);
  leaf.clear();
  wood.name = 'door__bath__leaf';
  root.add(wood);
  // On its own hinge: middle on middle.
  wood.position.add(box.getCenter(new THREE.Vector3()).sub(at.getCenter(new THREE.Vector3())).setY(0));
  wood.updateMatrix();
  wood.updateMatrixWorld(true);
  leaf.attach(wood);
  leaf.updateWorldMatrix(true, true);
}

/** Everything the graphics card holds of a model that is not used after all. */
function empty(root: THREE.Object3D) {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    for (const material of [node.material as THREE.Material | THREE.Material[]].flat()) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
}

/** `editable` (the F2 editor, dev only): pieces stay apart (no per-room merge) and hidden ones stay loaded, so the
 *  editor can move and show them. */
export async function loadApartment(profile: Profile, sources: Sources, renderer: ThreeRenderer,
  progress: (done: number) => void = () => {}, kit?: TvKit, { editable = false, eyes = false } = {}): Promise<ApartmentModel> {
  const ktx2 = new KTX2Loader().setTranscoderPath(sources.transcoder).detectSupport(renderer);
  const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  // Download weights: the GLB, then the lightmaps (all rooms, both states, so a switch never waits).
  const maps: { room: RoomId; state: 'on' | 'off'; url: string }[] = [];
  for (const room of rooms) {
    for (const state of ['on', 'off'] as const) {
      const url = sources.lightmap(room.id, state);
      if (url) maps.push({ room: room.id, state, url });
    }
  }
  const glbShare = .8;
  const ahead = fetched.get(sources.glb);
  fetched.delete(sources.glb);
  const glb = ahead ? await ahead.then((bytes) => { progress(glbShare); return bytes; }, () => download(sources.glb, (done) => progress(done * glbShare)))
    : await download(sources.glb, (done) => progress(done * glbShare));
  // M-190: a flat that does not go up leaves nothing behind on the graphics card.
  const gltf = await loader.parseAsync(glb, '').catch((error: unknown) => { ktx2.dispose(); throw error; });
  const textures = new Map<string, THREE.Texture>();
  let loaded = 0;
  const came = await Promise.allSettled(maps.map(async ({ room, state, url }) => {
    const texture = await ktx2.loadAsync(url);
    texture.channel = 1;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    textures.set(`${room}-${state}`, texture);
    progress(glbShare + (1 - glbShare) * ++loaded / maps.length);
  }));
  ktx2.dispose();
  const failed = came.find((one) => one.status === 'rejected');
  if (failed) { for (const texture of textures.values()) texture.dispose(); empty(gltf.scene); throw failed.reason; }
  // M-040: the view outside; without it the windows show the plain sky.
  const [picture, night, fx] = await Promise.all([loadView(), loadView(NIGHT_PICTURE), loadFx(profile, kit?.fx, (room) => probes?.get(room)?.on)]);

  const root = gltf.scene;
  root.updateMatrixWorld(true);
  widenModel(root);
  closeCorners(root);
  const movables = arrangeModel(root, currentLayout(), editable);
  fitKitchen(root);
  hangBalcony(root);
  woodDoor(root);
  const leaves = new Map<string, THREE.Object3D>();
  const pieces = new Map<string, THREE.BufferGeometry[]>();
  // One material per (source material, room): the lightmap is a material property and rooms swap separately.
  const byRoom = new Map<RoomId, THREE.Material[]>();
  // Lamp shades and bulbs: emissive in the bake's 'on' state; they follow their room's switch.
  const lamps: { room: RoomId; material: THREE.Material; source: THREE.MeshStandardMaterial }[] = [];
  const unbaked: { material: THREE.MeshStandardMaterial; rooms: readonly RoomId[] }[] = [];
  // Phones: glossy materials that take their room's probe once it exists (useProbes).
  // `base`: the colour when the room is lit; a gloss part without a lightmap (chrome, bottles) takes the dark door
  // level when its room is off, or it stays bright in the dark and shows in the dark probe (ghosts on the tiles).
  const phoneGlossy: { material: THREE.MeshBasicMaterial; room: RoomId; source: THREE.MeshStandardMaterial;
    base: THREE.Color }[] = [];
  const byDoor = new Map<string, { material: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial; base: THREE.Color }[]>();
  const doorLevel = new Map<string, number>();
  const ownPaint = new Map<THREE.Material, { base: THREE.Color; glow?: THREE.Color }>();
  function paintDoor(door: string, colour?: THREE.ColorRepresentation, glow = 1) {
    for (const { material, base } of byDoor.get(door) ?? []) {
      const glows = isStandard(material);
      if (!ownPaint.has(material)) ownPaint.set(material, { base: base.clone(), glow: glows ? material.emissive.clone() : undefined });
      const own = ownPaint.get(material)!;
      if (colour === undefined) base.copy(own.base);
      else base.set(colour);
      material.color.copy(base).multiplyScalar(doorLevel.get(door) ?? 1);
      // A faint glow of its own on the TV, so the red reads in the dark hall.
      if (glows && own.glow) material.emissive.copy(colour === undefined ? own.glow : own.glow.clone().set('#8a0a12').multiplyScalar(glow));
    }
  }
  const doorLights = new Map<string, DoorLight>();
  function lightOf(door: string | undefined) {
    const box = door && DOOR_ROOMS.has(door) ? doors.find(({ id }) => id === door)?.box : undefined;
    if (!door || !box) return undefined;
    if (!doorLights.has(door)) {
      const across = box.w < box.d;
      // DOOR_ROOMS lists the side with the smaller x or z first.
      doorLights.set(door, { first: { value: new THREE.Vector3() }, second: { value: new THREE.Vector3() }, night: { value: 1 },
        plane: across ? new THREE.Vector4(1, 0, 0, -(box.x + box.w / 2)) : new THREE.Vector4(0, 0, 1, -(box.z + box.d / 2)) });
    }
    return doorLights.get(door)!;
  }
  /** M-143: the glass that looks from its own place (probes.ts mirrorBox). */
  const glasses = new Map<THREE.Material, { box: ProbeBox; room: RoomId }>();
  /** M-050: what each baked surface was made from, for coat(). */
  const origins = new Map<THREE.Material, { source: THREE.MeshStandardMaterial; room: RoomId }>();
  /** The material a surface is drawn with: its own light, its room's switch, reflections and torch, on this renderer. */
  function build(sourceMaterial: THREE.MeshStandardMaterial, room: RoomId | undefined, door?: string, lightRoom = room, between?: DoorLight, glass?: ProbeBox, moves = false) {
    // CC0 exports sometimes mark matte plastic as metal (the rubber duck): metal at roughness 1 renders black.
    // roughnessOf: a detail-kind metal has roughness factor 1 under its roughness map (M-021).
    if (sourceMaterial.metalness >= .5 && roughnessOf(sourceMaterial) > .8) sourceMaterial.metalness = 0;
    const material: THREE.Material = profile === 'phone'
      ? new THREE.MeshBasicMaterial({ map: sourceMaterial.map, color: phoneColour(sourceMaterial),
        transparent: sourceMaterial.transparent, opacity: sourceMaterial.opacity, side: sourceMaterial.side,
        alphaTest: sourceMaterial.alphaTest, vertexColors: sourceMaterial.vertexColors })
      : kit && room ? kit.baked(sourceMaterial, glass ?? probeBox(room), roomLight(room), between, moves)
      : kit && (door || lightRoom) ? kit.probeLit(sourceMaterial, between)
      : sourceMaterial.clone();
    // TV: the lightmap carries all diffuse light; the environment would add a flat floor of light on matte
    // surfaces (switching a room off barely showed), so only glossy and metal surfaces reflect it.
    if (isStandard(material)) {
      material.envMapIntensity = glossy(sourceMaterial) ? .35 : 0;
      // Baked surfaces take their diffuse light from the lightmap only: drop the environment's diffuse term
      // (it lit glossy floors whether the room light was on or off), keep its reflections. The kit's baked
      // node material does the same in its own lighting.
      if (room && !kit) bakedOnly(material, room, between, glass);
      else if (!kit && between) leafOnly(material, between);
      if (eyes && !kit) byTorch(material);
    }
    const gloss = profile === 'phone' && lightRoom ? phoneGloss(sourceMaterial) : undefined;
    if (material instanceof THREE.MeshBasicMaterial) {
      material.onBeforeCompile = (shader) => { torchPatch(shader, room, sheenOf(sourceMaterial), between, grainOf(sourceMaterial)); if (room && !moves) surfacePatch(shader, sourceMaterial, lampOf(probeBox(room))); };
      material.customProgramCacheKey = () => 'phone-torch' + (between ? '-door' : '') + (room && !moves ? surfaceKey(sourceMaterial) : '');
    }
    if (gloss && material instanceof THREE.MeshBasicMaterial) {
      const box = probeBox(lightRoom!);
      // The torch first: phoneReflect rewrites the envmap chunk the torch term sits in front of.
      material.onBeforeCompile = (shader) => { torchPatch(shader, room, sheenOf(sourceMaterial), between, grainOf(sourceMaterial));
        // M-113: what has no bake stood in the dark as bright as its own colour. Door leaves have their own number (lightDoors).
        dimOwnLight(shader, { get value() { return between || door || (material as THREE.MeshBasicMaterial).lightMap || !darkNow.includes(lightRoom!) ? 1 : eyesNight('metal'); } });
        phoneReflect(shader, box, gloss.blur, gloss.fresnel, phoneMetal(sourceMaterial)); if (room && !moves) surfacePatch(shader, sourceMaterial, lampOf(box)); };
      material.customProgramCacheKey = () => 'phone-torch-probe' + (between ? '-door' : '') + (room && !moves ? surfaceKey(sourceMaterial) : '');
      material.combine = gloss.combine;
      material.reflectivity = gloss.reflectivity;
      phoneGlossy.push({ material, room: lightRoom!, source: sourceMaterial, base: material.color.clone() });
    }
    if (room && glows(sourceMaterial)) lamps.push({ room, material, source: sourceMaterial });
    if (glass && room) glasses.set(material, { box: glass, room });
    owned.push(material);
    // Metal and mirrors bake black (no diffuse); the phone shows their flat 'reflected room' grey instead.
    if (room && !(profile === 'phone' && mirrorLike(sourceMaterial))) {
      if (!byRoom.has(room)) byRoom.set(room, []);
      byRoom.get(room)!.push(material);
    }
    // TV, not baked (door leaves, parts without a lightmap UV): lit by the probe of the room they are in (a door
    // leaf: its first room, the other one when only that one is lit), so they go dark with the switch.
    if (!room && isStandard(material)) {
      const rooms_ = door ? DOOR_ROOMS.get(door) : lightRoom ? [lightRoom] : undefined;
      if (rooms_?.length) unbaked.push({ material, rooms: rooms_ });
    }
    if (door && DOOR_ROOMS.has(door)) {
      if (!byDoor.has(door)) byDoor.set(door, []);
      const m = material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
      byDoor.get(door)!.push({ material: m, base: m.color.clone() });
    }
    material.name = sourceMaterial.name;
    if (room && !door) origins.set(material, { source: sourceMaterial, room });
    return material;
  }
  const clones = new Map<string, THREE.Material>();
  const sources_ = new Map<string, THREE.Material>();
  const owned: THREE.Material[] = [];
  root.traverse((node) => {
    const leafName = /^door__([a-z0-9]+)$/i.exec(node.name);
    if (leafName) leaves.set(leafName[1], node);
    if (!(node instanceof THREE.Mesh)) return;
    // The outline keys come from the named object; glTF meshes with several materials become child primitives.
    let named: THREE.Object3D = node;
    while (named.parent && !named.name.includes('__') && named.parent !== root) named = named.parent;
    let keyed: THREE.Object3D | null = named;
    const keys = new Set<string>();
    while (keyed && keyed !== root) {
      for (const key of targetKeyOf(keyed.name, keyed.userData ?? {})) keys.add(key);
      keyed = keyed.parent;
    }
    for (const key of keys) {
      if (!pieces.has(key)) pieces.set(key, []);
      pieces.get(key)!.push(worldPositions(node));
    }
    let leaf: THREE.Object3D | null = node;
    while (leaf && !/^door__[a-z0-9]+$/i.test(leaf.name)) leaf = leaf.parent;
    const door = leaf?.name.slice('door__'.length);
    // Baked = has the lightmap UV and is not a door leaf (leaves move, so they follow DOOR_LEVEL instead).
    const room = !door && node.geometry.hasAttribute('uv1') ? roomOf(node, root) : undefined;
    const sourceMaterial = node.material as THREE.MeshStandardMaterial;
    shade(sourceMaterial);
    // Unbaked parts on the TV are lit by their room's probe: one clone per room, so each follows its own switch.
    // Phones: glossy unbaked parts too, for their room's probe.
    const lightRoom = room ?? (!door && (profile === 'tv' || glossy(sourceMaterial)) ? roomOf(node, root) : undefined);
    // Leaves, and the jambs they shut against: their light in acts 1-2.
    const jamb = !door ? /^shell__[a-z0-9]+__jamb_([a-z0-9]+)_/i.exec(named.name)?.[1] : undefined;
    const between = lightOf(door ?? jamb);
    const glass = profile === 'tv' && !eyes && room && named.name === `${room}__decor__mirror` ? mirrorBox(room) : undefined;
    // M-149: what is later marked loose below, by the same names: its surface may not hang on its place in the flat.
    let moves = false;
    for (let it: THREE.Object3D | null = node; it && it !== root && !moves; it = it.parent) moves = /__open_/.test(it.name) || isAired(it.name) || slides(it.name)
      || Object.values(CURTAINS).some((name) => name.test(it!.name)) || it.userData?.furniture === COFFEE_TABLE || it.userData?.furniture === CARTON || it.name === BALCONY_BAG || seats.some((seat) => seat.pull && seat.piece === it!.userData?.furniture);
    const id = `${sourceMaterial.uuid}:${room ?? '-'}:${door ?? '-'}:${lightRoom ?? '-'}:${jamb ?? '-'}${glass ? ':glass' : ''}${moves ? ':moves' : ''}`;
    if (!clones.has(id)) clones.set(id, build(sourceMaterial, room, door, lightRoom, between, glass, moves));
    sources_.set(sourceMaterial.uuid, sourceMaterial);
    node.material = clones.get(id)!;
    node.matrixAutoUpdate = false;
  });

  const nodesByRoom = new Map<RoomId, THREE.Object3D[]>();
  for (const child of root.children) {
    if (/^door__[a-z0-9]+$/i.test(child.name)) continue;
    let room: RoomId | undefined = roomOf(child, root);
    child.traverse((node) => { room ??= roomOf(node, root); });
    if (!room) continue;
    if (!nodesByRoom.has(room)) nodesByRoom.set(room, []);
    nodesByRoom.get(room)!.push(child);
  }
  // M-030 step 8: the hall's mirror on the divider wall's end reflects too.
  const mirrors = (['bath', 'bath2', 'hall'] as const).flatMap((room) => {
    const glass = root.getObjectByName(`${room}__decor__mirror`);
    if (!glass) return [];
    const box = new THREE.Box3().setFromObject(glass);
    // An arched mirror: its top edge is much narrower than the glass (measured along the wall).
    const size = box.getSize(new THREE.Vector3()), axis = size.x < size.z ? 'z' : 'x';
    let low = Infinity, high = -Infinity;
    const v = new THREE.Vector3();
    glass.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const position = node.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
        if (v.y < box.max.y - size.y * .04) continue;
        low = Math.min(low, v[axis]);
        high = Math.max(high, v[axis]);
      }
    });
    return [{ room, box, arch: high - low < size[axis] * .6 }];
  });
  // The thermostat on Sebi's wall stays its own mesh: Sebi rips it off at the flip.
  const thermostat: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    for (let named: THREE.Object3D | null = node; named && named !== root; named = named.parent) {
      if (!/thermostat/i.test(named.name)) continue;
      node.userData.loose = true;
      thermostat.push(node);
      break;
    }
  });
  // M-073: and the chairs that move with who sits on them.
  const chairs = new Map<string, THREE.Object3D>();
  // (M-131: and the coffee table, which is shoved into his way.)
  // (M-164: and the balcony's boxes, with the bag on them.)
  for (const seat of [...seats, { id: COFFEE_TABLE, piece: COFFEE_TABLE, pull: 1 }, { id: CARTON, piece: CARTON, pull: 1 }]) {
    const node = seat.pull && root.children.flatMap((child) => [child, ...child.children]).find((it) => it.userData?.furniture === seat.piece);
    if (!node) continue;
    // Around the whole piece, in the flat's own axes, whatever its layout did to it.
    const chair = new THREE.Group();
    chair.matrixAutoUpdate = false;
    node.parent!.add(chair);
    chair.matrix.copy(node.parent!.matrixWorld).invert();
    chair.matrix.decompose(chair.position, chair.quaternion, chair.scale);
    chair.updateMatrixWorld(true);
    chair.attach(node);
    node.updateMatrix();
    chair.userData.home = chair.matrix.clone();
    // The TV's remote lies on it.
    if (seat.id === COFFEE_TABLE) for (const it of root.getObjectsByProperty('isObject3D', true)) if (/^living__decor__/.test(it.name) && onCoffeeTable(it.getWorldPosition(new THREE.Vector3()))) { chair.attach(it); it.updateMatrix(); }
    if (seat.id === CARTON) { const bag = root.getObjectByName(BALCONY_BAG); if (bag) { chair.attach(bag); bag.updateMatrix(); } }
    chair.traverse((it) => { it.userData.loose = true; });
    chairs.set(seat.id, chair);
  }
  // M-145: the bookcase that falls on him.
  const bookcase = editable ? undefined : hingeCase(root);
  if (bookcase) nodesByRoom.get('gaming')?.push(bookcase);
  // M-169: the fridge that goes over.
  const fridge = editable ? undefined : hingeFridge(root);
  if (fridge) nodesByRoom.get('kitchen')?.push(fridge);
  // M-115a: what jumps as Sebi hits the kitchen's floor, each in the flat's own axes and inside its piece (it is hidden with the room).
  const jumpers: THREE.Object3D[] = [];
  for (const [name, material] of [['kitchen__decor__table_bowls', /./], ['kitchen__decor__counter_things', /^kit_(plate|steel)/]] as const) {
    const node = root.getObjectByName(name), meshes: THREE.Mesh[] = [];
    node?.traverse((it) => { if (it instanceof THREE.Mesh && material.test((it.material as THREE.Material).name)) meshes.push(it); });
    if (!node || !meshes.length) continue;
    const jumper = new THREE.Group();
    jumper.matrixAutoUpdate = false;
    node.add(jumper);
    jumper.matrix.copy(node.matrixWorld).invert();
    jumper.updateMatrixWorld(true);
    for (const mesh of meshes) { jumper.attach(mesh); mesh.updateMatrix(); mesh.userData.loose = true; }
    jumper.userData.home = jumper.matrix.clone();
    jumper.userData.bowls = name.endsWith('bowls');
    jumpers.push(jumper);
  }
  // M-115b: where the second row sits at the door stands Sebi's dresser: out of the picture as long as they hold it.
  const dresser: THREE.Object3D[] = [];
  const stand = defaultBox('sebiDresser'), spot = new THREE.Vector3();
  for (const node of root.children) {
    if (node.userData?.furniture !== 'sebiDresser') {
      if (!stand || !node.name.startsWith('sebi__decor__') || FIXED_DECOR.test(node.name)) continue;
      const box = new THREE.Box3().setFromObject(node);
      box.getCenter(spot);
      if (box.isEmpty() || box.min.y < .3 || spot.x < stand.x || spot.x > stand.x + stand.w || spot.z < stand.z || spot.z > stand.z + stand.d + .1) continue;
    }
    dresser.push(node);
    node.traverse((it) => { it.userData.loose = true; });
  }
  // M-105: on floor 23 the gaming chair hangs from the ceiling and is gone from here (shared/wrong.ts).
  // M-115a: and the black stools, which leave the picture of the pull (world.ts).
  root.traverse((node) => { if (node.userData?.furniture === PC_SEAT || String(node.userData?.furniture).startsWith('kitchenStoolWest')) node.traverse((it) => { it.userData.loose = true; }); });
  // M-030 step 7: the pieces that open. Their own moving parts (`<room>__<piece>__open_<part>` nodes, README of
  // tools/rooms) at the height of the opening stay their own meshes, so props.ts can swing and slide them. A piece
  // without such parts gets a skin: its own material and a texel of its own front (colour and baked light), for the
  // drawer or lid props.ts builds for it.
  root.updateMatrixWorld(true);
  const openParts: OpenPart[] = [];
  root.traverse((node) => {
    // M-074: the doors of the wardrobes one can hide in (shared/wardrobes.ts swings them).
    if (DOORED.some((id) => node.name.includes(`__${id}__open_door_`))) node.traverse((mesh) => { if (mesh instanceof THREE.Mesh) mesh.userData.loose = true; });
    // M-094: the windows that open (shared/windows.ts).
    if (isAired(node.name) || slides(node.name)) node.traverse((mesh) => { if (mesh instanceof THREE.Mesh) mesh.userData.loose = true; });
    // M-080: the curtains that move (shared/curtains.ts).
    if (Object.values(CURTAINS).some((name) => name.test(node.name))) node.traverse((mesh) => { if (mesh instanceof THREE.Mesh) mesh.userData.loose = true; });
    const m = /^[a-z0-9]+__([A-Za-z0-9]+)__open_/.exec(node.name);
    const own = m ? containers.filter((it) => (it.piece ?? it.id) === m[1]) : [];
    if (!own.length || !node.parent) return;
    const box = new THREE.Box3().setFromObject(node);
    const y = (box.min.y + box.max.y) / 2, x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2;
    // M-100: of a long unit only the bank that opens; its other drawers stay shut.
    const c = own.find((it) => !it.piece || Math.abs(x - it.box.x - it.box.w / 2) < it.box.w / 2 && Math.abs(z - it.box.z - it.box.d / 2) < it.box.d / 2);
    if (!c) return;
    if (y < c.low - .06 || y > c.high + .06) return;
    node.traverse((mesh) => { if (mesh instanceof THREE.Mesh) mesh.userData.loose = true; });
    openParts.push({ id: c.id, node });
  });
  const skins = new Map<string, PieceSkin>();
  for (const c of containers) {
    if (openParts.some((p) => p.id === c.id)) continue;
    let piece: THREE.Object3D | undefined;
    root.traverse((node) => { if (!piece && new RegExp(`^[a-z0-9]+__${c.piece ?? c.id}$`).test(node.name)) piece = node; });
    if (!piece) continue;
    // The balcony stack opens at its top box; anything else at the whole piece.
    const carton = piece.children.find((child) => /battered_box/.test(child.name)), top = carton ?? piece;
    carton?.traverse((mesh) => { mesh.userData.loose = true; });
    let best: THREE.Mesh | undefined, size = -1;
    top.traverse((mesh) => {
      if (!(mesh instanceof THREE.Mesh) || Array.isArray(mesh.material) || mesh.material.transparent) return;
      const s = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
      // M-100: a drawer is of the desk's wood, not of what stands on it.
      const much = s.x * s.y * s.z * (c.piece && /wood/.test(origins.get(mesh.material)?.source.name ?? mesh.material.name) ? 100 : 1);
      if (much > size) { size = much; best = mesh; }
    });
    if (!best) continue;
    // The texel: the middle of the triangle nearest the middle of its top, which is always lit (the front of a desk's
    // drawer row sits over its knee hole, baked dark). A triangle's middle is inside its lightmap island; a corner
    // vertex may not be.
    const lid = new THREE.Box3().setFromObject(top);
    const aim = new THREE.Vector3((lid.min.x + lid.max.x) / 2, lid.max.y, (lid.min.z + lid.max.z) / 2);
    const position = best.geometry.attributes.position, index = best.geometry.index, v = new THREE.Vector3();
    let near = [0, 0, 0], far = Infinity;
    for (let t = 0; t < (index ? index.count : position.count) / 3; t++) {
      const ids = [0, 1, 2].map((n) => index ? index.getX(t * 3 + n) : t * 3 + n);
      v.set(0, 0, 0);
      for (const i of ids) v.add(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(best.matrixWorld));
      const d = v.divideScalar(3).distanceToSquared(aim);
      if (d < far) { far = d; near = ids; }
    }
    const pick = (name: string) => {
      const a = best!.geometry.attributes[name];
      return a ? [near.reduce((sum, i) => sum + a.getX(i), 0) / 3, near.reduce((sum, i) => sum + a.getY(i), 0) / 3] as [number, number] : undefined;
    };
    let scale: number | undefined, face: [number, number] | undefined;
    if (c.piece) {
      const { uv, uv1 } = best.geometry.attributes, sizes: number[] = [], [a, b, d] = [0, 1, 2].map(() => new THREE.Vector3()), out = new THREE.Vector3(c.front.x, 0, c.front.z);
      const want = new THREE.Vector3(c.box.x + c.box.w / 2 + out.x * c.box.w / 2, (c.low + c.high) / 2, c.box.z + c.box.d / 2 + out.z * c.box.d / 2);
      let closest = Infinity;
      for (let t = 0; t < (index ? index.count : position.count) / 3; t++) {
        const [i, j, k] = [0, 1, 2].map((n) => index ? index.getX(t * 3 + n) : t * 3 + n);
        [a, b, d].forEach((p, n) => p.fromBufferAttribute(position, [i, j, k][n]).applyMatrix4(best!.matrixWorld));
        const long = a.distanceTo(b), middle = a.clone().add(b).add(d).divideScalar(3), normal = b.clone().sub(a).cross(d.clone().sub(a)), area = normal.length();
        if (uv && long > .1) sizes.push(Math.hypot(uv.getX(i) - uv.getX(j), uv.getY(i) - uv.getY(j)) / long);
        // Not the thinnest slivers: a bevel's light is its neighbour's.
        if (!uv1 || area < .002 || normal.divideScalar(area).dot(out) < .95) continue;
        const far = middle.distanceTo(want);
        if (far < closest) { closest = far; face = [(uv1.getX(i) + uv1.getX(j) + uv1.getX(k)) / 3, (uv1.getY(i) + uv1.getY(j) + uv1.getY(k)) / 3]; }
      }
      scale = sizes.sort((m, n) => m - n)[sizes.length >> 1];
    }
    skins.set(c.id, { id: c.id, scale, face, material: best.material as THREE.Material, uv: pick('uv'), uv1: pick('uv1'), box: new THREE.Box3().setFromObject(top), ...(carton ? { top: carton } : {}) });
  }
  if (!editable) batch(root, nodesByRoom);

  const shapes = new Map<string, THREE.BufferGeometry>();
  for (const [key, list] of pieces) {
    const merged = mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g), false);
    for (const g of list) g.dispose();
    if (merged) shapes.set(key, merged);
  }

  let probes: Probes | undefined;
  let darkNow: readonly string[] = [];
  const phoneLamps = new Set(lamps.map(({ material }) => material).filter((m) => m instanceof THREE.MeshBasicMaterial));
  /** Lamps without a glow in the model (shade()): lit in acts 1-2 only. */
  const lateLamps = new Set(lamps.filter(({ source }) => source.userData.newGlow).map(({ material }) => material));
  function setProbe(material: THREE.MeshStandardMaterial, probe: THREE.Texture) {
    if (kit) kit.setProbe(material, probe);
    else if (material.envMap !== probe) material.envMap = probe;
  }
  /** Door leaves are not baked: their light is a number, colours only. */
  function lightDoors() {
    const dark = darkNow;
    for (const [door, { first, second, plane }] of doorLights) DOOR_ROOMS.get(door)!.forEach((room, i) => {
      const s = i ? 1 : -1;
      doorLight(door, room, dark.includes(room), { x: plane.x * s, z: plane.z * s }, (i ? second : first).value);
    });
    for (const [door, entries] of byDoor) {
      const lit = DOOR_ROOMS.get(door)!.some((room) => !dark.includes(room));
      // With probes the leaf's light comes from its room's probe (on/off); the colour stays its own.
      // Acts 1-2 on a phone: each side's measured light is in the shader (M-040).
      const level = profile === 'phone' && TONE.value ? 1 : probes ? 1 : lit ? DOOR_LEVEL.lit : DOOR_LEVEL.dark;
      doorLevel.set(door, level);
      // Act 3 on a phone (M-033): dark until the torch finds it; it stood there as bright as by day. On the climb's clean floors too,
      // where WET is 0 (M-086).
      const own = doorLights.get(door);
      if (own) own.night.value = SOAKED_NOW.value && !lit ? (door === RED.door ? DOOR_LEVEL.red : DOOR_LEVEL.night) * eyesNight('doors') : 1;
      for (const { material, base } of entries) material.color.copy(base).multiplyScalar(level);
    }
  }
  /** A room's probe now: act 3's lit rooms (the fuse) have their own. */
  const probeOf = (room: RoomId, dark: readonly string[]) => {
    const set = probes?.get(room);
    return dark.includes(room) ? TONE.value ? set?.off : (WET.value || room === 'hall' ? set?.oldOff : undefined) ?? set?.off : TONE.value ? set?.on : set?.old ?? set?.on;
  };
  const relight = () => setDark(darkNow);
  function setDark(dark: readonly string[]) {
    darkNow = dark;
    aimProbes();
    for (const [room, materials] of byRoom) {
      const state = dark.includes(room) ? 'off' : 'on';
      const map = textures.get(`${room}-${state}`);
      const probe = probeOf(room, dark);
      if (probe) {
        for (const material of materials) {
          if (!isStandard(material)) continue;
          const own = glasses.get(material), night = !!own && !TONE.value;
          if (own) own.box.glass!.value = !night ? 0 : state === 'off' ? 1 : 2;
          setProbe(material, night ? probes!.get(room)!.on : probe);
        }
      }
      // Basic and Standard both shade with colour · lightMap · intensity / π, so scale · π restores the bake.
      const intensity = (sources.manifest.rooms[room]?.scale ?? 1) * Math.PI;
      for (const material of materials) {
        const m = material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
        // A lit phone lamp shows its glow colour unlit (no lightmap); only a switch changes its program.
        const target = state === 'on' && m instanceof THREE.MeshBasicMaterial && phoneLamps.has(m) && (!!TONE.value || !lateLamps.has(m)) ? null : map ?? null;
        // Only a lightmap appearing or going changes the shader; swapping on/off maps is a texture binding
        // (needsUpdate on every switch made WebGPU rebuild the room's render objects mid-round).
        if (m.lightMap !== target) {
          if (!m.lightMap !== !target) m.needsUpdate = true;
          m.lightMap = target;
        }
        m.lightMapIntensity = intensity;
      }
    }
    if (probes) {
      for (const { material, rooms: lightRooms } of unbaked) {
        const room = lightRooms.find((r) => !dark.includes(r)) ?? lightRooms[0];
        const probe = probeOf(room, dark);
        if (probe) setProbe(material, probe);
      }
    }
    for (const { material, room, base } of phoneGlossy) {
      if (!material.lightMap) material.color.copy(base).multiplyScalar(TONE.value ? DOOR_LIGHT[room][dark.includes(room) ? 'off' : 'on'] : dark.includes(room) ? DOOR_LEVEL.dark : 1);
      const probe = probeOf(room, dark);
      // Same-size cube targets: a switch is a texture binding, not a new shader.
      if (probe && material.envMap !== probe) {
        if (!material.envMap) material.needsUpdate = true;
        material.envMap = probe;
      }
    }
    lightDoors();
    for (const { room, material, source } of lamps) {
      const on = !dark.includes(room) && (!!TONE.value || !source.userData.newGlow);
      if (isStandard(material)) material.emissiveIntensity = on ? source.emissiveIntensity : 0;
      else if (material instanceof THREE.MeshBasicMaterial) {
        // MeshBasic has no emission: a lit shade shows its glow colour (its lightmap is dropped above), an off one
        // takes the lightmap.
        material.color.copy(on ? glowColour(source) : phoneColour(source));
      }
    }
  }
  setDark([]);

  // The source glTF materials were replaced by the clones above; release them and their unused textures.
  for (const material of sources_.values()) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture && !owned.some((m) => Object.values(m).includes(value))) value.dispose();
    }
    material.dispose();
  }

  /** M-148: what stands in the windows' light: nothing one sees through, no cloth, no leaf that opens, no blind that rolls up. */
  function stands(mesh: THREE.Mesh) {
    if (mesh === sheets || (mesh.material as THREE.Material).transparent) return false;
    for (let it: THREE.Object3D | null = mesh; it && it !== root; it = it.parent) if (/^door__|roller_blind|curtain|__glass/i.test(it.name)) return false;
    return true;
  }
  /** `again`: after a restored GPU context the probe targets are empty: render them once more. */
  function useProbes(renderer: ThreeRenderer, environment?: THREE.Texture, background?: THREE.Color, again = false) {
    if (probes && !again) return;
    // M-148: the windows' pictures, and none of their light, nor a TV's, in the reflections.
    shineNone();
    screensOff();
    takeCast(renderer, root, kit?.depth() ?? depthShader(), stands);
    if (probes) {
      // Drop the old cubes from every material first: the captures must not read them.
      for (const { material } of phoneGlossy) material.envMap = null;
      for (const material of [...[...byRoom.values()].flat(), ...unbaked.map((it) => it.material)]) if (isStandard(material)) material.envMap = null;
      // After a lost context the old cubes are already gone with it: deleting them again only fills the console.
      if (!again) probes.dispose();
      probes = undefined;
    }
    const keep = darkNow;
    // The probes hold the acts 1–2 look (both switch states); a recapture in act 3 must not bake the horror curve
    // into them for later rounds.
    const look = currentLook();
    // The torch on the cameras is not a part of the room either.
    const bounce = BOUNCE.level.value;
    const beams = BEAM.count.value;
    BOUNCE.level.value = BEAM.count.value = 0;
    // Nor the player's: in the horror act (a phone that joins late, a restored context) every cube face would get its own
    // beam and the gloss would reflect a lit room.
    const torch = TORCH.value, after = AFTERGLOW.value;
    TORCH.value = AFTERGLOW.value = 0;
    // Nor is the cameras' night light (M-078): the win scene's dark reflects these too.
    const watching = setCameras(false);
    // Nor a player's darker night (M-113).
    setTaking(true);
    const view = sheets?.visible ?? false, late = VIEW_NIGHT.value > 0, plain = oldLook();
    const stage = (state: ProbeState, all: readonly string[], byNight = false) => {
      const dark = state === 'off' ? all : [];
      setOldLook(plain || state === 'old');
      setLook(dark.length > 0, dark, byNight);
      setDark(dark);
      showView(TONE.value > 0 || byNight, byNight);
    };
    setLook(false, []);
    try {
      if (profile === 'phone') {
        // Phones: the rooms as the phone draws them (MeshBasic + lightmaps), no studio light. Nothing has an envMap
        // yet, so nothing reflects while the probes are taken.
        // Only rooms with something glossy need a probe; each capture draws only what its room can see.
        const ids = [...new Set(phoneGlossy.map(({ room }) => room))];
        const show = (room: RoomId | null) => {
          const seen = room && new Set([room, ...[...DOOR_ROOMS.values()].filter((s) => s.includes(room)).flat()]);
          for (const [id, nodes] of nodesByRoom) for (const node of nodes) node.visible = !seen || seen.has(id);
        };
        // The 'off' captures darken every room (as on the TV), unbaked gloss parts included (setDark).
        const all = [...byRoom.keys(), ...ids];
        // The 'off' pass with the curve dark rooms are drawn with (look.ts).
        const capture = (state: ProbeState, byNight?: boolean) => stage(state, all, byNight);
        probes = renderProbes(renderer as THREE.WebGLRenderer, root, ids, capture, undefined, background,
          PHONE_PROBE_TOOLS, show);
        // Mirrors and light metal stood in with a flat 'reflected room' grey (phoneColour); now they reflect it.
        for (const entry of phoneGlossy) {
          if (mirrorLike(entry.source) && entry.material.combine === THREE.MixOperation) entry.base.copy(entry.source.color);
        }
        setTaking(false);
        setOldLook(plain);
        setLook(look.horror, look.dark, look.night);
        setDark(keep);
        return;
      }
      // Nothing reflects while the probes are taken: the studio's highlights would come back through them.
      for (const materials of byRoom.values()) {
        for (const material of materials) if (isStandard(material)) material.envMapIntensity = 0;
      }
      // Unbaked parts at full strength before the capture: the studio lights them in the lit pass (door leaves in
      // the 'on' probes at their in-game level), nothing in the dark pass.
      for (const { material } of unbaked) { material.envMapIntensity = 1; material.needsUpdate = true; }
      probes = renderProbes(renderer as THREE.WebGLRenderer, root, [...byRoom.keys()],
        // The dark pass as act 3 sees it (M-040: also when the rooms are switched off in acts 1-2).
        (state, byNight) => stage(state, [...byRoom.keys()], byNight), environment, background,
        kit?.tools);
      for (const materials of byRoom.values()) {
        for (const material of materials) {
          // A real room to reflect: every baked surface takes its Fresnel reflection (matte ones only faintly, through
          // their roughness), instead of the old .35-or-nothing of a generic studio environment.
          if (isStandard(material)) { material.envMapIntensity = 1; material.needsUpdate = true; }
        }
      }
      setTaking(false);
      setOldLook(plain);
      setLook(look.horror, look.dark, look.night);
      setDark(keep);
    } finally {
      setTaking(false);
      setCameras(watching);
      setOldLook(plain);
      setLook(look.horror, look.dark, look.night);
      showView(view, late);
      BOUNCE.level.value = bounce;
      BEAM.count.value = beams;
      TORCH.value = torch;
      AFTERGLOW.value = after;
    }
  }

  function surfaces(room: RoomId) {
    const found: Surface[] = [];
    for (const node of nodesByRoom.get(room) ?? []) node.traverse((mesh) => {
      const origin = mesh instanceof THREE.Mesh && !Array.isArray(mesh.material) ? origins.get(mesh.material) : undefined;
      if (origin?.room === room) found.push({ name: origin.source.name, mesh: mesh as THREE.Mesh });
    });
    return found;
  }
  function coat(room: RoomId, skin: Skin, from?: THREE.Material) {
    const source = (from && origins.get(from)?.source.clone()) ?? new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0 });
    if (skin.map !== undefined) source.map = skin.map;
    if (skin.map || skin.roughness !== undefined) {
      source.roughnessMap = source.metalnessMap = null;
      source.roughness = skin.roughness ?? .85;
      source.metalness = skin.metalness ?? 0;
      delete source.userData.pbr_kind;
    }
    if (skin.map) source.normalMap = source.aoMap = null;
    if (skin.map || skin.color !== undefined) source.color.set(skin.color ?? '#ffffff');
    if (skin.tint !== undefined) source.color.multiply(new THREE.Color(skin.tint));
    source.color.multiplyScalar(skin.gain ?? 1);
    source.vertexColors = !!skin.vertexColors;
    if (skin.side !== undefined) source.side = skin.side;
    if (skin.decal) source.transparent = true;
    if (skin.wet?.rough) {
      Object.assign(source, { normalMap: skin.wet.bumps, roughnessMap: skin.wet.rough, roughness: 1 });
      source.normalScale.setScalar(2.6);
    }
    const material = build(source, room);
    if (skin.wet && !skin.wet.rough) {
      const { bumps } = skin.wet, before = material.onBeforeCompile, key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => { before.call(material, shader, renderer); wetPatch(shader, bumps); };
      material.customProgramCacheKey = () => key + '-wet';
    }
    // One pass: three would draw a two-sided picture twice.
    if (skin.decal) Object.assign(material, { forceSinglePass: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    // M-033: a wet thing lies in the pool, not under it.
    else if (skin.wet) Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
    if (skin.glow && isStandard(material)) Object.assign(material, { emissive: new THREE.Color('#ffffff'), emissiveMap: skin.map, emissiveIntensity: skin.glow });
    // The probes were taken before it came (useProbes() sets this for the others).
    if (probes && isStandard(material)) material.envMapIntensity = 1;
    return material;
  }

  function dispose() {
    grain?.dispose();
    fx?.dispose();
    probes?.dispose();
    picture?.dispose();
    night?.dispose();
    root.traverse((node) => { if (node instanceof THREE.Mesh) node.geometry.dispose(); });
    for (const material of owned) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
    for (const texture of textures.values()) texture.dispose();
    for (const shape of shapes.values()) shape.dispose();
  }
  // M-040: the view, on the outer face of every window frame.
  const frames = new Map<string, THREE.Box3>();
  root.traverse((node) => {
    const window = /^(shell__[a-z0-9]+__window\d+)_(?:frame|glass)$/i.exec(node.name)?.[1];
    if (!window) return;
    if (!frames.has(window)) frames.set(window, new THREE.Box3());
    frames.get(window)!.expandByObject(node);
  });
  let sheets: THREE.Mesh | undefined;
  if (picture && frames.size) {
    const material = kit ? kit.view(picture, night ?? picture) : viewMaterial(picture, night);
    owned.push(material);
    const flat = new THREE.Box3().setFromObject(root);
    sheets = viewSheets([...frames.values()], (flat.min.x + flat.max.x) / 2, material);
    sheets.visible = false;
    root.add(sheets);
  }
  function showView(on: boolean, dark = false) {
    if (dark && !night) on = false;
    VIEW_NIGHT.value = dark ? 1 : 0;
    if (sheets) sheets.visible = on;
    return !!sheets && (!dark || !!night);
  }
  return { fx, root, leaves, shapes, byRoom: nodesByRoom, thermostat, chairs, jumpers, bookcase, fridge, dresser, mirrors, lightmaps: [...textures.values()], setDark, showView, views: [picture, night].filter((t) => !!t), useProbes, paintDoor,
    dispose, movables: editable ? movables : [], openParts, skins, surfaces, coat, relight };
}
