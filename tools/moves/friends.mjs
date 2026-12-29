// M-200: the friend in the bed: `Lie`, a man filmed while he lies on his back (CMU 113_08, free to use; see filmed.mjs), the feet along
// the model's front, a little leant for the feet to lie as low as the back, in files of their own (shared/friends/moves/).
// Run: CMU=<folder with the .bvh> GLTF=<tools/gltf with node_modules> node tools/moves/friends.mjs
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { film, io, lay, repo } from './filmed.mjs';

const DIR = 'shared/friends/moves';
await mkdir(join(repo, DIR), { recursive: true });
for (const who of ['alex', 'rada', 'marica', 'klax']) {
  const file = `${DIR}/${who}.glb`;
  // The bones of the round's moves file, without its clips.
  const doc = await io.read(join(repo, `shared/players/moves/${who}.glb`));
  for (const old of doc.getRoot().listAnimations()) { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
  await io.write(join(repo, file), doc);
  await lay(film('113_08'), `shared/players/phone/${who}.glb`, file, 'Lie', { FROM: 4.6, TO: 9, MIDDLE: 7, line: -Math.PI, fps: 15, floor: 0, joints: true, soft: 1, pitch: .047 });
}
