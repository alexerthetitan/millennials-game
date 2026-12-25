// M-103: where on the walls a digit of floor 3's code can hang: measured on the packed flat. Prints the places, for DIGIT_SPOTS in
// shared/level/digits.ts. Run it after a new bake or layout, and with `check` to test the list that is there:
//   node --disable-warning=ExperimentalWarning tools/decor/digits.ts [check]
// NEW=1 leaves the running cockroaches out: walks.ts, run after a change of the list, lays their paths round the places.
// A place counts when the whole digit lies on bare wall with nothing in front of it, no stain, no running cockroach, no window and
// no open door's leaf on it or straight before it, and two players can stand and see all of it, each on their own free floor they can walk to.
import * as THREE from 'three';
import { route } from '../../server/navigation.ts';
import { ROACHES } from '../../shared/constants.ts';
import { MARKS } from '../../shared/decor/floors.ts';
import { STAINS } from '../../shared/decor/pictures.ts';
import { readWalks } from '../../shared/decor/walks.ts';
import { HERDS } from '../../shared/decor/walks-data.ts';
import { doors, heaters, onStairs, roomAt, rooms, stairPoints, windows, type Point, type RoomId } from '../../shared/level/apartment.ts';
import { DIGIT, DIGIT_SPOTS } from '../../shared/level/digits.ts';
import { blocked } from '../../shared/level/motion.ts';
import { hinges, openLeaves } from '../../shared/level/swing.ts';
import { loadFlat } from './flat.ts';

const WALL = /^paint_(?!ceiling)|^tiles_wall/, EYES = 1.5, OFF = .045, FRONT = .4;
const NORMALS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const ROOMS: readonly RoomId[] = ['living', 'kitchen', 'bath', 'sebi', 'bath2', 'gaming'];
const flat = await loadFlat('phone'), ray = new THREE.Raycaster(), from = new THREE.Vector3(), way = new THREE.Vector3(), v = new THREE.Vector3();
type Spot = Point & { y: number; normal: Point };
const stains = MARKS().filter(({ normal }) => Math.abs(normal[1]) < .5);
const runs = HERDS.flatMap((herd) => readWalks(herd).filter(({ normal }) => normal.y < .5).flatMap(({ points }) => Array.from({ length: points.length / 5 }, (_, i) => ({ room: herd.room, at: points.subarray(i * 5, i * 5 + 3) }))));

