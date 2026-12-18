// Writes tools/layout/apartment.json from shared/level/apartment.ts so every Blender script builds from the
// same numbers the game collides with. Run: node tools/layout/export.ts
import { writeFileSync } from 'node:fs';
import { balconyDoorway, doors, frontDoor, furniture, landmarks, PLAN, rooms, walls, WALL_HEIGHT, windows } from '../../shared/level/apartment.ts';

const layout = { PLAN, WALL_HEIGHT, rooms, walls, doors, frontDoor, balconyDoorway, windows, furniture, landmarks };
writeFileSync(new URL('./apartment.json', import.meta.url), JSON.stringify(layout, null, 1) + '\n');
console.log(`rooms ${rooms.length} · walls ${walls.length} · doors ${doors.length} · windows ${windows.length} · furniture ${furniture.length}`);
