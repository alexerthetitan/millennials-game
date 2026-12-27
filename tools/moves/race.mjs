// M-131: the race to the living room's radiator: filmed people for the player and for Sebi (CMU, see filmed.mjs), each looking along the
// model's front with the hips at 0 at the start.
// The player: RacePush (81_06, bends to something as high as a table and pushes it with both hands).
// Sebi: RaceDive (128_11, running, goes head first over something, rolls and sits up), RaceGrope (20_13, blind man's buff: arms out).
// Run: CMU=<folder with the .bvh> node tools/moves/race.mjs   (again after pack.mjs)
import { ahead, film, lay } from './filmed.mjs';
// 77_16 (gets up from the floor, ready for anything): its first frame has the hips down there; as tall as in another film of the same man.
const LAID = film('77_16').tall - film('77_04').tall;
const CLIPS = {
  you: { RacePush: ['81_06', 1, 2.6, { fps: 15 }], RaceFeint: ['77_16', 4.6, 5.4, { floor: LAID }] },
  sebi: { RaceDive: ['128_11', .2, 2.3, { lies: true }], RaceGrope: ['20_13', 1.4, 2], RaceFeint: ['77_16', 4.6, 5.4, { floor: LAID }] },
};
async function all(clips, model, file) {
  for (const [name, [from, FROM, TO, more]] of Object.entries(clips)) {
    const actor = film(from);
    await lay(actor, model, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, ...more });
  }
}
await all(CLIPS.sebi, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb');
for (const who of ['alex', 'rada', 'marica', 'klax']) await all(CLIPS.you, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`);
