// M-178: no player's neck leaves what a person's does, whichever clip plays; and a frightened mouth closes again.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { BROWS, createFace, MOODS, OWN, type Mood } from '../shared/characters/face.ts';
import { MOVE_FILES } from '../shared/characters/moves.ts';
import { createNeck, LOWER, NAPE, shortenNeck } from '../shared/characters/neck.ts';
import { HOLLOW, holdThroat, SLIM, THROAT } from '../shared/characters/throat.ts';
import { CHARACTERS, type Character } from '../shared/constants.ts';
import { createGrapple } from '../shared/granny/grapple.ts';
import type { Moment } from '../shared/granny/attack.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { createFeelings } from '../shared/players/moods.ts';
import { createRig, type PlayerLook } from '../shared/players/rig.ts';
import { readClips } from '../shared/players/slaps.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { load } from './model-file.ts';

const DEG = 180 / Math.PI, shared = new URL('../shared/', import.meta.url);
/** Every clip file of theirs, those of later chases too. */
const files = (who: string) => readdirSync(shared, { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith(`/${who}.glb`) && !/\/(tv|phone)\//.test(path)).map((path) => pathToFileURL(shared.pathname + path).href);
/** Degrees: how far the neck leans from its share of the head's turn, and how far the head is folded on it. Made in the rest pose. */
function gauge(model: THREE.Object3D) {
  model.updateMatrixWorld(true);
  const bones = ['UpperChest', 'Neck', 'Head'].map((name) => model.getObjectByName(name)!), q = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  const own = q(model).invert(), rest = bones.map((bone) => own.clone().multiply(q(bone)).invert());
  return () => {
    const [chest, neck, head] = bones.map((bone, i) => q(bone).multiply(rest[i])), up = (it: THREE.Quaternion) => new THREE.Vector3(0, 1, 0).applyQuaternion(chest.clone().invert().multiply(it));
    const share = new THREE.Quaternion().slerp(chest.clone().invert().multiply(head), NAPE.part);
    return { lean: up(neck).angleTo(new THREE.Vector3(0, 1, 0).applyQuaternion(share)) * DEG, fold: up(neck).angleTo(up(head)) * DEG, face: head };
  };
}
const LEAN = 14, FOLD = 45;

for (const who of CHARACTERS) test(`M-178: ${who}'s neck in every clip there is, and the face looks where it did`, async (t) => {
  const { scene } = await load(PLAYER_MODELS[who].phone), nape = createNeck(scene), now = gauge(scene), before = { lean: 0, fold: 0 }, after = { lean: 0, fold: 0 };
  let clips = 0;
  for (const file of files(who)) for (const clip of (await load(file)).animations) {
    const mixer = new THREE.AnimationMixer(scene), action = mixer.clipAction(clip);
    clips++;
    for (let s = 0; s < clip.duration; s += .1) {
      action.reset().play();
      action.time = s;
      mixer.update(0);
      scene.updateMatrixWorld(true);
      const was = now();
      nape();
      const is = now(), here = `${clip.name} at ${s.toFixed(1)}: ${JSON.stringify({ was, is })}`;
      assert.ok(is.lean < LEAN && is.fold < FOLD, here);
      assert.ok(is.face.angleTo(was.face) < .01, here);
      for (const key of ['lean', 'fold'] as const) { before[key] = Math.max(before[key], was[key]); after[key] = Math.max(after[key], is[key]); }
      action.stop();
    }
    mixer.uncacheRoot(scene);
  }
  t.diagnostic(JSON.stringify({ clips, before, after }));
  assert.ok(clips > 40);
  assert.ok(before.lean > LEAN, 'the clips alone are too far: this test sees it');
});

test('M-178: the body in play has it too, over every layer', async () => {
  const moves = (await load(MOVE_FILES.alex)).animations, { scene, animations } = await load(PLAYER_MODELS.alex.phone);
  const now = gauge(scene), rig = createRig('alex', scene, animations, moves), clips = readClips(moves);
  let at = 1e6;
  for (const name of ['Reel', 'RacePush', 'DoorLook', 'Hammer']) for (let s = 0; s < .9; s += .1) {
    const slap = { clip: clips.get(name)!, t: s, weight: 1, whole: true, x: 0, z: 0, turn: 0 };
    rig.update(.1, { speed: 0, turn: 0, back: false, hips: 0, slap, doing: { mood: 'still', base: 'Idle01', holds: {} } } as unknown as PlayerLook, at += 100);
    rig.root.updateMatrixWorld(true);
    const { lean, fold } = now();
    assert.ok(lean < LEAN && fold < FOLD, `${name} at ${s.toFixed(1)}: ${lean} ${fold}`);
    // The throat's hollow comes with the back level, in the game's own body.
    const face = scene.getObjectByName('Alex_Face') as THREE.SkinnedMesh;
    if (name === 'RacePush' && s > .75) assert.ok(face.morphTargetInfluences![face.morphTargetDictionary![HOLLOW.name]] > .9, 'the hollow');
  }
});

test('M-178: a fright opens the mouth, then it closes and only breathes; brows and eyes stay', () => {
  for (const mood of ['scared', 'panic', 'surprised', 'pain'] as const) {
    const names = Object.keys(MOODS[mood].s), mouth = names.filter((name) => /^viseme|scared_mouth/.test(name)), mesh = new THREE.Mesh();
    mesh.morphTargetDictionary = Object.fromEntries(names.map((name, i) => [name, i]));
    mesh.morphTargetInfluences = names.map(() => 0);
    const face = createFace(mesh, 1), share = (name: string) => mesh.morphTargetInfluences![mesh.morphTargetDictionary![name]] / MOODS[mood].s[name as 'scared_mouth']!;
    face.setMood(mood);
    let peak = 0, shut = 0, brows = 1;
    for (let i = 0; i < 30 * 20; i++) {
      face.update(1 / 30);
      const open = Math.max(...mouth.map(share));
      if (i < 30) peak = Math.max(peak, open);
      if (i > 45) { if (open < .4) shut++; assert.ok(open < .85, `${mood}: wide open again at ${i / 30}`); brows = Math.min(brows, ...names.filter((name) => /^brows/.test(name)).map(share)); }
    }
    assert.ok(peak > .85, `${mood}: ${peak}`);
    assert.ok(shut / (30 * 20 - 46) > .75, `${mood}: closed ${shut}`);
    assert.ok(brows > .95, `${mood}: ${brows}`);
  }
});

test('M-178: Proprietara has them by the throat and throws them: the neck comes right after her', async () => {
  const moves = (await load(MOVE_FILES.marica)).animations, { scene, animations } = await load(PLAYER_MODELS.marica.phone);
  const now = gauge(scene), rig = createRig('marica', scene, animations, moves), grapple = createGrapple(), way = { f: new THREE.Vector3(0, 0, 1), r: new THREE.Vector3(-1, 0, 0) };
  let at = 1e6;
  for (let t = 0; t < 6; t += .1) {
    rig.update(.1, { speed: 0, turn: 0, back: false, hips: 0, doing: { mood: 'still', base: 'Idle01', holds: {} } } as unknown as PlayerLook, at += 100);
    rig.root.updateMatrixWorld(true);
    grapple.fling(rig, { who: 'marica', t } as unknown as Moment, t, way);
    rig.root.updateMatrixWorld(true);
    const { lean, fold } = now();
    assert.ok(lean < LEAN && fold < FOLD, `${t.toFixed(1)}: ${lean} ${fold}`);
    grapple.back();
  }
});

test('M-178: the filmed scenes\' people have it too', () => {
  assert.match(readFileSync(new URL('../host/win/cast.ts', import.meta.url), 'utf8'), /if \(who\) shortenNeck\(gltf\.scene, who\);\s+const nape = who && createNeck\(gltf\.scene\);[\s\S]*settle = \(\) => \{ nape\?\.\(\); throat\?\.\(\); follow\(\); \}/);
  assert.match(readFileSync(new URL('../host/win/cast.ts', import.meta.url), 'utf8'), /throat = who && holdThroat\(gltf\.scene, who\)/);
});

test('M-178: a second fright opens the mouth again, the same one every frame does not', () => {
  const root = new THREE.Group(), mesh = new THREE.Mesh();
  mesh.morphTargetDictionary = Object.fromEntries(OWN.map((n, i) => [n, i]));
  mesh.morphTargetInfluences = OWN.map(() => 0);
  root.add(mesh);
  const face = createFace(root, 1), run = (mood: Mood, seconds: number) => { let most = 0; for (let t = 0; t < seconds; t += 1 / 60) { face.setMood(mood); face.update(1 / 60); most = Math.max(most, mesh.morphTargetInfluences![mesh.morphTargetDictionary!.scared_mouth]); } return most; };
  assert.ok(run('scared', 1.2) > .8);
  run('scared', .8);
  assert.ok(run('scared', .4) < .3);
  assert.ok(run('neutral', 1.3) < .3);
  assert.ok(run('scared', .6) > .8, 'again');
  run('scared', 1.5);
  assert.ok(run('pain', .5) > .5, 'a hit');
});

test('M-178: whoever is hunted in a filmed chase, or by Proprietara, is scared; the others are not, nor one who got away', () => {
  const player = (character: Character, x: number, more = {}) => ({ character, connected: true, x, z: 3, yaw: 0, ...more }) as Player;
  const mood = (change: object, who: Character = 'alex', more = {}) => {
    const players = [player('alex', 9, more), player('rada', 20)], state = { phase: 'playing', act: 3, tick: 100, temperature: 17, closed: [], dark: [], windows: [], clothes: [], water: [], players, sebi: { x: 100, z: 100, yaw: 0, state: 'Routine', seen: [], target: null }, ...change } as unknown as Snapshot;
    const feelings = createFeelings();
    feelings.update(state);
    return feelings.of(players.find((p) => p.character === who)!, state).mood;
  };
  for (const id of ['race', 'balcony', 'fridge']) {
    const moment = { kind: 'chase', id, who: 'alex', part: 'run' };
    assert.deepEqual([mood({ moment }), mood({ moment }, 'rada'), mood({ moment: { ...moment, id: 'fridge', end: { won: true, tick: 90 } } })], ['scared', 'worried', 'worried'], id);
  }
  const stairs = { puzzle: { kind: 'adverts', aerial: {}, granny: { act: 'chase', since: 90, x: 10, z: 3 } } };
  assert.deepEqual([mood({ stairs }), mood({ stairs }, 'rada'), mood({ stairs }, 'alex', { hidden: true })], ['scared', 'worried', 'worried']);
});

test('M-178: Klax alone has more of the frightened brows, and only while he is scared', () => {
  const brows = (mood: Mood, much?: number) => {
    const root = new THREE.Group(), mesh = new THREE.Mesh();
    mesh.morphTargetDictionary = Object.fromEntries(OWN.map((n, i) => [n, i]));
    mesh.morphTargetInfluences = OWN.map(() => 0);
    root.add(mesh);
    const face = createFace(root, 4, much);
    face.setMood(mood);
    for (let t = 0; t < 2; t += 1 / 60) face.update(1 / 60);
    return mesh.morphTargetInfluences[mesh.morphTargetDictionary.brows_scared];
  };
  assert.deepEqual(Object.keys(BROWS), ['klax']);
  assert.ok(Math.abs(brows('scared', BROWS.klax) / brows('scared') - BROWS.klax!) < .01);
  assert.equal(brows('worried', BROWS.klax), brows('worried'));
});

/** The skin on the underside of the jaw, from the chin back to the throat's corner; `left()` is how far it has come away from the skull, metres. */
function underJaw(model: THREE.Object3D, who: Character) {
  model.updateMatrixWorld(true);
  const mesh = model.getObjectByName(`${who[0].toUpperCase()}${who.slice(1)}_Face`) as THREE.SkinnedMesh, head = model.getObjectByName('Head')!, { z, y } = THROAT[who];
  const at = (i: number) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), joint = head.getWorldPosition(new THREE.Vector3());
  const all = Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => at(i));
  const under = all.flatMap((p, i) => Math.abs(p.x) < .025 && p.z - joint.z > z && p.z - joint.z < z + .05 && Math.abs(p.y - joint.y - y) < .015 ? [i] : []);
  const scale = head.getWorldScale(new THREE.Vector3()).x;
  let skull: THREE.Vector3[] = [];
  return { all, at, mesh, under, rest: () => { skull = all.map((_, i) => head.worldToLocal(at(i))); }, left: () => {
    model.updateMatrixWorld(true);
    return Math.max(...under.map((i) => head.worldToLocal(at(i)).distanceTo(skull[i]) * scale));
  } };
}

