// M-025: the look of each room, as uniforms only (the 16 °C flip changes numbers, never a shader).
//
// Step 1, "ambient down": the bake holds all the light of a room, bounce light included, and that bounce is what made
// it flat (every corner lit almost as much as the middle). Without a re-bake (step 2 waits for Xer's layout), every
// baked surface's lightmap goes through a curve: irradiance = lightmap ^ curve · gain · tint. A curve above 1 takes
// the low, bounce-only values down much more than the lit ones (a corner at 0.3 drops to ~0.15, a lit wall at 0.8
// stays ~0.8 after the gain): the contrast the bake should have had. Phones (MeshBasic), the TV's WebGL 2 path and
// its WebGPU node materials all apply the same numbers. What has no bake (the actors) gets less flat fill light too:
// AMBIENT below.
import * as THREE from 'three';
import { rooms, type RoomId } from './apartment.ts';
import { CAST_GLSL, castUniforms, roomCast, type RoomCast } from './cast.ts';
import { roomScreen, SCREEN_GLSL, screenUniforms, type RoomScreen } from './screens.ts';
import { LIGHT } from './lighting.ts';

// M-040: M-025's curve made the rooms two to four times darker than the bake (Cycles pictures of the same views:
// tools/blender/reference.py). In acts 1-2 the bake is now shown as it is, through the reference's own tone mapping
// (AgX, +1 stop; tone.ts), with no haze and no tint: the contrast is the bake's. Act 3 keeps everything M-024/M-025
// gave it, tone mapping included. `?look=old` shows the old picture in every act.
let old = typeof location !== 'undefined' && /[?&]look=old\b/.test(location.search);
/** 1: the new picture (acts 1-2), 0: the old one. A uniform in every baked material and in the tone mapping, so the
 *  flip changes a number and compiles nothing. */
export const TONE = { value: 0 };
/** M-033: 1 in act 3 (0 with ?look=old): the torch shines back from tiles, lacquer and blood, players' torches show on the
 *  cameras, blood on Sebi. A number too: nothing compiles at the flip. */
export const WET = { value: 0 };
/** The same for the possessed Sebi, who is as bloody on the climb's clean floors as at home. */
export const SOAKED_NOW = { value: 0 };
/** M-159: how much of that on his skin and eyes: 0 in the ending, where only his clothes still have the blood. */
export const SOAKED_SKIN = { value: 1 };
/** M-040 B4, phones in acts 1-2: 1 with the fine grain of walls and cloth, and with the reflections on tiles and lacquer;
 *  0 on a phone that cannot keep up (client/lighter.ts). Uniforms: nothing compiles when they change. */
export const DETAIL = { value: 1 }, GLOSS = { value: 1 };
/** AgX at +1 stop, as the reference pictures. */
export const EXPOSURE = 2;

/** M-146: 1: the torch is a real one's light (its hot spot, a ring, a weak spill, and it comes a moment after the eye), and dust hangs in it
 *  (shared/dust.ts), and the windows' light stands in the air (shared/shafts.ts). 0: as before. A number: nothing compiles when it changes. */
export const AIR = { value: typeof location !== 'undefined' && /[?&]air=0\b/.test(location.search) ? 0 : 1 };
/** Where the torch points, off the middle of the picture: across and up, metres for each metre ahead. */
export const TORCH_AIM = { value: new THREE.Vector2() };
/** Radii for each metre ahead, and how much of the light: `hot` the spot, `body` the round field, `ring` its rim, `spill` round it. */
export const TORCH_FORM = { hot: [.3, .8], body: [.36, .68, .5], ring: [.55, .06, .05], spill: [.55, 1.15, .12] } as const;
const n3 = (n: number) => n.toFixed(3);
/** GLSL: that form as a function of its own name (three's chunk of lights has one too): `r` radii off the middle for each metre ahead. */
export const torchSpread = (name: string) => `float ${name}( const in float r ) {
	float hot = r / ${n3(TORCH_FORM.hot[0])}, ring = ( r - ${n3(TORCH_FORM.ring[0])} ) / ${n3(TORCH_FORM.ring[1])};
	return ${n3(TORCH_FORM.hot[1])} * exp( - hot * hot ) + ${n3(TORCH_FORM.body[2])} * ( 1.0 - smoothstep( ${n3(TORCH_FORM.body[0])}, ${n3(TORCH_FORM.body[1])}, r ) )
		+ ${n3(TORCH_FORM.ring[2])} * exp( - ring * ring ) + ${n3(TORCH_FORM.spill[2])} * ( 1.0 - smoothstep( ${n3(TORCH_FORM.spill[0])}, ${n3(TORCH_FORM.spill[1])}, r ) );
}
`;
/** M-148: a spot light as wide as this (the half-angle where the spill ends) is a torch and gets its form: nothing else is told by it, so
 *  no material needs a number more. The TV's one lamp is a torch in act 3 (keylight.ts). */
