// M-204: Adiță at the party, off filmed people (CMU, see ../filmed.mjs): Sways (91_09, a drunk man's walk: he stands, sways and looks up before he
// turns) and Swig (28_11, both hands come up, the head goes far back for four seconds and down again, on the spot): before.ts puts the bottle
// to his mouth over it, in the left hand, the one on the outside of Sebi's shoulder.
// Run: see make.sh
import { copyFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { ahead, film, io, lay, repo } from '../filmed.mjs';
const { prune } = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'))('@gltf-transform/functions');
const file = 'host/win/moves/adita.glb', model = 'shared/adita/phone/adita.glb', front = (f, t) => ahead(f, t) - Math.PI / 2;
copyFileSync(join(repo, 'shared/adita/moves.glb'), join(repo, file));
const sways = film('91_09'), swig = film('28_11');
await lay(sways, model, file, 'Sways', { FROM: 17.4, TO: 25, MIDDLE: 17.4, line: front(sways, 18.4), joints: true, soft: 1 });
await lay(sways, model, file, 'Stands', { FROM: .6, TO: 4.2, MIDDLE: .6, line: front(sways, 1), joints: true, soft: 1 });
await lay(swig, model, file, 'Swig', { FROM: 25.7, TO: 32.2, MIDDLE: 26, line: front(swig, 27.2), joints: true, soft: 1 });
// His round's own clips came along with the skeleton: out again.
const doc = await io.read(join(repo, file));
for (const it of doc.getRoot().listAnimations()) if (!['Sways', 'Stands', 'Swig'].includes(it.getName())) { for (const x of [...it.listChannels(), ...it.listSamplers()]) x.dispose(); it.dispose(); }
await doc.transform(prune({ keepLeaves: true }));
await io.write(join(repo, file), doc);
console.log(file, Math.round(statSync(join(repo, file)).size / 1024) + ' KB');
