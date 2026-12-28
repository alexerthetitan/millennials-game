// M-168: chase 10, the trip on the stairs, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front. For the bake only (scene.ts).
// Run: CMU=<folder with the .bvh> GLTF=<folder with gltf-transform> node tools/moves/rail/films.mjs [FOLDER]
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m168/films-b2'; mkdirSync(join(repo, to), { recursive: true });
// Keep vertical travel even when both feet leave the ground. Orient each take
// by the chest at a reference frame (the approach, or the end of the fall).
const TAKES = {
  // Down real stairs, one foot to a step: from the right foot's touch at 14.07 to its next at 15.5 the whole cycle.
  Down: ['114_09', 13.5, 16.1, 14.5],
  Pitch: ['104_13', 3.5, 4.55, 3.96],
  Snap: ['74_05', 1.1, 2.45, 1.23, { mirror: true }],
  Hurdle: ['127_26', .1, 1.96, .8, { mirror: true }],
  Prone: ['90_16', 3.2, 5.96, 4],
  Climb: ['114_08', 1.6, 4.9, 3],
  Brace: ['23_03', .04, 4.3, .8],
  Knock: ['90_18', .4, 3.25, .6],
  Rise: ['140_01', .4, 4.9, .4],
  Scramble: ['77_16', .65, 2.67, 1.8],
  // Held by the ankle he pulls, hops and folds forward; the other foot kicks from the ground; on hands and knees.
  Yank: ['104_13', 2.2, 3.05, 2.45],
  SnapR: ['74_05', 1.1, 2.45, 1.23],
  Crawl: ['111_03', 3.9, 9.4, 6],
  // Thrown back he sits, brings his hands to his face, and tries to get up.
  Weeps: ['79_72', .6, 6, 1],
  Sits: ['22_03', .1, 6.6, .5],
  Leans: ['22_02', .5, 2.4, .6],
  Haul: ['81_08', 3.4, 11.2, 3.4, { mirror: true }],
};
const WHO = { alex: ['Down', 'Pitch', 'Snap', 'Hurdle', 'Prone', 'Rise', 'Scramble', 'Yank', 'SnapR', 'Crawl'], sebi: ['Climb', 'Brace', 'Knock', 'Haul', 'Sits', 'Leans', 'Weeps'] };
for (const who of (process.env.WHO ?? 'alex rada marica klax sebi').split(' ')) {
  const file = join(to, `${who}.glb`), his = who === 'sebi';
  copyFileSync(join(repo, his ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`), join(repo, file));
  for (const name of WHO[his ? 'sebi' : 'alex']) {
    const [from, FROM, TO, facing, more] = TAKES[name], actor = film(from);
    // Some takes have their T-pose off the floor: the size goes by the legs, not by how high the hips are.
    actor.to(0); actor.tall -= Math.min(actor.at('LeftToeBase').y, actor.at('RightToeBase').y) - .03;
    await lay(actor, his ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, facing) - Math.PI / 2, lies: name !== 'Haul', joints: true, ...more });
  }
}