export const TORCH_ANGLE = Math.atan(TORCH_FORM.spill[1]);
const chunk = THREE.ShaderChunk as unknown as Record<string, string>, cone = 'return smoothstep( coneCosine, penumbraCosine, angleCosine );', head = 'float getSpotAttenuation(';
if (!chunk.lights_pars_begin.includes(cone) || !chunk.lights_pars_begin.includes(head)) throw new Error('look: three changed getSpotAttenuation');
if (!chunk.lights_pars_begin.includes('spotSpread')) chunk.lights_pars_begin = chunk.lights_pars_begin.replace(head, torchSpread('spotSpread') + head)
  .replace(cone, `if ( abs( coneCosine - ${Math.cos(TORCH_ANGLE).toFixed(6)} ) < 2e-5 ) return angleCosine > 0.0 ? spotSpread( sqrt( max( 1.0 - angleCosine * angleCosine, 0.0 ) ) / max( angleCosine, 1e-3 ) ) : 0.0;\n\t${cone}`);
/** GLSL: how much of the torch goes towards `at` (view space); before M-146 a plain cone. */
export const TORCH_CONE = torchSpread('torchSpread') + `uniform float air;
uniform vec2 torchAim;
float torchCone( const in vec3 at ) {
	float plain = smoothstep( 0.78, 0.96, - at.z / max( length( at ), 1e-4 ) );
	vec2 off = at.xy / max( - at.z, 1e-3 ) - torchAim;
	float r = length( off ) * step( 1e-3, - at.z ) + 9.0 * step( - at.z, 1e-3 );
	float form = torchSpread( r );
	// The lens is not clean: a faint, uneven field.
	form *= 1.0 + 0.07 * sin( off.x * 23.0 + 1.3 * sin( off.y * 17.0 ) ) * sin( off.y * 19.0 + 0.7 );
	return mix( plain, form, air );
}
`;
export const torchUniforms = () => ({ air: AIR, torchAim: TORCH_AIM });

export interface RoomLook {
  /** Exponent on the lightmap texel (1 = as baked). */
  curve: number;
  /** Multiplier after the curve, to keep lit surfaces as bright as before. */
  gain: number;
  /** Colour of the room's light (palette, step 5); white = as baked. */
  tint: string;
}

const base: RoomLook = { curve: 1.7, gain: 1.18, tint: '#ffffff' };
/** Acts 1–2. Small rooms with white tiles take less (they were not the flat ones). */
// Step 5 palette: each room leans one way, a little (warm living room and hall, amber for Sebi, clean daylight in the
// kitchen, cool tiles in the baths, a green note for Andrei's plants, the blue of a screen in the gaming room).
export const LOOK: Record<RoomId, RoomLook> = {
  living: { ...base, tint: '#fff3e4' },
  kitchen: { ...base, tint: '#fdfcf6' },
  bath: { ...base, curve: 1.45, gain: 1.12, tint: '#f2f7ff' },
  bath2: { ...base, curve: 1.45, gain: 1.1, tint: '#f2f7ff' },
  sebi: { ...base, gain: 1.2, tint: '#ffeedb' },
  andrei: { ...base, tint: '#f5fbee' },
  gaming: { ...base, tint: '#eef2ff' },
  hall: { ...base, curve: 1.5, gain: 1.12, tint: '#fff0dc' },
};