for (const who of CHARACTERS) for (const size of ['tv', 'phone'] as const) test(`M-178: ${who}'s skin under the jaw (${size}): a drawn-in corner at rest, and it stays on the jaw when the head comes up over a leaning neck`, async (t) => {
  const left: number[] = [];
  let face = 0, drawn = 0;
  for (const on of [false, true]) {
    const { scene } = await load(PLAYER_MODELS[who][size]), it = underJaw(scene, who);
    assert.ok(it.under.length > 5, 'there is skin to look at');
    const joint = scene.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
    const { normal } = it.mesh.geometry.attributes, facing = it.under.map((i) => new THREE.Vector3().fromBufferAttribute(normal, i));
    // As the game does it.
    if (on) {
      const head = scene.getObjectByName('Head')!, own = head.position.clone();
      createRig(who, scene, [], []);
      // (Measured on the neck as long as it was: only the skin is asked about here.)
      head.position.copy(own);
      assert.ok(Math.max(...it.under.map((i, k) => new THREE.Vector3().fromBufferAttribute(normal, i).angleTo(facing[k]))) * DEG > 5, 'the light sees the new shape');
      scene.rotation.y = 0;
      scene.updateMatrixWorld(true);
    }
    const { skinWeight } = it.mesh.geometry.attributes;
    for (let i = 0; i < it.all.length; i++) {
      const far = it.at(i).distanceTo(it.all[i]), from = it.all[i].clone().sub(joint), { z, y } = THROAT[who];
      if (Math.abs(from.x) > .05 || Math.abs(from.y - y) > .045 || Math.abs(from.z - z) > .05) { if (!SLIM[who] || from.y > -.01) face = Math.max(face, far); }
      else drawn = Math.max(drawn, far);
      assert.ok(Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + skinWeight.getComponent(i, k), 0) - 1) < 1e-3);
    }
    it.rest();
    scene.getObjectByName('Neck')!.rotateX(20 / DEG);
    scene.getObjectByName('Head')!.rotateX(-30 / DEG);
    left.push(it.left());
  }
  t.diagnostic(JSON.stringify({ who, size, mm: left.map((m) => +(m * 1000).toFixed(1)), face, drawn }));
  assert.ok(face < 5e-4, 'the face, the jaw and the nape are where they were');
  assert.ok(drawn > .008 && drawn < (SLIM[who]?.ends ? .05 : SLIM[who] ? .022 : .015), 'the corner is drawn in');
  assert.ok(left[1] < .004 && left[1] < left[0] / 2, 'the skin stays on the jaw');
});

