import assert from 'node:assert/strict';
import test from 'node:test';
import { prediction } from '../client/prediction.ts';
import { TICK_MS, WALK_SPEED } from '../shared/constants.ts';
import { timeline } from '../shared/interpolation.ts';
import { blocked, move } from '../shared/level/motion.ts';
import { roomAt, walls, widen, type Point } from '../shared/level/apartment.ts';
import type { Intent, Player, Snapshot } from '../shared/protocol.ts';

const frameMs = 1000 / 60;
const frameDistance = WALK_SPEED / 60;
const east: Intent = { x: 1, z: 0, yaw: -Math.PI / 2 };
const still: Intent = { ...east, x: 0 };
const jitter = [0, 30, -15, 15, -30, 10, -10];
// A row across the hall between the cube shelf and the kitchen door, ending at the hall's east wall.
const row = 5.5;
const hallWall = walls.find((w) => w.z <= row && w.z + w.d >= row && w.x > widen(7.5) && w.x < widen(8))!;

function player(x: number, ack = 0): Player {
  return { character: 'alex', connected: true, x, z: row, yaw: east.yaw, ack };
}

function snapshot(tick: number, x: number): Snapshot {
  return {
    phase: 'playing', tick, players: [player(x)], temperature: 0, heating: false, act: 1, holdTicks: 0,
    cleared: false, closed: [], dark: [], windows: [], clothes: [], water: [],
    sebi: { x: x + 1, z: row, yaw: east.yaw, state: 'Routine', activity: 'mirror', variant: 0,
      alerts: 0, nextAlert: 5, visits: 0, speed: 1.4, moving: true, seen: [], ejections: 0, lectures: 0, target: null },
  };
}

function simulateWalk(start: number) {
  const closed: string[] = [];
  const local = prediction(player(start), 0);
  const delayed: { arrives: number; player: Player }[] = [];
  const frames: Point[] = [];
  let authoritative = player(start);
  let lastSent = { seq: 0, input: still };
  const movingFrames = 54;
  for (let frame = 0; frame <= 102; frame++) {
    const now = frame * frameMs;
    const input = frame < movingFrames ? east : still;
    if (frame % 3 === 0) {
      if (lastSent.seq) {
        const distance = WALK_SPEED * TICK_MS / 1000;
        const step = move(authoritative, lastSent.input.x * distance, lastSent.input.z * distance, closed);
        authoritative = { ...authoritative, ...step, ack: lastSent.seq };
        delayed.push({ arrives: now + 150 + jitter[lastSent.seq % jitter.length], player: authoritative });
      }
      lastSent = { seq: lastSent.seq + 1, input };
      local.sent(lastSent.seq, now);
    }
    while (delayed.length && delayed[0].arrives <= now) {
      const { player: state, arrives } = delayed.shift()!;
      local.reconcile(state, closed, arrives);
    }
    frames.push({ ...local.frame(input, closed, now) });
  }
  return { authoritative, frames, movingFrames };
}

function steps(points: Point[]) {
  return points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.z - points[index].z));
}

test('local prediction responds immediately and stays smooth at 60 fps with 150 ms delay and 30 ms jitter', (t) => {
  const start = 5.6;
  assert.equal(roomAt({ x: start, z: row }), 'hall');
  assert.ok(hallWall.x - .18 - (start + 1.8) > .2, 'the 1.8 m walk stays clear of the wall');
  const { authoritative, frames, movingFrames } = simulateWalk(start);
  const distances = steps(frames);
  const maxStep = Math.max(...distances);
  const movingSteps = distances.slice(0, movingFrames - 1).filter((distance) => distance >= frameDistance * 0.4).length;
  t.diagnostic(`clear hall: ${movingSteps}/${movingFrames - 1} moving frames; max step ${(100 * maxStep).toFixed(2)} cm`);

  assert.ok(frames[1].x - start >= frameDistance * 0.9, 'movement should begin before the first delayed snapshot');
  assert.ok(frames[movingFrames - 1].x - start > 1.6, '0.9 seconds should cover most of the expected 1.8 m');
  assert.ok(movingSteps >= (movingFrames - 1) * 0.9, 'steady movement should not pause between server snapshots');
  assert.ok(maxStep < 0.085, `unexpected ${maxStep} m correction in one frame`);
  assert.ok(Math.abs(frames.at(-1)!.x - authoritative.x) < 0.015, 'prediction should meet the server after releasing movement');
});

test('prediction and reconciliation keep the capsule on the correct side of the hallway wall', (t) => {
  const start = widen(6.4) + (widen(7.88) - 7.88); // 1.48 m short of the hall's east wall, as on plan v3
  assert.equal(roomAt({ x: start, z: row }), 'hall');
  assert.equal(blocked({ x: start, z: row }, []), false);
  const { authoritative, frames } = simulateWalk(start);
  const wallFace = hallWall.x;
  const maxStep = Math.max(...steps(frames));
  t.diagnostic(`wall: final x ${frames.at(-1)!.x.toFixed(3)} m; max step ${(100 * maxStep).toFixed(2)} cm`);

  assert.ok(frames.every((point) => point.x < wallFace && !blocked(point, [])), 'predicted positions must remain outside solid geometry');
  assert.ok(frames.at(-1)!.x - start > 1.15, 'the capsule should reach the wall');
  assert.ok(maxStep < 0.085, `unexpected ${maxStep} m correction in one frame`);
  assert.ok(Math.abs(frames.at(-1)!.x - authoritative.x) < 0.015, 'predicted wall contact should match the server');
});

