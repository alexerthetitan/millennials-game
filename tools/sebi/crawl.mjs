// M-112: one cycle of a filmed crawl on hands and knees, as places of the joints, for Sebi on the ceiling (shared/sebi/haunter.ts turns it
// upside down). Motion: CMU Graphics Lab Motion Capture Database, subject 133, trial 02 (tools/sebi/LICENSES.md).
// Run: node tools/sebi/crawl.mjs 133_02.bvh > shared/sebi/crawl.json
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

const FROM = 4.58, TO = 6.08, PHASES = 24, UNIT = .056444, RAD = Math.PI / 180;
/** What the game reads, and the joint it is here. */
const JOINTS = {
  LeftUpperLeg: 'LeftUpLeg', RightUpperLeg: 'RightUpLeg', Waist: 'Spine', Neck: 'Neck', LeftUpperArm: 'LeftArm', RightUpperArm: 'RightArm',
  LeftLowerArm: 'LeftForeArm', RightLowerArm: 'RightForeArm', LeftHand: 'LeftHand', RightHand: 'RightHand',
  LeftLowerLeg: 'LeftLeg', RightLowerLeg: 'RightLeg', LeftFoot: 'LeftFoot', RightFoot: 'RightFoot', LeftToes: 'LeftToeBase', RightToes: 'RightToeBase',
};
const lines = readFileSync(process.argv[2], 'utf8').split(/\r?\n/), joints = [], open = [];
let i = 0;
for (let now; !lines[i].startsWith('MOTION'); i++) {
  const w = lines[i].trim().split(/\s+/);
  if (w[0] === 'ROOT' || w[0] === 'JOINT' || w[0] === 'End') joints.push(now = { name: w[0] === 'End' ? '' : w[1], parent: open.at(-1), channels: [] });
  else if (w[0] === '{') open.push(now);
  else if (w[0] === '}') open.pop();
  else if (w[0] === 'OFFSET') now.offset = w.slice(1).map(Number);
  else if (w[0] === 'CHANNELS') now.channels = w.slice(2);
}
const step = Number(lines[i + 2].split(':')[1]);
function pose(seconds) {
  const values = lines[i + 3 + Math.round(seconds / step)].trim().split(/\s+/).map(Number), out = {};
  let k = 0;
  for (const it of joints) {
    const p = new THREE.Vector3(...it.offset), q = new THREE.Quaternion();
    if (!it.parent) p.set(0, 0, 0);
    for (const channel of it.channels) {
      const x = values[k++], axis = channel[0].toLowerCase();
      if (!channel.endsWith('position')) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(+(axis === 'x'), +(axis === 'y'), +(axis === 'z')), x * RAD));
      else if (!it.parent) p[axis] += x;
    }
    p.multiplyScalar(UNIT);
    it.world = it.parent ? { p: p.applyQuaternion(it.parent.world.q).add(it.parent.world.p), q: it.parent.world.q.clone().multiply(q) } : { p, q };
    out[it.name] = it.world.p.clone();
  }
  return out;
}
const first = pose(FROM), last = pose(TO), go = last.Hips.clone().sub(first.Hips).setY(0), turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(go.x, go.z));
const seen = (k) => { const p = pose(FROM + (TO - FROM) * k), from = first.Hips.clone().addScaledVector(go, k).setY(0); return Object.values(JOINTS).map((name) => p[name].sub(from).applyQuaternion(turn)); };
const start = seen(0), end = seen(1), names = Object.keys(JOINTS);
/** x his left, y off the floor, z forward, metres. What is left over between the end and the start is shared out over the cycle. */
const frames = Array.from({ length: PHASES }, (_, n) => { const k = n / PHASES; return seen(k).flatMap((p, j) => p.addScaledVector(end[j].clone().sub(start[j]), .5 - k).toArray().map((x) => Math.round(x * 1000) / 1000)); });
console.log(JSON.stringify({ stride: Math.round(go.length() * 1000) / 1000, joints: names, frames }));
