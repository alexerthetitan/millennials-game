// M-145: Sebi takes a player onto his shoulder and carries them off, off filmed people (CMU, see ../filmed.mjs), each looking along the model's front:
// his Heft (115_06: a man bends his knees, takes a load with both arms and rises with it) and Haul (111_36: walks with a load held at the chest);
// theirs Fold (111_17: bends over double and hangs there), Pound (82_16: beats on something above the head with one fist, then the other) and Dash.
// Run: CMU=<folder with the .bvh> node tools/moves/shoulder/films.mjs FOLDER   (for the bake only)
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, lay, repo } from '../filmed.mjs';
const to = process.argv[2] ?? 'logs/m145/films'; mkdirSync(join(repo, to), { recursive: true });
const front = (f, t) => ahead(f, t) - Math.PI / 2, heft = film('115_06'), haul = film('111_36'), fold = film('111_17'), pound = film('82_16');
const his = join(to, 'sebi.glb'); copyFileSync(join(repo, 'shared/sebi/moves.glb'), join(repo, his));
await lay(heft, 'shared/sebi/phone/sebi.glb', his, 'Heft', { FROM: .2, TO: 2.1, MIDDLE: .2, line: front(heft, .2) });
haul.to(8.2); const a = haul.at('Hips'); haul.to(11.4); const b = haul.at('Hips').sub(a);
await lay(haul, 'shared/sebi/phone/sebi.glb', his, 'Haul', { FROM: 7.85, TO: 11.7, MIDDLE: 7.85, line: Math.atan2(-b.z, b.x) - Math.PI / 2 });
for (const who of (process.env.WHO ?? 'alex rada marica klax').split(' ')) {
  const file = join(to, `${who}.glb`), model = `shared/players/phone/${who}.glb`; if (!existsSync(join(repo, file))) copyFileSync(join(repo, `shared/players/moves/${who}.glb`), join(repo, file));
  await lay(fold, model, file, 'Fold', { FROM: .05, TO: 2.2, MIDDLE: .05, line: front(fold, .05) });
  await lay(pound, model, file, 'Pound', { FROM: 5.4, TO: 8.2, MIDDLE: 5.4, line: front(pound, 5.4) });
}
