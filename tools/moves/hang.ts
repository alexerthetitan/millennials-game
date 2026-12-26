// M-138: the turns in shared/characters/standing.ts, solved: where the arms of Idle01 are on average, and where they should hang.
// First the body where it stands bent (upright.ts), then the arms on it.
// Run: node tools/moves/hang.ts   (writes them into that file)
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { load } from '../../tests/model-file.ts';
import { solveUpright } from './upright.ts';

/** Degrees. `out`, `fwd`: the upper arm away from the body and to the front; `turn`, `palm`: the arm and the hand turned in (palm to the
 *  back); `flex`: the elbow, on top of the bend the model rests in (Sebi's 20, Rada's 8). */
const HANG = {
  sebi: { out: 10, fwd: -3, turn: 14, flex: -3, palm: 14 },
  rada: { out: 10, fwd: -3, turn: 14, flex: 10, palm: 14 },
};
const FILES = { sebi: ['../../shared/sebi/phone/sebi.glb', '../../shared/sebi/moves.glb'], rada: ['../../shared/players/phone/rada.glb', '../../shared/players/moves/rada.glb'] };
const TABLE = new URL('../../shared/characters/standing.ts', import.meta.url);
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const about = (axis: THREE.Vector3, degrees: number) => new THREE.Quaternion().setFromAxisAngle(axis, degrees * Math.PI / 180);
const PARTS = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'] as const, STEPS = 40;

const rows: string[] = [], bodies: string[] = [];
for (const [who, { out, fwd, turn, flex, palm }] of Object.entries(HANG)) {
  // The rest pose is the model's; the clip file has none.
  const [{ scene }, { animations }] = await Promise.all(FILES[who as keyof typeof FILES].map((path) => load(new URL(path, import.meta.url).href)));
  const bones: Record<string, THREE.Object3D> = {}, rest: Record<string, THREE.Quaternion> = {}, local: Record<string, THREE.Quaternion> = {}, world: Record<string, THREE.Quaternion> = {};
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { bones[o.name] = o; rest[o.name] = o.getWorldQuaternion(new THREE.Quaternion()); });
  const place = (name: string) => bones[name].getWorldPosition(new THREE.Vector3());
  const arms = { Left: place('LeftHand').sub(place('LeftUpperArm')).normalize(), Right: place('RightHand').sub(place('RightUpperArm')).normalize() };
  const raw = animations.find((it) => it.name === 'Idle01')!, body = solveUpright(who, scene, raw), clip = body?.clip ?? raw, mixer = new THREE.AnimationMixer(scene), sums = new Map<string, number[]>();
  mixer.clipAction(clip).play();
  if (body) bodies.push(body.row);
  const add = (key: string, q: THREE.Quaternion) => {
    const sum = sums.get(key) ?? [0, 0, 0, 0], v = q.toArray(), sign = sum.reduce((all, x, i) => all + x * v[i], 0) < 0 ? -1 : 1;
    sums.set(key, sum.map((x, i) => x + sign * v[i]));
  };
  for (let i = 0; i < STEPS; i++) {
    mixer.setTime(clip.duration * i / STEPS);
    scene.updateMatrixWorld(true);
    for (const name in bones) { add('l' + name, bones[name].quaternion); add('w' + name, bones[name].getWorldQuaternion(new THREE.Quaternion())); }
  }
  for (const name in bones) { local[name] = new THREE.Quaternion().fromArray(sums.get('l' + name)!).normalize(); world[name] = new THREE.Quaternion().fromArray(sums.get('w' + name)!).normalize(); }
  const turns: string[] = [];
  for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
    const above = bones[side + 'Shoulder'].parent!.name, chest = world[above].clone().multiply(rest[above].clone().invert()), arm = arms[side], dip = Math.asin(-arm.y) * 180 / Math.PI;
    // The shoulders lie as at rest on the chest; the arms hang to the floor whatever the chest leans, only turned with it.
    const facing = about(Y, new THREE.Euler().setFromQuaternion(chest, 'YXZ').y * 180 / Math.PI);
    const upper = facing.multiply(about(X, -fwd)).multiply(about(Z, -s * (90 - out - dip))).multiply(about(arm, s * turn));
    const lower = upper.clone().multiply(about(Y, -s * flex)).multiply(about(arm, s * palm / 2)), hand = lower.clone().multiply(about(arm, s * palm / 2));
    let parent = world[above];
    for (const [i, to] of [chest, upper, lower, hand].entries()) {
      const name = side + PARTS[i], goal = to.clone().multiply(rest[name]), by = parent.clone().invert().multiply(goal).multiply(local[name].clone().invert());
      if (by.w < 0) by.set(-by.x, -by.y, -by.z, -by.w);
      turns.push(`    ${name}: [${by.toArray().map((x) => +x.toFixed(4)).join(', ')}],`);
      parent = goal;
    }
  }
  rows.push(`  ${who}: {\n${turns.join('\n')}\n  },`);
}
// Whose arms hang already: the body only.
for (const who of ['klax', 'marica'] as const) {
  const [{ scene }, { animations }] = await Promise.all([`../../shared/players/phone/${who}.glb`, `../../shared/players/moves/${who}.glb`].map((path) => load(new URL(path, import.meta.url).href)));
  scene.updateMatrixWorld(true);
  bodies.push(solveUpright(who, scene, animations.find((it) => it.name === 'Idle01')!)!.row);
}
const text = readFileSync(TABLE, 'utf8');
const put = (all: string, mark: string, lines: string[]) => all.replace(new RegExp(`(= \\{ // ${mark}\\n)[^]*?(\\};)`), (_, head: string, tail: string) => head + lines.join('\n') + '\n' + tail);
writeFileSync(TABLE, put(put(text, 'made', rows), 'solved', bodies));
