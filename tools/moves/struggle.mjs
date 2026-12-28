// M-128: the struggle on his shoulder (CMU, free to use, as tug.mjs), over the carry (shoulder/). Theirs: `HangKick` (144_05: a front kick up
// to where the folded knee comes through; the leg and a little of the back are used: on his shoulder that is the leg swung out and the knee into
// his chest), `DropOff` (81_13: a jump backwards off a ledge about as
// high as his shoulder leaves them), `LandTurn` (78_31: a player pivots, low) and `RunOff` (143_03: off at a run).
// His: `LoadSway` (137_16: a drunk loses his balance on one leg and catches himself) and `GutBend` (105_09: he folds over at the waist, on
// one leg, and goes on in unsure steps; of the first part the trunk is used). All look along the model's front in their first picture.
// Theirs go into the carry's file (shared/players/carry), which pack.mjs writes anew.
// Run: CMU=<folder with the .bvh files> node tools/moves/struggle.mjs   (again after shoulder/pack.mjs)
import { ahead, film, lay } from './filmed.mjs';
const MOVES = [
  ['HangKick', '144_05', { FROM: 5.9, TO: 6.6 }],
  ['DropOff', '81_13', { FROM: .95, TO: 1.95, floor: .61, lands: true }],
  ['LandTurn', '78_31', { FROM: 1.45, TO: 2.55 }],
  ['RunOff', '143_03', { FROM: .95, TO: 1.97 }],
];
const front = (actor, at) => ahead(actor, at) - Math.PI / 2;
const drunk = film('137_16');
await lay(drunk, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', 'LoadSway', { FROM: 8.4, TO: 9.7, MIDDLE: 8.4, line: front(drunk, 8.4) });
const folds = film('105_09');
await lay(folds, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', 'GutBend', { FROM: 30.1, TO: 33, MIDDLE: 30.1, line: front(folds, 30.1) });
for (const who of (process.env.WHO ?? 'alex rada marica klax').split(' ')) for (const [name, of, how] of MOVES) { const actor = film(of); await lay(actor, `shared/players/phone/${who}.glb`, `shared/players/carry/${who}.glb`, name, { ...how, MIDDLE: how.FROM, line: front(actor, how.FROM) }); }
