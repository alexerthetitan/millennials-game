// M-149: what makes the flat's surfaces look real when one stands in front of them. For every page: what kind of surface a material
// is, the two small pictures made here (nothing to download), the switches, and the phones' GLSL. The TV and a laptop with WebGPU do
// the same as nodes (shared/gpu/surface.ts). Only the look of what is there: no colour of its own, no new thing in the flat.
//   grain   weave, plaster and fibres up close, and the relief they get from the room's lamp or one's own torch (not on the TV)
//   large   big soft patches, so that a large wall or floor does not look like one tile repeated
//   wear    dirt along the skirting, hand marks beside the doors, floors dulled where people walk
//   shine   no reflections in dark corners, no glitter from small bumps far away   (TV and laptop)
//   coat    varnish and glaze: a clear layer over parquet, doors and tiles          (laptop; on the TV the parquet)
// ?surfaces=strong: version B, see STRONG. Each is a number (0 or 1): ?surfaces=none, or a list of what is on. ?surfaces=off leaves the code out of the shaders too.
import * as THREE from 'three';
import { DOOR_ROOMS, doors, furniture, heaters, rooms, walls, type Rect } from './apartment.ts';
import { DETAIL } from './look.ts';

export const SURFACE = { grain: { value: 1 }, large: { value: 1 }, wear: { value: 1 }, shine: { value: 1 }, coat: { value: 1 } };
export function surfaces(list: string | null) {
  if (list === null) return;
  const on = new Set(list.split(','));
  for (const key of Object.keys(SURFACE) as (keyof typeof SURFACE)[]) SURFACE[key].value = on.has('all') || on.has('strong') || on.has(key) ? 1 : 0;
}
const wanted = new URLSearchParams(globalThis.location?.search ?? '').get('surfaces');
surfaces(wanted);
export const SURFACES_OFF = wanted === 'off';
/** Version B (?surfaces=strong), for Xer to compare: grime one sees from 2 m, soot over the radiators, dark corners, trodden floors,
 *  deeper relief. Decided at load: version A's shaders do not carry it. One of the two goes when Xer has chosen. */
export const STRONG = wanted === 'strong';
if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) (globalThis as { __surfaces?: typeof surfaces }).__surfaces = surfaces;

