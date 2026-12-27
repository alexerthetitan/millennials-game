// M-128: looks for the places the struggle on his shoulder can be played at and writes shared/level/shoulderplaces.ts: too slow for the server
// at the moment of a catch. Run again when the flat, the clips or shared/level/shoulderpath.ts change: node tools/level/shoulder.ts
import { writeFileSync } from 'node:fs';
import type { Stand } from '../../shared/chases.ts';
import { roomAt, rooms } from '../../shared/level/apartment.ts';
import { clearPath, HEAD, within } from '../../shared/level/clearance.ts';
import { blocked, freeAlong } from '../../shared/level/motion.ts';
import { EYE_OVER, FAR, fits, NEAR, shoulderEye } from '../../shared/level/shoulder.ts';
import { FEET_OFF, LOOSE } from '../../shared/level/shoulderpath.ts';

const SHUT = ['bath', 'bath2', 'sebi', 'gaming', 'andrei', 'living', 'kitchen'], out: Stand[] = [];
/** Share of their run that something is in the way of: on the picture they go through it. */
const runsInto = (on: Stand) => { const ways = [...LOOSE.map((p) => clearPath(on, [p], [])), ...FEET_OFF.map((p) => clearPath(on, [p], [], undefined, 0))]; return ways.filter((free) => !free).length / ways.length; };
for (const room of rooms) {
  const found: { on: Stand; cost: number }[] = [], step = room.id === 'hall' ? .15 : .2;
  for (const a of room.areas) for (let x = a.x + .3; x < a.x + a.w; x += step) for (let z = a.z + .3; z < a.z + a.d; z += step) {
    if (roomAt({ x, z }) !== room.id || !within({ x, z }, room.id) || blocked({ x, z }, [])) continue;
    for (let i = 0; i < 16; i++) for (const [n, behind] of [0, .55, 1.1, 1.35].entries()) {
      const yaw = i * Math.PI / 8, stand: Stand = { x: +x.toFixed(2), z: +z.toFixed(2), yaw: +yaw.toFixed(4), room: room.id, side: 1, far: FAR, ...behind ? { behind } : {} }, eye = shoulderEye(stand);
      const far = Math.floor(freeAlong({ x: eye.tx, z: eye.tz }, yaw - Math.PI / 2 - behind, FAR, [], HEAD, EYE_OVER) * 100) / 100;
      if (far < NEAR) continue;
      // With the doors open, and (better) with all of them shut.
      for (const [k, closed] of [SHUT, []].entries()) {
        const on = [{ ...stand, far }, { ...stand, far, still: true as const }, { ...stand, far, short: true as const }, { ...stand, far, short: true as const, still: true as const }].find((it) => fits(it, closed));
        if (on) { found.push({ on, cost: k * 4 + (on.short ? 2 + 4 * runsInto(on) : 0) + n * .6 + (on.still ? .5 : 0) + (FAR - far) }); break; }
      }
    }
  }
  const kept: typeof found = [];
  // One about every 70 cm, the best of its neighbours; and those that hold with the doors shut never give way to one that does not.
  for (const it of found.sort((a, b) => a.cost - b.cost)) if (!kept.some(({ on }) => Math.hypot(on.x - it.on.x, on.z - it.on.z) < .7)) kept.push(it);
  console.log(room.id, found.length, 'found,', kept.length, 'kept:', kept.map(({ on, cost }) => `${on.x} ${on.z} ${cost.toFixed(1)}`).join(' | '));
  out.push(...kept.map(({ on }) => on));
}
writeFileSync('shared/level/shoulderplaces.ts', `// M-128: made by tools/level/shoulder.ts: where the struggle on his shoulder can be played.\nimport type { Stand } from '../chases.ts';\n\nexport const PLACES: readonly Stand[] = [\n${out.map((on) => `  ${JSON.stringify(on).replaceAll('"', "'").replace(/'(\w+)':/g, ' $1: ').replaceAll(',', ',').replace('{ ', '{ ').replace('}', ' }')},`).join('\n')}\n];\n`);
