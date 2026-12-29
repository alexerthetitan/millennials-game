// M-117: what the screens make of the red room's bed: the baked film, the TV's film camera, the black, the hammer in one's own hand.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { blow } from '../client/hand.ts';
import { createFingers, createLook, NECK } from '../shared/bedlook.ts';
import { CHARACTERS, HZ, REDROOM } from '../shared/constants.ts';
import { blackOut, shotOf } from '../shared/moment.ts';
import { timeline } from '../shared/interpolation.ts';
import { doing, hammerOf } from '../shared/players/moves.ts';
import { FILM, type BedView } from '../shared/possessed.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { readFilm } from '../shared/redbed.ts';

const bytes = readFileSync(new URL('../shared/redbed/film.bin', import.meta.url));
const film = readFilm(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);

test('the film has all four, as long as the marks say, and its blanket ends beside the one who sits', () => {
  assert.deepEqual([...film.who].sort(), [...CHARACTERS].sort());
  assert.ok((film.frames - 1) / film.fps >= FILM.end - 1 / film.fps);
  const points = film.nx * film.nz, y = (frame: number) => {
    let top = 0;
    for (let i = 1; i < points * 3; i += 3) {
      let at = film.mean[i];
      for (let s = 0; s < film.shapes; s++) at += film.weights[frame * film.shapes + s] * film.size[s] / 127 * film.basis[s * points * 3 + i];
      top = Math.max(top, at);
      assert.ok(at > -.05 && at < 1.6, `a point of the blanket at ${at}`);
    }
    return top;
  };
  assert.ok(y(0) < .95, 'it lies');
  assert.ok(y(Math.round(8.5 * film.fps)) > y(0) + .2, 'it sits up under it');
  for (const [k, turns] of film.turns.entries()) for (let i = 0; i < turns.length; i += 4) {
    const length = Math.hypot(turns[i], turns[i + 1], turns[i + 2], turns[i + 3]) / 32767;
    assert.ok(Math.abs(length - 1) < .001, film.who[k]);
  }
  for (const hips of film.hips) for (let i = 3; i < hips.length; i++) assert.ok(Math.abs(hips[i] - hips[i - 3]) < .12, 'no jump, also where the still part was cut out');
});

const at = (bed: BedView | undefined, more: object = {}) => ({ phase: 'playing', red: { thermostat: 'ice', opened: true, hits: 0, knocks: 0, searched: [], ...(bed ? { bed, inside: 'rada' } : {}), ...more } }) as unknown as Snapshot;
test('the TV: the cameras until it sits up, then its film, another picture as it gets up, black when it has them; never on a phone', () => {
  assert.equal(shotOf(at({ who: 'alex', t: FILM.out }), 100, true), undefined);
  assert.equal(shotOf(at({ who: 'alex', t: FILM.sat }), 100, true)?.key, 'red:sits');
  assert.equal(shotOf(at({ who: 'alex', t: 3, up: true }), 100, true)?.key, 'red:up');
  const caught = at(undefined, { caught: { who: 'rada', tick: 100 } });
  assert.equal(shotOf(caught, 101, true)?.key, 'red:black');
  assert.equal(shotOf(caught, 100 + REDROOM.blackTicks, true), undefined);
  assert.equal(blackOut(caught.red, 101), true);
  assert.equal(blackOut(caught.red, 99), false);
  assert.equal(shotOf(at({ who: 'alex', t: FILM.sat }), 100, false), undefined);
});

test('the hammer: in the hand of whoever is in there and has found it, until the ice is gone; its blow lands with the server’s', () => {
  const bed: BedView = { who: 'alex', t: 0 };
  assert.equal(hammerOf(at(bed).red), undefined);
  assert.equal(hammerOf(at(bed, { hammer: true }).red), 'rada');
  assert.equal(hammerOf(at(bed, { hammer: true, thermostat: 'carried' }).red), undefined);
  const times = Array.from({ length: 100 }, (_, i) => i / 100), lowest = times.reduce((a, t) => blow(t) < blow(a) ? t : a, 0);
  assert.ok(Math.abs(lowest - REDROOM.landTicks / HZ) < .03, String(lowest));
  assert.ok(blow(.17) > .5 && blow(0) === 0 && blow(1) === 0);
});

