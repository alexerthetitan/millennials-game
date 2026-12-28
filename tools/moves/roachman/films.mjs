// M-167: the tall man of cockroaches and whoever runs from him, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front.
// For the bake only (scene.ts). Zombie (120_22: stands, then drags himself on, arms up) is the tall man, on Sebi's bones; the others the player:
// Stop (104_57: out of a run to a stop), Back (76_11: quick steps backward), Fend (79_88: the right arm goes out ahead), Scare (79_73: both arms
// before the face), Down (113_08: folds over, onto the knees and down).
// Run: CMU=<folder with the .bvh> GLTF=<folder with gltf-transform> node tools/moves/roachman/films.mjs FOLDER
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m167/films'; mkdirSync(join(repo, to), { recursive: true });
const TAKES = { Zombie: ['120_22', 1.2, 10.8], Stop: ['104_57', .15, 3], Back: ['76_11', .45, 4], Fend: ['79_88', 2, 6.5], Scare: ['79_73', .4, 6], Down: ['113_08', .4, 4.5, { lies: true }] };
const WHO = Object.fromEntries(['alex', 'rada', 'marica', 'klax'].map((who) => [who, ['Stop', 'Back', 'Fend', 'Scare', 'Down']])); WHO.sebi = ['Zombie'];
for (const who of (process.env.WHO ?? 'alex sebi').split(' ')) {
  const file = join(to, `${who}.glb`), his = who === 'sebi';
  copyFileSync(join(repo, his ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`), join(repo, file));
  for (const name of WHO[who]) {
    const [from, FROM, TO, more] = TAKES[name], actor = film(from);
    // Some takes have their T-pose off the floor: the size goes by the legs, not by how high the hips are.
    actor.to(0); actor.tall -= Math.min(actor.at('LeftToeBase').y, actor.at('RightToeBase').y) - .03;
    await lay(actor, his ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, ...more });
  }
}
