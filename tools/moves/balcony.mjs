// M-164: the balcony: one filmed person for the player (CMU 01_11, climbs about on a climbing frame; see filmed.mjs), looking along the
// model's front with the hips at 0 at the start.
// BalconyClimb (from the floor up onto the sill), BalconyOver (down to a lower bar, both hands on it), BalconyHang (hangs by one hand, the other comes up, hangs by both; leant back, so that the feet, which he had on a bar
// before him, are on the wall under his hands).
// Run: CMU=<folder with the .bvh> node tools/moves/balcony.mjs   (again after pack.mjs; WHO=alex,rada for some of them)
import { ahead, film, lay } from './filmed.mjs';
const CLIPS = { BalconyClimb: ['01_11', 3, 5.4, { floor: .06, fps: 20 }], BalconyOver: ['01_11', 34.7, 35.85, { floor: .06, fps: 20, front: 35.2 }], BalconyHang: ['01_11', 19.9, 24.1, { floor: .06, fps: 15, pitch: 21 * Math.PI / 180, front: 21 }] };
for (const who of (process.env.WHO ?? 'alex').split(',')) for (const [name, [from, FROM, TO, { front = FROM, ...more }]] of Object.entries(CLIPS)) {
  const actor = film(from);
  await lay(actor, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, front) - Math.PI / 2, ...more });
}