/** A character's bones as its file has them. */
function skeleton(who: string) {
  const file = readFileSync(new URL(`../shared/players/tv/${who}.glb`, import.meta.url)), j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  type Node = { name?: string; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[] };
  const nodes = (j.nodes as Node[]).map((it) => {
    const o = new THREE.Object3D();
    o.name = it.name ?? '';
    if (it.translation) o.position.fromArray(it.translation);
    if (it.rotation) o.quaternion.fromArray(it.rotation as [number, number, number, number]);
    if (it.scale) o.scale.fromArray(it.scale);
    return o;
  });
  (j.nodes as Node[]).forEach((it, i) => { for (const child of it.children ?? []) nodes[i].add(nodes[child]); });
  const root = new THREE.Group();
  for (const i of j.scenes[j.scene ?? 0].nodes) root.add(nodes[i]);
  root.updateMatrixWorld(true);
  return { root, bones: Object.fromEntries(nodes.map((o) => [o.name, o])) };
}

test('the head of the one in the bed: never further than a neck goes, no jump wherever the visitor stands, and the hands stay where the film has them', () => {
  const near = 1e-3, RATE = 60, dt = 1 / RATE, a = new THREE.Quaternion(), b = new THREE.Quaternion();
  // By the ice, the door, west of the bed, by the nightstand; the last walks round it, from one side of its back to the other.
  const places: [number, number][] = [[3.6, 3.95], [4.3, 4.33], [2, 3.4], [4.6, 2.4], [1.5, 1.3], [4.6, 1.1], [4.45, 1.3], [NaN, 0]];
  for (const [k, who] of film.who.entries()) {
    const { root, bones } = skeleton(who), gaze = new THREE.Vector3(), v = new THREE.Vector3();
    const level = bones.Head.getWorldQuaternion(new THREE.Quaternion()).invert();
    const chest = bones.UpperChest, before = { chest: new THREE.Quaternion(), head: new THREE.Quaternion(), bare: new THREE.Quaternion() };
    for (const [n, [x, z]] of places.entries()) {
      // As its file has it, before the look takes its rest from it.
      Object.entries(skeleton(who).bones).forEach(([name, bone]) => { bones[name].quaternion.copy(bone.quaternion); bones[name].position.copy(bone.position); });
      root.updateMatrixWorld(true);
      const look = createLook(bones), stride = film.bones.length;
      for (let t = FILM.sat, first = true; t < FILM.end - .1; t += dt, first = false) {
        const f = Math.floor(t * film.fps), w = t * film.fps - f, hips = film.hips[k];
        film.bones.forEach((name, i) => bones[name]?.quaternion.copy(a.fromArray(film.turns[k], (f * stride + i) * 4).normalize().slerp(b.fromArray(film.turns[k], ((f + 1) * stride + i) * 4).normalize(), w)));
        bones.Hips.position.fromArray(hips, f * 3).lerp(v.fromArray(hips, f * 3 + 3), w);
        root.updateMatrixWorld(true);
        const hands = ['LeftHand', 'RightHand'].map((name) => bones[name].getWorldPosition(new THREE.Vector3())), bare = chest.getWorldQuaternion(new THREE.Quaternion());
        const at = Number.isNaN(x) ? new THREE.Vector3(3.6 + 1.2 * Math.sin(t * 1.2), 1.6, 1.4 + 1.2 * Math.cos(t * 1.2)) : new THREE.Vector3(x, 1.6, z);
        look.turn(gaze.copy(at).sub(bones.Head.getWorldPosition(v)), 1, dt);
        const held = look.held(new THREE.Euler()), here = `${who}, place ${n}, at ${t.toFixed(2)}`, now = { chest: chest.getWorldQuaternion(new THREE.Quaternion()), head: bones.Head.getWorldQuaternion(new THREE.Quaternion()) };
        assert.ok(Math.abs(held.y) <= NECK.turn + near && held.x <= NECK.down + near && held.x >= -NECK.up - near && Math.abs(held.z) <= NECK.tilt + near, `${here}: ${held.toArray()}`);
        // Whoever stands where the game has them stand, until it has them: its head never lies on its side (Xer, 2026-12-25), however far it bends.
        if (n < 4 && t <= FILM.up) {
          const side = Math.asin(v.set(1, 0, 0).applyQuaternion(b.copy(now.head).multiply(level)).y) * 180 / Math.PI;
          assert.ok(Math.abs(side) < 28, `the head lies on its side by ${side.toFixed(0)}: ${here}`);
        }
        // By the ice and by the door: when it has them it looks at them, not past them.
        if (n < 2 && t > FILM.up - .3 && t <= FILM.up) {
          const face = new THREE.Vector3(0, 0, 1).applyQuaternion(b.copy(now.head).multiply(level)), off = face.angleTo(gaze) * 180 / Math.PI;
          assert.ok(off < 8, `it looks ${off.toFixed(0)} degrees past them: ${here}`);
        }
        if (!first) {
          const film = bare.angleTo(before.bare);
          assert.ok(now.chest.angleTo(before.chest) < film + .03, `the back jumps: ${here}: ${now.chest.angleTo(before.chest).toFixed(3)}`);
          assert.ok(now.head.angleTo(before.head) < film + .1, `the head jumps: ${here}: ${now.head.angleTo(before.head).toFixed(3)}`);
        }
        before.chest.copy(now.chest); before.head.copy(now.head); before.bare.copy(bare);
        ['LeftHand', 'RightHand'].forEach((name, i) => { const off = bones[name].getWorldPosition(v).distanceTo(hands[i]); assert.ok(off < .05, `${name} off by ${off.toFixed(3)}: ${here}`); });
      }
    }
  }
});

