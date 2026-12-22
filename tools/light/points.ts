// M-040 B2: where the light of the flat is measured for what moves in it (people) and for the door leaves, which are not
// baked. A grid of free spots per room at chest height, and one spot in front of each side of every door. Prints the list
// tools/light/bake.py reads:  node tools/light/points.ts > logs/m040b/points.json
import { DOOR_ROOMS, doors, furniture, rooms, roomAt, walls } from '../../shared/level/apartment.ts';
const STEP = .75, HEIGHT = 1.35, CLEAR = .16;
const boxes = [...walls, ...furniture.filter((piece) => (piece.height ?? 2) > HEIGHT - .15).map((piece) => piece.box)];
const free = (x: number, z: number) => !boxes.some((b) => x > b.x - CLEAR && x < b.x + b.w + CLEAR && z > b.z - CLEAR && z < b.z + b.d + CLEAR);
const points: { room: string; x: number; y: number; z: number }[] = [];
for (const { id, areas } of rooms) for (const area of areas) {
  const nx = Math.max(2, Math.round(area.w / STEP)), nz = Math.max(2, Math.round(area.d / STEP));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = area.x + area.w * (i + .5) / nx, z = area.z + area.d * (k + .5) / nz;
    if (free(x, z) && roomAt({ x, z }) === id) points.push({ room: id, x: +x.toFixed(3), y: HEIGHT, z: +z.toFixed(3) });
  }
}
const sides: { door: string; room: string; x: number; y: number; z: number }[] = [];
for (const { id, box } of doors) {
  const across = box.w < box.d, cx = box.x + box.w / 2, cz = box.z + box.d / 2;
  DOOR_ROOMS.get(id)!.forEach((room, i) => {
    const s = (i ? 1 : -1) * ((across ? box.w : box.d) / 2 + .12);
    sides.push({ door: id, room, x: +(cx + (across ? s : 0)).toFixed(3), y: 1.2, z: +(cz + (across ? 0 : s)).toFixed(3) });
  });
}
console.log(JSON.stringify({ points, sides }));