/** M-040, acts 1-2 and rooms whose switch is off: the bake itself. */
const AS_BAKED: RoomLook = { curve: 1, gain: 1, tint: '#ffffff' };
/** M-040, phones: the light a door leaf stands in (they are not baked), measured on the reference pictures. */
export const DOOR_LIGHT: Record<RoomId, { on: number; off: number }> = {
  living: { on: .24, off: .03 }, kitchen: { on: .26, off: .03 }, bath: { on: .2, off: .008 }, bath2: { on: .3, off: .016 },
  sebi: { on: .14, off: .03 }, andrei: { on: .18, off: .025 }, gaming: { on: .16, off: .025 }, hall: { on: .16, off: .02 },
};

/** Step 5, fog per room: a low haze in acts 1–2 (distance only: the far corner of a room sinks a little), thick and
 *  black in the horror act. Linear fog, metres from the eye. Phones' act 3 stays M-024's (the torch beam ends in the
 *  dark); the TV's is gentler (its night grade brightens the picture 1.9x). A ghost watching has none. */
export const FOG = {
  phone: { day: [2.5, 26], horror: [1.2, 8.5] },
  // TV day: the feeds look across whole rooms (5–6 m to the far corner): about a fifth of the haze there.
  tv: { day: [2, 18], horror: [2.4, 14] },
  none: [60, 90],
} as const;
/** The fog in acts 1-2: none in the new picture (the air of a flat is clear). */
export const dayFog = (page: 'phone' | 'tv') => TONE.value ? FOG.none : FOG[page].day;
/** The haze each room's distance sinks into in acts 1–2 (its own dim tone). */
export const HAZE: Record<RoomId, string> = {
  living: '#4b4036', kitchen: '#45463f', bath: '#4b5257', bath2: '#4b5257', sebi: '#4b3e34', andrei: '#3e4438',
  gaming: '#3b4050', hall: '#463b31',
};
/** Act 3 and switched-off rooms: the "off" lightmaps are already dark; the curve would only crush them to black. */
export const HORROR_LOOK: RoomLook = { curve: 1.1, gain: 1, tint: '#ffffff' };

/** M-078, act 3 on the TV's cameras: the people on the sofa must see the doors, the furniture and who walks there, on a shared
 *  laptop screen too. A curve under 1 lifts the darkest corners most and the windows least (NIGHT_CAP holds those). */
export const CAMERA_LOOK: RoomLook = { curve: .75, gain: .9, tint: '#e2eaff' };

/** M-115a, act 3 on the TV's cameras, a room whose lamps are on (the ending's first degrees, the fuse). The lamps' bake is made for
 *  acts 1-2, and the page's night grade brightens the picture 1.9 times: the walls went white. `cap` as NIGHT_CAP; `people`: the
 *  studio on people and things, which have no bake; `doors`: of the light measured on each side of a leaf, which stood there black. */
export const CAMERA_LIT = { curve: .75, gain: 1, tint: '#fff4e6', cap: 6, people: .12, doors: .3 };

/** M-113, act 3 on a player's page (phone or laptop, not a ghost's): how much is left of the light that is there without the
 *  torch, so that the torch decides what one sees. `room`: the dark rooms' bake, `doors`: their leaves, `stairs`: the landing's
 *  lamp, `props`: the glow of what lies about, `people`: the fill on people and things, `metal`: the
 *  phones' flat grey of taps, sinks and frames, which have no bake. `torch`: times the torch itself.
 *  Xer picked these (B) from three steps, 2026-12-25; the others are in the card. */
export const EYES_NIGHT = { room: .25, doors: .5, stairs: .13, props: .5, people: .7, metal: .05, torch: 1.05 };

/** Fill light for what is not baked (actors, door leaves): phones' hemisphere + sun, the TV's studio environment.
 *  Before M-025: hemisphere 1.95, sun 1.65, environment 1. */
