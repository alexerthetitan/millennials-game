// M-169: the scene as clips, from the place shared/act5/fridge/stage.ts gives (SPOT): FridgeSaved, FridgeMissed (each the whole film) for both, FridgeOut for who got away.
// Run: GLTF=<folder with gltf-transform> node tools/moves/fridge/bake.ts (after films.mjs)
import { mkdirSync } from 'node:fs';
import { A, S, alex, sebi, away, run } from './scene.ts'; import { write } from './write.mjs';
import { FILM, OUT, SPOT } from '../../../shared/act5/fridge/fall.ts';
mkdirSync('shared/act5/fridge/moves', { recursive: true });
for (const [F, who, name] of [[A, alex, 'alex'], [S, sebi, 'sebi']] as const) {
  const parts: [string, ReturnType<typeof run>][] = [['FridgeSaved', run(F, who, 0, FILM.end.saved, 'saved')], ['FridgeMissed', run(F, who, 0, FILM.end.missed, 'missed')]];
  if (F === A) parts.push(['FridgeOut', run(F, away, 0, OUT, 'saved')]);
  await write(`shared/act5/fridge/moves/${name}.glb`, parts.map(([clip, f]) => {
    let most = 0, at = ''; f.forEach(({ p, t }, i) => { if (i) for (const k in p.q) { const d = 2 * Math.acos(Math.min(1, Math.abs(p.q[k].dot(f[i - 1].p.q[k])))) * 57.3; if (d > most) { most = d; at = `${k} ${t.toFixed(2)}`; } } });
    console.log(name, clip, f.length, 'most in a frame', most.toFixed(0) + '°', at);
    return [clip, { hips: f.map(({ p }) => [p.h.x - SPOT.x, p.h.y, p.h.z - SPOT.z]), q: Object.fromEntries(Object.keys(f[0].p.q).map((k) => [k, f.map(({ p }) => p.q[k].toArray())])) }]; }));
}
