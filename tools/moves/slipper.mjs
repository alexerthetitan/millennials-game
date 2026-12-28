// M-130b: the filmed movements of the slipper's chase (CMU, free to use; the files: github.com/una-dinosauria/cmu-mocap), whole bodies with the
// ways they go, in files of their own: shared/act1/moves. He: `Swat` (124_01, a baseball pitch: the arm back, a long step, hips and chest round,
// the arm last, and he is carried on past it and steps back), `Hurl` (124_02, another, flatter one: a throw with a step). They (76_03, 76_11: somebody told to
// avoid an attacker): `Guard` (hands up before the face, a step back), `Leap` (quick long steps backwards), `Crouch` (down behind the hands, and up);
// `Fake` and `Dash` (78_21, 78_20: a basketball player's feint to one side, and off low past the other).
// In each the body looks along `line`, the way to the other, the hips over the floor's 0 at MIDDLE.
// Run: CMU=<folder with the .bvh files> GLTF=<tools/gltf with node_modules> node tools/moves/slipper.mjs
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ahead, film, io, lay, repo } from './filmed.mjs';

/** `line` is `left` degrees to the left of where the chest looks at LOOKS. */
const takes = {
  sebi: {
    Swat: { of: '124_01', FROM: 2.4, TO: 5.3, MIDDLE: 2.4, LOOKS: 2.4, turned: 63 },
    Hurl: { of: '124_02', FROM: 7.4, TO: 10.2, MIDDLE: 7.4, LOOKS: 7.2, turned: 41 },
  },
  player: {
    Guard: { of: '76_03', FROM: .5, TO: 3, MIDDLE: .5, LOOKS: .5, turned: 0 },
    Leap: { of: '76_11', FROM: .5, TO: 2.4, MIDDLE: .9, LOOKS: .4, turned: 0 },
    Crouch: { of: '76_03', FROM: 5.9, TO: 8.7, MIDDLE: 6.4, LOOKS: 6, turned: 0 },
    // (Their line is the way they run off in the end.)
    Fake: { of: '78_21', FROM: .1, TO: .8, MIDDLE: .1, runs: [.6, 1.7] },
    Dash: { of: '78_20', FROM: .1, TO: 1.9, MIDDLE: .1, runs: [.4, 1.7] },
  },
};
function line(actor, { LOOKS, turned, runs }) {
  if (!runs) return ahead(actor, LOOKS) + turned * Math.PI / 180 - Math.PI / 2;
  const [a, b] = runs.map((t) => { actor.to(t); return actor.at('Hips'); });
  return Math.atan2(-(b.z - a.z), b.x - a.x) - Math.PI / 2;
}
mkdirSync(join(repo, 'shared/act1/moves'), { recursive: true });
const only = process.env.WHO?.split(',');
for (const who of only ?? ['sebi', 'alex', 'rada', 'marica', 'klax']) {
  const file = `shared/act1/moves/${who}.glb`, model = who === 'sebi' ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`;
  // The bones as his other moves have them, without those moves.
  const doc = await io.read(join(repo, who === 'sebi' ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`)), root = doc.getRoot();
  for (const old of root.listAnimations()) { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
  for (const accessor of root.listAccessors()) accessor.dispose();
  await io.write(join(repo, file), doc);
  for (const [name, take] of Object.entries(takes[who === 'sebi' ? 'sebi' : 'player'])) {
    const actor = film(take.of), { FROM, TO, MIDDLE } = take;
    await lay(actor, model, file, name, { FROM, TO, MIDDLE, line: line(actor, take) });
  }
}
