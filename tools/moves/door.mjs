// M-131: the red door: filmed people for the player and for Sebi (CMU, see filmed.mjs), each looking along the model's front with the
// hips at 0 at the start.
// The player: DoorLook (77_04, looks both ways), DoorDive (128_09, runs and dives under something), DoorHush (80_42, both hands up before
// the mouth). Sebi: DoorBend (77_08, bends right down, feels about on the floor, lower still with both hands, and up again), DoorLook (77_04, at its end bent forward), DoorGrab (15_06,
// leans forward and reaches with both hands).
// Run: CMU=<folder with the .bvh> node tools/moves/door.mjs   (again after pack.mjs)
import { ahead, film, lay } from './filmed.mjs';
const CLIPS = {
  you: { DoorLook: ['77_04', .35, 5.1], DoorDive: ['128_09', .5, 1.3, { lies: true }], DoorHush: ['80_42', 1.2, 5.6] },
  sebi: { DoorBend: ['77_08', .75, 4.3, { joints: true, tip: .03 }], DoorLook: ['77_04', .35, 5.2], DoorGrab: ['15_06', .6, 2.3] },
};
async function all(clips, model, file) {
  for (const [name, [from, FROM, TO, more]] of Object.entries(clips)) {
    const actor = film(from);
    // The front along the model's z.
    await lay(actor, model, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, ...more });
  }
}
if (!process.env.PLAYERS) await all(CLIPS.sebi, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb');
for (const who of ['alex', 'rada', 'marica', 'klax']) await all(CLIPS.you, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`);
