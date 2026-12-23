// M-061, the picture of Sebi's slap: where both are drawn, which moment of which clip, and the caught phone's horizon.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createTilt } from '../client/hits.ts';
import { createRecorder } from '../host/recorder.ts';
import { CATCH_SLAP, CHARACTERS, type Character } from '../shared/constants.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked } from '../shared/level/motion.ts';
import { CATCH_CLIP } from '../shared/players/catch/table.ts';
import { createCatching, lineUpCatch, over, placed } from '../shared/players/catching.ts';
import type { SlapClip } from '../shared/players/slaps.ts';
import type { SlapPose } from '../shared/players/slapping.ts';
import type { Intent, Snapshot } from '../shared/protocol.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
const DEG = 180 / Math.PI, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clip: SlapClip = [], find = () => clip;

test('M-061: in the open he is drawn at the right distance, whatever side he comes from; never more than 0.3 m, never in a wall', () => {
  for (const who of CHARACTERS) for (let i = 0; i < 12; i++) for (const far of [.45, .7, .9]) {
    const at = { x: 8.6, z: 2.2, yaw: 1 }, a = i * Math.PI / 6, sebi = { x: at.x + Math.sin(a) * far, z: at.z + Math.cos(a) * far, yaw: 2 };
    if (blocked(sebi, [])) continue;
    const line = lineUpCatch(who, sebi, at, []), x = sebi.x + line.x, z = sebi.z + line.z;
    assert.ok(Math.hypot(line.x, line.z) <= CATCH_SLAP.slide + 1e-9);
    assert.ok(!blocked({ x, z }, []));
    // Both look the way from him to them.
    assert.ok(Math.abs(wrap(line.yaw - Math.atan2(-(at.x - sebi.x), -(at.z - sebi.z)))) < 1e-9);
    if (!blocked({ x: at.x + Math.sin(a) * 1.1, z: at.z + Math.cos(a) * 1.1 }, [])) assert.ok(Math.abs(Math.hypot(at.x - x, at.z - z) - CATCH_CLIP.distance[who]) < .02, `${who} ${far}`);
  }
});

const state = (tick: number, sebi: Intent, slap?: { victim: Character; tick: number }) => ({ tick, phase: 'playing', closed: [], sebi: { ...sebi, slap } }) as unknown as Snapshot;

test('M-061: both clips on one clock from the catch; back to him by the hit, round one side only, let go over the last 0.3 s', () => {
  const run = createCatching(find), sebi = { x: 8.6, z: 2.9, yaw: 0 }, slap = { victim: 'rada' as const, tick: 100 };
  // Rada faces him, a hair to either side of straight on from frame to frame.
  let before: number | undefined;
  for (let ms = 0; ms < 1100; ms += 16) {
    const at = { x: 8.6, z: 2.2, yaw: Math.PI + (ms % 32 ? .002 : -.002) };
    const it = run(state(100 + Math.floor(ms / 50), sebi, slap), 5000 + ms, () => at)!;
    assert.ok(it, `${ms}`);
    assert.equal(it.sebi.t, it.caught!.t);
    assert.ok(Math.abs(it.sebi.t - ms / 1000) < .001);
    if (ms >= 130 && ms <= 800) assert.equal(it.caught!.weight, 1);
    if (ms >= 352 && ms <= 800) assert.ok(Math.abs(wrap(at.yaw + it.caught!.turn)) < .01, 'their back to him');
    if (before !== undefined) assert.ok(Math.abs(it.caught!.turn - before) < .5, `${ms} ms: no jump`);
    before = it.caught!.turn;
  }
  assert.equal(run(state(122, sebi, slap), 6100, () => ({ x: 8.6, z: 2.2, yaw: 0 })), undefined);
  assert.equal(placed(.4), 1);
  assert.equal(placed(CATCH_CLIP.end), 0);
});