for (const who of CHARACTERS) for (const size of ['tv', 'phone'] as const) test(`M-178: ${who}'s throat with the back level (${size}): no belly between the corner and the collar, no jump, and nothing of it standing`, async (t) => {
  const { scene } = await load(PLAYER_MODELS[who][size]), clips = (await load(MOVE_FILES[who])).animations, { y, z, collar } = THROAT[who];
  const it = underJaw(scene, who), chest = scene.getObjectByName('UpperChest')!, joint = scene.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
  const throat = holdThroat(scene, who);
  const all = it.all.map((_, i) => it.at(i));
  shortenNeck(scene, who);
  // The middle line of the skin's front, from the corner to where the shirt begins.
  const front: number[] = [];
  for (let down = 0; down < collar * .78; down += .008) {
    const row = all.flatMap((p, i) => Math.abs(p.x) < .012 && Math.abs(p.y - joint.y - y + down) < .006 && p.z - joint.z > .02 && p.z - joint.z < z + .012 ? [i] : []).sort((a, b) => all[b].z - all[a].z);
    if (row.length && !front.includes(row[0])) front.push(row[0]);
  }
  assert.ok(front.length >= 3);
  const neck = createNeck(scene), slot = it.mesh.morphTargetDictionary![HOLLOW.name], bent = () => it.mesh.morphTargetInfluences![slot];
  const belly = () => {
    scene.updateMatrixWorld(true);
    const points = front.map(it.at), [top, end] = [points[0], points.at(-1)!], along = end.clone().sub(top).normalize();
    const out = new THREE.Vector3(1, 0, 0).applyQuaternion(chest.getWorldQuaternion(new THREE.Quaternion())).cross(along).normalize();
    if (out.dot(scene.getObjectByName('Neck')!.getWorldPosition(new THREE.Vector3()).sub(top)) > 0) out.negate();
    return Math.max(...points.map((p) => p.clone().sub(top).dot(out)));
  };
  throat();
  assert.equal(bent(), 0, 'standing');
  // The light turns the way the skin does: the shape's normals against those of its triangles.
  const { morphAttributes: shapes, attributes, index } = it.mesh.geometry, plain = new THREE.BufferGeometry().setIndex(index), n = attributes.position.count, v = new THREE.Vector3(), was = new THREE.Vector3();
  assert.equal(shapes.normal!.length, shapes.position!.length);
  const normals = (on: number) => { const xyz = new Float32Array(n * 3); for (let i = 0; i < n; i++) v.fromBufferAttribute(attributes.position, i).addScaledVector(was.fromBufferAttribute(shapes.position![slot], i), on).toArray(xyz, i * 3); plain.setAttribute('position', new THREE.BufferAttribute(xyz, 3)); plain.deleteAttribute('normal'); plain.computeVertexNormals(); return plain.attributes.normal; };
  const flat = normals(0), drawn = normals(1);
  let same = 0, both = 0;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(drawn, i).sub(was.fromBufferAttribute(flat, i)); was.fromBufferAttribute(shapes.normal![slot], i); same += v.dot(was); both += v.length() * was.length(); }
  assert.ok(same > both * .7, `the light: ${same / both}`);
  // Without the shape and with it, all along; and with it where the back is level.
  const most = [0, 0, 0];
  let jump = 0;
  for (const name of ['RacePush', 'EarWalk']) {
    const mixer = new THREE.AnimationMixer(scene), action = mixer.clipAction(clips.find((clip) => clip.name === name)!);
    let last: number | undefined;
    action.play();
    for (let at = 0; at < action.getClip().duration; at += 1 / 30) {
      action.time = at;
      mixer.update(0);
      neck();
      throat();
      const now = bent();
      if (last !== undefined) jump = Math.max(jump, Math.abs(now - last));
      last = now;
      most[1] = Math.max(most[1], belly());
      if (now > .99) most[2] = Math.max(most[2], belly());
      it.mesh.morphTargetInfluences![slot] = 0;
      most[0] = Math.max(most[0], belly());
    }
    mixer.stopAllAction();
  }
  t.diagnostic(JSON.stringify({ who, size, mm: most.map((m) => +(m * 1000).toFixed(1)), jump: +jump.toFixed(2) }));
  assert.ok(most[2] < .006 && most[1] < .009 && most[1] < Math.max(most[0], .004), 'no belly');
  assert.ok(jump < .25, 'no jump');
});

