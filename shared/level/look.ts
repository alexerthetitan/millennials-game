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
export const LOOK: Record<RoomId, RoomLook> = {
  living: { ...base },
  kitchen: { ...base },
  bath: { ...base, curve: 1.45, gain: 1.1 },
  bath2: { ...base, curve: 1.45, gain: 1.08 },
  sebi: { ...base },
  andrei: { ...base },
  gaming: { ...base },
  hall: { ...base, curve: 1.5, gain: 1.1 },
};
/** Act 3 and switched-off rooms: the "off" lightmaps are already dark; the curve would only crush them to black. */
export const HORROR_LOOK: RoomLook = { curve: 1.1, gain: 1, tint: '#ffffff' };

/** Fill light for what is not baked (actors, door leaves): phones' hemisphere + sun, the TV's studio environment.
 *  Before M-025: hemisphere 1.95, sun 1.65, environment 1. */
export const AMBIENT = { sky: .8, sun: 1.25, environment: .7, horrorEnvironment: .1 } as const;

/** One uniform pair per room, shared by every baked material of that room (and a neutral pair for the rest). */
export interface RoomLight { id: string; curve: { value: number }; tint: { value: THREE.Color } }
const lights = new Map<RoomId | undefined, RoomLight>([...rooms.map((r) => r.id), undefined].map((id) =>
  [id, { id: id ?? 'none', curve: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) } }]));
export function roomLight(room: RoomId | undefined): RoomLight {
  return lights.get(room)!;
}

let horrorLook = false;
let darkLook: readonly string[] = [];
/** The look now: act 3 or not, and the rooms switched off. */
export const currentLook = () => ({ horror: horrorLook, dark: darkLook });
/** Acts 1–2 (`horror` false) or act 3; `dark`: rooms whose switch is off (their 'off' lightmap is already dark,
 *  so they take the near-neutral curve too). Called at load, at the flip and on every switch. */
export function setLook(horror: boolean, dark: readonly string[] = darkLook) {
  horrorLook = horror;
  darkLook = dark;
  for (const { id } of rooms) {
    const look = horror || dark.includes(id) ? HORROR_LOOK : LOOK[id];
    const light = lights.get(id)!;
    light.curve.value = look.curve;
    light.tint.value.set(look.tint).multiplyScalar(look.gain);
  }
}
setLook(false);

/** GLSL for a lightmap texel through the room's curve (phones and the TV's WebGL path). */
export const CURVE_PARS = 'uniform float lightCurve;\nuniform vec3 lightTint;';
export const curved = (texel: string) => `( pow( max( ${texel}, vec3( 0.0 ) ), vec3( lightCurve ) ) * lightTint )`;
export function curveUniforms(shader: THREE.WebGLProgramParametersWithUniforms, room: RoomId | undefined) {
  const light = roomLight(room);
  shader.uniforms.lightCurve = light.curve;
  shader.uniforms.lightTint = light.tint;
}
