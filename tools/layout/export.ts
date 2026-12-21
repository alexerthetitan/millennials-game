// Writes tools/layout/apartment.json from shared/level/apartment.ts so every Blender script builds from the
// same numbers the game collides with. Run: node tools/layout/export.ts
// The numbers are the plan AS MEASURED (before apartment.ts WIDEN): the Blender scene is built that way and the game
// stretches the loaded model (model.ts widenModel). M-030: an export of the game's widened numbers moved the whole
// shell east of the hall wall by 0.485 m in the model, and the game widened it again.
import { writeFileSync } from 'node:fs';
import { balconyDoorway, doors, frontDoor, furniture, landmarks, PLAN, rooms, straddlers, unwiden, walls, WALL_HEIGHT, WIDEN, windows }
  from '../../shared/level/apartment.ts';

const round = (v: number) => Math.round(v * 1e6) / 1e6;
/** Every {x} (and {x, w}) back to plan space; z and everything else as is. */
function measured(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(measured);
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) out[key] = measured(v);
  if (typeof out.x === 'number') {
    const x = out.x, w = out.w;
    out.x = round(unwiden(x));
    if (typeof w === 'number') out.w = round(unwiden(x + w) - unwiden(x));
  }
  return out;
}
// Pieces across the band keep their size (apartment.ts rigid()): their measured box is on record.
const shift = (unwiden(100) - 100) * -1;
const pieces = furniture.map((piece) => {
  const r = piece.box, rigid = straddlers.find((t) => Math.abs(t.z - r.z) < 1e-6 && Math.abs(t.w - r.w) < 1e-6
    && Math.abs(t.d - r.d) < 1e-6 && Math.abs(t.x + (t.moved ? shift : 0) - r.x) < 2e-3);
  return rigid ? { ...piece, box: { x: rigid.x, z: rigid.z, w: rigid.w, d: rigid.d } } : measured(piece);
});
const layout = { PLAN, WALL_HEIGHT, WIDEN, ...measured({ rooms, walls, doors, frontDoor, balconyDoorway, windows }) as object,
  furniture: pieces, landmarks: measured(landmarks) };
writeFileSync(new URL('./apartment.json', import.meta.url), JSON.stringify(layout, null, 1) + '\n');
console.log(`rooms ${rooms.length} · walls ${walls.length} · doors ${doors.length} · windows ${windows.length} · furniture ${furniture.length}`);
