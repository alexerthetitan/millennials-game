// M-204: Sebi brings Adiță to the party on his shoulder and sets him down (host/win/before.ts). Off the game's own carry of Klax (M-145,
// shared/players/carry), who is as tall as Adiță to the millimetre at the hips and has his limbs: the same turns on Adiță's bones. He is drunk and
// limp: his arms and his head are not the carried player's, who beats on Sebi's back, but weights on a string that swing with the steps
// and lie against that back. Setting him down is the lift run backwards. `Sways` and `Swig` are filmed people (CMU 91_09, a drunk; 28_11,
// the head far back for four seconds), written by films.mjs.
// Run: CMU=<folder with the .bvh> GLTF=<tools/gltf with node_modules> sh tools/moves/party/make.sh
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { clips, skeleton } from '../../../tests/clip-path.ts';
import { Body } from '../../../host/opening/body.ts';
import { Puppet } from '../../../host/win/puppet.ts';
// @ts-expect-error a plain script
import { write } from '../bookcase/write.mjs';
// @ts-expect-error a plain script
import { io } from '../filmed.mjs';

const FPS = 30, STEPS = 10, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const ss = THREE.MathUtils.smoothstep;
/** What a body needs of a model: its bones. */
function bodyOf(file: string, list: THREE.AnimationClip[]) {
  const root = skeleton(file);
  root.traverse((o) => { if (o.name && /^[A-Z]/.test(o.name)) (o as unknown as { isBone: boolean }).isBone = true; });
  return new Body(new Puppet(root, list), list, () => {});
}
const carried = await clips('shared/players/carry/klax.glb'), his = await clips('shared/players/carry/sebi.glb');
const klax = bodyOf('shared/players/phone/klax.glb', carried), adita = bodyOf('shared/adita/phone/adita.glb', carried), sebi = bodyOf('shared/sebi/phone/sebi.glb', his);
const BONES = ['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head', ...['Left', 'Right'].flatMap((s) => ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((b) => s + b))];
const HIS = [...new Set(his.flatMap((clip) => clip.tracks.map((t) => t.name.split('.')[0])))];
const world = (body: Body, bone: string) => body.bone(bone).getWorldQuaternion(Q());
const restOf = (body: Body) => { body.root.position.set(0, 0, 0); body.root.quaternion.identity(); body.relax(); body.root.updateMatrixWorld(true); return new Map(BONES.map((b) => [b, world(body, b)])); };
const rest = { klax: restOf(klax), adita: restOf(adita) };
/** Klax's pose as it is now, on Adiță: every bone turned from its rest by as much. */
function takeOver(from = klax) {
  adita.relax();
  adita.bone('Hips').position.copy(from.bone('Hips').position);
  adita.root.updateMatrixWorld(true);
  for (const bone of BONES) {
    const it = adita.bone(bone), to = world(from, bone).multiply(rest.klax.get(bone)!.clone().invert()).multiply(rest.adita.get(bone)!);
    it.quaternion.copy(it.parent!.getWorldQuaternion(Q()).invert().multiply(to));
    it.updateMatrixWorld(true);
  }
}
const { UP, LOOP, SPEED, ASIDE } = await import('../../../shared/players/carry/table.ts');

