// M-115a: the pull at the thermostat: people filmed while one drags the other and the other resists (CMU 18_06 with 19_06, 19_03 with
// 18_03; free to use, the files: github.com/una-dinosauria/cmu-mocap, data/018 and data/019). Adds `Tug` (the one who pulls, facing the
// other, both hands on it, the seat back over bent knees) to every player's moves and `Resist` (mirrored: held by the left hand) to
// Sebi's. And `Reel` (76_11, data/076: quick steps backwards): what the pull leaves them with once it is won. Run it again after pack.mjs.
// In both the line between them is the model's x: laid at yaw 0 they stand as in the film, the hips at 0 in the middle of it.
// Run: CMU=<folder with the two .bvh> node tools/moves/tug.mjs   (needs `npm install` in tools/gltf)
import { ahead, film, lay, toward } from './filmed.mjs';
// (The library was here: whoever asks this file for it gets it.)
export * from './filmed.mjs';
if (import.meta.main) {
  const resists = film('19_03'), pulls = film('18_06'), steps = film('76_11');
  const RESIST = { FROM: 1.95, TO: 2.95, MIDDLE: 2.1 }, PULL = { FROM: 1.75, TO: 2.65, MIDDLE: 2.1 }, REEL = { FROM: 2.5, TO: 3.6, MIDDLE: 2.45 };
  const resist = { ...RESIST, line: toward(resists, film('18_03'), RESIST.MIDDLE), mirror: true }, pull = { ...PULL, line: toward(pulls, film('19_06'), PULL.MIDDLE) }, reel = { ...REEL, line: ahead(steps, REEL.MIDDLE) };
  if (!process.env.PLAYERS) await lay(resists, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', 'Resist', resist);
  for (const who of ['alex', 'rada', 'marica', 'klax']) for (const [actor, name, how] of [[pulls, 'Tug', pull], [steps, 'Reel', reel]]) await lay(actor, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`, name, how);
}