/** A room's triangles, and which of them are its walls. */
const soup = new Map<RoomId, { pos: Float32Array; wall: Uint8Array }>();
function triangles(room: RoomId) {
  let made = soup.get(room);
  if (made) return made;
  const pos: number[] = [], wall: number[] = [];
  for (const { name, mesh } of flat.surfaces(room)) {
    const p = mesh.geometry.getAttribute('position'), index = mesh.geometry.index, count = index?.count ?? p.count;
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(p, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      pos.push(v.x, v.y, v.z);
      if (i % 3 === 0) wall.push(+WALL.test(name));
    }
  }
  soup.set(room, made = { pos: Float32Array.from(pos), wall: Uint8Array.from(wall) });
  return made;
}
/** Two meshes of those that touch the box round `at`: everything else, and the walls. (Rays over a whole room are slow.) */
function near(room: RoomId, at: THREE.Vector3[], more = 0) {
  const { pos, wall } = triangles(room), { min, max } = new THREE.Box3().setFromPoints(at).expandByScalar(more), parts: [number[], number[]] = [[], []];
  const lo = min.toArray(), hi = max.toArray();
  for (let i = 0; i < wall.length; i++) {
    let on = true;
    for (let c = 0; c < 3 && on; c++) {
      const a = pos[i * 9 + c], b = pos[i * 9 + 3 + c], d = pos[i * 9 + 6 + c];
      on = Math.max(a, b, d) >= lo[c] && Math.min(a, b, d) <= hi[c];
    }
    if (on) for (let k = 0; k < 9; k++) parts[wall[i]].push(pos[i * 9 + k]);
  }
  return parts.map((list) => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from(list), 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
}

/** The digit's points: `n` by `n` over it, `grow` metres larger on each side. */
const points = (s: Spot, n: number, grow = 0) => Array.from({ length: n * n }, (_, i) => {
  const a = (i % n / (n - 1) - .5) * (DIGIT.w + 2 * grow), h = (Math.floor(i / n) / (n - 1) - .5) * (DIGIT.h + 2 * grow);
  return new THREE.Vector3(s.x - s.normal.z * a, s.y + h, s.z + s.normal.x * a);
});
function why(room: RoomId, s: Spot): string | undefined {
  const n = new THREE.Vector3(s.normal.x, 0, s.normal.z), patch = points(s, 6, .03);
  const beside = (x: number, z: number) => Math.abs(s.normal.x ? z - s.z : x - s.x), before = (x: number, z: number) => Math.abs(s.normal.x ? x - s.x : z - s.z);
  for (const { room: r, id, at, normal, size } of stains) if (r === room && normal[0] * s.normal.x + normal[2] * s.normal.z > .5 && before(at[0], at[2]) < .6
    && beside(at[0], at[2]) < (STAINS[id].wide * size + DIGIT.w) / 2 && Math.abs(at[1] - s.y) < (STAINS[id].high * size + DIGIT.h) / 2) return 'stain';
  if (!process.env.NEW && runs.some(({ room: r, at: [x, y, z] }) => r === room && before(x, z) < .3 && beside(x, z) < DIGIT.w / 2 + .12 && Math.abs(y - s.y) < DIGIT.h / 2 + .12)) return 'cockroach path';
  for (const box of [...windows.map((w) => w.box), ...doors.map((d) => openLeaves.get(d.id)!)]) {
    const dx = Math.max(box.x - s.x, 0, s.x - box.x - box.w), dz = Math.max(box.z - s.z, 0, s.z - box.z - box.d);
    if (Math.hypot(dx, dz) < DIGIT.w / 2 + .15) return 'window or door';
  }
  // The towel rails and the hall's panel are not in the packed flat (shared/heaters.ts draws them).
  for (const { box, normal, shell } of heaters) if (!shell && normal.x === s.normal.x && normal.z === s.normal.z && before(box.x + box.w / 2, box.z + box.d / 2) < .3 && beside(box.x + box.w / 2, box.z + box.d / 2) < (Math.max(box.w, box.d) + DIGIT.w) / 2 + .03 && s.y - DIGIT.h / 2 < 1.28) return 'radiator';
  // An open door's whole leaf between the digit and who stands straight before it: they would have to look round it.
  for (const { id } of doors) {
    const h = hinges.get(id)!, tip = { x: h.x + h.out.x * h.length, z: h.z + h.out.z * h.length };
    const a = [h, tip].map((p) => s.normal.x ? p.z - s.z : p.x - s.x), d = [h, tip].map((p) => (p.x - s.x) * s.normal.x + (p.z - s.z) * s.normal.z);
    if (roomAt({ x: (h.x + tip.x) / 2, z: (h.z + tip.z) / 2 }) === room && Math.min(...a) < DIGIT.w / 2 - .05 && Math.max(...a) > .05 - DIGIT.w / 2 && Math.max(...d) > 0 && Math.min(...d) < 1.7) return 'behind an open door';
  }
  const close = near(room, [...patch, ...patch.map((p) => p.clone().addScaledVector(n, FRONT))], .06);
  for (const p of patch) {
    ray.set(from.copy(p).addScaledVector(n, FRONT), way.copy(n).negate());
    ray.far = FRONT + .2;
    const [hit] = ray.intersectObjects(close, false);
    if (!hit || hit.object !== close[1] || Math.abs(hit.distance - FRONT - OFF) > .02) return 'no bare wall';
  }
  const at = (a: number, d: number) => ({ x: s.x + s.normal.x * d - s.normal.z * a, z: s.z + s.normal.z * d + s.normal.x * a });
  const wide = points(s, 3), stands: Point[] = [], floor: Point[] = [];
  for (let a = -2; a <= 2; a += .25) for (let d = .45; d <= 2.2; d += .25) {
    const p = at(a, d);
    if (Math.abs(a) <= d * 1.1 && Math.hypot(a, d) <= ROACHES.reach - .2 && roomAt(p) === room && !onStairs(p) && !blocked(p, [])) floor.push(p);
  }
  if (!floor.length) return 'room for nobody';
  const sight = near(room, [...wide, ...floor.map((p) => new THREE.Vector3(p.x, EYES, p.z))], .02);
  for (const p of floor) {
    from.set(p.x, EYES, p.z);
    if (wide.every((to) => { const far = way.copy(to).sub(from).length(); ray.set(from, way.normalize()); ray.far = far - .05; return !ray.intersectObjects(sight, false).length; })) stands.push(p);
  }
  if (!stands.some((a) => stands.some((b) => Math.hypot(a.x - b.x, a.z - b.z) >= .5))) return `room for ${stands.length ? 'one' : 'nobody'}`;
  return route(stairPoints.middle, stands[0]).length ? undefined : 'no way there';
}

if (process.argv[2] === 'check') {
  let bad = 0;
  for (const [room, spots] of Object.entries(DIGIT_SPOTS)) spots.forEach((s, i) => { const no = why(room as RoomId, s); if (no) bad++; console.log(room, i, no ?? 'ok'); });
  process.exit(bad ? 1 : 0);
}
for (const room of ROOMS) {
  const walls = near(room, [new THREE.Vector3(-99, -9, -99), new THREE.Vector3(99, 9, 99)])[1], found: Spot[] = [], seen = new Set<string>(), no: Record<string, number> = {};
  for (const area of rooms.find(({ id }) => id === room)!.areas) for (const [x, z] of NORMALS) for (let a = .3; a < (x ? area.d : area.w) - .25; a += .15) for (const y of [.75, 1.1, 1.5, 1.9, 2.1]) {
    ray.set(from.set(x ? area.x + area.w / 2 : area.x + a, y, x ? area.z + a : area.z + area.d / 2), way.set(-x, 0, -z));
    ray.far = 6;
    const [hit] = ray.intersectObject(walls, false);
    if (!hit) continue;
    const r = (n: number) => Math.round(n * 1000) / 1000, s = { x: r(hit.point.x + x * OFF), y, z: r(hit.point.z + z * OFF), normal: { x, z } }, key = JSON.stringify(s);
    if (seen.has(key)) continue;
    seen.add(key);
    const bad = why(room, s);
    if (bad) no[bad] = (no[bad] ?? 0) + 1; else found.push(s);
  }
  console.log(`${room}: ${found.length}`, JSON.stringify(no));
  for (const s of found) console.log(`  ${s.x} ${s.y} ${s.z} (${s.normal.x},${s.normal.z})`);
}
