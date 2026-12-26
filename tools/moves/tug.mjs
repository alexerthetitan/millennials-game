// M-115a: the pull at the thermostat: people filmed while one drags the other and the other resists (CMU 18_06 with 19_06, 19_03 with
// 18_03; free to use, the files: github.com/una-dinosauria/cmu-mocap, data/018 and data/019). Adds `Tug` (the one who pulls, facing the
// other, both hands on it, the seat back over bent knees) to every player's moves and `Resist` (mirrored: held by the left hand) to
// Sebi's. And `Reel` (76_11, data/076: quick steps backwards): what the pull leaves them with once it is won. Run it again after pack.mjs.
// In both the line between them is the model's x: laid at yaw 0 they stand as in the film, the hips at 0 in the middle of it.
// Run: CMU=<folder with the two .bvh> node tools/moves/tug.mjs   (needs `npm install` in tools/gltf)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';
export const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(process.env.GLTF ?? join(repo, 'tools', 'gltf'), 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
export const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { prune } = require('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** Seconds of the film, and the moment that stands at 0; the film's units are inches of another size. */
const FPS = 30, UNIT = .056444;
const BONES = { Hips: 'Hips', LowerBack: 'Spine', Spine: 'Chest', Spine1: 'UpperChest', Neck: 'Neck', Head: 'Head',
  ...Object.fromEntries(['Left', 'Right'].flatMap((s) => [['Shoulder', 'Shoulder'], ['Arm', 'UpperArm'], ['ForeArm', 'LowerArm'], ['Hand', 'Hand'], ['UpLeg', 'UpperLeg'], ['Leg', 'LowerLeg'], ['Foot', 'Foot'], ['ToeBase', 'Toes']].map(([a, b]) => [s + a, s + b]))) };

export function film(name) {
  const { skeleton, clip } = new BVHLoader().parse(readFileSync(join(process.env.CMU, name + '.bvh'), 'utf8')), root = new THREE.Group(), mixer = new THREE.AnimationMixer(skeleton.bones[0]);
  root.scale.setScalar(UNIT); root.add(skeleton.bones[0]); mixer.clipAction(clip).play();
  const bones = Object.fromEntries(skeleton.bones.map((bone) => [bone.name, bone])), to = (t) => { mixer.setTime(t); root.updateMatrixWorld(true); };
  // Its first frame is the T-pose, looking along z.
  to(0);
  const rest = Object.fromEntries(Object.entries(bones).map(([key, bone]) => [key, bone.getWorldQuaternion(new THREE.Quaternion())]));
  return { bones, rest, to, tall: at(bones.Hips).y, at: (key) => at(bones[key]) };
}
const at = (bone) => bone.getWorldPosition(new THREE.Vector3());
/** The way from one's hips to the other's at that moment. */
function toward(actor, other, middle) {
  actor.to(middle); other.to(middle);
  const d = other.at('Hips').sub(actor.at('Hips'));
  return Math.atan2(-d.z, d.x);
}
/** The way the chest looks. */
export function ahead(actor, middle) {
  actor.to(middle);
  const d = actor.at('LeftArm').sub(actor.at('RightArm')).cross(new THREE.Vector3(0, 1, 0));
  return Math.atan2(-d.z, d.x);
}

async function skeleton(file) {
  const doc = await io.read(join(repo, file)), bones = {}, root = new THREE.Object3D();
  const walk = (node, parent) => {
    const it = new THREE.Object3D();
    it.name = node.getName();
    it.position.fromArray(node.getTranslation()); it.quaternion.fromArray(node.getRotation()); it.scale.fromArray(node.getScale());
    parent.add(it);
    bones[it.name] ??= it;
    for (const child of node.listChildren()) walk(child, it);
  };
  for (const node of doc.getRoot().listScenes()[0].listChildren()) walk(node, root);
  root.updateMatrixWorld(true);
  return { root, bones, rest: Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, bone.getWorldQuaternion(new THREE.Quaternion())])), tall: at(bones.Hips).y };
}

