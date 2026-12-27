// M-168: the hand through the banister, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front. For the bake only (scene.ts).
// Alex: Strain (81_05: leans into something heavy, one leg far back), Vault (142_20: runs, leaps off the right foot, lands, runs on), Flop (90_16: goes
// down flat on his face), Rise (140_01: face down, up on his arms), Frog (126_06: on his belly, arms reach ahead and pull).
// Sebi: Reaches (15_06: leans forward, both arms out before him), Haul (81_08, mirrored: bent low, drags something heavy backward).
// Run: CMU=<folder with the .bvh> GLTF=<folder with gltf-transform> node tools/moves/rail/films.mjs [FOLDER]
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m168/films'; mkdirSync(join(repo, to), { recursive: true });
const TAKES = {
  Strain: ['81_05', 2.4, 9.4], Vault: ['142_20', 1.9, 4.6], Flop: ['90_16', 2.1, 5, { lies: true }], Rise: ['140_01', .4, 4.9, { lies: true }], Frog: ['126_06', 4, 14, { lies: true }],
  Reaches: ['15_06', 6.6, 10.6], Haul: ['81_08', 3.4, 11.2],
};
const WHO = { alex: ['Strain', 'Vault', 'Flop', 'Rise', 'Frog'], sebi: ['Reaches', 'Haul'] };
for (const who of (process.env.WHO ?? 'alex sebi').split(' ')) {
  const file = join(to, `${who}.glb`), his = who === 'sebi';
  copyFileSync(join(repo, his ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`), join(repo, file));
  for (const name of WHO[who]) {
    const [from, FROM, TO, more] = TAKES[name], actor = film(from);
    // Some takes have their T-pose off the floor: the size goes by the legs, not by how high the hips are.
    actor.to(0); actor.tall -= Math.min(actor.at('LeftToeBase').y, actor.at('RightToeBase').y) - .03;
    await lay(actor, his ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, mirror: name === 'Haul', ...more });
  }
}
