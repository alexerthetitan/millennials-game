// M-168: chase 10, the trip on the stairs, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front. For the bake only (scene.ts).
// Alex: Front (135_04: a front kick with the left foot), Over (01_07, mirrored: goes over a bar on a playground, a hand on it and a leg beside it), Drop (01_07: lands from a height, knees bent, and up),
// Dive (128_11: out of a run down onto both hands, the left leg left behind), Rise (140_01: face down, up on his arms; backwards: from hands and knees down onto the chest), Frog (126_06: on his belly, arms reach ahead and pull).
// Sebi: Haul (81_08, mirrored: bent low, drags something heavy backward).
// Run: CMU=<folder with the .bvh> GLTF=<folder with gltf-transform> node tools/moves/rail/films.mjs [FOLDER]
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m168/films'; mkdirSync(join(repo, to), { recursive: true });
const TAKES = {
  Front: ['135_04', 4.2, 5.7], Over: ['01_07', 4.9, 7.5], Drop: ['01_07', 10.7, 12.1],
  Dive: ['128_11', .3, .9, { lies: true }], Rise: ['140_01', .4, 4.9, { lies: true }], Frog: ['126_06', 4, 14, { lies: true }], Haul: ['81_08', 3.4, 11.2],
};
const WHO = { alex: ['Front', 'Over', 'Drop', 'Dive', 'Rise', 'Frog'], sebi: ['Haul'] };
for (const who of (process.env.WHO ?? 'alex sebi').split(' ')) {
  const file = join(to, `${who}.glb`), his = who === 'sebi';
  copyFileSync(join(repo, his ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`), join(repo, file));
  for (const name of WHO[who]) {
    const [from, FROM, TO, more] = TAKES[name], actor = film(from);
    // Some takes have their T-pose off the floor: the size goes by the legs, not by how high the hips are.
    actor.to(0); actor.tall -= Math.min(actor.at('LeftToeBase').y, actor.at('RightToeBase').y) - .03;
    await lay(actor, his ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, mirror: name === 'Haul' || name === 'Over', ...more });
  }
}
