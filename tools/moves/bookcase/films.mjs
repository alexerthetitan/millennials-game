// M-145: what the players do in the bake, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front, the hips at 0 at the start:
// Dash (104_57: a run that comes to a stand: 4 m/s and three steps a second at first), and Yank1 to Yank3 (18_06, three goes of a man who takes hold of
// something at his chest with both hands and hangs his weight back on it, the feet braced before him).
// Run: CMU=<folder with the .bvh> node tools/moves/bookcase/films.mjs FOLDER   (writes FOLDER/<who>.glb, for the bake only)
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m145/films'; mkdirSync(join(repo, to), { recursive: true });
const run = film('104_57'), pull = film('18_06');
const YANKS = [[1.6, 3.1], [4.95, 6.4], [8.35, 9.95]];
for (const who of (process.env.WHO ?? 'alex rada marica klax').split(' ')) {
  const file = join(to, `${who}.glb`); copyFileSync(join(repo, `shared/players/moves/${who}.glb`), join(repo, file));
  await lay(run, `shared/players/phone/${who}.glb`, file, 'Dash', { FROM: .05, TO: 2.2, MIDDLE: .05, line: ahead(run, .3) - Math.PI / 2 });
  for (const [i, [FROM, TO]] of YANKS.entries()) {
    // Forward is where both hands are at the full stretch.
    pull.to(FROM + .6); const h = pull.at('Hips'), m = pull.at('LeftHand').add(pull.at('RightHand')).multiplyScalar(.5).sub(h);
    await lay(pull, `shared/players/phone/${who}.glb`, file, `Yank${i + 1}`, { FROM, TO, MIDDLE: FROM, line: Math.atan2(-m.z, m.x) - Math.PI / 2 });
  }
}