test('prediction ignores an authority packet with an older acknowledgement', () => {
  const reference = prediction(player(6), 0);
  const reordered = prediction(player(6), 0);
  for (const local of [reference, reordered]) {
    local.sent(1, 0);
    local.frame(east, [], 25);
    local.sent(2, 50);
    local.frame(east, [], 75);
    local.reconcile(player(6.2, 2), [], 160);
  }
  reordered.reconcile(player(8.9, 1), [], 170);
  for (let time = 175; time < 300; time += frameMs) {
    assert.deepEqual(reordered.frame(still, [], time), reference.frame(still, [], time));
  }
});

test('remote players and Sebi interpolate between snapshots 100 ms behind rendering', () => {
  const clock = timeline(snapshot(100, 6), 1000);
  clock.push(snapshot(101, 6.1), 1050);
  clock.push(snapshot(102, 6.2), 1100);
  clock.push(snapshot(103, 6.3), 1150);

  const sample = clock.sample(1175);
  assert.ok(Math.abs(sample.players[0].x - 6.15) < 1e-8, 'remote player should be halfway between ticks 101 and 102');
  assert.ok(Math.abs(sample.sebi!.x - 7.15) < 1e-8, 'Sebi should be sampled on the same timeline');
});

test('remote motion stays smooth with jitter and rejects snapshots with older ticks', (t) => {
  const reference = timeline(snapshot(0, 6), 1000);
  const reordered = timeline(snapshot(0, 6), 1000);
  const arrival = (tick: number) => 1000 + tick * TICK_MS + jitter[tick % jitter.length];
  const positions: Point[] = [];
  let nextTick = 1;

  for (let frame = 1; frame <= 48; frame++) {
    const now = 1000 + frame * frameMs;
    while (nextTick <= 16 && arrival(nextTick) <= now) {
      const update = snapshot(nextTick, 6 + nextTick * 0.1);
      reference.push(update, arrival(nextTick));
      reordered.push(update, arrival(nextTick));
      if (nextTick === 6) reordered.push({ ...snapshot(4, 9.5), temperature: 17 }, arrival(nextTick) + 1);
      nextTick++;
    }
    const expected = reference.sample(now);
    const actual = reordered.sample(now);
    assert.deepEqual(actual, expected, 'a stale packet must not rewind the rendered pose or HUD');
    if (frame >= 9) positions.push(actual.players[0]);
  }

  const maxStep = Math.max(...steps(positions));
  t.diagnostic(`remote hall: max step ${(100 * maxStep).toFixed(2)} cm`);
  assert.ok(positions.every((point, index) => !index || point.x >= positions[index - 1].x - 1e-8), 'remote motion must not rewind');
  assert.ok(positions.at(-1)!.x - positions[0].x > 1.1, 'remote interpolation must continue progressing');
  assert.ok(maxStep < 0.065, `unexpected ${maxStep} m remote step in one frame`);
});

test('a server whose ticks take longer than 50 ms does not run the pictures out of snapshots', (t) => {
  for (const ms of [50, 51.2, 51.8, 52.5]) {
    const clock = timeline(snapshot(0, 0), 1000), steps: number[] = [], late = (tick: number) => 1000 + tick * ms + jitter[tick % jitter.length] / 3;
    let next = 1, was = 0;
    for (let now = 1000; now < 181e3; now += frameMs) {
      while (late(next) <= now) { clock.push(snapshot(next, next * .1), late(next)); next++; }
      const { x } = clock.sample(now).players[0];
      if (now > 1500) steps.push(x - was);
      was = x;
    }
    const usual = .1 * frameMs / ms;
    t.diagnostic(`${ms} ms: smallest step ${(Math.min(...steps) / usual).toFixed(2)}, largest ${(Math.max(...steps) / usual).toFixed(2)} of the usual one`);
    assert.ok(Math.min(...steps) > .7 * usual && Math.max(...steps) < 1.3 * usual, `${ms} ms a tick: a picture stood still or jumped`);
  }
});

test('a server that stood still for .3 s: smooth again within a second; one late packet moves nothing', () => {
  const run = (arrival: (tick: number) => number) => {
    const clock = timeline(snapshot(0, 0), 1000), steps: { at: number; step: number }[] = [];
    let next = 1, was = 0;
    for (let now = 1000; now < 9000; now += frameMs) {
      while (arrival(next) <= now) { clock.push(snapshot(next, next * .1), arrival(next)); next++; }
      const { x } = clock.sample(now).players[0];
      steps.push({ at: now, step: (x - was) / (.1 * frameMs / 51.5) });
      was = x;
    }
    return steps;
  };
  const stood = run((tick) => 1000 + tick * 51.5 + (tick > 40 ? 290 : 0) + jitter[tick % jitter.length] / 3);
  for (const { at, step } of stood) if (at > 4300) assert.ok(step > .7 && step < 1.3, `${Math.round(at)} ms: ${step.toFixed(2)}`);
  const spike = run((tick) => 1000 + tick * 51.5 + (tick >= 40 && tick < 43 ? 150 - (tick - 40) * 51.5 : 0));
  for (const { at, step } of spike) if (at > 3400) assert.ok(step > .7 && step < 1.3, `${Math.round(at)} ms: ${step.toFixed(2)}`);
});