/** `spread`: both whole arms turned outwards (radians), for shoulders narrower than the person's; or `left`, `right`. `fps`: pictures of the film kept a second. `line`: the way to the other, in the film. `mirror`: left for right, and the other way round the line. */
export async function lay(actor, model, file, name, { FROM, TO, MIDDLE, line, mirror = false, fps = FPS, spread = 0, left = spread, right = spread, roll = false, spot = false }) {
  const it = await skeleton(model), y = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion().setFromAxisAngle(y, -line + Math.PI), scale = it.tall / actor.tall;
  const from = Object.fromEntries(Object.entries(BONES).map(([a, b]) => [mirror ? b.replace(/^(Left|Right)/, (s) => s === 'Left' ? 'Right' : 'Left') : b, a]));
  const order = []; it.root.traverse((bone) => { if (it.bones[bone.name] === bone && from[bone.name]) order.push(bone); });
  actor.to(MIDDLE);
  const middle = actor.at('Hips').setY(0), count = Math.round((TO - FROM) * fps) + 1, times = new Float32Array(count), way = new Float32Array(count * 3), turns = new Map(order.map((bone) => [bone.name, new Float32Array(count * 4)]));
  // `spot`: a run on the spot: the film's even way forward is taken out (the server moves the body), only the sway stays.
  const gone = new THREE.Vector3();
  if (spot) { actor.to(TO); gone.copy(actor.at('Hips')); actor.to(FROM); gone.sub(actor.at('Hips')).setY(0); }
  const q = new THREE.Quaternion(), out = new THREE.Quaternion(), up = new THREE.Quaternion(), hands = [], lows = [], 
    // The heel behind the ankle and the tip of the shoe, on the floor as the model stands.
    soles = ['Left', 'Right'].flatMap((side) => [['Foot', -.06], ['Toes', .07]].map(([part, on]) => { const bone = it.bones[side + part]; return [bone, bone.worldToLocal(at(bone).add(new THREE.Vector3(0, 0, on)).setY(0))]; }));
  // `roll`: the film has all of an arm's roll in the wrist (a palm turned up: half a turn there). As in an arm: a quarter in the shoulder, a quarter in the elbow.
  const rolled = { Left: 0, Right: 0 }, share = { UpperArm: .25, LowerArm: .5 }, along = (bone, child) => it.bones[child].position.clone().normalize();
  const world = (name, into) => { const key = from[name]; actor.bones[key].getWorldQuaternion(into).multiply(up.copy(actor.rest[key]).invert()).premultiply(turn); if (mirror) into.set(into.x, -into.y, -into.z, into.w); return into.multiply(it.rest[name]); };
  const measure = (side, first) => {
    const lower = world(side + 'LowerArm', new THREE.Quaternion()), hand = world(side + 'Hand', new THREE.Quaternion()), rest = it.rest[side + 'LowerArm'].clone().invert().multiply(it.rest[side + 'Hand']);
    const d = lower.invert().multiply(hand).multiply(rest.invert()), a = along(side + 'LowerArm', side + 'Hand');
    let angle = 2 * Math.atan2(d.x * a.x + d.y * a.y + d.z * a.z, d.w);
    const near = first ? 0 : rolled[side];
    angle += Math.round((near - angle) / (2 * Math.PI)) * 2 * Math.PI;
    rolled[side] = angle;
  };
  for (let i = 0; i < count; i++) {
    times[i] = i / fps;
    actor.to(FROM + times[i]);
    const p = actor.at('Hips').addScaledVector(gone, -(FROM + times[i] - MIDDLE) / (TO - FROM)).sub(middle).applyQuaternion(turn).multiplyScalar(scale);
    if (mirror) p.x *= -1;
    if (roll) for (const side of ['Left', 'Right']) measure(side, !i);
    it.bones.Hips.position.copy(it.bones.Hips.parent.worldToLocal(p));
    it.bones.Hips.position.toArray(way, i * 3);
    for (const bone of order) {
      actor.bones[from[bone.name]].getWorldQuaternion(q).multiply(up.copy(actor.rest[from[bone.name]]).invert()).premultiply(turn);
      if (mirror) q.set(q.x, -q.y, -q.z, q.w);
      if ((left || right) && /(Upper|Lower)Arm$|Hand$/.test(bone.name)) q.premultiply(out.setFromAxisAngle(y, bone.name.startsWith('Left') ? left : -right));
      q.multiply(it.rest[bone.name]);
      const part = roll && /^(Left|Right)(UpperArm|LowerArm)$/.exec(bone.name);
      if (part) q.multiply(out.setFromAxisAngle(along(bone.name, part[1] + (part[2] === 'UpperArm' ? 'LowerArm' : 'Hand')), rolled[part[1]] * share[part[2]]));
      bone.quaternion.copy(bone.parent.getWorldQuaternion(up).invert().multiply(q));
      const all = turns.get(bone.name);
      if (i && bone.quaternion.dot(q.fromArray(all, i * 4 - 4)) < 0) bone.quaternion.set(-bone.quaternion.x, -bone.quaternion.y, -bone.quaternion.z, -bone.quaternion.w);
      bone.quaternion.toArray(all, i * 4);
      bone.updateMatrixWorld(true);
    }
    lows.push(Math.min(...soles.map(([bone, sole]) => bone.localToWorld(sole.clone()).y)));
    hands.push(at(it.bones[mirror ? 'LeftHand' : 'RightHand']));
  }
  // The film's floor is not the model's: down (or up) by as much as the lower foot stands off it, evened out over a few frames.
  const size = it.bones.Hips.parent.getWorldScale(new THREE.Vector3()).y;
  for (let i = 0; i < count; i++) { const near = lows.map((_, k) => Math.min(...lows.slice(Math.max(0, k - 2), k + 3))).slice(Math.max(0, i - 2), i + 3); way[i * 3 + 1] -= near.reduce((a, b) => a + b) / near.length / size; }
  const doc = await io.read(join(repo, file)), root = doc.getRoot(), buffer = root.listBuffers()[0];
  for (const old of root.listAnimations()) if (old.getName() === name) { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
  const made = doc.createAnimation(name), input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const add = (bone, what, type, array) => {
    const node = root.listNodes().find((x) => x.getName() === bone);
    if (!node) return;
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(array).setBuffer(buffer));
    made.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(what).setSampler(sampler));
  };
  add('Hips', 'translation', 'VEC3', way);
  for (const [bone, array] of turns) add(bone, 'rotation', 'VEC4', array);
  await doc.transform(prune({ keepLeaves: true }));
  // As small as pack.mjs has it.
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(repo, file), doc);
  // In the game a body at yaw 0 looks along -z: its x and z are the model's, turned round.
  console.log(`${name} in ${file}: ${order.length} bones, ${count} frames, scale ${scale.toFixed(3)}, ${spot ? `${(gone.length() * scale / (TO - FROM)).toFixed(2)} m/s, ` : ''}feet off the floor ${Math.min(...lows).toFixed(3)} to ${Math.max(...lows).toFixed(3)}; wrist, world, every fifth frame:`, hands.filter((_, i) => i % 5 === 0).map((h) => [-h.x, h.y, -h.z].map((v) => v.toFixed(2)).join(' ')).join(' | '));
}
// (tools/moves/act1.mjs lays its own takes with the same three.)
if (import.meta.main) {
  const resists = film('19_03'), pulls = film('18_06'), steps = film('76_11');
  const RESIST = { FROM: 1.95, TO: 2.95, MIDDLE: 2.1 }, PULL = { FROM: 1.75, TO: 2.65, MIDDLE: 2.1 }, REEL = { FROM: 2.5, TO: 3.6, MIDDLE: 2.45 };
  const resist = { ...RESIST, line: toward(resists, film('18_03'), RESIST.MIDDLE), mirror: true }, pull = { ...PULL, line: toward(pulls, film('19_06'), PULL.MIDDLE) }, reel = { ...REEL, line: ahead(steps, REEL.MIDDLE) };
  if (!process.env.PLAYERS) await lay(resists, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', 'Resist', resist);
  for (const who of ['alex', 'rada', 'marica', 'klax']) for (const [actor, name, how] of [[pulls, 'Tug', pull], [steps, 'Reel', reel]]) await lay(actor, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`, name, how);
}
