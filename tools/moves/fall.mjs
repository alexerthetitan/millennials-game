// M-115a: Sebi pushed from his hammer (CMU, free to use, as shove.mjs): `Stagger` (76_11: thrown back on his feet in quick steps) and
// `Topple` (90_18, the rug pulled from under him: his feet go up and he comes down on his back). In each he looks along the clip's front, the
// hips over the floor's 0 at MIDDLE. Run it again after pack.mjs.
// Run: CMU=<folder with the .bvh files> GLTF=<tools/gltf with node_modules> node tools/moves/fall.mjs
import { ahead, film, lay } from './tug.mjs';

for (const [name, { of, ...how }] of Object.entries({
  Stagger: { of: '76_11', FROM: 1.95, TO: 2.65, MIDDLE: 2.05 },
  Topple: { of: '90_18', FROM: .5, TO: 1.5, MIDDLE: .63, floor: .18 },
})) {
  const actor = film(of);
  await lay(actor, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', name, { ...how, line: ahead(actor, how.MIDDLE) - Math.PI / 2 });
}