for (const who of CHARACTERS) test(`M-178: ${who}'s head sits lower on a shorter neck, in the game's own body, and by the ear it is as far back as the walk makes up for`, async () => {
  const { scene } = await load(PLAYER_MODELS[who].phone), moves = (await load(MOVE_FILES[who])).animations, head = scene.getObjectByName('Head')!, at = () => head.getWorldPosition(new THREE.Vector3());
  const mixer = new THREE.AnimationMixer(scene), nape = createNeck(scene), led = () => { mixer.stopAllAction(); mixer.clipAction(moves.find((clip) => clip.name === 'EarWalk')!).play(); mixer.setTime(.6); scene.updateMatrixWorld(true); nape(); return at(); };
  const bones: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = [];
  scene.traverse((o) => { if ((o as THREE.Bone).isBone) bones.push([o, o.quaternion.clone(), o.position.clone()]); });
  scene.updateMatrixWorld(true);
  const stood = at(), bent = led();
  for (const [bone, q, p] of bones) { bone.quaternion.copy(q); bone.position.copy(p); }
  createRig(who, scene, [], moves);
  scene.rotation.y = 0;
  mixer.stopAllAction();
  for (const [bone, q, p] of bones) { bone.quaternion.copy(q); if (bone !== head) bone.position.copy(p); }
  scene.updateMatrixWorld(true);
  const lower = stood.sub(at());
  assert.ok(Math.abs(lower.length() - LOWER[who]) < 1e-4 && lower.y > LOWER[who] * .9, `${lower.toArray()}`);
  assert.ok(Math.abs(bent.sub(led()).z - LOWER[who] * .9) < .004, 'as far back');
});

