// M-145: onto his shoulder and off (shared/players/carrying.ts), the part several catches share.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, Vector3 } from 'three';
import * as THREE from 'three';
import { SHOULDER } from '../shared/players/carry/table.ts';
import { carriedOn, createCarrying, LIFTED, shoulderAt, type CarryStand } from '../shared/players/carrying.ts';
import type { Character } from '../shared/constants.ts';
import type { Catcher, SlapClip } from '../shared/players/slaps.ts';
import type { SlapPose } from '../shared/players/slapping.ts';
import { clips, skeleton } from './clip-path.ts';

const WHO = Object.keys(SHOULDER) as Character[], ON: CarryStand = { x: 5, z: 7, yaw: 1.1 }, far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
const named = (who: Catcher, name: string) => ({ who, name }) as unknown as SlapClip;
const SEBI = { x: 4, z: 4, yaw: .3 }, YOU = { x: 6, z: 6, yaw: -2 };

test('the shoulder goes on without a jump, out of the lift and round the loop, and the way he looks', () => {
  for (const who of WHO) {
    let last = shoulderAt(who, ON, 0)!;
    for (let t = .02; t < LIFTED + 9; t += .02) { const at = shoulderAt(who, ON, t)!; assert.ok(far(at, last) < .08, `${who} at ${t.toFixed(2)}: ${far(at, last).toFixed(3)} m`); last = at; }
    const a = carriedOn(ON, LIFTED + 1), b = carriedOn(ON, LIFTED + 4), way = Math.atan2(-(b.x - a.x), -(b.z - a.z));
    assert.ok(Math.abs(Math.atan2(Math.sin(way - ON.yaw), Math.cos(way - ON.yaw))) < .06, 'he goes where he looks');
  }
});

test('the table is the shoulder of his clip', async () => {
  const animations = await clips('shared/players/carry/sebi.glb'), root = skeleton('shared/sebi/phone/sebi.glb'), at = (bone: string) => root.getObjectByName(bone)!.getWorldPosition(new Vector3());
  for (const who of WHO) for (const [name, from] of [['ShoulderUp', 0], ['ShoulderWalk', LIFTED]] as const) {
    const mixer = new THREE.AnimationMixer(root as Object3D);
    mixer.clipAction(animations.find((a) => a.name === `${name}_${who}`)!).play();
    // The film's front is the way of yaw 180.
    for (const t of [.3, .9, 1.5]) { mixer.setTime(t); root.updateMatrixWorld(true); const w = at('RightUpperArm').lerp(at('Neck'), .12), k = carriedOn({ x: 0, z: 0, yaw: Math.PI }, from + t); assert.ok(far([w.x + k.x, w.y, w.z + k.z], shoulderAt(who, { x: 0, z: 0, yaw: Math.PI }, from + t)!) < .03, `${who} ${name} ${t}`); }
    mixer.stopAllAction();
  }
});

test('any moment is drawn from its time and place alone; other clips go on top; let go, the body is where it hung', () => {
  const carry = createCarrying(named), early = createCarrying(named), extra = { clip: named('sebi', 'Stagger'), t: .2, weight: .6, x: 0, z: 0, turn: 0 } as SlapPose;
  for (const t of [0, 1.3, LIFTED, 4.4, 20]) {
    carry.at('alex', t - .4, ON, SEBI, YOU);
    const it = carry.at('alex', t, ON, SEBI, YOU)!;
    assert.deepEqual(it, early.at('alex', t, ON, SEBI, YOU));
    // Whoever they are drawn from, both films stand on the same floor.
    const place = (p: SlapPose, b: typeof YOU) => [p.x + b.x, p.z + b.z, Math.cos(p.turn + b.yaw), Math.sin(p.turn + b.yaw)];
    assert.ok(far(place(it.sebi, SEBI), place(it.caught!, YOU)) < 1e-9);
    const both = carry.at('alex', t, ON, SEBI, YOU, { over: { sebi: extra }, held: .5 })!;
    assert.equal(both.sebi.over, extra); assert.equal(both.rides!.weight, .5); assert.deepEqual(both.rides!.at, it.rides!.at);
    const gone = carry.letGo('alex', t, ON, YOU, .7)!;
    assert.deepEqual({ ...gone, weight: 1 }, it.caught);
  }
  assert.equal(createCarrying(() => undefined).at('alex', 1, ON, SEBI, YOU), undefined, 'no clips, no picture');
});
