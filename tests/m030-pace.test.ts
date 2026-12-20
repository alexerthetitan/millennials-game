import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { ThermalRound } from '../server/thermal.ts';
import { CHARACTERS, degreeTicksFor, HEAT, HZ, PACE } from '../shared/constants.ts';

// M-030 step 1: the heating's pace follows how many players start the round.

test('pace table: one entry per player count 1–4, 5+ uses the 4+ value, slower with more players', () => {
  assert.equal(PACE.length, 4);
  for (let i = 1; i < PACE.length; i++) assert.ok(PACE[i] > PACE[i - 1], 'more players heat slower per radiator');
  assert.equal(degreeTicksFor(1), PACE[0] * HZ);
  assert.equal(degreeTicksFor(4), PACE[3] * HZ);
  assert.equal(degreeTicksFor(6), PACE[3] * HZ);
  assert.equal(degreeTicksFor(0), PACE[0] * HZ, 'never an empty index');
  assert.equal(new ThermalRound().degreeTicks, HEAT.degreeTicks, 'a bare round keeps the M-026 pace');
});

function roomWith(players: number) {
  const room = new Room('PACE', () => 0);
  for (let i = 0; i < players; i++) {
    room.join('s' + i, 'PACE');
    room.pick('s' + i, CHARACTERS[i]);
  }
  room.navigate('select');
  room.navigate(1);
  return room;
}

test('a round takes its pace from the players who started it, and the snapshot says it', () => {
  for (let n = 1; n <= 4; n++) {
    const room = roomWith(n);
    assert.equal(room.snapshot().heat?.degreeSeconds, PACE[n - 1], `${n} player(s)`);
  }
  // A drop mid-round does not change the pace (the round started with two).
  const room = roomWith(2);
  room.disconnect('s1');
  room.tick();
  assert.equal(room.snapshot().heat?.degreeSeconds, PACE[1]);
});

test('one open radiator solo warms a degree in PACE[0] seconds', () => {
  const round = new ThermalRound(degreeTicksFor(1));
  for (let i = 0; i < PACE[0] * HZ - 1; i++) round.tick({ radiators: 1, windows: 0, away: false });
  assert.equal(round.temperature, 0);
  round.tick({ radiators: 1, windows: 0, away: false });
  assert.equal(round.temperature, 1);
});
