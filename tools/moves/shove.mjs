// M-115a: the hammer scene's filmed movements (CMU, free to use; the files: github.com/una-dinosauria/cmu-mocap), laid on the four
// players like tug.mjs lays the pull. `Shove` (79_30, pushing a swing: both hands drawn in to the chest and thrown out), `Reach` (15_06:
// leaning in with the arms out and back up again), `Stumble` (76_11: quick steps backwards). In each the body looks
// along its front, the hips over the floor's 0 at MIDDLE. Run it again after pack.mjs.
// Run: CMU=<folder with the .bvh files> GLTF=<tools/gltf with node_modules> node tools/moves/shove.mjs
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { ahead, EXTMeshoptCompression, film, io, lay, repo } from './tug.mjs';
const { prune } = createRequire(join(process.env.GLTF ?? join(repo, 'tools/gltf'), 'x.js'))('@gltf-transform/functions');

const front = (actor, middle) => ahead(actor, middle) - Math.PI / 2;
for (const [name, { of, ...how }] of Object.entries({
  Shove: { of: '79_30', FROM: 2.4, TO: 3.3, MIDDLE: 2.5 },
  Reach: { of: '15_06', FROM: 6.3, TO: 7.4, MIDDLE: 7.3 },
  Stumble: { of: '76_11', FROM: 2.5, TO: 3.6, MIDDLE: 2.45 },
})) {
  const actor = film(of), way = { ...how, line: front(actor, how.MIDDLE) };
  for (const who of ['alex', 'rada', 'marica', 'klax']) await lay(actor, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`, name, way);
}
// The pull of both men at the thermostat went out with this scene: its clips too (`Reel` stays, M-130 plays it).
for (const [file, name] of [['shared/sebi/moves.glb', 'Resist'], ...['alex', 'rada', 'marica', 'klax'].map((who) => [`shared/players/moves/${who}.glb`, 'Tug'])]) {
  const doc = await io.read(join(repo, file)), clip = doc.getRoot().listAnimations().find((it) => it.getName() === name);
  if (!clip) continue;
  for (const it of [...clip.listChannels(), ...clip.listSamplers(), clip]) it.dispose();
  await doc.transform(prune({ keepLeaves: true }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(repo, file), doc);
}
