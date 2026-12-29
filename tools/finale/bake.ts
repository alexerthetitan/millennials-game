// M-197: the finale as clips for the game (shared/last): each of the four in every part they can have, Sebi, and the thermostat in each one's hands.
// Run: CLIPS=<folder of bake.mjs' result> GLTF=<folder with gltf-transform> node tools/finale/bake.ts
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Body } from '../../host/opening/body.ts';
import { Puppet } from '../../host/win/puppet.ts';
import { armsDown } from '../../shared/characters/standing.ts';
import { CLIPS, HIS_OWN, ROLES, SPOT, type ClipName, type Role } from '../../shared/last/scene.ts';
import { HINGE, LEAF } from '../../shared/act5/fridge/fall.ts';
import { FPS, repo, write } from '../moves/fridge/write.mjs';
import { createBacks, leafOf, SHOTS, type Set as Scene } from './shots.ts';

const WHO = ['alex', 'klax', 'marica', 'rada'] as const, FILMED = process.env.CLIPS ?? repo + 'logs/m197/moves';
/** Without its pictures: Node cannot open them. */
async function load(file: string) {
  const b = readFileSync(file), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString());
  for (const k of ['materials', 'textures', 'images', 'samplers']) delete json[k];
  for (const m of json.meshes ?? []) for (const p of m.primitives) delete p.material;
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (json[k]) json[k] = json[k].filter((e: string) => !/texture|material/i.test(e));
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
  const head = Buffer.alloc(20), rest = b.subarray(20 + n); b.copy(head, 0, 0, 20); head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12);
  const all = Buffer.concat([head, text, rest]);
  return new Promise<{ scene: T.Group; animations: T.AnimationClip[] }>((ok, no) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as never).parse(all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer, '', ok as never, no));
}
/** The fridge's own film (tools/moves/fridge): `Bursts` and `Pull` end in it. */
const FRIDGE = (who: string) => `shared/act5/fridge/moves/${who}.glb`;
async function person(who: string) {
  const sebi = who === 'sebi', files = sebi ? [repo + 'shared/sebi/moves.glb', `${FILMED}/sebi.glb`, repo + FRIDGE('sebi')] : [`${repo}shared/players/moves/${who}.glb`, `${FILMED}/${who}.glb`, repo + FRIDGE(who)], model = await load(repo + (sebi ? 'shared/sebi/tv/sebi.glb' : `shared/players/tv/${who}.glb`));
  const clips = [...new Map([...model.animations, ...(await Promise.all(files.map(load))).flatMap((it) => it.animations)].map((c) => [c.name, c])).values()].map((c) => armsDown(who as never, c));
  return new Body(new Puppet(model.scene as never, clips as never), clips, () => {});
}
interface Track { hips: number[][]; q: Record<string, number[][]> }
const track = (): Track => ({ hips: [], q: {} }), m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
/** As the game plays it: the root stands still on SPOT, the hips have the whole way. */
function sample(it: Track, body: Body) {
  body.root.updateMatrixWorld(true);
  const hips = body.bone('Hips'), rest = body.root.matrixWorld.clone().invert().multiply(hips.parent!.matrixWorld);
  m.copy(hips.matrixWorld).premultiply(new T.Matrix4().makeTranslation(-SPOT.x, 0, -SPOT.z)).premultiply(rest.invert()).decompose(p, q, s);
  it.hips.push(p.toArray());
  body.root.traverse((o) => { if ((o as T.Bone).isBone) (it.q[o.name] ??= []).push((o === hips ? q : o.quaternion).toArray()); });
}
const round = (v: number) => Math.round(v * 1e3) / 1e3, spot = (o: T.Object3D) => [...o.position.toArray(), ...o.quaternion.toArray()].map(round);
let where: Record<string, number> = {};
/** How many points of their skin are inside the fridge's leaf (fall.ts, HINGE and LEAF), open so far: nobody shuts it through themselves. (Fingers close on its edge.) */
function inLeaf(b: Body, open: number) {
  const c = Math.cos(open), n = Math.sin(open), v = new T.Vector3(); let count = 0; where = {};
  b.root.updateMatrixWorld(true);
  b.root.traverse((o) => { const mesh = o as T.SkinnedMesh; if (!mesh.isSkinnedMesh) return; mesh.skeleton.update(); const all = mesh.geometry.attributes.position.count;
    for (let i = 0; i < all; i += 5) { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); const x = v.x - HINGE.x, z = v.z - HINGE.z, l = -x * c + z * n, k = -x * n - z * c; if (v.y > LEAF.low && v.y < LEAF.high && l > 0 && l < LEAF.long && k > -LEAF.outer && k < LEAF.inner) { const bone = mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(i)].name; if (/Index|Middle|Ring|Little|Thumb/.test(bone)) continue; count++; where[bone] = (where[bone] ?? 0) + 1; } } });
  return count;
}
const through = new Map<string, number>();
const people = new Map<string, Body>(); for (const who of [...WHO, 'sebi']) people.set(who, await person(who));
const sebi = people.get('sebi')!, his = new Map<ClipName, Track>(), at: Record<string, number[][]> = {}, neck: Record<string, number[]> = {}, names = Object.keys(CLIPS) as ClipName[];
for (const who of WHO) {
  const others = WHO.filter((it) => it !== who).map((it) => people.get(it)!), me = people.get(who)!, mine: [string, Track][] = [], hisOwn: [string, Track][] = [], backs = createBacks(who, me);
  backs(me, 1.4, []); const n = me.spot('Neck'); neck[who] = [round(n.y), round(n.z)];
  for (const name of names) for (const role of ROLES[name]) {
    const cast: Record<Role, Body> = { a: others[0], f: others[1], g: others[2], [role]: me }, of = track(), him = track(), way: number[][] = [];
    // (The door's poses are worked out for one body: the others there are only seen by name.)
    const scene: Scene = { ...cast, who, sebi, neck: n, backs: role === 'a' ? backs : () => {}, at: { a: new T.Object3D(), f: new T.Object3D(), s: new T.Object3D() } };
    const frames = Math.round(CLIPS[name] * FPS) + 1;
    for (let i = 0; i < frames; i++) {
      const sec = Math.min(CLIPS[name] - .001, i / FPS); SHOTS[name](scene, sec); sample(of, me); sample(him, sebi);
      if (name === 'Place' || name === 'Bursts' || name === 'Pull') { const n = inLeaf(me, leafOf(name, sec)); if (n > 3) { const key = `${name}_${role} ${who}`; through.set(key, Math.max(through.get(key) ?? 0, n)); if (process.env.LEAF) console.log(key, sec.toFixed(2), n, JSON.stringify(where)); } }
      if (i % 2 === 0) { if (role !== 'g') way.push(spot(scene.at[role])); if (name === 'Back' && role === 'a' && who === 'alex') (at['Back_s'] ??= []).push(spot(scene.at.s)); }
    }
    mine.push([name + '_' + role, of]);
    if (role !== 'g' && way.some((v) => v[0])) at[`${name}_${role}_${who}`] = way;
    if (role === 'a') { if (HIS_OWN.has(name)) hisOwn.push([name, him]); else if (who === 'alex') his.set(name, him); }
  }
  await write(`shared/last/moves/${who}.glb`, mine); await write(`shared/last/moves/sebi_${who}.glb`, hisOwn);
}
await write('shared/last/moves/sebi.glb', [...his]);
writeFileSync(repo + 'shared/last/box.json', JSON.stringify({ fps: FPS / 2, neck, at }));
console.log('through the fridge\'s leaf (most points at once):', Object.fromEntries(through));
console.log(neck);
