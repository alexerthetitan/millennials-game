// M-131: the race to the living room's radiator: filmed people for the player and for Sebi (CMU, see filmed.mjs), each looking along the
// model's front with the hips at 0 at the start.
// The player: RacePush (81_06, bends to something as high as a table and pushes it with both hands).
// Both, running round a corner, on the spot (they go as fast as the scene has them): RaceRight (16_53: two steps, .12 s after its start to .62,
// then again), RaceLeft (the same in a mirror).
// RaceKick (144_05, a kick to the front with the right foot; that leg lower than the film's: a coffee table's edge); RaceWary (76_03, keeps out of an attacker's reach: arms up, from foot to foot).
// Sebi: RaceReach (81_05, bends forward over something as high as a table, one foot before the other, and goes on into it; his pelvis not as far down: he reaches for somebody who stands); RaceDive (128_11, running, goes head first over something, rolls and sits up; the right leg, which steps under him there, stays behind him: a table has it).
// Run: CMU=<folder with the .bvh> node tools/moves/race.mjs   (again after pack.mjs)
import { ahead, film, lay } from './filmed.mjs';
const RIGHT = ['16_53', .37, 1.02, { course: true }], LEFT = ['16_53', .37, 1.02, { course: true, mirror: true }];
const CLIPS = {
  you: { RaceRight: RIGHT, RaceLeft: LEFT, RacePush: ['81_06', 1, 2.6, { fps: 15 }],
    RaceKick: ['144_05', .8, 2.1, { low: { RightUpperLeg: [[.1, 0], [.25, 14], [.35, 29], [.5, 30], [.75, 0]], RightLowerLeg: [[.1, 0], [.25, 0], [.4, 14], [.5, 12], [.7, 0]] } }], RaceWary: ['76_03', 1.9, 4.9] },
  sebi: { RaceRight: RIGHT, RaceLeft: LEFT, RaceDive: ['128_11', .2 - 4 / 30, 2.3, { lies: true, MIDDLE: .2, low: Object.fromEntries(['RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'RightToes'].map((bone) => [bone, [[0, 10], [.13, 30], [.4, 28], [.62, 0]]])) }], RaceReach: ['81_05', 1, 5.1, { fps: 15, low: { Hips: [[0, -20], [.2, -31], [.4, -40], [.6, -45], [1.4, -39], [2.7, -27], [3.8, -42]] } }] },
};
async function all(clips, model, file) {
  for (const [name, [from, FROM, TO, more]] of Object.entries(clips)) {
    const actor = film(from);
    await lay(actor, model, file, name, { FROM, TO, MIDDLE: FROM, line: ahead(actor, FROM) - Math.PI / 2, ...more });
  }
}
await all(CLIPS.sebi, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb');
for (const who of ['alex', 'rada', 'marica', 'klax']) await all(CLIPS.you, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`);
