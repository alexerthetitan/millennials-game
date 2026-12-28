// M-159: the new ending: filmed people (CMU, see filmed.mjs) for its first four beats, in files of their own (host/win/moves/): the TV loads
// them with the win scene's people, the phones never. Each looks along the model's front, the hips over the floor's 0 at the start.
// Sebi: Burn (76_05, fights off an insect: arms round the head, bent, turning, staggering), HeadHung (142_05, a slow walk with the head
// hanging; it travels), Pulled (19_05, somebody pulls him along by the arm), Joins (15_04, stands, turns to the others and starts to dance).
// Friends: ChickenA/B (20_01 and 21_01, the chicken dance, filmed as a pair), Twist, Circle, Steps (15_04), Arms (14_17), Fists (80_43), Laugh (13_14), Pull (18_05).
// Run: CMU=<folder with the .bvh> GLTF=<tools/gltf with node_modules> node tools/moves/ending.mjs
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ahead, film, io, lay, repo, toward } from './filmed.mjs';
const { PI } = Math, RAD = PI / 180, DIR = 'host/win/moves';
/** [take, from, till, options]; `face`: the way they look in the film, degrees, where one picture does not say it; `to`: the other of the pair. */
const CLIPS = {
  sebi: { Burn: ['76_05', .5, 7, { soft: 2 }], HeadHung: ['142_05', 3, 12, { face: 180 }], Pulled: ['19_05', .4, 3.4, { to: '18_05', at: .4 }], Joins: ['15_04', 131.2, 139.2, { face: -35 }] },
  friend: { ChickenA: ['20_01', .3, 10.7, { face: -90 }], ChickenB: ['21_01', .3, 10.7, { face: 90 }], Twist: ['15_04', 97, 104, { face: -90 }],
    Circle: ['15_04', 117, 126, { face: -82, spread: .13 }], Steps: ['15_04', 133, 138.6, { face: -14 }], Arms: ['14_17', .4, 5.9, { soft: 1 }], Fists: ['80_43', .5, 5.6, { soft: 1 }], Laugh: ['13_14', .4, 3.4, { soft: 1 }],
    Pull: ['18_05', .4, 3.4, { to: '19_05', at: .4 }] },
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
