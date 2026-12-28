// Measures the TV models for the plaster casts and writes shared/players/casts.json. From the repo root: node tools/bandages/fit.mjs
// Millimetres in the space of the lower arm / lower leg bone (+Y down the limb), at rest, the wrist straight.
// Rays from outside find the skin (or the cloth): [centre x, centre z, one radius every 22.5 degrees from +Z toward +X].
import { readFileSync, writeFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';

const AROUND = 16, V = (...p) => new THREE.Vector3(...p);
async function read(who) {
  const f = readFileSync(`shared/players/tv/${who}.glb`), n = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + n));
  j.materials = j.materials.map(({ name }) => ({ name })); delete j.textures; delete j.images;
  f.fill(32, 20, 20 + n); f.write(JSON.stringify(j), 20);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(f.buffer.slice(f.byteOffset, f.byteOffset + f.length), '');
  scene.updateMatrixWorld(true);
  return scene;
}
/** The hand on top of its rest so that the knuckles are straight ahead of the forearm, 8 degrees back. */
export function straighten(scene) {
  const hand = scene.getObjectByName('LeftHand'), to = V();
  for (const f of ['Middle', 'Ring']) to.add(hand.worldToLocal(scene.getObjectByName(`Left${f}Proximal`).getWorldPosition(V())).multiplyScalar(.5));
  to.applyQuaternion(hand.quaternion).normalize();
  hand.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(to, V(0, 1, 0)));
  scene.updateMatrixWorld(true);
  return hand.quaternion.toArray().map((x) => +x.toFixed(4));
}
/** The triangles, in the bone's space, of the meshes `only` wants; `skip`: bones whose own skin does not count. */
function skin(scene, bone, only, skip = /$^/) {
  const inverse = bone.matrixWorld.clone().invert(), out = [];
  scene.traverse((o) => {
    if (!o.isSkinnedMesh || !only(o)) return;
    const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, at = [], no = [];
    for (let i = 0; i < si.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (skip.test(o.skeleton.bones[si.getComponent(i, k)].name)) w += sw.getComponent(i, k);
      no.push(w > .5); at.push(o.getVertexPosition(i, V()).applyMatrix4(o.matrixWorld).applyMatrix4(inverse).multiplyScalar(1000));
    }
    for (let i = 0; i < g.index.count; i += 3) {
      const t = [0, 1, 2].map((k) => g.index.getX(i + k));
      if (t.every((k) => !no[k] && Math.hypot(at[k].x, at[k].z) < 160 && at[k].y > -80)) out.push(t.map((k) => at[k]));
    }
  });
  return out;
}
function ring(tris, y, limit = 130) {
  const near = tris.filter((t) => Math.min(t[0].y, t[1].y, t[2].y) <= y && Math.max(t[0].y, t[1].y, t[2].y) >= y);
  const ray = new THREE.Ray(), hit = V();
  let cx = 0, cz = 0, r = [];
  for (let turn = 0; turn < 5; turn++) {
    r = Array.from({ length: AROUND }, (_, i) => {
      const a = i / AROUND * 2 * Math.PI, d = V(Math.sin(a), 0, Math.cos(a));
      ray.origin.set(cx, y, cz).addScaledVector(d, limit); ray.direction.copy(d).negate();
      let far = 0;
      for (const [p, q, s] of near) if (ray.intersectTriangle(p, q, s, false, hit)) far = Math.max(far, (hit.x - cx) * d.x + (hit.z - cz) * d.z);
      return far;
    });
    let dx = 0, dz = 0;
    r.forEach((x, i) => { const a = i / AROUND * 2 * Math.PI; dx += x * Math.sin(a) * 2 / AROUND; dz += x * Math.cos(a) * 2 / AROUND; });
    cx += dx; cz += dz;
  }
  // A ray through a gap takes its neighbours' word.
  const fill = r.map((x, i) => x > 8 ? x : Math.max(r[(i + 1) % AROUND], r[(i + AROUND - 1) % AROUND], 20));
  return [cx, cz, ...fill].map(Math.round);
}
const rows = (tris, from, to, count) => Array.from({ length: count }, (_, i) => ring(tris, from + (to - from) * i / (count - 1)));

