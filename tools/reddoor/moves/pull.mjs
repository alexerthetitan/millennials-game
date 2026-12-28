// M-160: the tug at the box: two people filmed together, one drags the other by the hand and the other holds back (CMU 18_03 and
// 19_03, github.com/una-dinosauria/cmu-mocap; free to use). Lays `Drag` on Sebi and `Dragged` on Alex, the other one straight ahead
// (+z) of each, and keeps the tracks as pull.json: nothing is written into the game's own moves.
// Run: CMU=<folder with the two .bvh> GLTF=<installed tools/gltf> node tools/reddoor/moves/pull.mjs
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { film, io, lay, repo, toward } from '../../moves/filmed.mjs';

const puller = film('18_03'), held = film('19_03');
/** `toward` gives the way to the other; lay() turns that to -x, a quarter more brings it to +z. */
const facing = (a, b, t) => toward(a, b, t) + 1.5 * Math.PI;
const CLIPS = {
  Drag: { actor: puller, who: 'sebi', FROM: .5, TO: 1.6, MIDDLE: .7, line: facing(puller, held, .7) },
  Dragged: { actor: held, who: 'alex', FROM: 1.1, TO: 2.1, MIDDLE: 1.35, line: facing(held, puller, 1.35) },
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