test('whoever is in there stands quietly, before the film camera and before it comes on: one idle, no change of clip', () => {
  const state = { ...at({ who: 'alex', t: 0 }), act: 3 } as Snapshot, rada = { character: 'rada', connected: true, x: 0, z: 0 } as Snapshot['players'][number];
  assert.deepEqual([doing(rada, state).base, doing(rada, state).mood], ['Quiet', 'still']);
  assert.deepEqual([doing({ ...rada, character: 'klax' }, state).base, doing({ ...rada, character: 'klax' }, state).mood], ['Idle01', 'calm']);
});

test('it gets up all the way: at the end the hips are nearly a leg’s length above the feet, in all four', () => {
  for (const [k, who] of film.who.entries()) {
    const { root, bones } = skeleton(who), y = (name: string) => bones[name].getWorldPosition(new THREE.Vector3()).y, leg = y('LeftUpperLeg') - y('LeftFoot'), f = Math.round(FILM.up * film.fps);
    film.bones.forEach((name, i) => bones[name]?.quaternion.fromArray(film.turns[k], (f * film.bones.length + i) * 4).normalize());
    bones.Hips.position.fromArray(film.hips[k], f * 3);
    root.updateMatrixWorld(true);
    assert.ok(y('LeftUpperLeg') - y('LeftFoot') > leg * .9, `${who}: ${((y('LeftUpperLeg') - y('LeftFoot')) / leg).toFixed(2)}`);
  }
});

test('hands that hang: every finger closes a little towards the palm, and is as the file has it again after', () => {
  for (const who of film.who) for (const side of ['Left', 'Right']) {
    const { root, bones } = skeleton(who), curl = createFingers(bones), at = (name: string) => { root.updateMatrixWorld(true); return bones[side + name].getWorldPosition(new THREE.Vector3()); };
    const names = ['Index', 'Middle', 'Ring', 'Little'], tips = () => names.map((name) => at(`${name}Distal`));
    const flat = tips(), first = bones[`${side}IndexIntermediate`].quaternion.clone();
    curl(1);
    const closed = tips();
    const wrist = at('Hand');
    closed.forEach((tip, i) => {
      const by = flat[i].distanceTo(tip), nearer = flat[i].distanceTo(wrist) - tip.distanceTo(wrist);
      assert.ok(by > .008 && by < .03 && tip.y < flat[i].y && nearer > .003, `${who} ${side}${names[i]}: ${by.toFixed(3)}, ${nearer.toFixed(3)} nearer`);
    });
    curl(0);
    assert.ok(bones[`${side}IndexIntermediate`].quaternion.angleTo(first) < 1e-6);
  }
});

test('the film of the bed runs on between two ticks, so the camera that creeps by it moves in every picture', () => {
  const tick = (n: number, bed: BedView) => ({ ...at(bed), tick: n, players: [] }) as unknown as Snapshot;
  const clock = timeline(tick(100, { who: 'alex', t: 10.5 }), 1000);
  clock.push(tick(101, { who: 'alex', t: 10.55 }), 1050);
  const xs = [1100, 1110, 1120, 1130, 1140].map((ms) => { const s = clock.sample(ms); return shotOf(s, s.tick, true)!.z; });
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] < xs[i - 1], `still in picture ${i}`);
});