/** A weight on a string, and what it cannot go into. */
interface Weight { at: THREE.Vector3; was: THREE.Vector3 }
const SIDES = ['Left', 'Right'] as const;
/** Sebi's back and legs, and Adiță's own head: middle lines and how thick, metres. */
const ROUND = [['Hips', 'Chest', .185], ['Chest', 'Neck', .16], ['LeftUpperLeg', 'LeftLowerLeg', .125], ['RightUpperLeg', 'RightLowerLeg', .125], ['LeftLowerLeg', 'LeftFoot', .07], ['RightLowerLeg', 'RightFoot', .07]] as const;
const line = new THREE.Line3(), near = V();
function keepOut(p: THREE.Vector3, thick: number) {
  for (const [a, b, r] of ROUND) {
    line.set(sebi.spot(a), sebi.spot(b)).closestPointToPoint(p, true, near);
    const far = p.distanceTo(near), least = r + thick;
    if (far < least) p.addScaledVector(p.clone().sub(near).divideScalar(Math.max(far, 1e-4)), least - far);
  }
}
type Baked = { hips: number[][]; q: Record<string, number[][]> };
const fresh = (bones: readonly string[]): Baked => ({ hips: [], q: Object.fromEntries(bones.map((b) => [b, []])) });
const keep = (into: Baked, body: Body, bones: readonly string[], dx = 0, dz = 0) => { const p = body.bone('Hips').position; into.hips.push([p.x + dx, p.y, p.z + dz]); for (const b of bones) into.q[b].push(body.bone(b).quaternion.toArray()); };

