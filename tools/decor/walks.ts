// M-050: lays the paths of floor 3's rats and cockroaches on the packed flat and writes shared/decor/walks-data.ts.
// Run it again after a new bake or layout: node --disable-warning=ExperimentalWarning tools/decor/walks.ts
// The same seed gives the same paths. A path never leaves the surface it starts on.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { NORMALS, STEP, type Herd } from '../../shared/decor/walks.ts';
import { lit, type V } from '../../shared/decor/surface.ts';
import { rooms, type RoomId } from '../../shared/level/apartment.ts';
import { containerById, frontPoint } from '../../shared/level/items.ts';
import { DIGIT_ROOMS, PADLOCK } from '../../shared/level/stairs.ts';
import { DIGIT, DIGIT_SPOTS } from '../../shared/level/digits.ts';
import { loadFlat } from './flat.ts';

type Where = 'floor' | 'tops' | 'wall';
/** How many, on what, for how many steps, and the free room each needs around it (metres). */
const HERDS: [RoomId, Herd['kind'], [Where, number][]][] = [
  ['living', 'rat', [['floor', 5]]], ['hall', 'rat', [['floor', 4]]], ['sebi', 'rat', [['floor', 5]]], ['gaming', 'rat', [['floor', 4]]],
  ['kitchen', 'roach', [['floor', 36], ['tops', 40], ['wall', 26]]], ['bath', 'roach', [['floor', 30], ['wall', 22]]], ['bath2', 'roach', [['floor', 28], ['wall', 22]]]];
const BODY = { rat: { steps: 28, radius: .11, high: .15 }, roach: { steps: 10, radius: .04, high: .3 } };
const LOCK = { reach: .4, digits: .16 };

let seed = 50;
const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const flat = await loadFlat('phone'), ray = new THREE.Raycaster(), from = new THREE.Vector3(), back = new THREE.Vector3(), face = new THREE.Vector3();
const lock = frontPoint(containerById(PADLOCK)!);

/** Is the surface called `on`, facing `n`, the first thing `high` metres off `p`? */
function bare(meshes: THREE.Mesh[], on: RegExp, p: THREE.Vector3, n: THREE.Vector3, high: number) {
  ray.set(from.copy(p).addScaledVector(n, high), back.copy(n).negate());
  ray.far = high + .02;
  const [hit] = ray.intersectObjects(meshes, false);
  return !!hit && on.test(((hit.object as THREE.Mesh).material as THREE.Material).name) && Math.abs(hit.distance - high) < .012
    && face.copy(hit.face!.normal).transformDirection(hit.object.matrixWorld).dot(n) > .98;
}
/** Not on the padlock's doorstep and not over a digit of its code. */
function allowed(room: RoomId, p: THREE.Vector3, n: THREE.Vector3) {
  if (room === 'hall' && Math.hypot(p.x - lock.x, p.z - lock.z) < LOCK.reach) return false;
  if (n.y > .5 || !(DIGIT_ROOMS as readonly string[]).includes(room)) return true;
  return DIGIT_SPOTS[room as typeof DIGIT_ROOMS[number]].every((spot) => Math.abs(spot.normal.x * (p.x - spot.x) + spot.normal.z * (p.z - spot.z)) > .2 || Math.abs(p.y - spot.y) > DIGIT.h / 2 + LOCK.digits
    || Math.abs(spot.normal.z * (p.x - spot.x) - spot.normal.x * (p.z - spot.z)) > DIGIT.w / 2 + LOCK.digits);
}

const ON: Record<Where, RegExp> = { floor: /^floor_/, tops: /./, wall: /^tiles_wall/ };
const herds: Herd[] = [];
for (const [room, kind, groups] of HERDS) {
  const surfaces = flat.surfaces(room), meshes = surfaces.map(({ mesh }) => mesh), area = rooms.find(({ id }) => id === room)!.areas, { steps, radius, high } = BODY[kind];
  const data: number[] = [];
  for (const [where, count] of groups) for (let made = 0, tries = 0; made < count; tries++) {
    if (tries > 60000) throw new Error(`${room}, ${where}: only ${made} of ${count}`);
    const side = where === 'wall' ? 1 + Math.floor(next() * 4) : 0, n = new THREE.Vector3(...NORMALS[side]), rect = area[Math.floor(next() * area.length)];
    const p = new THREE.Vector3(rect.x + next() * rect.w, where === 'floor' ? 0 : 0, rect.z + next() * rect.d);
    // Cockroaches also run under the furniture's edge, a third of them.
    const clear = where === 'wall' ? .09 : where === 'tops' ? .1 : kind === 'roach' && made % 3 ? .7 : high;
    if (where === 'tops') {
      ray.set(from.copy(p).setY(1.2), back.set(0, -1, 0)); ray.far = .6;
      const [hit] = ray.intersectObjects(meshes, false);
      if (!hit || hit.point.y < .7) continue;
      p.y = hit.point.y;
    } else if (where === 'wall') {
      p.y = .3 + next() * 1.9;
      ray.set(p, back.copy(n).negate()); ray.far = 6;
      const [hit] = ray.intersectObjects(surfaces.filter(({ name }) => ON.wall.test(name)).map(({ mesh }) => mesh), false);
      if (!hit) continue;
      p.copy(hit.point);
    }
    const right = side === 0 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), up = right.clone().cross(n), q = new THREE.Vector3(), probe = new THREE.Vector3();
    const free = (at: THREE.Vector3) => allowed(room, at, n) && bare(meshes, ON[where], at, n, clear)
      && [0, 1, 2, 3, 4, 5].every((k) => bare(meshes, ON[where], probe.copy(at).addScaledVector(right, Math.cos(k * 1.047) * radius).addScaledVector(up, Math.sin(k * 1.047) * radius), n, clear));
    if (!free(p)) continue;
    let heading = next() * Math.PI * 2, bend = 0;
    const path = [p.clone()];
    while (path.length <= steps) {
      let gone = false;
      // Straight on with a little bend; at an edge it looks for a way round.
      for (let k = 0; k < 14 && !gone; k++) {
        const turn = heading + bend + (k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .28 : 0);
        q.copy(path.at(-1)!).addScaledVector(right, Math.cos(turn) * STEP).addScaledVector(up, Math.sin(turn) * STEP);
        if (!free(q)) continue;
        heading = turn; gone = true;
        path.push(q.clone());
      }
      if (!gone) break;
      bend = bend * .6 + (next() - .5) * .5;
    }
    if (path.length <= steps) continue;
    const spots = path.map((at) => lit(meshes, at.toArray() as unknown as V, NORMALS[side], .03));
    if (spots.some((spot) => !spot)) continue;
    data.push(side);
    path.forEach((at, i) => data.push(...at.toArray().map((v) => Math.max(0, Math.round(v * 1000))), ...spots[i]!.uv1.map((v) => Math.round(v * 65535))));
    made++;
  }
  herds.push({ room, kind, steps, paths: Buffer.from(Uint16Array.from(data).buffer).toString('base64') });
}
const text = `// M-050: where floor 3's rats and cockroaches run. Written by tools/decor/walks.ts, read by walks.ts.
import type { Herd } from './walks.ts';

export const HERDS: readonly Herd[] = [
${herds.map((herd) => `  { room: '${herd.room}', kind: '${herd.kind}', steps: ${herd.steps}, paths: '${herd.paths}' },`).join('\n')}
];
`;
writeFileSync(new URL('../../shared/decor/walks-data.ts', import.meta.url), text);
console.log(`${herds.map((h) => `${h.room} ${h.kind}`).join(', ')}: ${Math.round(text.length / 1024)} KB`);
