// M-165: held by the ankle, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front. For the bake only (scene.ts).
// Flop (90_16: goes down flat on his face), Rise (140_01: lies face down, comes up on his arms, all fours, stands), Frog (126_06: on his belly,
// arms reach ahead and pull, both legs drawn up and kicked out), Haul (81_08: bent low, drags something heavy backward), Leap (128_11: dives).
// Sebi's Flop and Haul are mirrored: his right hand is the one that reaches.
// Run: CMU=<folder with the .bvh> GLTF=<folder with gltf-transform> node tools/moves/ankle/films.mjs FOLDER
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m165/films'; mkdirSync(join(repo, to), { recursive: true });
const TAKES = {
  Flop: ['90_16', 2.1, 5, { lies: true }], Rise: ['140_01', .4, 4.9, { lies: true }], Frog: ['126_06', 4, 14, { lies: true }], Haul: ['81_08', 3.4, 11.2], Leap: ['128_11', .1, 1.1, { lies: true }],
};
const WHO = { alex: ['Flop', 'Rise', 'Frog'], rada: ['Flop', 'Rise', 'Frog'], marica: ['Flop', 'Rise', 'Frog'], klax: ['Flop', 'Rise', 'Frog'], sebi: ['Flop', 'Rise', 'Haul', 'Leap'] };
for (const who of (process.env.WHO ?? 'alex sebi').split(' ')) {
  const file = join(to, `${who}.glb`), his = who === 'sebi';
  copyFileSync(join(repo, his ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`), join(repo, file));
  for (const name of WHO[who]) {
    const [from, FROM, TO, more] = TAKES[name], actor = film(from);
    // Some takes have their T-pose off the floor: the size goes by the legs, not by how high the hips are.
    actor.to(0); actor.tall -= Math.min(actor.at('LeftToeBase').y, actor.at('RightToeBase').y) - .03;
    await lay(actor, his ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, mirror: his && (name === 'Flop' || name === 'Haul'), ...more });
  }
}
