// M-115a: the blow and the push: the real bodies' bones, the clip and the hands put on the thermostat.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { readLayout } from '../server/layout.ts';
import { createArms } from '../shared/characters/arms.ts';
import { HZ, TICK_MS } from '../shared/constants.ts';
import { ANVIL, FINALE, GRIP, SMITH } from '../shared/finale.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked } from '../shared/level/motion.ts';
import { CHASES } from '../shared/chases.ts';
import { BLOW, chairAt, chairSettles, createWrestling, DOWN, down, MEETS, raised } from '../shared/players/wrestling.ts';

// The flat as it is played.
useLayout(readLayout());

test('the hammer is down at the blow and high before it, and does not hang there from the start', () => {
  assert.equal(raised(0), 0);
  assert.equal(raised(.6), 1);
  assert.equal(raised(3), 0);
  for (let left = 0; left < 3; left += .01) assert.ok(raised(left) >= 0 && raised(left) <= 1);
});

test('both stand on free floor, a body apart', () => {
  assert.equal(blocked(SMITH, []), false);
  assert.equal(blocked(GRIP, []), false);
  assert.ok(Math.hypot(SMITH.x - GRIP.x, SMITH.z - GRIP.z) > .65);
  assert.ok(Math.hypot(SMITH.x - ANVIL.x, SMITH.z - ANVIL.z) < .7);
});

test('an arm bends to the point and stops where it ends', () => {
  const model = new THREE.Object3D(), bones: Record<string, THREE.Object3D> = {};
  const add = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => { const it = bones[name] = new THREE.Object3D(); it.name = name; it.position.set(x, y, z); parent.add(it); return it; };
  const hand = add('LeftHand', add('LeftLowerArm', add('LeftUpperArm', model, .2, 1.4, 0), .28, 0, .01), .25, 0, 0);
  add('LeftMiddleProximal', hand, .09, 0, 0); add('LeftIndexProximal', hand, .09, 0, .02); add('LeftLittleProximal', hand, .08, 0, -.04);
  const work = createArms(model, bones), to = (at: [number, number, number]) => { work({ upright: 0, holds: {}, hands: { Left: { share: 1, grasp: { at, fingers: [0, 0, 1], palm: [0, -1, 0], elbow: [0, -1, 0] } } } }, 1); return hand.getWorldPosition(new THREE.Vector3()); };
  // The middle of the palm: the knuckles before the wrist, a little below them.
  const near = to([.1, 1.1, .35]);
  assert.ok(near.distanceTo(new THREE.Vector3(.1, 1.128, .26)) < .002, near.toArray().join(' '));
  assert.ok(bones.LeftLowerArm.getWorldPosition(new THREE.Vector3()).y < 1.3, 'the elbow hangs');
  const far = to([.2, 1.4, 3]);
  assert.ok(far.distanceTo(new THREE.Vector3(.2, 1.4, 0)) <= .531);
  assert.ok(![...hand.quaternion.toArray()].some(Number.isNaN));
});

const SCENE = { players: [], sebi: { ...SMITH, state: 'Smash' }, red: { thermostat: 'table' } }, films = (() => []) as never;
const chase = (part: string, at: number) => ({ kind: 'chase', id: 'hammer', who: 'alex', since: 20, closer: 0, part, at });
for (const breaks of [false, true]) test(`kept from them, the hammer is up while they choose and comes down with the blow${breaks ? ', the last one too' : ''}`, () => {
  const wrestle = createWrestling(films), end = 100, blow = end + FINALE.strikeTicks;
  assert.ok(FINALE.strikeTicks < CHASES.hammer.parts.hand!.ticks);
  let before = 0, at = 0;
  for (let tick = 0; tick <= blow + 4; tick++) for (let part = 0; part < 3; part++) {
    const broken = breaks && tick >= blow, state = { ...SCENE, phase: broken ? 'lost' : 'playing', tick,
      finale: { phase: 'chase', since: 0, blows: 1, next: tick < end ? tick + 10 : tick < blow ? blow : blow + 6 * HZ },
      moment: tick < 20 ? undefined : { kind: 'hammer', since: 20, bar: 0, who: 'alex', chase: chase(tick < end ? 'choose' : 'hand', tick < end ? 20 : end), ...tick >= end ? { how: 'late', end: { tick: end, won: false } } : {} } };
    const pose = wrestle(state as never, 1e6 + (tick + part / 3) * TICK_MS, () => undefined);
    if (tick === end - 1) before = pose!.sebi.t;
    if (tick === blow && !part) { at = pose!.sebi.t; assert.equal(pose!.sebi.weight, 1); }
  }
  assert.ok(Math.abs(before - BLOW.top) < .03, `up: ${before}`);
  assert.ok(Math.abs(at - BLOW.hit) < .03, `down: ${at}`);
});

