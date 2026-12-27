// M-128: the struggle on his shoulder (CMU, free to use, as tug.mjs), over the carry (shoulder/). Theirs: `HangKick` (126_06: a butterfly
// swimmer, back and legs whipping; only those are used), `LandTurn` (69_36: backwards and round) and `RunOff` (143_03: off at a run).
// His: `LoadSway` (137_16: a drunk loses his balance on one leg and catches himself). All look along the model's front in their first picture.
// Run: CMU=<folder with the .bvh files> node tools/moves/struggle.mjs   (again after pack.mjs)
import { ahead, film, lay } from './filmed.mjs';
const MOVES = [
  ['HangKick', '126_06', { FROM: 3.2, TO: 4.5, lies: true }],
  ['LandTurn', '69_36', { FROM: 1.3, TO: 3.5 }],
  ['RunOff', '143_03', { FROM: .95, TO: 1.97 }],
];
const front = (actor, at) => ahead(actor, at) - Math.PI / 2;
const drunk = film('137_16');
await lay(drunk, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', 'LoadSway', { FROM: 8.4, TO: 9.7, MIDDLE: 8.4, line: front(drunk, 8.4) });
for (const who of (process.env.WHO ?? 'alex rada marica klax').split(' ')) for (const [name, of, how] of MOVES) { const actor = film(of); await lay(actor, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`, name, { ...how, MIDDLE: how.FROM, line: front(actor, how.FROM) }); }