export const AMBIENT = { sky: .8, sun: 1.25, environment: .7, horrorEnvironment: .1 } as const;
/** M-062: the studio in act 3 on a laptop player's page, which has the phones' sun and sky for people and things: next to none,
 *  so nobody sees further there than on a phone. */
export const NIGHT_STUDIO = .01;

/** M-040: the same for the new picture, matched to the people in the reference pictures (they stand in the living
 *  room's light). `key`: how much of the key light's strength (keylight.ts) the people get. */
const AMBIENT_NEW = { sky: .55, sun: .5, environment: .32, key: .5 };
/** The fill now (acts 1-2 or 3, old look or new). */
export const fill = () => TONE.value ? AMBIENT_NEW : { ...AMBIENT, key: 1 };

/** One uniform pair per room, shared by every baked material of that room (and a neutral pair for the rest). */
export interface RoomLight { id: string; cast: RoomCast; screen: RoomScreen; curve: { value: number }; tint: { value: THREE.Color }; cap: { value: number } }
/** M-033, act 3's dark rooms: the bake without lamps is a winter afternoon, and its window frames and sills stayed white
 *  at night. Light x becomes x / (1 + x · cap): the dark stays as it is, nothing goes over 1 / cap. */
const NIGHT_CAP = 12;
/** M-033, the cameras in act 3: what the torch in the room lights up lights the room a little: from where, and how much. */
export const BOUNCE = { at: { value: new THREE.Vector3() }, level: { value: 0 } };
/** M-143: how bright the hall's mirror shows the room on the cameras in act 3: `dark`, times BOUNCE's level; `lit`: with its lamps on. */
export const GLASS_NIGHT = { dark: 4, lit: 6 };
/** M-110: the torches in the hands of the others, from 16 °C on, on a player's page: the first `count` of them. Of each: from
 *  where (`at`, w: how bright), along what (`to`, a unit; w: as far as the wall or shut door ahead), and the part of the flat
 *  it stays in (`area`: x and z, from and to), but for `side` metres round its axis: through a door. */
export const BEAMS = 3;
const fours = () => Array.from({ length: BEAMS }, () => new THREE.Vector4());
export const BEAM = { at: { value: fours() }, to: { value: fours() }, area: { value: fours() }, side: { value: Array.from({ length: BEAMS }, () => 0) }, count: { value: 0 } };
export const beamUniforms = () => ({ beamAt: BEAM.at, beamTo: BEAM.to, beamArea: BEAM.area, beamSide: BEAM.side, beamCount: BEAM.count, beamForm: LIGHT.torch });
/** `facing`: 1 where the surface's normal `n` is known, 0 where it is not. */
export const BEAM_GLSL = torchSpread('beamSpread') + `uniform float beamForm;
uniform vec4 beamAt[ ${BEAMS} ];
uniform vec4 beamTo[ ${BEAMS} ];
uniform vec4 beamArea[ ${BEAMS} ];
uniform float beamSide[ ${BEAMS} ];
uniform int beamCount;
vec3 beamed( const in vec3 at, const in vec3 n, const in float facing ) {
	float sum = 0.0;
	for ( int i = 0; i < ${BEAMS}; i ++ ) {
		if ( i >= beamCount ) break;
		vec3 way = beamTo[ i ].xyz, to = at - beamAt[ i ].xyz;
		float d = length( to ), along = dot( to, way ), reach = beamTo[ i ].w, side = beamSide[ i ];
		vec4 inside = step( vec4( beamArea[ i ].xy, at.xz ), vec4( at.xz, beamArea[ i ].zw ) );
		float keep = max( inside.x * inside.y * inside.z * inside.w, ( 1.0 - smoothstep( side * 0.6, side + 1e-3, sqrt( max( d * d - along * along, 0.0 ) ) ) ) * step( 1e-3, side ) );
		sum += beamAt[ i ].w * keep * mix( smoothstep( 0.82, 0.95, along / max( d, 1e-3 ) ), step( 1e-3, along ) * beamSpread( sqrt( max( d * d - along * along, 0.0 ) ) / max( along, 1e-3 ) ), beamForm ) * ( 1.0 - smoothstep( reach + 0.2, reach + 0.6, along ) ) / ( 1.0 + 0.12 * d * d )
			* mix( 1.0, max( 0.0, - dot( n, way ) * 0.7 + 0.3 ), facing );
	}
	return vec3( 1.0, 0.95, 0.84 ) * sum;
}
`;
/** M-109, the coloured lamp of floor 1 (shared/lamp.ts): where it stands and its colour times its strength; black: there is none. It
 *  shines in the hall only, and the wall in the middle of the hall keeps it off the floor behind. Numbers: nothing compiles. */
