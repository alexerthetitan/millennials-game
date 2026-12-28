// M-192: what Sebi does as the film of the Santas ends: on his knees over them (CMU 23_03, as in the film), he looks at whoever stands down at the
// building's door, and gets up. FILM=<the film's src-v2> GLTF=<tools/gltf> node tools/santas/feast.ts → shared/santas/sebi.glb
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { withMoves } from '../../shared/characters/moves.ts';
import { DOOR_EYES, FEAST } from '../../shared/santas/after.ts';
import { LANDING } from '../../shared/level/apartment.ts';
// @ts-expect-error no types
import { write, FPS } from '../moves/rail/write.mjs';
type Any = any;
(globalThis as Any).self ??= globalThis;
await (MeshoptDecoder as Any).ready;
const FILM = process.env.FILM!, repo = join(import.meta.dirname, '..', '..'), { Char, V, turn, limb, look, play, graft, ss, blend } = await import(join(FILM, 'rig.ts')) as Any;
async function read(file: string) {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString());
  for (const k of ['textures', 'images', 'samplers']) delete j[k];
  j.materials = (j.materials ?? []).map((m: Any) => ({ name: m.name }));
  for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = (j[k] ?? []).filter((x: string) => /meshopt|quantization/.test(x));
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]);
  const h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + t.length + b.length - 20 - n, 8); h.writeUInt32LE(t.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  const o = Buffer.concat([h, t, b.subarray(20 + n)]);
  return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as Any).parseAsync(o.buffer.slice(o.byteOffset, o.byteOffset + o.length) as ArrayBuffer, '');
}
const g = await read(join(repo, 'shared/sebi/phone/sebi.glb')), sebi = new Char(g.scene, withMoves(g.animations, (await read(join(repo, 'shared/sebi/moves.glb'))).animations));
const kneel = JSON.parse(readFileSync(join(FILM, 'clips.json'), 'utf8')).Kneel, FINGERS = /Thumb|Index|Middle|Ring|Little/;
const own = (() => { sebi.place(FEAST.x - LANDING.x, 0, FEAST.z - LANDING.z, FEAST.yaw * 180 / Math.PI); return sebi.own(V(DOOR_EYES.x - LANDING.x, DOOR_EYES.y, DOOR_EYES.z - LANDING.z)); })();
/** Where the filmed man begins to get up, and where he stands. */
const UP = 3.3, STANDS = 4.14;
function pose(t: number) {
  const { looks, rises } = FEAST, seen = ss(looks, looks + .55, t), up = Math.max(0, t - rises), stands = ss(0, .8, up);
  // On his knees he sways; from there into the filmed rise.
  const p = up <= 0 ? play(kneel, 1.6 + .25 * Math.sin(t * 1.3)) : blend(sebi, play(kneel, 1.6 + .25 * Math.sin(rises * 1.3)), play(kneel, Math.min(STANDS, UP + up)), ss(0, .3, up));
  const chew = Math.sin(t * 9), tear = Math.max(0, Math.sin(t * 2.6)) ** 3, bows = 1 - stands;
  turn(sebi, p, 'Spine', (20 * (1 - .5 * seen) + 4 * tear * (1 - seen)) * bows); turn(sebi, p, 'Chest', 12 * (1 - .7 * seen) * bows);
  const m = sebi.at(p, 'Head').add(V(0, .03, .16).applyQuaternion(sebi.d(p, 'Head')));
  for (const [side, k] of [['Left', 1], ['Right', -1]] as const) {
    const low = V(k * .12, .34, .52), high = m.clone().add(V(k * .05, -.06, .02));
    limb(sebi, p, 'Arm', side, low.lerp(high, ss(.15, .7, Math.sin(t * 2.6 + (k > 0 ? 0 : .35)) * .5 + .5) * (1 - seen * .85)), V(k, -.4, -.1), undefined, 1 - ss(0, .45, up));
  }
  for (const side of ['Left', 'Right']) graft(sebi, p, sebi.clip('HandGrip_' + side[0], .5 * sebi.acts['HandGrip_' + side[0]].duration, false), (n: string) => n.startsWith(side) && FINGERS.test(n), side + 'Hand');
  turn(sebi, p, 'Head', (14 + 5 * chew) * (1 - seen));
  // The shoulders come round with the head: over his shoulder, down the stairs. As he stands they go back first, the eyes last.
  const twist = seen * (1 - ss(.35, .95, up)), sign = Math.sign(Math.atan2(own.x, own.z));
  turn(sebi, p, 'Chest', -6 * twist, sign * 17 * twist, 0); turn(sebi, p, 'UpperChest', 0, sign * 19 * twist, 0);
  look(sebi, p, own, seen * (1 - ss(.5, .95, up)), 62);
  for (const e of ['LeftEye', 'RightEye']) delete p.q[e];
  return p;
}
const n = Math.round(FEAST.long * FPS) + 1, hips: number[][] = [], q: Record<string, number[][]> = {}; let worst = 0;
for (let i = 0; i < n; i++) {
  sebi.apply(pose(i / FPS)); hips.push(sebi.b.Hips.position.toArray());
  for (const bone of sebi.order) if (!/Twist|Eye/.test(bone)) {
    const list = q[bone] ??= [], now = sebi.b[bone].quaternion;
    if (i) worst = Math.max(worst, 2 * Math.acos(Math.min(1, Math.abs(now.dot(new THREE.Quaternion().fromArray(list[i - 1]))))) * 57.3);
    list.push(now.toArray());
  }
}
console.log('looks', own.toArray().map((k: number) => k.toFixed(2)).join(), 'hips', hips[0].map((k) => k.toFixed(2)).join(), '→', hips.at(-1)!.map((k) => k.toFixed(2)).join(), 'fastest', worst.toFixed(0) + '° a frame');
await write('shared/santas/sebi.glb', [['Feast', { hips, q }]]);
