// M-049, M-066: Bunica on floor 2. Reads the cards' folders (read-only) and writes
//   shared/granny/{tv,phone}/granny.glb               "Task 66 files": body, hands, both heads, her clips, and the candle's wax
//   shared/granny/{tv,phone}/possessed-{body,hands}.ktx2   their colours while she is possessed (same UVs)
//   shared/granny/audio/*.m4a, shared/granny/video/*.webm   copied as they are (levelled already), "Task 49 files"
// The two faces are never blended. Her clips turn her forearms' twist bones themselves: she has no driver.
// Run: node tools/granny/pack.mjs   (needs `basisu` and `npm install` in tools/gltf)   SRC=<another copy of "Task 66 files"> OLD=<of "Task 49 files">
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { basis, clips, io, repo, TASK, write } from '../gltf/person.mjs';

const { mergeDocuments, unpartition } = createRequire(join(repo, 'tools', 'gltf', 'package.json'))('@gltf-transform/functions');
const OLD = process.env.OLD ?? join(homedir(), 'Desktop/Brain/Xer/Projects/Millennials/Handoff/Task 49 files');
const OUT = join(repo, 'shared', 'granny');
/** Longest sides; `rdo`: how hard the faces are squeezed. The possessed head is the one that comes close to
 *  the lens: UASTC too, and all of it on the TV's files (a laptop player has them); her kind face, never that near, is 1024. */
const PROFILES = {
  tv: { rdo: 1.5, size: (name, kind) => kind === 'normal' ? 1024 : /3918c86d|Hair$|Possessed/.test(name) ? 2048 : 1024 },
  phone: { rdo: 2, size: (name, kind) => kind === 'normal' ? 512 : 1024 },
};
const CLIPS = ['HeadTurn', 'Run', 'SitDown', 'SitIdle', 'SlamDoor', 'StandUp', 'HandCandle_R'];
const POSSESSED = /07834d2e/;

for (const [profile, { size, rdo }] of Object.entries(PROFILES)) {
  const dir = join(OUT, profile), from = join(TASK, profile);
  mkdirSync(dir, { recursive: true });
  const doc = await io.read(join(from, 'bunica.glb')), root = doc.getRoot();
  mergeDocuments(doc, await io.read(join(OLD, 'Bunica_candle.glb')));
  // One scene: the candle hangs in her hand from the start.
  const [scene, other] = root.listScenes(), socket = root.listNodes().find((node) => node.getName() === 'CandleAt');
  const candle = doc.createNode('Candle');
  for (const child of other.listChildren()) candle.addChild(child);
  other.dispose();
  socket.addChild(candle);
  root.setDefaultScene(scene);
  await doc.transform(unpartition());
  clips(doc, { prefix: /^Bunica_/, keep: CLIPS, twists: true });
  for (const m of root.listMaterials()) {
    if (POSSESSED.test(m.getName())) m.setName('Bunica_Possessed_Face');
    // Every material of hers is at least .75 rough in the game (model.ts): these pictures would do nothing.
    m.setMetallicRoughnessTexture(null);
  }
  await write(doc, join(dir, 'granny.glb'), size, rdo);
  for (const [name, full] of [['body', [2048, 2048]], ['hands', [1024, 512]]]) {
    const map = basis(readFileSync(join(from, `${name}-possessed.jpg`)), full, 'colour', profile === 'tv' ? 2048 : name === 'body' ? 1024 : 512);
    writeFileSync(join(dir, `possessed-${name}.ktx2`), map);
    console.log(profile, 'possessed', name, (map.length / 1e6).toFixed(2), 'MB');
  }
}
for (const [folder, end] of [['audio', '.m4a'], ['video', '.webm']]) {
  mkdirSync(join(OUT, folder), { recursive: true });
  for (const file of readdirSync(OLD).filter((f) => f.endsWith(end))) writeFileSync(join(OUT, folder, file.replace('bunica-', '')), readFileSync(join(OLD, file)));
}