export type Kind = 'plaster' | 'cloth' | 'wood' | 'planks' | 'tile' | 'leather' | 'plain';
/** `grain`: how much darker and lighter; `relief`: how steep; `tile`: metres one picture covers; `coat`: the clear layer's share. */
export interface Skin { kind: Kind; grain: number; relief: number; tile: number; coat: number; wear: number; large: number }
const SKINS: Record<Kind, Omit<Skin, 'kind'>> = {
  plaster: { grain: .11, relief: .45, tile: .6, coat: 0, wear: 1, large: 1 },
  cloth: { grain: .3, relief: .6, tile: .22, coat: 0, wear: .35, large: .6 },
  // Furniture has its own fibres in its picture: those, finer (their direction is right by themselves).
  wood: { grain: .3, relief: 0, tile: 1, coat: .5, wear: .5, large: .5 },
  planks: { grain: .12, relief: .1, tile: .5, coat: .6, wear: 1, large: 1 },
  tile: { grain: .05, relief: .04, tile: .5, coat: .5, wear: .8, large: .7 },
  leather: { grain: .12, relief: .3, tile: .18, coat: 0, wear: .4, large: .5 },
  plain: { grain: .05, relief: .05, tile: .3, coat: 0, wear: .5, large: .4 },
};
/** Pictures, screens, glass, metal, lamps and plants stay as they are. */
const LEFT_OUT = /print|paint(ing|ed_flower)|portrait|label|clearwater|vinea|intertwine|scroll|magnets|lcd|screen|spines|_books$|mirror|glass|bulb|water|leaf|leaves|plant|flower|stem|twig|alarm|display|letters|ship|wine|cleaner|bleach|duck|floral|blind/i;
const CLOTH = /cotton|fleece|jersey|denim|wool|pique|poplin|linen|teddy|velvet|velour|hessian|fabric_diff|cloth|curtain|rug|towel/i;
const WOOD = /veneer|oak|beech|maple|teak|cherry|wood|melamine/i;
export function skinOf(m: THREE.MeshStandardMaterial): Skin | undefined {
  const name = m.name, map = m.map?.name ?? '', kind = m.userData?.pbr_kind as string | undefined;
  if (m.transparent || m.alphaTest > 0 || m.metalness >= .5 || LEFT_OUT.test(name) || m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b > .05 || !!m.emissiveMap)) return undefined;
  const of: Kind = /^paint_/.test(name) || /plaster|stone_beige/.test(name + map) ? 'plaster'
    : /^floor_.*(wood|parquet|planks)/.test(name) ? 'planks'
    : kind === 'ceramic' || /^tiles_|^floor_|granite/.test(name) ? 'tile'
    : /leather/.test(name + map) ? 'leather'
    : kind === 'fabric' || CLOTH.test(map) || CLOTH.test(name) ? 'cloth'
    : !kind && WOOD.test(name + map) ? 'wood' : 'plain';
  // A smooth screen or case has no bumps and no patches.
  const sleek = of === 'plain' && /plastic|lacquer|gloss/.test(name + map);
  const skin = { kind: of, ...SKINS[of], ...sleek && { grain: 0, relief: 0, large: 0 } };
  return STRONG ? { ...skin, grain: skin.grain * 1.5, relief: skin.relief * 2, wear: Math.min(1, skin.wear * 1.4) } : skin;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const rand = (x: number, y: number, seed: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
/** Noise 0 to 1 that repeats after `cells` in x and `rows` in y. */
function noise(u: number, v: number, cells: number, rows: number, seed: number) {
  const x = u * cells, y = v * rows, i = Math.floor(x), j = Math.floor(y), fx = smooth(x - i), fy = smooth(y - j);
  const at = (a: number, b: number) => rand(a % cells, b % rows, seed);
  return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
}
/** Red and green: how steep, blue: how high, alpha: large soft patches (the same in all). */
function picture(size: number, height: (u: number, v: number) => number, steep: number) {
  const h = new Float32Array(size * size), data = new Uint8Array(size * size * 4), byte = (n: number) => Math.max(0, Math.min(255, Math.round(255 * n)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  let low = Infinity, high = -Infinity, sum = 0;
  for (const n of h) { low = Math.min(low, n); high = Math.max(high, n); sum += n; }
  const mean = sum / h.length, span = Math.max(high - mean, mean - low) * 2;
  const at = (x: number, y: number) => h[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    data.set([byte(.5 + (at(x + 1, y) - at(x - 1, y)) / span * steep), byte(.5 + (at(x, y + 1) - at(x, y - 1)) / span * steep), byte(.5 + (at(x, y) - mean) / span),
      byte(noise(u, v, 4, 4, 3) * .5 + noise(u, v, 9, 9, 5) * .3 + noise(u, v, 23, 23, 7) * .2)], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
type Sheet = 'plaster' | 'cloth' | 'planks';
const sheets = new Map<string, THREE.DataTexture>();
const HEIGHTS: Record<Sheet, [(u: number, v: number) => number, number]> = {
  // A roller's soft bumps with fine sand in them.
  plaster: [(u, v) => noise(u, v, 24, 24, 11) * .25 + noise(u, v, 61, 61, 12) * .4 + noise(u, v, 128, 128, 13) * .35, 1.2],
  // Threads over and under, each a little different.
  cloth: [(u, v) => { const n = 64, x = u * n, y = v * n, over = (Math.floor(x) + Math.floor(y)) % 2 === 0;
    const round = Math.sin(Math.PI * (over ? y - Math.floor(y) : x - Math.floor(x))), along = Math.sin(Math.PI * (over ? x - Math.floor(x) : y - Math.floor(y)));
    return round * (.6 + .4 * along) * (.75 + .5 * rand(over ? 0 : Math.floor(x), over ? Math.floor(y) : 0, 21)) + noise(u, v, 128, 128, 22) * .25; }, .8],
  // Fibres along x.
  planks: [(u, v) => noise(u, v, 6, 90, 31) * .5 + noise(u, v, 14, 200, 32) * .35 + noise(u, v, 40, 256, 33) * .15, .8],
};
/** The kind's picture; `size` 256 on phones, 512 on the TV and a laptop. */
export function sheetOf(kind: Kind, size: number) {
  const name: Sheet = kind === 'cloth' ? 'cloth' : kind === 'planks' ? 'planks' : 'plaster', key = name + size;
  if (!sheets.has(key)) { const map = picture(size, ...HEIGHTS[name]); map.name = 'surface ' + name; sheets.set(key, map); }
  return sheets.get(key)!;
}

/** The flat from above, 5 cm a dot. Red: near a wall or the foot of a piece of furniture (dust stays there). Green: where people walk. Blue: beside a door or a light switch.
 *  Alpha: at a radiator. Where the wall itself is (nobody walks there) green is how near the room's corner is: only version B reads these two. */
export const WORN = { size: 256, metres: 12.8 };
let worn: THREE.DataTexture | undefined;
export function wornMap() {
  if (worn) return worn;
  const { size, metres } = WORN, data = new Uint8Array(size * size * 4), far = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.z - z, 0, z - r.z - r.d));
  const solid: Rect[] = [...walls, ...furniture.filter((f) => f.solid && !f.hidden).map((f) => f.box)];
  const middle = (r: Rect) => ({ x: r.x + r.w / 2, z: r.z + r.d / 2 }), centre = (id: string) => middle(rooms.find((r) => r.id === id)!.areas.reduce((a: Rect, b: Rect) => b.w * b.d > a.w * a.d ? b : a));
  const inside = doors.filter((d) => DOOR_ROOMS.get(d.id)![0] !== DOOR_ROOMS.get(d.id)![1]);
  const ways = inside.flatMap((d) => DOOR_ROOMS.get(d.id)!.map((room) => { const a = middle(d.box), b = centre(room); return room === 'hall' ? { a, b: { x: b.x, z: a.z } } : { a, b }; }));
  const hall = rooms.find((r) => r.id === 'hall')!.areas[1], spine = hall.x + hall.w / 2;
  ways.push({ a: { x: spine, z: hall.z }, b: { x: spine, z: hall.z + hall.d } });
  const way = (x: number, z: number) => Math.min(...ways.map(({ a, b }) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / Math.max(1e-6, dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); }));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5) / size * metres, z = (j + .5) / size * metres;
    let wall = Infinity, door = Infinity;
    for (const r of solid) wall = Math.min(wall, far(r, x, z));
    for (const d of doors) door = Math.min(door, far(d.box, x, z));
    let hot = Infinity, corner = Infinity;
    for (const { box } of heaters) hot = Math.min(hot, far(box, x, z));
    for (const { areas, switch: at } of rooms) {
      if (STRONG && at) door = Math.min(door, 1.3 * Math.hypot(x - at.x, z - at.z));
      for (const a of areas) for (const cx of [a.x, a.x + a.w]) for (const cz of [a.z, a.z + a.d]) corner = Math.min(corner, Math.hypot(x - cx, z - cz));
    }
    const walks = Math.exp(-((way(x, z) / .38) ** 2));
    data.set([255 * Math.exp(-wall / .11), 255 * (STRONG && wall < .08 ? Math.exp(-corner / .32) : walks), 255 * Math.exp(-((door / .24) ** 2)), STRONG ? 255 * Math.exp(-((hot / .14) ** 2)) : 255], (j * size + i) * 4);
  }
  worn = new THREE.DataTexture(data, size, size);
  worn.name = 'surface worn';
  worn.magFilter = worn.minFilter = THREE.LinearFilter;
  worn.needsUpdate = true;
  return worn;
}
/** Where a room's light comes from, for the relief: under the middle of its ceiling, low enough not to graze it. */
const lamps = new Map<string, THREE.Vector3>();
export function lampOf(box: { min: THREE.Vector3; max: THREE.Vector3 }) {
  const at = box.min.clone().add(box.max).multiplyScalar(.5).setY(box.max.y - 1), key = at.toArray().join();
  if (!lamps.has(key)) lamps.set(key, at);
  return lamps.get(key)!;
}
/** How strong, on every page. Heights in metres. */
export const WEAR = STRONG ? { large: .3, dirt: .95, foot: .95, hands: .85, hand: 1.08, reach: .34, walked: -.22, low: .2, soot: .95, corner: .9, bend: .4, least: .5, most: 1.6 }
  : { large: .24, dirt: .55, foot: .5, hands: .34, hand: 1.08, reach: .3, walked: .2, low: .16, soot: 0, corner: 0, bend: .7, least: .7, most: 1.3 };

/** Phones: grain, large patches and wear in the flat's own picture, and the relief from the room's lamp and the torch. Comes after
 *  torchPatch (model.ts), whose plain grain it replaces; all of it is the first thing a slow phone loses (DETAIL). */
export function surfacePatch(shader: THREE.WebGLProgramParametersWithUniforms, source: THREE.MeshStandardMaterial, lamp: THREE.Vector3) {
  const skin = SURFACES_OFF ? undefined : skinOf(source);
  if (!skin) return;
  const put = (at: string, by: string) => {
    if (!shader.fragmentShader.includes(at)) throw new Error('surfaces: torchPatch has changed: ' + at);
    shader.fragmentShader = shader.fragmentShader.replace(at, by);
  };
  // The old grain comes back when this one is switched off. Cloth keeps it (a rug's tufts): threads alone are too fine for a phone.
  const plain = shader.uniforms.weave.value as number, tufts = skin.kind === 'cloth';
  shader.uniforms.weave = { get value() { return SURFACE.grain.value && !tufts ? 0 : plain; } };
  // Wood keeps to its own picture: on a phone it is too coarse for finer fibres, the patches and wear are enough.
  const { kind, tile } = skin, own = kind === 'wood' ? .04 : kind === 'cloth' ? .08 : skin.grain, steep = skin.relief * (kind === 'cloth' ? .3 : .5);
  Object.assign(shader.uniforms, { surfaceMap: { value: sheetOf(kind, 256) }, wornMap: { value: wornMap() }, surfaceLamp: { value: lamp }, surfaceSkin: { value: new THREE.Vector4(own, steep, .5 / tile, skin.wear) },
    surfaceLargeOf: { value: skin.large * WEAR.large }, surfaceDetail: DETAIL, surfaceGrain: SURFACE.grain, surfaceLarge: SURFACE.large, surfaceWear: SURFACE.wear });
  put('uniform sampler2D grainMap;', `uniform sampler2D grainMap;
uniform sampler2D surfaceMap, wornMap;
uniform vec3 surfaceLamp;
uniform vec4 surfaceSkin;
uniform float surfaceLargeOf, surfaceDetail, surfaceGrain, surfaceLarge, surfaceWear;
float surfaceTorch = 1.0;`);
  put('#include <map_fragment>', `#include <map_fragment>
	if ( surfaceDetail > 0.0 ) {
		vec3 surfaceAt = vGrain * 0.5, surfaceHome = vec3( surfaceAt.x > 29.0 ? surfaceAt.x - 30.0 : surfaceAt.x, surfaceAt.yz ), surfaceN = normalize( cross( dFdx( vGrain ), dFdy( vGrain ) ) ), surfaceA = abs( surfaceN );
		bool surfaceFlat = surfaceA.y > max( surfaceA.x, surfaceA.z ), surfaceSide = surfaceA.x > surfaceA.z;
		vec2 surfaceUv = surfaceFlat ? vGrain.xz : surfaceSide ? vGrain.zy : vGrain.xy;
		vec3 surfaceTexel = texture2D( surfaceMap, surfaceUv * surfaceSkin.z ).rgb - 0.5;
		float surfacePatch = texture2D( surfaceMap, surfaceUv * 0.13 + 0.37 ).a - 0.5;
		float surfaceNear = surfaceGrain * ( 1.0 - smoothstep( 1.2, 4.5, - vTorch.z ) );
		vec2 surfaceSteep = surfaceTexel.rg * 2.0 * surfaceSkin.y * surfaceNear;
		vec3 surfaceBent = normalize( surfaceN - ( surfaceFlat ? vec3( surfaceSteep.x, 0.0, surfaceSteep.y ) : surfaceSide ? vec3( 0.0, surfaceSteep.y, surfaceSteep.x ) : vec3( surfaceSteep, 0.0 ) ) );
		vec3 surfaceTo = normalize( surfaceLamp - surfaceHome ), surfaceEye = normalize( cameraPosition - surfaceAt );
		// Exactly 1 where nothing is bent, also on what faces away from the lamp.
		float surfaceLit = clamp( ( max( dot( surfaceBent, surfaceTo ), 0.0 ) + ${WEAR.bend} ) / ( max( dot( surfaceN, surfaceTo ), 0.0 ) + ${WEAR.bend} ), ${WEAR.least}, ${WEAR.most} );
		surfaceTorch = clamp( ( max( dot( surfaceBent, surfaceEye ), 0.0 ) + ${(WEAR.bend - .1).toFixed(1)} ) / ( max( dot( surfaceN, surfaceEye ), 0.0 ) + ${(WEAR.bend - .1).toFixed(1)} ), ${WEAR.least}, ${WEAR.most} ) / surfaceLit;
		vec2 surfaceFrom = surfaceHome.xz / ${WORN.metres.toFixed(1)};
		vec4 surfaceWorn = texture2D( wornMap, surfaceFrom );
		float surfaceHand = ( surfaceAt.y - ${WEAR.hand} ) / ${WEAR.reach.toFixed(2)};
		float surfaceFloor = surfaceFlat && surfaceAt.y < 0.06 ? 1.0 : 0.0, surfaceNoise = clamp( surfacePatch * 2.2 + ${STRONG ? 0.75 : 0.6}${STRONG ? ' + ( texture2D( surfaceMap, surfaceUv * 0.71 ).a - 0.5 ) * 2.6' : ''}, 0.0, 1.0 );
		float surfaceDirt = surfaceFloor * surfaceWorn.r * ${WEAR.dirt} + ( 1.0 - surfaceFloor ) * ( surfaceAt.y < 2.0 ? 1.0 : 0.0 ) * ( ${WEAR.foot} * exp( - max( surfaceAt.y, 0.0 ) / ${WEAR.low.toFixed(2)} )
			+ ${WEAR.hands.toFixed(2)} * surfaceWorn.b * exp( - surfaceHand * surfaceHand )${STRONG ? `
			+ ${WEAR.soot} * surfaceWorn.a * smoothstep( 0.6, 0.95, surfaceAt.y ) * exp( - max( surfaceAt.y - 0.95, 0.0 ) / 0.45 ) ) + ( 1.0 - surfaceFloor ) * ${WEAR.corner} * surfaceWorn.g * step( 0.3, surfaceWorn.r` : ''} );
		diffuseColor.rgb *= ( 1.0 + surfaceTexel.b * 2.0 * surfaceSkin.x * surfaceNear ) * ( 1.0 + surfacePatch * 2.0 * surfaceLargeOf * surfaceLarge ) * surfaceLit
			* mix( vec3( 1.0 ), vec3( 0.42, 0.36, 0.29 ), surfaceDirt * surfaceNoise * surfaceSkin.w * surfaceWear )
			* ( 1.0 + surfaceFloor * surfaceWorn.g * surfaceNoise * ${WEAR.walked.toFixed(2)} * surfaceSkin.w * surfaceWear );
	}`);
  put('outgoingLight += diffuseColor.rgb * ( torch *', 'outgoingLight += diffuseColor.rgb * surfaceTorch * ( torch *');
}
/** Goes into the material's program key: with or without the patch (the numbers are uniforms). */
export const surfaceKey = (source: THREE.MeshStandardMaterial) => !SURFACES_OFF && skinOf(source) ? '-surface' : '';
