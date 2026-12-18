import { ROUND } from '../constants.ts';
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

export function nearby(pos: Point) {
  const id = roomAt(pos);
  const light = rooms.find((room) => room.id === id &&
    Math.hypot(pos.x - room.switch.x, pos.z - room.switch.z) < 1.25);
  const door = doors.filter((d) => (id === 'hall' || d.id === id) && distanceTo(pos, d.box) < .96)
    .sort((a, b) => distanceTo(pos, a.box) - distanceTo(pos, b.box))[0];
  return { light: light?.id, door: door?.id,
    thermostat: id === 'sebi' && distanceTo(pos, thermostat) <= ROUND.reach };
}
