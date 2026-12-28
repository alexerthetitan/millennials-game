// M-166: the stairs, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front. For the bake only (scene.ts).
// Climb (83_32: up real steps of 17 cm, one full cycle and a bit), Stumble (104_13), Haul (81_08: bends down to something heavy), Rise (140_01: up from his hands and knees).
// Run: CMU=<folder with the .bvh> GLTF=<folder with gltf-transform> node tools/moves/stairs/films.mjs FOLDER
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m166/films'; mkdirSync(join(repo, to), { recursive: true });
const TAKES = { Climb: ['83_32', 4.3, 7.2, { floor: 0 }], Stumble: ['104_13', .1, +(process.env.STO ?? 4)], Haul: ['81_08', 2.2, 6], Rise: ['140_01', .4, 4.9, { lies: true }] };
for (const who of (process.env.WHO ?? 'alex sebi').split(' ')) {
  const file = join(to, `${who}.glb`), his = who === 'sebi';
  copyFileSync(join(repo, his ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`), join(repo, file));
  for (const [name, [from, FROM, TO, more]] of Object.entries(TAKES)) {
    const actor = film(from);
    actor.to(0); actor.tall -= Math.min(actor.at('LeftToeBase').y, actor.at('RightToeBase').y) - .03;
    await lay(actor, his ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, ...more });
  }
}
