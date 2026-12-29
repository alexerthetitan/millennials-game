// M-198: what a friend does in somebody else's chase (CMU, free to use), laid on the four players as act1.mjs lays Sebi's: `Knock` (82_16, from the first
// blow on: a fist on the front door) and `Toss` (111_33: a step and an overhand throw). Run it again after slipper.mjs.
// Run: CMU=<folder with the .bvh files> GLTF=<tools/gltf with node_modules> node tools/moves/friend.mjs
import { ahead, film, lay } from './filmed.mjs';
const takes = { Knock: { of: '82_16', FROM: 5.3, TO: 6.2, MIDDLE: 5.6, spread: .36, fps: 20 }, Toss: { of: '111_33', FROM: 1, TO: 3, MIDDLE: 1.2, fps: 20 } };
for (const [name, { of, ...how }] of Object.entries(takes)) {
  const actor = film(of), way = { ...how, line: ahead(actor, how.MIDDLE) - Math.PI / 2 };
  for (const who of ['alex', 'rada', 'marica', 'klax']) await lay(actor, `shared/players/phone/${who}.glb`, `shared/act1/moves/${who}.glb`, name, way);
}
