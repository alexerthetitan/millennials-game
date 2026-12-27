// M-159: the new ending: filmed people (CMU, see filmed.mjs) for its first four beats, in files of their own (host/win/moves/): the TV loads
// them with the win scene's people, the phones never. Each looks along the model's front, the hips over the floor's 0 at the start.
// Sebi: Burn (76_05, fights off an insect: arms round the head, bent, turning, staggering), HeadHung (142_05, a slow walk with the head
// hanging; it travels), Pulled (23_05, somebody lays both hands on his shoulders).
// Friends: ChickenA/B (20_01 and 21_01, the chicken dance, filmed as a pair), Twist, Circle, Steps (15_04), Cheer (79_69), Pull (22_05).
// Run: CMU=<folder with the .bvh> GLTF=<tools/gltf with node_modules> node tools/moves/ending.mjs
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ahead, film, io, lay, repo, toward } from './filmed.mjs';
const { PI } = Math, RAD = PI / 180, DIR = 'host/win/moves';
/** [take, from, till, options]; `face`: the way they look in the film, degrees, where one picture does not say it; `to`: the other of the pair. */
const CLIPS = {
  sebi: { Burn: ['76_05', .5, 7, { soft: 2 }], HeadHung: ['142_05', 3, 12, { face: 180 }], Pulled: ['23_05', .4, 4, { to: '22_05', at: 2.5 }] },
  friend: { ChickenA: ['20_01', .3, 10.7, { face: -90 }], ChickenB: ['21_01', .3, 10.7, { face: 90 }], Twist: ['15_04', 97, 104, { face: -90 }],
    Circle: ['15_04', 117, 126, { face: -82, spread: .13 }], Steps: ['15_04', 133, 138.6, { face: -14 }], Cheer: ['79_69', .8, 4.2, { face: -92, soft: 1 }],
    Pull: ['22_05', .4, 4, { to: '23_05', at: 2.5 }] },
};
await mkdir(join(repo, DIR), { recursive: true });
for (const who of ['sebi', 'alex', 'rada', 'marica', 'klax']) {
  const file = `${DIR}/${who}.glb`, him = who === 'sebi';
  // The bones of the round's moves file, without its clips.
  const doc = await io.read(join(repo, him ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`));
  for (const old of doc.getRoot().listAnimations()) { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
  await io.write(join(repo, file), doc);
  for (const [name, [take, FROM, TO, { face, to, at, ...more } = {}]] of Object.entries(CLIPS[him ? 'sebi' : 'friend'])) {
    const actor = film(take);
    const line = to ? toward(actor, film(to), at) - PI / 2 : (face === undefined ? ahead(actor, FROM) : face * RAD) - PI / 2;
    await lay(actor, him ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM, TO, MIDDLE: FROM, line, joints: true, ...more });
  }
}
