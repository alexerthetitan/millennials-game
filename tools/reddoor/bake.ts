// M-160: the scene as clips for the game (shared/reddoor): each of the four as carrier and in every other place, Sebi and the thermostat for
// each carrier. Run: GLTF=<folder with gltf-transform> node tools/reddoor/bake.ts
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Body } from '../../host/opening/body.ts';
import { Puppet } from '../../host/win/puppet.ts';
import { armsDown } from '../../shared/characters/standing.ts';
import { CLIP_OF, SPOT, times } from '../../shared/reddoor/scene.ts';
import { FPS, repo, write } from '../moves/fridge/write.mjs';
import { hipsOf, prepare } from './shots.ts';

const WHO = ['alex', 'klax', 'marica', 'rada'] as const;
/** Without its pictures: Node cannot open them. */
async function load(file: string) {
  const b = readFileSync(repo + file), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString());
  for (const k of ['materials', 'textures', 'images', 'samplers']) delete json[k];
  for (const m of json.meshes ?? []) for (const p of m.primitives) delete p.material;
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (json[k]) json[k] = json[k].filter((e: string) => !/texture|material/i.test(e));
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
  const head = Buffer.alloc(20), rest = b.subarray(20 + n); b.copy(head, 0, 0, 20); head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12);
  const all = Buffer.concat([head, text, rest]);
  return new Promise<{ scene: T.Group; animations: T.AnimationClip[] }>((ok, no) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as never).parse(all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer, '', ok as never, no));
}
async function person(who: string) {
  const sebi = who === 'sebi', model = await load(sebi ? 'shared/sebi/tv/sebi.glb' : `shared/players/tv/${who}.glb`), more = await load(sebi ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`);
  const clips = [...new Map([...model.animations, ...more.animations].map((c) => [c.name, c])).values()].map((c) => armsDown(who as never, c));
  return { body: new Body(new Puppet(model.scene as never, clips as never), clips, () => {}), clips };
}
interface Track { hips: number[][]; q: Record<string, number[][]> }
const track = (): Track => ({ hips: [], q: {} });
const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
/** As the game plays it: the root stands still on SPOT, the hips have the whole way. */
function sample(it: Track, body: Body) {
  body.root.updateMatrixWorld(true);
  const hips = body.bone('Hips'), rest = body.root.matrixWorld.clone().invert().multiply(hips.parent!.matrixWorld);
  m.copy(hips.matrixWorld).premultiply(new T.Matrix4().makeTranslation(-SPOT.x, 0, -SPOT.z)).premultiply(rest.invert()).decompose(p, q, s);
  it.hips.push(p.toArray());
  body.root.traverse((o) => { if ((o as T.Bone).isBone) (it.q[o.name] ??= []).push((o === hips ? q : o.quaternion).toArray()); });
}
const people = new Map<string, Awaited<ReturnType<typeof person>>>();
for (const who of [...WHO, 'sebi']) people.set(who, await person(who));
const alex = { shove: people.get('alex')!.clips.find((c) => c.name === 'Shove')!, hips: hipsOf(people.get('alex')!.body) };
const sebi = people.get('sebi')!.body, frames = Math.round((times.end - times.hall) * FPS) + 1, first = Math.floor((times.split - times.hall) * FPS), box: Record<string, number[][]> = {};
for (const who of WHO) {
  const { body } = people.get(who)!, stat = new T.Object3D(), clips = CLIP_OF.map((name) => [name, track()] as [string, Track]), his = track(), way: number[][] = [];
  const at = prepare(body, sebi, [], stat, alex), turns = [0, 1, 2].map((place) => prepare(people.get(who === 'alex' ? 'klax' : 'alex')!.body, sebi, [[place, body]], new T.Object3D(), alex));
  for (let i = 0; i < frames; i++) {
    const t = Math.min(times.end - .001, times.hall + i / FPS);
    at(t); sample(clips[0][1], body);
    // (Before he is through the door he stands behind it as he comes.)
    if (i < first) { at(times.split); sample(his, sebi); at(t); } else sample(his, sebi);
    way.push([stat.position.x, stat.position.y, stat.position.z, ...stat.quaternion.toArray()].map((v) => Math.round(v * 1e4) / 1e4));
    turns.forEach((pose, place) => { pose(t); sample(clips[place + 1][1], body); });
  }
  box[who] = way;
  await write(`shared/reddoor/moves/${who}.glb`, clips);
  await write(`shared/reddoor/moves/sebi_${who}.glb`, [['Burst', his]]);
}
writeFileSync(repo + 'shared/reddoor/box.json', JSON.stringify({ fps: FPS, of: box }));
