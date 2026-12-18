import type { UseKind } from '../protocol.ts';
import { EYE_HEIGHT, HIDE, ROUND } from '../constants.ts';
import { doors, furniture, roomAt, rooms, walls, type Point, type Rect } from './apartment.ts';

export const RADIUS = .18;
const thermostat = furniture.find((piece) => piece.kind === 'thermostat')!.box;
const solids = [...walls, ...furniture.filter((piece) => piece.solid).map((piece) => piece.box)];
const clamp = (n: number, a: number, b: number) => Math.min(Math.max(a, n), b);
export function distanceTo({ x, z }: Point, r: Rect) {
  return Math.hypot(x - clamp(x, r.x, r.x + r.w), z - clamp(z, r.z, r.z + r.d));
}

export function blocked(at: Point, closed: string[]) {
  return solids.some((box) => distanceTo(at, box) < RADIUS - 1e-8)
    || doors.some((door) => closed.includes(door.id) && distanceTo(at, door.box) < RADIUS - 1e-8);
}

// Upright capsules never jump. Their horizontal section is a circle at every blocking surface.
function slide(point: Point, r: Rect) {
  const x = point.x - clamp(point.x, r.x, r.x + r.w);
  const z = point.z - clamp(point.z, r.z, r.z + r.d);
  const d2 = x * x + z * z;
  if (d2 >= RADIUS * RADIUS || d2 === 0) return;
  const scale = RADIUS / Math.sqrt(d2) - 1;
  point.x += x * scale;
  point.z += z * scale;
}

export function move(pos: Point, dx: number, dz: number, closed: string[]): Point {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (RADIUS / 2)));
  let current = { x: pos.x, z: pos.z };
  for (let i = 0; i < steps; i++) {
    const next = { x: current.x + dx / steps, z: current.z + dz / steps };
    for (let pass = 0; pass < 3; pass++) {
      for (const box of solids) slide(next, box);
      for (const door of doors) if (closed.includes(door.id)) slide(next, door.box);
    }
    if (!blocked(next, closed)) current = next;
  }
  return current;
}

/** Beds you can crawl under and wardrobes you can climb into. */
export const hideSpots = furniture.filter((piece) => piece.kind === 'bed' || piece.kind === 'wardrobe');

// Only from the same room: wardrobes in Andrei's and Marica's rooms sit back to back across a wall.
const spotRoom = new Map(hideSpots.map((spot) => [spot.id, roomAt({ x: spot.box.x + spot.box.w / 2, z: spot.box.z + spot.box.d / 2 })]));

export function canHide(pos: Point, id: string) {
  const spot = hideSpots.find((piece) => piece.id === id);
  return !!spot && distanceTo(pos, spot.box) <= HIDE.reach && spotRoom.get(id) === roomAt(pos);
}

export function nearby(pos: Point) {
  const id = roomAt(pos);
  const light = rooms.find((room) => room.id === id &&
    Math.hypot(pos.x - room.switch.x, pos.z - room.switch.z) < 1.25);
  const door = doors.filter((d) => (id === 'hall' || d.id === id) && distanceTo(pos, d.box) < .96)
    .sort((a, b) => distanceTo(pos, a.box) - distanceTo(pos, b.box))[0];
  return { light: light?.id, door: door?.id,
    thermostat: id === 'sebi' && distanceTo(pos, thermostat) <= ROUND.reach };
}

// Filter by reach and room side first. Compare the centres of visible controls,
// so turning toward a switch can disambiguate it from the door next to it.
export function targetInView(pos: Point, yaw: number, pitch: number) {
  const near = nearby(pos);
  const candidates: { kind: UseKind; id: string; distance: number }[] = [];
  function consider(kind: UseKind, id: string, x: number, z: number, height: number) {
    const dx = x - pos.x, dz = z - pos.z;
    const distance = Math.hypot(dx, dz);
    const forward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
    if (forward < distance * Math.cos(Math.PI * .29)) return;
    if (Math.abs(Math.atan2(height - EYE_HEIGHT, distance) - pitch) > Math.PI * .185) return;
    candidates.push({ kind, id, distance });
  }
  if (near.thermostat) consider('thermostat', 'sebi', thermostat.x + thermostat.w / 2,
    thermostat.z + thermostat.d / 2, 1.45);
  if (near.door) {
    const d = doors.find((entry) => entry.id === near.door)!.box;
    consider('door', near.door, d.x + d.w / 2, d.z + d.d / 2, 1.45);
  }
  if (near.light) {
    const point = rooms.find((room) => room.id === near.light)!.switch;
    consider('light', near.light, point.x, point.z, 1.22);
  }
  for (const spot of hideSpots) {
    const b = spot.box;
    if (!canHide(pos, spot.id)) continue;
    // Aim at a point half a metre in from the nearest edge: under the mattress, or the wardrobe doors.
    const nx = clamp(pos.x, b.x, b.x + b.w), nz = clamp(pos.z, b.z, b.z + b.d);
    const cx = b.x + b.w / 2 - nx, cz = b.z + b.d / 2 - nz;
    const inward = Math.min(.5, Math.hypot(cx, cz)) / (Math.hypot(cx, cz) || 1);
    consider('hide', spot.id, nx + cx * inward, nz + cz * inward, spot.kind === 'bed' ? .45 : 1.2);
  }
  return candidates.sort((a,b) => a.distance - b.distance)[0];
}