/** `pose(t)`: both bodies at `t`, limbs and all, still without the swinging. `warm`: seconds it swings before the first picture. */
function bake(seconds: number, warm: number, pose: (t: number) => [number, number], hand = .085) {
  const out = { sebi: fresh(HIS), adita: fresh(BONES) }, hands: Record<string, Weight> = {}, head: Weight = { at: V(), was: V() };
  const arm = SIDES.map((s) => { adita.relax(); adita.root.updateMatrixWorld(true); return adita.spot(s + 'UpperArm').distanceTo(adita.spot(s + 'LowerArm')) + adita.spot(s + 'LowerArm').distanceTo(adita.spot(s + 'Hand')); });
  const worst: Record<string, number> = {};
  for (let n = -Math.round(warm * FPS); n <= Math.round(seconds * FPS); n++) for (let k = n === -Math.round(warm * FPS) ? STEPS : 1; k <= STEPS; k++) {
    const t = (n - 1 + k / STEPS) / FPS, dt = 1 / FPS / STEPS, [dx, dz] = pose(Math.min(seconds, t));
    const chest = world(adita, 'UpperChest').multiply(rest.adita.get('UpperChest')!.clone().invert()), left = V(1).applyQuaternion(chest), front = V(0, 0, 1).applyQuaternion(chest), up = V(0, 1).applyQuaternion(chest);
    const swing = (w: Weight, from: THREE.Vector3, least: number, most: number, drag: number, thick: number) => {
      const p = w.at.clone(), v = p.clone().sub(w.was).multiplyScalar(Math.exp(-drag * dt));
      w.was.copy(p); w.at.add(v); w.at.y -= 9.81 * dt * dt;
      for (let i = 0; i < 3; i++) {
        keepOut(w.at, thick);
        const d = w.at.clone().sub(from), far = d.length();
        if (far > most || far < least) w.at.copy(from).addScaledVector(d.divideScalar(Math.max(far, 1e-4)), THREE.MathUtils.clamp(far, least, most));
      }
    };
    SIDES.forEach((side, i) => {
      const from = adita.spot(side + 'UpperArm'), long = arm[i];
      const it = hands[side] ??= (() => { const p = from.clone().add(V(0, -long * .95, 0)); return { at: p, was: p.clone() }; })();
      // (The one with the bottle in it is heavier, and goes on longer.)
      swing(it, from, long * .8, long * .965, side === 'Left' ? 1.3 : 2.2, hand);
    });
    // His head: the same, on a neck that gives 38 degrees each way.
    const neck = adita.spot('Neck'), high = .2;
    if (!head.at.lengthSq()) { head.at.copy(neck).add(V(0, -high, 0)); head.was.copy(head.at); }
    swing(head, neck, high, high, 5, .1);
    if (k < STEPS) continue;
    const to = head.at.clone().sub(neck).normalize(), by = Q().setFromUnitVectors(up, to), angle = 2 * Math.acos(Math.min(1, Math.abs(by.w))), most = 38 * Math.PI / 180;
    // Upright again the muscles hold it: it hangs on his chest, no more.
    const upright = ss(up.y, .1, .8), share = Math.min(1, most / Math.max(angle, 1e-4)) * (1 - upright);
    by.slerp(Q(), 1 - share);
    for (const [bone, part] of [['Neck', .5], ['Head', 1]] as const) {
      const it = adita.bone(bone), want = Q().slerp(by, part).multiply(chest).multiply(rest.adita.get(bone)!);
      if (upright > 0) want.premultiply(Q().setFromAxisAngle(left, 24 * upright * part * Math.PI / 180));
      it.quaternion.copy(it.parent!.getWorldQuaternion(Q()).invert().multiply(want));
      it.updateMatrixWorld(true);
    }
    SIDES.forEach((side, i) => {
      const from = adita.spot(side + 'UpperArm'), out2 = left.clone().multiplyScalar(i ? -1 : 1);
      // (The right arm lies over Sebi's spine: its elbow points away from his back, not across it.)
      adita.arm(side, hands[side].at, from.clone().addScaledVector(out2, i ? OUT : .7).addScaledVector(front, i ? -.9 : -.35).addScaledVector(up, -.1));
      const elbow = adita.spot(side + 'LowerArm'), free = elbow.clone();
      keepOut(free, .02);
      if (n >= 0) worst[side + ' elbow'] = Math.max(worst[side + ' elbow'] ?? 0, free.distanceTo(elbow));
    });
    if (n < 0) continue;
    keep(out.sebi, sebi, HIS, dx, dz); keep(out.adita, adita, BONES, dx, dz);
  }
  console.log('  elbows in him, cm:', Object.entries(worst).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}`).join(', '));
  return out;
}

const OUT = 0;
/** How long he walks on (seconds from the cut), and where in the double step he then comes to a stand: both feet on the floor. */
export const WALK = { slows: 3.35, stops: 4.15 } as const;
const both = (t: number, name: string) => { klax.pose(name, t); sebi.pose(name + '_klax', t); klax.root.position.set(0, 0, 0); takeOver(); };
/** The picture of the loop with the feet furthest apart, both low. */
const stand = (() => { let best = [-9, 0]; for (let t = 0; t < LOOP; t += 1 / 60) { sebi.pose('ShoulderWalk_klax', t); const a = sebi.spot('LeftFoot'), b = sebi.spot('RightFoot'), it = Math.abs(a.z - b.z) - 3 * Math.abs(a.y - b.y); if (it > best[0]) best = [it, t]; } return best[1]; })();
/** Seconds of the walk gone by at `t`: he slows down evenly, and stands. */
const gone = (t: number) => { const { slows, stops } = WALK, u = Math.max(0, Math.min(t, stops) - slows), long = stops - slows; return Math.min(t, slows) + u - u * u / (2 * long); };
const total = gone(WALK.stops), phase = ((stand - total) % LOOP + LOOP) % LOOP;
const breath = (t: number) => Math.sin(t * 2.1) * ss(t, WALK.stops - .3, WALK.stops + .6);
const brings = bake(8.4, 3, (t) => {
  const w = gone(t), at = THREE.MathUtils.euclideanModulo(phase + w, LOOP);
  klax.pose('ShoulderWalk', at); sebi.pose('ShoulderWalk_klax', at);
  // He stands, and breathes under the load: with him goes what lies on him.
  const lean = breath(t) * .9;
  const before = sebi.spot('RightUpperArm');
  sebi.turn('Spine', -lean); sebi.turn('UpperChest', -lean * .6);
  const moved = sebi.spot('RightUpperArm').sub(before);
  klax.bone('Hips').position.add(moved);
  klax.root.updateMatrixWorld(true);
  takeOver();
  return [ASIDE * w, SPEED * w];
});
console.log('Brings: stands at', stand.toFixed(2), 'of the loop, walks', total.toFixed(2), 's,', (total * SPEED).toFixed(2), 'm');
/** The lift backwards, from where he stands with him to where Adiță is on his feet. */
const DOWN = { from: 2.05, to: 0, seconds: 2.3 } as const;
const down = bake(DOWN.seconds, 1.5, (t) => { both(THREE.MathUtils.lerp(DOWN.from, DOWN.to, Math.max(0, t) / DOWN.seconds), 'ShoulderUp'); return [0, 0]; }, .045);
/** His fingers, still poses, each as somebody else's are turned from their rest: at ease, round the bottle's neck, round the bottle. */
const FINGER = /(Thumb|Index|Middle|Ring|Little)/, moves = await clips('shared/players/moves/klax.glb'), rada = bodyOf('shared/players/phone/rada.glb', []);
const GRIPS = JSON.parse(readFileSync(new URL('../../../host/opening/grips.json', import.meta.url), 'utf8')) as Record<string, { fingers: Record<string, number[]> }>;
function handOf(from: Body, set: () => void, only: RegExp) {
  const names: string[] = [];
  adita.root.traverse((o) => { if (FINGER.test(o.name) && only.test(o.name)) names.push(o.name); });
  for (const it of [from, adita]) { it.relax(); it.root.position.set(0, 0, 0); it.root.quaternion.identity(); it.root.updateMatrixWorld(true); }
  const was = new Map(names.map((n) => [n, [world(from, n), world(adita, n)]]));
  set();
  from.root.updateMatrixWorld(true);
  const out: Baked = { hips: [], q: {} };
  for (const n of names) {
    const it = adita.bone(n), [theirs, his] = was.get(n)!;
    it.quaternion.copy(it.parent!.getWorldQuaternion(Q()).invert().multiply(world(from, n).multiply(theirs.invert()).multiply(his)));
    it.updateMatrixWorld(true);
    out.q[n] = [it.quaternion.toArray(), it.quaternion.toArray()];
  }
  const hips = adita.bone('Hips').position.toArray();
  out.hips = [hips, hips];
  return out;
}
/** (The model's own clips: HandGrip_L is in no other file.) */
const model = (await io.read('shared/players/phone/klax.glb')).getRoot();
interface Channel { getTargetNode(): { getName(): string }; getTargetPath(): string; getSampler(): { getOutput(): { getCount(): number; getElement(i: number, into: number[]): number[] } } }
const still = (name: string) => () => {
  const mine = moves.find((it) => it.name === name);
  if (mine) for (const track of mine.tracks) { const [bone, what] = track.name.split('.'); if (what === 'quaternion' && FINGER.test(bone)) klax.bone(bone).quaternion.fromArray(track.values, track.values.length - 4).normalize(); }
  else for (const it of model.listAnimations().find((a: { getName(): string }) => a.getName() === name).listChannels() as Channel[]) {
    const bone = it.getTargetNode().getName(), all = it.getSampler().getOutput();
    if (it.getTargetPath() === 'rotation' && FINGER.test(bone)) klax.bone(bone).quaternion.fromArray(all.getElement(all.getCount() - 1, [])).normalize();
  }
};
const relaxed = handOf(klax, still('HandsRelaxed'), /./), neck = handOf(klax, still('HandGrip_L'), /^Left/);
const round = handOf(rada, () => { for (const [bone, q] of Object.entries(GRIPS.cup.fingers)) rada.bone(bone).quaternion.fromArray(q); }, /^Left/);
/** Klax's own way to sit, for where there is no room to stand. */
const sitter = bodyOf('shared/players/phone/klax.glb', moves), sits = fresh(BONES);
for (let n = 0; n <= Math.round(5 / 3 * FPS); n++) { sitter.pose('SitIdle', Math.min(n / FPS, 1.66)); takeOver(sitter); keep(sits, adita, BONES); }
await write('host/win/moves/bring.glb', [['Brings', brings.sebi], ['SetsDown', down.sebi], ['Brought', brings.adita], ['SetDown', down.adita], ['HandsRelaxed', relaxed], ['Neck_L', neck], ['Bottle_L', round], ['Sits', sits]]);