const scenes = {}, out = {};
for (const who of ['alex', 'rada', 'marica', 'klax']) scenes[who] = await read(who);
const bone = (who, name) => scenes[who].getObjectByName(name), mm = (o) => Math.round(o.position.length() * 1000);
const named = (re) => (o) => re.test(o.name + o.material.name);
const FINGERS = /^Left(Thumb|(Index|Middle|Ring|Little)(Intermediate|Distal))/;
const HAND = /Hands_B|_Arms/, SKIN = /Rada_Skin/;
for (const who of Object.keys(scenes)) {
  const scene = scenes[who], arm = bone(who, 'LeftLowerArm'), hand = straighten(scene), wrist = mm(bone(who, 'LeftHand'));
  const at = (name) => arm.worldToLocal(bone(who, name).getWorldPosition(V())).multiplyScalar(1000);
  // To the knuckles; the thumb is not in it.
  const end = Math.round((at('LeftIndexProximal').y + at('LeftLittleProximal').y) / 2);
  out[who] = {
    arm: { hand, wrist, from: 40, to: end, slant: Math.round(at('LeftIndexProximal').y - at('LeftLittleProximal').y),
      across: ['x', 'z'].map((k) => Math.round(at('LeftIndexProximal')[k] - at('LeftLittleProximal')[k])),
      rows: rows(skin(scene, arm, named(HAND), FINGERS), 40, end, 14) },
    leg: { ankle: mm(bone(who, 'LeftFoot')), sole: Math.round(bone(who, 'LeftFoot').getWorldPosition(V()).y * 1000) },
  };
}
// Marica's forearm is only a sleeve: Klax's up to the wrist, a little stronger, meeting his own hand.
{ const { rows: his, wrist, to } = out.marica.arm, k = out.klax.arm;
  const own = skin(scenes.klax, bone('klax', 'LeftLowerArm'), named(HAND), FINGERS);
  out.marica.arm.rows = his.map((row, i) => {
    const y = 40 + (to - 40) * i / 13;
    if (y > wrist + 12) return row;
    const it = ring(own, 40 + (y - 40) * (k.wrist - 40) / (wrist - 40));
    return it.map((x, c) => Math.round(c < 2 ? x : x * 1.07));
  }); }
// Only Rada's calf is bare: the others' are his, by their length.
const calf = skin(scenes.rada, bone('rada', 'LeftLowerLeg'), named(SKIN)), long = out.rada.leg.ankle;
for (const [who, size] of [['alex', 1], ['rada', 1], ['marica', 1.08], ['klax', 1.06]]) {
  const leg = out[who].leg;
  leg.from = 60;
  leg.rows = Array.from({ length: 9 }, (_, i) => ring(calf, (60 / leg.ankle + (.84 - 60 / leg.ankle) * i / 8) * long).map((x, c) => Math.round(c < 2 ? x : x * size)));
}
// What the cut cloth ends in.
for (const [who, limb, name, re] of [['alex', 'leg', 'LeftLowerLeg', /Trousers/], ['marica', 'leg', 'LeftLowerLeg', /Trousers/], ['klax', 'leg', 'LeftLowerLeg', /Jeans/], ['marica', 'arm', 'LeftLowerArm', /Jacket/]]) {
  const tris = skin(scenes[who], bone(who, name), named(re)), [a, b] = limb === 'leg' ? [40, 105] : [18, 72];
  out[who][limb].cuff = { from: a, to: b, rows: rows(tris, a, b, 3) };
  // The leg inside begins in the middle of its cloth.
  if (limb === 'leg') out[who].leg.rows.forEach((row, i) => { for (const c of [0, 1]) row[c] = Math.round(row[c] + (out[who].leg.cuff.rows[2][c] - row[c]) * Math.max(0, 1 - i / 6)); });
}
if (process.argv.includes('--show')) console.log(JSON.stringify(out, null, 1).replace(/\n\s+(-?\d)/g, ' $1'));
writeFileSync(new URL('../../shared/players/casts.json', import.meta.url), JSON.stringify(out).replace(/("(alex|rada|marica|klax|leg|cuff)":)/g, '\n$1') + '\n');