export const LANTERN = { at: { value: new THREE.Vector3() }, colour: { value: new THREE.Color(0, 0, 0) } };
/** The hall's two arms (x and z from, x and z to), a hand into its walls; the middle wall's north end: x from and to, z. */
export const LANTERN_ROOM = { south: [5.2, 4.7, 8.47, 10.3], north: [4.86, 3.64, 6.96, 4.76], wall: [6.55, 7.15, 6.3] } as const;
export const LANTERN_GLSL = `uniform vec3 lanternAt;
uniform vec3 lanternColour;
float lanternIn( const in vec2 p, const in vec4 b ) { vec2 a = step( b.xy, p ) * step( p, b.zw ); return a.x * a.y; }
vec3 lantern( const in vec3 at, const in vec3 n ) {
	if ( lanternColour.r + lanternColour.g + lanternColour.b <= 0.0 ) return vec3( 0.0 );
	float on = max( lanternIn( at.xz, vec4( ${LANTERN_ROOM.south.map((v) => v.toFixed(2)).join(', ')} ) ), lanternIn( at.xz, vec4( ${LANTERN_ROOM.north.map((v) => v.toFixed(2)).join(', ')} ) ) );
	float past = max( at.z - ${LANTERN_ROOM.wall[2].toFixed(2)}, 0.0 );
	float across = lanternAt.x + ( at.x - lanternAt.x ) * ( ${LANTERN_ROOM.wall[2].toFixed(2)} - lanternAt.z ) / max( at.z - lanternAt.z, 1e-3 );
	on *= 1.0 - smoothstep( 0.0, 0.1, past ) * smoothstep( ${(LANTERN_ROOM.wall[0] - .08).toFixed(2)}, ${(LANTERN_ROOM.wall[0] + .08).toFixed(2)}, across ) * ( 1.0 - smoothstep( ${(LANTERN_ROOM.wall[1] - .08).toFixed(2)}, ${(LANTERN_ROOM.wall[1] + .08).toFixed(2)}, across ) );
	vec3 to = lanternAt - at;
	float d = dot( to, to );
	return lanternColour * on * max( 0.0, 0.25 + 0.75 * dot( n, to ) * inversesqrt( max( d, 1e-4 ) ) ) / ( 0.35 + d * 0.3 );
}`;
export const BOUNCE_GLSL = BEAM_GLSL + LANTERN_GLSL + `
uniform vec3 bounceAt;
uniform float bounceLevel;
vec3 bounced( const in vec3 at, const in vec3 n ) { vec3 to = bounceAt - at; float d = dot( to, to ); return beamed( at, n, 1.0 ) + vec3( 1.0, 0.95, 0.88 ) * bounceLevel * ( 0.6 + 0.4 * dot( n, to ) * inversesqrt( max( d, 1e-4 ) ) ) / ( 1.0 + d * 0.6 ) + lantern( at, n ); }`;
const lights = new Map<RoomId | undefined, RoomLight>([...rooms.map((r) => r.id), undefined].map((id) =>
  [id, { id: id ?? 'none', cast: roomCast(id), screen: roomScreen(id), curve: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, cap: { value: 0 } }]));
export function roomLight(room: RoomId | undefined): RoomLight {
  return lights.get(room)!;
}

/** M-113: a ghost watches, without a torch: nothing gets darker for it. Nor for the reflections while they are taken (model.ts
 *  useProbes): they are drawn into rooms that are dark enough by themselves, on the TV too. */
