// M-115a: the blow and the pull: the real bodies' bones, the clip and the hands put on the thermostat.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { readLayout } from '../server/layout.ts';
import { createArms } from '../shared/characters/arms.ts';
import { HZ, TICK_MS } from '../shared/constants.ts';
import { ANVIL, FINALE, GRIP, SMITH, TUG } from '../shared/finale.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked } from '../shared/level/motion.ts';
import { MOMENT } from '../shared/moment.ts';
import { between, BLOW, createWrestling, keeping, pulling, raised } from '../shared/players/wrestling.ts';

// The flat as it is played.
useLayout(readLayout());

test('the hammer is down at the blow and high before it, and does not hang there from the start', () => {
  assert.equal(raised(0), 0);
  assert.equal(raised(.6), 1);
  assert.equal(raised(3), 0);
  for (let left = 0; left < 3; left += .01) assert.ok(raised(left) >= 0 && raised(left) <= 1);
});

test('both stand on free floor, a body apart, with the thermostat between them', () => {
  assert.equal(blocked(SMITH, []), false);
  assert.equal(blocked(GRIP, []), false);
  assert.ok(Math.hypot(SMITH.x - GRIP.x, SMITH.z - GRIP.z) > .65);
  for (const at of [SMITH, GRIP]) { const far = Math.hypot(TUG.x - at.x, TUG.z - at.z); assert.ok(far > .3 && far < .6, String(far)); }
  assert.ok(Math.hypot(SMITH.x - ANVIL.x, SMITH.z - ANVIL.z) < .7);
});

test('three hands on the thermostat, none in another', () => {
  for (const give of [-.1, 0, .16]) {
    const place = between(1, give, 0), hands = [pulling(place).Left, pulling(place).Right, keeping(place)];
    for (const { at } of hands) assert.ok(Math.hypot(at[0] - place.x, at[1] - place.y, at[2] - place.z) < .11);
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) assert.ok(new THREE.Vector3(...hands[a].at).distanceTo(new THREE.Vector3(...hands[b].at)) > .1);
  }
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

for (const breaks of [false, true]) test(`kept from them, the hammer is up while they pull and comes down with the blow${breaks ? ', the last one too' : ''}`, () => {
  const wrestle = createWrestling(() => []), end = 100, blow = end + FINALE.strikeTicks;
  assert.ok(FINALE.strikeTicks < MOMENT.lostTicks);
  let before = 0, at = 0;
  for (let tick = 0; tick <= blow + 4; tick++) for (let part = 0; part < 3; part++) {
    const now = 1e6 + (tick + part / 3) * TICK_MS, broken = breaks && tick >= blow;
    const state = { phase: broken ? 'lost' : 'playing', tick, players: [], sebi: { ...SMITH, state: 'Smash' }, red: { thermostat: 'table' },
      finale: { phase: 'chase', since: 0, blows: 1, next: tick < end ? 1000 : tick < blow ? blow : blow + 6 * HZ },
      moment: tick < 20 ? undefined : { kind: 'hammer', since: 20, bar: .4, ...tick >= end ? { end: { tick: end, won: false } } : {} } };
    const pose = wrestle(state as never, now, () => undefined);
    if (tick === end - 1) before = pose!.sebi.t;
    if (tick === blow && !part) { at = pose!.sebi.t; assert.equal(pose!.sebi.weight, 1); assert.equal(pose!.place, undefined, 'it lies on the table again'); }
  }
  assert.ok(Math.abs(before - BLOW.top) < .03, `up: ${before}`);
  assert.ok(Math.abs(at - BLOW.hit) < .03, `down: ${at}`);
});

test('in the first picture of the pull they have hold of it already: it does not fly there from the table', () => {
  const wrestle = createWrestling(() => []), middle = between(1, 0, 0);
  const state = (tick: number) => ({ phase: 'playing', tick, players: [], sebi: { ...SMITH, state: 'Smash' }, red: { thermostat: 'table' }, finale: { phase: 'chase', since: 0, blows: 1, next: 1000 }, ...tick < 20 ? {} : { moment: { kind: 'hammer', since: 20, bar: .5 } } });
  for (let tick = 0; tick < 20; tick++) assert.equal(wrestle(state(tick) as never, 1e6 + tick * TICK_MS, () => undefined)?.place, undefined);
  const place = wrestle(state(20) as never, 1e6 + 20 * TICK_MS, () => undefined)!.place!;
  assert.ok(Math.hypot(place.x - middle.x, place.y - middle.y, place.z - middle.z) < .04);
});

test('a page that comes in the middle of a pull has their bodies in it from its first picture', () => {
  const state = { phase: 'playing', tick: 50, players: [], sebi: { ...SMITH, state: 'Smash' }, red: { thermostat: 'table' }, finale: { phase: 'chase', since: 0, blows: 1, next: 1000 }, moment: { kind: 'hammer', since: 20, bar: .5 }, calm: false };
  assert.equal(createWrestling(() => [])(state as never, 1e6, () => undefined)!.sebi.weight, 1);
});

test('a heave moves in every picture, not only with the server\'s ticks', () => {
  const wrestle = createWrestling(() => []), drags: number[] = [];
  for (let tick = 0; tick < 60; tick++) for (let part = 0; part < 3; part++) {
    const state = { phase: 'playing', tick, players: [], sebi: { ...SMITH, state: 'Smash' }, red: { thermostat: 'table' }, finale: { phase: 'chase', since: 0, blows: 1, next: 1000 }, moment: { kind: 'hammer', since: 0, bar: .5 }, calm: false };
    const place = wrestle(state as never, 1e6 + (tick + part / 3) * TICK_MS, () => undefined)?.place;
    if (place) drags.push(place.x);
  }
  const steps = drags.slice(60).map((x, i) => Math.abs(x - drags[59 + i])), quick = Math.max(...steps);
  // In the quickest stretch the pictures on both sides move too.
  const at = steps.indexOf(quick);
  assert.ok(steps[at - 1] > quick * .5 && steps[at + 1] > quick * .5, `${steps.slice(at - 2, at + 3)}`);
});