test('M-061: broken off it is gone in 0.1 s; no clip, no picture; a friend\'s slap fades under it', () => {
  const run = createCatching(find), sebi = { x: 8.6, z: 2.9, yaw: 0 }, at = () => ({ x: 8.6, z: 2.2, yaw: 0 }), slap = { victim: 'rada' as const, tick: 0 };
  run(state(0, sebi, slap), 0, at);
  assert.equal(run(state(6, sebi, slap), 300, at)!.caught!.weight, 1);
  assert.equal(run(state(6, sebi), 300, at)!.caught!.weight, 1);
  const half = run(state(7, sebi), 350, at)!;
  assert.ok(Math.abs(half.caught!.weight - .5) < .01);
  assert.equal(run(state(8, sebi), 401, at), undefined);
  assert.equal(createCatching(() => undefined)(state(2, sebi, slap), 100, at), undefined);
  const pose = (weight: number, turn: number): SlapPose => ({ clip, t: 0, weight, x: .1, z: 0, turn }), two = over(pose(.4, .2), pose(.6, 1));
  assert.deepEqual([two.weight, two.turn, two.x, two.over!.weight], [.4, 1.2, .2, .6]);
});

/** Degrees at each ms from the blow. */
function trace(blow: (tilt: ReturnType<typeof createTilt>) => void) {
  const tilt = createTilt();
  blow(tilt);
  return Array.from({ length: 900 }, (_, ms) => { const { roll, pitch } = tilt.at(1000 + ms); return { roll: roll * DEG, pitch: pitch * DEG }; });
}
const most = (list: number[]) => Math.max(...list.map(Math.abs));

test('M-061: the caught phone: level, 18 degrees to the left and 12 down in 0.07 s, held, back past level by 3, then exactly 0', () => {
  const t = trace((tilt) => tilt.caught(false, 1000)), rolls = t.map((v) => v.roll);
  assert.equal(rolls[0], 0);
  assert.ok(Math.abs(rolls[70] - 18) < .01 && Math.abs(t[70].pitch + 12) < .01);
  assert.ok(Math.abs(rolls[149] - 18) < .01);
  assert.ok(Math.abs(Math.min(...rolls) + 3) < .05);
  // Once: down through level, and up to it again.
  assert.equal(rolls.filter((v, i) => i > 1 && Math.sign(v) !== Math.sign(rolls[i - 1]) && v !== 0 && rolls[i - 1] !== 0).length, 1);
  assert.ok(t.slice(650).every((v) => v.roll === 0 && v.pitch === 0));
  const calm = trace((tilt) => tilt.caught(true, 1000));
  assert.ok(Math.abs(most(calm.map((v) => v.roll)) - 4) < .01 && Math.abs(most(calm.map((v) => v.pitch)) - 3) < .01);
  assert.ok(Math.min(...calm.map((v) => v.roll)) >= 0, 'never past level');
});

test('M-061: a friend\'s slap: 10 and 4 degrees, away from the hand, back in 0.35 s; 3 in all with the calm setting', () => {
  const back = trace((tilt) => tilt.got('back', false, 1000)), face = trace((tilt) => tilt.got('face', false, 1000));
  assert.ok(Math.abs(Math.max(...back.map((v) => v.roll)) - 10) < .01 && Math.min(...back.map((v) => v.roll)) >= 0);
  assert.ok(Math.abs(Math.min(...face.map((v) => v.roll)) + 10) < .01 && Math.max(...face.map((v) => v.roll)) <= 0);
  assert.ok(Math.abs(most(back.map((v) => v.pitch)) - 4) < .01);
  assert.ok(back.slice(420).every((v) => v.roll === 0 && v.pitch === 0));
  const calm = trace((tilt) => tilt.got('back', true, 1000));
  assert.ok(Math.max(...calm.map((v) => Math.hypot(v.roll, v.pitch))) <= 3.01);
});

test('M-061: the album\'s photo of the first catch is taken at the hit, and only once', () => {
  const recorder = createRecorder(), snap = (tick: number, held?: string) => ({ tick, phase: 'playing', act: 1, players: [{ character: 'alex', x: 6, z: 6, yaw: 0, held }] }) as unknown as Snapshot;
  recorder.observe(snap(1), 0);
  recorder.observe(snap(2, 'slap'), 1000);
  assert.equal(recorder.due(1500), undefined);
  assert.notEqual(recorder.due(1540), undefined, 'the hand is on the wall 0.1 s after 0.4 s');
  recorder.observe(snap(18, 'ear'), 1450);
  assert.notEqual(recorder.due(1540), undefined, 'the ear does not put it off');
});
