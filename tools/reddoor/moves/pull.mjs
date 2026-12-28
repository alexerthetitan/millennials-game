// M-160: the tug at the box: two people filmed together, one drags the other by the hand and the other holds back (CMU 18_03 and
// 19_03, github.com/una-dinosauria/cmu-mocap; free to use). Lays `Drag` on Sebi and `Dragged` on Alex, the other one straight ahead
// (+z) of each, and one who stumbles into another with the shoulder (22_12 and 23_12, same source): `Bump` and `Bumped`. Keeps the tracks as pull.json: nothing is written into the game's own moves.
// Run: CMU=<folder with the four .bvh> GLTF=<installed tools/gltf> node tools/reddoor/moves/pull.mjs
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { ahead, film, io, lay, repo, toward } from '../../moves/filmed.mjs';

const puller = film('18_03'), held = film('19_03');
// The only shoulder knock there is, two people again: one stumbles into the other with the right shoulder (22_12, 23_12). The one
// who is hit has it on the left there, here on the right: mirrored. Nobody falls in it: the fall is the game's own SlipFallGetUp.
const stumbler = film('22_12'), hit = film('23_12');
const front = (actor, middle) => ahead(actor, middle) - Math.PI / 2;
/** `toward` gives the way to the other; lay() turns that to -x, a quarter more brings it to +z. */
const facing = (a, b, t) => toward(a, b, t) + 1.5 * Math.PI;
const CLIPS = {
  Drag: { actor: puller, who: 'sebi', FROM: .5, TO: 1.6, MIDDLE: .7, line: facing(puller, held, .7) },
  Dragged: { actor: held, who: 'alex', FROM: 1.1, TO: 2.1, MIDDLE: 1.35, line: facing(held, puller, 1.35) },
  Bump: { actor: stumbler, who: 'sebi', FROM: .1, TO: 1.1, MIDDLE: .5, line: front(stumbler, .5) },
  Bumped: { actor: hit, who: 'alex', FROM: .1, TO: 1.1, MIDDLE: .1, line: front(hit, .1), mirror: true },
};
const out = {}, tmp = mkdtempSync(join(tmpdir(), 'm160-')), short = (v) => +v.toFixed(5);
for (const [name, { actor, who, ...how }] of Object.entries(CLIPS)) {
  const dir = who === 'sebi' ? 'shared/sebi/' : 'shared/players/', file = join(tmp, who + '.glb');
  copyFileSync(join(repo, dir, who === 'sebi' ? 'moves.glb' : `moves/${who}.glb`), file);
  await lay(actor, `${dir}phone/${who}.glb`, relative(repo, file), name, how);
  const made = (await io.read(file)).getRoot().listAnimations().find((a) => a.getName() === name);
  out[name] = { from: how.FROM, times: Array.from(made.listSamplers()[0].getInput().getArray(), short),
    tracks: Object.fromEntries(made.listChannels().map((c) => [`${c.getTargetNode().getName()}.${c.getTargetPath() === 'rotation' ? 'quaternion' : 'position'}`,
      Array.from({ length: c.getSampler().getOutput().getCount() }, (_, i) => c.getSampler().getOutput().getElement(i, []).map(short)).flat()])) };
}
rmSync(tmp, { recursive: true });
writeFileSync(join(repo, 'tools/reddoor/moves/pull.json'), JSON.stringify(out) + '\n');
