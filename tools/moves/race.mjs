// M-131: the race to the living room's radiator: filmed people for the player and for Sebi (CMU, see filmed.mjs), each looking along the
// model's front with the hips at 0 at the start.
// The player: RacePush (81_06, bends to something as high as a table and pushes it with both hands).
// Both, running round a corner, on the spot (they go as fast as the scene has them): RaceRight (16_53: two steps, .12 s after its start to .62,
// then again), RaceLeft (the same in a mirror). The player: RaceDodge (16_54, a sharp one to the right); RaceDuck (77_09, ducks from something that comes flying).
// Sebi: RaceDive (128_11, running, goes head first over something, rolls and sits up), RaceGrope (20_13, blind man's buff: arms out).
// Run: CMU=<folder with the .bvh> node tools/moves/race.mjs   (again after pack.mjs)
import { ahead, film, lay } from './filmed.mjs';
const RIGHT = ['16_53', .37, 1.02, { course: true }], LEFT = ['16_53', .37, 1.02, { course: true, mirror: true }];
const CLIPS = {
  you: { RaceRight: RIGHT, RaceLeft: LEFT, RaceDodge: ['16_54', .13, 1.09, { course: true }], RaceDuck: ['77_09', 1.75, 2.3], RacePush: ['81_06', 1, 2.6, { fps: 15 }] },
  sebi: { RaceRight: RIGHT, RaceLeft: LEFT, RaceDive: ['128_11', .2, 2.3, { lies: true }], RaceGrope: ['20_13', 1.4, 2] },
};
async function all(clips, model, file) {
  for (const [name, [from, FROM, TO, more]] of Object.entries(clips)) {
    const actor = film(from);
    await lay(actor, model, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, ...more });
  }
}
await all(CLIPS.sebi, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb');
for (const who of ['alex', 'rada', 'marica', 'klax']) await all(CLIPS.you, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`);
