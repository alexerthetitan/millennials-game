// M-040 B2: the light of the flat for what is not in the lightmaps: people and door leaves. Cycles measured it at a grid
// of spots per room and on both sides of every door (tools/light/), in the lightmaps' own unit: a white surface sends
// back that much. Order-2 polynomials of the normal, so nine colours give the light from every side.
import * as THREE from 'three';
import { BALCONY, balconyDoorway } from '../level/apartment.ts';
import { points, sides, type Spot } from './light-data.ts';

/** Nine colours: 1, x, y, z, xy, yz, 3y²-1, xz, x²-z² (the game's axes). */
export type Light = THREE.Vector3[];
export const nine = (): Light => Array.from({ length: 9 }, () => new THREE.Vector3());

const byRoom = new Map<string, Spot[]>();
for (const spot of points) byRoom.set(spot.room, [...byRoom.get(spot.room) ?? [], spot]);

function add(out: Light, from: readonly number[], share: number) {
  for (let i = 0; i < 9; i++) {
    out[i].x += from[i * 3] * share / 1000;
    out[i].y += from[i * 3 + 1] * share / 1000;
    out[i].z += from[i * 3 + 2] * share / 1000;
  }
}

/** The light at a spot of `room`: `lamp` comes straight from its lamps (a shadow takes it away), `rest` is all the
 *  other light. Between the spots around it; a room nobody measured (the stairs, the red room) has none: false. */
export function lightAt(room: string, x: number, z: number, dark: boolean, rest: Light, lamp: Light) {
  for (const v of rest) v.set(0, 0, 0);
  for (const v of lamp) v.set(0, 0, 0);
  const spots = byRoom.get(room);
  if (!spots) return false;
  let sum = 0;
  const weights = spots.map((spot) => {
    // The spots are about .75 m apart: only the nearest few count, and none jumps in or out.
    const d2 = (spot.x - x) ** 2 + (spot.z - z) ** 2, w = Math.max(0, 1 - d2 / 1.7) ** 2 / (d2 + .06);
    sum += w;
    return w;
  });
  if (!sum) {
    // Further from every spot than that (a corner behind furniture): the nearest one.
    let near = 0;
    spots.forEach((spot, i) => { if (Math.hypot(spot.x - x, spot.z - z) < Math.hypot(spots[near].x - x, spots[near].z - z)) near = i; });
    weights[near] = sum = 1;
  }
  spots.forEach((spot, i) => {
    const w = weights[i] / sum;
    if (!w) return;
    if (dark) { add(rest, spot.off, w); return; }
    add(rest, spot.on, w);
    add(rest, spot.lamp, -w);
    add(lamp, spot.lamp, w);
  });
  return true;
}

/** What falls on a surface facing (x, y, z). */
export function falling(light: Light, x: number, y: number, z: number, out = new THREE.Vector3()) {
  const basis = [1, x, y, z, x * y, y * z, 3 * y * y - 1, x * z, x * x - z * z];
  out.set(0, 0, 0);
  light.forEach((c, i) => out.addScaledVector(c, basis[i]));
  return out.max(ZERO);
}
const ZERO = new THREE.Vector3();

/** What falls on the side of door `door` that faces `room`. */
const doorSides = new Map(sides.map((spot) => [`${spot.door}:${spot.room}`, spot]));
export function doorLight(door: string, room: string, dark: boolean, normal: { x: number; z: number }, out = new THREE.Vector3()) {
  const spot = doorSides.get(`${door}:${room}`), all = nine();
  if (!spot) {
    // M-075: the balcony's leaf stood open when that was measured: what falls there comes from the spots on its two sides.
    if (door !== BALCONY) return undefined;
    const lamp = nine(), b = balconyDoorway;
    lightAt(room, normal.x > 0 ? b.x + b.w + .23 : b.x - .4, b.z + b.d / 2, dark, all, lamp);
    all.forEach((v, i) => v.add(lamp[i]));
    return falling(all, normal.x, 0, normal.z, out);
  }
  add(all, dark ? spot.off : spot.on, 1);
  return falling(all, normal.x, 0, normal.z, out);
}

/** M-128, a film picture in acts 1-2: who would be lost in the dark gets a soft light from beside the film's camera, at the
 *  height of a face. It falls on them as the room's light does, times their own colours: black stays black, and a nose has two sides.
 *  `white`: what a white surface facing it sends back; `wrap`: how far it reaches round a body; `turn`, `up`: from where, beside
 *  the camera on the side they look to, and how far from above (radians, and against 1 along the floor); none in a room as bright as `to`. */
export const FILM_FILL = { white: .13, wrap: .35, turn: .6, up: -.05, tint: [1.04, 1, .94], from: .03, to: .16 };
const LUMA = new THREE.Vector3(.2126, .7152, .0722);
/** How much of a film's fill somebody needs who has this light: 1 in the dark, 0 in a lit room. */
export const lost = (rest: Light, lamp: Light) => 1 - THREE.MathUtils.smoothstep(LUMA.dot(rest[0]) + LUMA.dot(lamp[0]), FILM_FILL.from, FILM_FILL.to);

/** The light a person stands in, eased over the floor and through doorways. Its arrays are the uniforms of every
 *  material of theirs. */
export function createStanding() {
  const rest = nine(), lamp = nine(), toRest = nine(), toLamp = nine(), room = nine(), litRest = nine(), litLamp = nine();
  let known = false;
  return {
    rest, lamp,
    /** M-187: how much of them this screen draws, 1 to 0: who stands where a player's own eyes are dissolves (person.ts NEAR_EYES). */
    seen: { value: 1 },
    /** M-137: how much of the trousers' tuck under the shirt holds now (waist.ts), of those who have it. */
    tucked: undefined as (() => number) | undefined,
    /** `dt` seconds since the last call; 0 or the first call: at once. `lens`: the film camera that has the picture; `facing`: their yaw. `leak`: so much of the lit room's light comes into the dark one (M-130). */
    at(id: string, x: number, z: number, dark: boolean, dt: number, lens?: { x: number; z: number }, facing = 0, leak = 0) {
      // No measured light there: what they had stays.
      if (lightAt(id, x, z, dark, toRest, toLamp)) {
        if (dark && leak && lightAt(id, x, z, false, litRest, litLamp)) for (let i = 0; i < 9; i++) toRest[i].addScaledVector(litRest[i], leak).addScaledVector(litLamp[i], leak);
        const k = known && dt > 0 ? 1 - Math.exp(-dt * 7) : 1;
        known = true;
        for (let i = 0; i < 9; i++) { room[i].lerp(toRest[i], k); lamp[i].lerp(toLamp[i], k); }
      }
      rest.forEach((v, i) => v.copy(room[i]));
      const { white, wrap, turn, up, tint } = FILM_FILL, share = lens ? white * lost(room, lamp) / (1 + wrap) : 0;
      if (!lens || !share) return;
      const eye = Math.atan2(lens.x - x, lens.z - z), yaw = eye + turn * THREE.MathUtils.clamp(-3 * Math.sin(facing - eye), -1, 1), long = Math.hypot(1, up);
      tint.forEach((c, i) => {
        const on = share * c;
        rest[0].setComponent(i, rest[0].getComponent(i) + on * wrap);
        rest[1].setComponent(i, rest[1].getComponent(i) + on * Math.sin(yaw) / long);
        rest[2].setComponent(i, rest[2].getComponent(i) + on * up / long);
        rest[3].setComponent(i, rest[3].getComponent(i) + on * Math.cos(yaw) / long);
      });
    },
  };
}
export type Standing = ReturnType<typeof createStanding>;