test('a page that comes in the middle of it has their bodies in it from its first picture', () => {
  const state = { ...SCENE, phase: 'playing', tick: 50, finale: { phase: 'chase', since: 0, blows: 1, next: 60 }, moment: { kind: 'hammer', since: 20, bar: 0, who: 'alex', chase: chase('choose', 20) } };
  assert.equal(createWrestling(films)(state as never, 1e6, () => undefined)!.sebi.weight, 1);
  const lies = createWrestling(films)({ ...state, tick: 170, finale: { ...state.finale, next: undefined, fell: 100 }, moment: { ...state.moment, chase: chase('glare', 158), end: { tick: 100, won: true } } } as never, 1e6, () => undefined)!;
  assert.equal(lies.sebi.weight, 1);
  assert.ok(lies.sebi.fury! > .9 && Math.abs(lies.sebi.x - DOWN.x) < .01);
});

test('pushed, he goes down in one move, without a jump, and the hammer and the chair go with him', () => {
  const wrestle = createWrestling(films), fell = 40;
  let last: { x: number; z: number; turn: number } | undefined, dropped = 0;
  for (let tick = 0; tick < fell + FINALE.lieTicks; tick++) for (let part = 0; part < 3; part++) {
    const won = tick >= fell, state = { ...SCENE, phase: 'playing', tick, red: { thermostat: tick < fell + FINALE.snatchTicks ? 'table' : 'carried' }, finale: { phase: 'chase', since: 0, blows: 1, next: won ? undefined : tick + 10, ...won ? { fell } : {} },
      moment: { kind: 'hammer', since: 0, bar: 0, who: 'alex', chase: chase(won ? 'fall' : 'shove', won ? fell : 0), ...won ? { end: { tick: fell, won: true } } : {} } };
    const { sebi: put, chair, dropped: out } = wrestle(state as never, 1e6 + (tick + part / 3) * TICK_MS, () => undefined)!;
    const sebi = put;
    if (last) assert.ok(Math.hypot(sebi.x - last.x, sebi.z - last.z) < .06 && Math.abs(sebi.turn - last.turn) < .2, `${tick}: ${sebi.x - last.x} ${sebi.turn - last.turn}`);
    last = sebi; assert.ok(chair); dropped = out ?? dropped;
  }
  assert.ok(dropped > 4);
  assert.equal(down(MEETS - .1).way, 0);
  assert.equal(chairAt(0).tip, 0);
  assert.ok(Math.abs(chairAt(3).tip - Math.PI / 2) < .01);
});

test('M-115d: the fallen chair goes to its last place only when he is away from it and nobody looks', () => {
  const sits = { x: 11, z: 6.4 }, away = { x: 8, z: 6 }, at = { x: 9.7, z: 6.2 };
  assert.ok(!chairSettles(sits) && !chairSettles(sits, { ...at, yaw: Math.PI / 2 }), 'he sits there');
  assert.ok(chairSettles(away) && chairSettles(undefined), 'the TV, and a page that has just come in');
  assert.ok(!chairSettles(away, { ...at, yaw: -Math.PI / 2 }), 'they look at it');
  assert.ok(chairSettles(away, { ...at, yaw: Math.PI / 2 }), 'their back is to it');
});