let watching = false, taking = false;
export function setWatching(on: boolean) { watching = on; }
export function setTaking(on: boolean) { taking = on; }
/** What is left of `what` now: 1 on the TV, for a ghost, in acts 1-2 and in the reflections. */
export const eyesNight = (what: keyof typeof EYES_NIGHT) => horrorLook && nightLook && !old && !cameras && !watching && !taking ? EYES_NIGHT[what] : 1;
let horrorLook = false;
let darkLook: readonly string[] = [];
/** M-033: the night look is wanted (not by the win scene, nor by the reflections of acts 1-2's dark rooms), and not on this floor. */
let nightLook = true, cleanFloor = false;
/** M-078: this page is the TV. */
let cameras = false;
/** Gives back what it was. */
export function setCameras(on: boolean) { const was = cameras; cameras = on; return was; }
/** M-078: the night cameras' own light is on: act 3 on the TV, the climb too; not for the win scene, the
 *  reflections (model.ts useProbes) or ?look=old. */
export const cameraNight = () => cameras && horrorLook && nightLook && !old;
/** And over room `id`: not while its lamps are on (the fuse, Bunica's living room). */
export const watched = (id: RoomId) => cameraNight() && darkLook.includes(id);
/** M-115a: those lamps, in the flat as it is (Bunica's living room has its own light). */
export const lampsOn = (id: RoomId) => cameraNight() && !theme && !darkLook.includes(id);
/** M-148: acts 1-2, room `id` with its lamps off. */
export const unlit = (id: RoomId) => !horrorLook && darkLook.includes(id);
/** Of the light measured on the door leaves (their rooms' lamps on or off): act 3 has none, but on those cameras. */
export const leafLight = () => rooms.some(({ id }) => lampsOn(id)) ? CAMERA_LIT.doors : 0;
/** The look now: act 3 or not, and the rooms switched off. */
export const currentLook = () => ({ horror: horrorLook, dark: darkLook, night: nightLook });
/** M-032: a floor of the climb tints every room (and the phones' torch); `level` dims them all (its flicker). */
const THEMES: Record<string, { tint: string; gain: number; torch: string }> = {
  // M-050: only a breath of colour; the floors' own things say where one is.
  unicorn: { tint: '#ffe0f0', gain: 1.75, torch: '#ffeef7' },
  bunica: { tint: '#ffe6c4', gain: 1.6, torch: '#fff0dc' },
  gore: { tint: '#ecd6cc', gain: 1.9, torch: '#fff0ea' },
};
let theme: { id: string; level: number } | undefined;
/** The colour of the phones' torch (model.ts torchPatch). */
export const TORCH_TINT = { value: new THREE.Color(1, 1, 1) };
export function setTheme(id: string | undefined, level = 1) {
  if (theme?.id === id && (theme?.level ?? 1) === level) return;
  theme = id === undefined ? undefined : { id, level };
  TORCH_TINT.value.set(id === undefined ? '#ffffff' : THEMES[id].torch);
  setLook(horrorLook, darkLook, nightLook);
}
/** M-033: the climb's floors without blood look as they did. */
export function setCleanFloor(on: boolean) {
  if (on === cleanFloor) return;
  cleanFloor = on;
  setLook(horrorLook, darkLook, nightLook);
}
function themed(light: RoomLight) {
  if (!theme) return;
  const { tint, gain } = THEMES[theme.id];
  light.tint.value.multiply(themeColour.set(tint)).multiplyScalar((watched(light.id as RoomId) ? 1 : gain) * theme.level);
}
const themeColour = new THREE.Color();
/** Acts 1–2 (`horror` false) or act 3; `dark`: rooms whose switch is off (their 'off' lightmap is already dark,
 *  so they take the near-neutral curve too). Called at load, at the flip and on every switch. */