for (const [who, most] of [['klax', .84], ['marica', .84]] as const) for (const size of ['tv', 'phone'] as const) test(`M-178: ${who}'s neck is slimmer than the head by as much as a person's (${size}), and the jaw and the skull are where they were`, async () => {
  const wide = async (on: boolean) => {
    const { scene } = await load(PLAYER_MODELS[who][size]);
    scene.updateMatrixWorld(true);
    const joint = scene.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
    if (on) holdThroat(scene, who);
    let mesh!: THREE.SkinnedMesh;
    scene.traverse((o) => { if (/_Face$/.test(o.name)) mesh = o as THREE.SkinnedMesh; });
    const all = Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).sub(joint));
    const across = (y: number, far = 9) => 2 * Math.max(...all.filter((p) => Math.abs(p.y - y) < .008 && p.z < far).map((p) => Math.abs(p.x)));
    return { all, neck: across(THROAT[who].y - .005, .05) / across(.12) };
  };
  const was = await wide(false), is = await wide(true);
  assert.ok(is.neck < most && is.neck < was.neck * .9, `${was.neck} ${is.neck}`);
  // The face, the ears and the skull: whatever is above the joint, and the chin.
  was.all.forEach((p, i) => { if (p.y > -.01 || p.z > .15) assert.ok(p.distanceTo(is.all[i]) < 1e-3, `${p.toArray()}`); });
});
