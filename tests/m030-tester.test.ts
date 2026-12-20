import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { HEAT, HZ } from '../shared/constants.ts';
import { monitor } from '../shared/strings.ro.ts';
import { useLabel } from '../shared/highlight.ts';
import { skipErrand } from './places.ts';

// M-030 tester (steps 2, 3, 6): the forgiving radiator hold on the server, the thermostat label, the TV pace text.
const code = 'HOLD';
type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose; valve?: { on: string; ticks: number } }>; open: string[] };

function start() {
  const room = new Room(code, undefined, { ejects: false });
  room.join('a', code);
  room.pick('a', 'alex');
  assert.equal(room.start().ok, true);
  skipErrand(room);
  const inside = room as unknown as Inside;
  const alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  // In front of the hall panel radiator, facing it (west), as on the phone in the browser run.
  alex.pose = { x: 8.0, z: 8.45, yaw: -Math.PI / 2 };
  return { room, inside, alex };
}

test('step 2: a held valve keeps counting through small stick steps and look turns (±0.15 rad)', () => {
  const { room, inside, alex } = start();
  const yaw = -Math.PI / 2;
  let ticks = 0;
  for (; ticks < 4 * HZ && !inside.open.includes('hall'); ticks++) {
    const wiggle = ticks % 4 < 2 ? .15 : -.15;
    // A small nudge on the stick every few ticks.
    const step = ticks % 6 === 0 ? { x: 0, z: ticks % 12 ? .3 : -.3 } : { x: 0, z: 0 };
    room.input('a', { ...step, yaw: yaw + wiggle, seq: ticks + 1, hold: true } as never);
    room.tick();
  }
  assert.ok(inside.open.includes('hall'), 'opened');
  assert.ok(ticks <= HEAT.valveTicks + 2, `in ${ticks} ticks (valve ${HEAT.valveTicks})`);
  assert.ok(Math.hypot(alex.pose.x - 8.0, alex.pose.z - 8.45) > 0, 'the player did move a little');
});

test('step 2: turning fully away mid-hold stops it (the count starts over)', () => {
  const { room, inside, alex } = start();
  const yaw = -Math.PI / 2;
  let seq = 0;
  for (let i = 0; i < HZ; i++) { room.input('a', { x: 0, z: 0, yaw, seq: ++seq, hold: true } as never); room.tick(); }
  assert.ok(alex.valve && alex.valve.ticks > 0, 'counting');
  for (let i = 0; i < 3 * HZ; i++) { room.input('a', { x: 0, z: 0, yaw: yaw + Math.PI, seq: ++seq, hold: true } as never); room.tick(); }
  assert.equal(alex.valve, undefined, 'no valve turned away');
  assert.ok(!inside.open.includes('hall'), 'still closed after 4 s held');
});

test('step 3: the thermostat label: PORNIT while it works, PORNEȘTE off, ȚINE taped', () => {
  const stat = { kind: 'thermostat' as const };
  assert.equal(useLabel(stat, false, false, true), 'PORNIT');
  assert.equal(useLabel(stat, false, false, false), 'PORNEȘTE');
  assert.equal(useLabel(stat, false, true, false), 'ȚINE');
});

test('step 6: the TV pace text', () => {
  assert.equal(monitor.pace(140 / 2), '~1 min/grad');
  assert.equal(monitor.pace(90), '~1,5 min/grad');
  assert.equal(monitor.pace(160), '~2,5 min/grad');
  assert.equal(monitor.pace(140 / 3), '~45 s/grad');
  assert.equal(monitor.pace(125 / 8), '~15 s/grad');
  assert.equal(monitor.pace(2), '~5 s/grad', 'never below 5 s');
});