export function setLook(horror: boolean, dark: readonly string[] = darkLook, night = true) {
  nightLook = night;
  horrorLook = horror;
  darkLook = dark;
  TONE.value = horror || old ? 0 : 1;
  SOAKED_NOW.value = horror && night && !old ? 1 : 0;
  WET.value = SOAKED_NOW.value && !cleanFloor ? 1 : 0;
  for (const { id } of rooms) {
    const look = lookOf(id);
    const light = lights.get(id)!;
    light.curve.value = look.curve;
    // A floor of the climb has a gain of its own over its lightmaps, for the dark (the TV's cameras do without it).
    light.cap.value = lampsOn(id) ? CAMERA_LIT.cap : watched(id) || WET.value && !theme && dark.includes(id) ? NIGHT_CAP : 0;
    light.tint.value.set(look.tint).multiplyScalar(look.gain * left(id));
    themed(light);
  }
}
/** M-113: of a dark room's bake; a room whose lamps are on (the fuse) keeps its light. */
const left = (id: RoomId) => darkLook.includes(id) ? eyesNight('room') : 1;
/** The room's look now. */
function lookOf(id: RoomId) {
  return TONE.value ? AS_BAKED : watched(id) ? CAMERA_LOOK : lampsOn(id) ? CAMERA_LIT : horrorLook || darkLook.includes(id) ? HORROR_LOOK : LOOK[id];
}
setLook(false);
export const oldLook = () => old;
/** The old picture on or off: tests, and the probes act 3's lit rooms reflect. */
export function setOldLook(on: boolean) {
  old = on;
  setLook(horrorLook, darkLook, nightLook);
}

let flickering: RoomId | undefined, flickerNow = 1;
/** M-078: how much of the cameras' own light room `id` gets now: it fails with the room's (a hunt, floor 3's bulbs). */
export const steadiness = (id: RoomId) => (flickering === id ? flickerNow : 1) * (theme?.level ?? 1);
/** M-026, the signs of a hunt: the room's light at `level` (1 = as set by setLook). Uniform values only, so it
 *  never compiles anything. `room` undefined puts the last flickering room back. */
export function flicker(room: RoomId | undefined, level: number) {
  if (flickering && flickering !== room) tintAt(flickering, 1);
  flickering = room;
  flickerNow = level;
  if (room) tintAt(room, level);
}
function tintAt(room: RoomId, level: number) {
  const look = lookOf(room);
  lights.get(room)!.tint.value.set(look.tint).multiplyScalar(look.gain * level * left(room));
  themed(lights.get(room)!);
}
/** M-036, the lobby's switch against flashing: a dim, perfectly still light instead. `room` is the hunt's warning, so it
 *  must be plainly darker; `floor` is a whole floor of the climb, where players still have to search. */
export const STEADY_DIM = { room: .2, floor: .4 } as const;
/** A failing bulb: mostly on, short dips, now and then nearly out. `steady`: no flicker, this level all the time. */
export function flickerLevel(ms: number, steady?: number | false) {
  if (steady) return steady;
  const t = ms / 1000, n = Math.sin(t * 37.1) + Math.sin(t * 23.3 + 1.7) + .6 * Math.sin(t * 61.7);
  return n > 1.55 ? .15 : n > .9 ? .4 : 1;
}

/** GLSL for a lightmap texel through the room's curve (phones and the TV's WebGL path). */
export const CURVE_PARS = CAST_GLSL + SCREEN_GLSL + `uniform float lightCurve;
uniform vec3 lightTint;
uniform float lightCap;
vec3 nightCap( const in vec3 light ) { return light / ( 1.0 + lightCap * light ); }`;
export const curved = (texel: string) => `nightCap( pow( max( ${texel}, vec3( 0.0 ) ), vec3( lightCurve ) ) * lightTint )`;
export function curveUniforms(shader: THREE.WebGLProgramParametersWithUniforms, room: RoomId | undefined) {
  const light = roomLight(room);
  shader.uniforms.lightCurve = light.curve;
  shader.uniforms.lightTint = light.tint;
  shader.uniforms.lightCap = light.cap;
  Object.assign(shader.uniforms, castUniforms(room), screenUniforms(room));
}
