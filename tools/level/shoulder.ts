// M-128: looks for the places the struggle on his shoulder can be played at and writes shared/level/shoulderplaces.ts: too slow for the server
// at the moment of a catch. Run again when the flat, the clips or shared/level/shoulderpath.ts change: node tools/level/shoulder.ts
import { readFileSync, writeFileSync } from 'node:fs';
import type { Stand } from '../../shared/chases.ts';
import { roomAt, rooms } from '../../shared/level/apartment.ts';
import { HEAD, within } from '../../shared/level/clearance.ts';
import { useLayout } from '../../shared/level/layout.ts';
import { blocked, freeAlong } from '../../shared/level/motion.ts';
import { ASIDE, bodies, clear, EYE_OVER, FAR, fits, NEAR, shoulderEye } from '../../shared/level/shoulder.ts';

// The furniture as Xer has placed it.
useLayout(JSON.parse(readFileSync('public/levels/apartment-layout.json', 'utf8')));
/** How far round the camera may go on little floor (radians). */
const TURNS = [0, -.17, .17, -.35, .35, -.52, .52, -.7, .7, -.87, -1.05];
const SHUT = ['bath', 'bath2', 'sebi', 'gaming', 'andrei', 'living', 'kitchen'], out: Stand[] = [];
for (const room of rooms) {
  const found: { on: Stand; cost: number }[] = [], step = room.id === 'hall' ? .15 : .2;
  for (const a of room.areas) for (let x = a.x + .3; x < a.x + a.w; x += step) for (let z = a.z + .3; z < a.z + a.d; z += step) {
    if (roomAt({ x, z }) !== room.id || !within({ x, z }, room.id) || blocked({ x, z }, [])) continue;
    for (let i = 0; i < 16; i++) for (const [n, behind] of [0, .2, -.2].entries()) {
      const yaw = i * Math.PI / 8, stand: Stand = { x: +x.toFixed(2), z: +z.toFixed(2), yaw: +yaw.toFixed(4), room: room.id, side: 1, far: FAR, ...behind ? { behind } : {} }, eye = shoulderEye(stand);
      const far = Math.floor(freeAlong({ x: eye.tx, z: eye.tz }, yaw - ASIDE - behind, FAR, [], HEAD, EYE_OVER) * 100) / 100;
      if (far < NEAR) continue;
      // With the doors open, and (better) with all of them shut.
      for (const [k, closed] of [SHUT, []].entries()) {
        const on = [{ ...stand, far }, { ...stand, far, still: true as const }, { ...stand, far, short: true as const }, { ...stand, far, short: true as const, still: true as const }].find((it) => fits(it, closed));
        if (on) { found.push({ on, cost: k * 4 + (on.short ? 2 : 0) + n * .6 + (on.still ? .5 : 0) + (FAR - far) }); break; }
      }
    }
  }
  // M-199: and where there is little floor, he stands with them; its camera may come from further round.
  const tight: typeof found = [];
  const fine = room.id === 'kitchen' ? .04 : .1;
  for (const a of room.areas) for (let x = a.x + .1; x < a.x + a.w; x += fine) for (let z = a.z + .1; z < a.z + a.d; z += fine) {
    if (roomAt({ x, z }) !== room.id || !within({ x, z }, room.id)) continue;
    for (let i = 0; i < 32; i++) for (const [k, closed] of [SHUT, []].entries()) {
      const at = { x: +x.toFixed(2), z: +z.toFixed(2), yaw: +(i * Math.PI / 16).toFixed(4), room: room.id, side: 1 as const, chose: 'tight', tight: true as const };
      let best: { on: Stand; cost: number } | undefined;
      if (bodies(at, closed)) for (const behind of TURNS) for (const far of [2.4, 2.1, 1.8, 1.5]) {
        const on: Stand = { ...at, far, ...behind ? { behind } : {} }, cost = k * 4 + Math.abs(behind) * 2 + (2.4 - far) * 2;
        if ((!best || cost < best.cost) && clear(on, closed)) best = { on, cost };
      }
      if (best) tight.push(best);
    }
  }
  const kept: typeof found = [];
  // One about every 70 cm, the best of its neighbours; and those that hold with the doors shut never give way to one that does not.
  for (const it of found.sort((a, b) => a.cost - b.cost)) if (!kept.some(({ on }) => Math.hypot(on.x - it.on.x, on.z - it.on.z) < .7)) kept.push(it);
  const near: typeof tight = [];
  for (const it of tight.sort((a, b) => a.cost - b.cost)) if (![...kept, ...near].some(({ on }) => Math.hypot(on.x - it.on.x, on.z - it.on.z) < .6 && [SHUT, []].every((closed) => fits(on, closed) || !fits(it.on, closed)))) near.push(it);
  console.log(room.id, tight.length, 'tight,', near.length, 'kept:', near.map(({ on, cost }) => `${on.x} ${on.z} ${cost.toFixed(1)}`).join(' | '));
  kept.push(...near);
  console.log(room.id, found.length, 'found,', kept.length, 'kept:', kept.map(({ on, cost }) => `${on.x} ${on.z} ${cost.toFixed(1)}`).join(' | '));
  out.push(...kept.map(({ on }) => on));
}
writeFileSync('shared/level/shoulderplaces.ts', `// M-128: made by tools/level/shoulder.ts: where the struggle on his shoulder can be played.\nimport type { Stand } from '../chases.ts';\n\nexport const PLACES: readonly Stand[] = [\n${out.map((on) => `  ${JSON.stringify(on).replaceAll('"', "'").replace(/'(\w+)':/g, ' $1: ').replaceAll(',', ',').replace('{ ', '{ ').replace('}', ' }')},`).join('\n')}\n];\n`);
