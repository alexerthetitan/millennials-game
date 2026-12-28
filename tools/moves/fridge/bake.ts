// M-169: the scene as clips, from the place shared/act5/fridge/stage.ts gives (SPOT). Whoever is chased: FridgeSaved, FridgeMissed (each the whole film), FridgeDoor
// (they chose DOOR, until the first ring) and FridgeOut. Sebi: FridgeSaved, the same with everybody (sebi.glb), and FridgeMissed for each of them (sebi_<who>.glb).
// Run, for each of alex, klax, marica, rada: WHO=alex GLTF=<folder with gltf-transform> node tools/moves/fridge/bake.ts (after films.mjs)
import { mkdirSync } from 'node:fs';
import { A, S, WHO, alex, alexDoor, DOOR_ENDS, sebi, away, run } from './scene.ts'; import { write } from './write.mjs';
import { FILM, OUT, SPOT } from '../../../shared/act5/fridge/fall.ts';
mkdirSync('shared/act5/fridge/moves', { recursive: true });
type Part = [string, ReturnType<typeof run>];
const saved = FILM.end.saved, missed = FILM.end.missed, files: [string, Part[]][] = [
  [WHO, [['FridgeSaved', run(A, alex, 0, saved, 'saved')], ['FridgeMissed', run(A, alex, 0, missed, 'missed')], ['FridgeDoor', run(A, alexDoor, 0, DOOR_ENDS, 'saved')], ['FridgeOut', run(A, away, 0, OUT, 'saved')]]],
  ['sebi_' + WHO, [['FridgeMissed', run(S, sebi, 0, missed, 'missed')]]],
  ...WHO === 'alex' ? [['sebi', [['FridgeSaved', run(S, sebi, 0, saved, 'saved')]]] as [string, Part[]]] : []];
for (const [name, parts] of files) await write(`shared/act5/fridge/moves/${name}.glb`, parts.map(([clip, f]) => {
  let most = 0, at = ''; f.forEach(({ p, t }, i) => { if (i) for (const k in p.q) { const d = 2 * Math.acos(Math.min(1, Math.abs(p.q[k].dot(f[i - 1].p.q[k])))) * 57.3; if (d > most) { most = d; at = `${k} ${t.toFixed(2)}`; } } });
  console.log(name, clip, f.length, 'most in a frame', most.toFixed(0) + '°', at);
  return [clip, { hips: f.map(({ p }) => [p.h.x - SPOT.x, p.h.y, p.h.z - SPOT.z]), q: Object.fromEntries(Object.keys(f[0].p.q).map((k) => [k, f.map(({ p }) => p.q[k].toArray())])) }]; }));
