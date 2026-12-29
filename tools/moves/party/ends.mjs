// M-204: the four step into each other's arms and walk slowly to the music, off filmed people (CMU, see ../filmed.mjs), into host/win/moves/*.glb:
// StepIn (104_35, its last steps: from a slow walk to standing; StepInB the same mirrored), Slow and SlowB (104_35 and 37_01, slow walks).
// Run: CMU=<folder with the .bvh> GLTF=<tools/gltf with node_modules> node tools/moves/party/ends.mjs
import { ahead, film, lay } from '../filmed.mjs';
const front = (f, t) => ahead(f, t) - Math.PI / 2, a = film('104_35'), b = film('37_01');
for (const who of ['alex', 'klax', 'marica', 'rada']) {
  const file = `host/win/moves/${who}.glb`, model = `shared/players/phone/${who}.glb`, on = { joints: true, soft: 1 };
  await lay(a, model, file, 'StepIn', { FROM: 5.8, TO: 8.7, MIDDLE: 5.8, line: front(a, 6.4), ...on });
  await lay(a, model, file, 'StepInB', { FROM: 5.8, TO: 8.7, MIDDLE: 5.8, line: front(a, 6.4), mirror: true, ...on });
  await lay(a, model, file, 'Slow', { FROM: 2.1, TO: 5.7, MIDDLE: 2.1, line: front(a, 3.6), ...on });
  await lay(b, model, file, 'SlowB', { FROM: .3, TO: 4, MIDDLE: .3, line: front(b, 2), ...on });
}
