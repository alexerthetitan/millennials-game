// M-123: the minute at home after the power cut: first quiet, he is somewhere else and catches nobody; then he searches the flat; then he
// fetches the thermostat. The flat goes on heating meanwhile, but not to the end.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, LEVELS, REDROOM } from '../shared/constants.ts';
import { landmarks, roomAt } from '../shared/level/apartment.ts';
import { currentGoal } from '../shared/goal.ts';
import { quest } from '../shared/strings.ro.ts';

type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; round: ThermalRound; open: string[]; closed: string[]; stat: { on: boolean } };
function cut(players = ['alex', 'rada'], at: keyof typeof landmarks.patrol = 'living') {
  const room = new Room('HOME', () => 0, { levels: LEVELS }), inside = room as unknown as Inside;
  players.forEach((c, i) => { room.join('p' + i, 'HOME'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  inside.round.temperature = ACTS.horror;
  room.tick();
  // Not out of his hands or his prison.
  const free = (c: string | null) => { const p = room.snapshot().players.find((q) => q.character === c)!; return !p.held && !p.locked; };
  const hold = () => { let i = 0; for (const s of inside.sessions.values()) if (free(s.character)) s.pose = { ...landmarks.patrol[at], x: landmarks.patrol[at].x + i++ * .4, yaw: 0 }; };
  hold();
  const flip = room.snapshot().flipTick!;
  return { room, inside, hold, since: () => room.snapshot().tick - flip };
}

test('quiet first: nobody is caught, he keeps to another room, wherever they are', () => {
  for (const at of ['living', 'sebi', 'kitchen', 'gaming'] as const) for (let n = 0; n < 5; n++) {
    const t = cut(['alex', 'rada'], at);
    let near = 0, ticks = 0;
    while (t.since() < REDROOM.quietTicks) {
      t.hold();
      t.room.tick();
      const { players, sebi } = t.room.snapshot();
      assert.ok(players.every((p) => !p.held), at);
      if (t.since() > 15 * HZ) { ticks++; if (roomAt(sebi!) === at) near++; }
    }
    assert.ok(near < ticks / 4, `${at}: with them for ${near} of ${ticks} ticks`);
    assert.equal(t.room.snapshot().red!.thermostat, 'wall');
  }
});

test('he fetches the thermostat after a minute, not before; the goal gives nothing away', () => {
  for (let n = 0; n < 8; n++) {
    const t = cut(['alex', 'rada']);
    assert.equal(currentGoal(t.room.snapshot()).text, quest.early.strange);
    let taken = 0;
    for (let i = 0; i < 240 * HZ && !taken; i++) {
      t.hold();
      t.room.tick();
      if (t.room.snapshot().red!.thermostat !== 'wall') taken = t.since();
    }
    // A catch in between comes first: then he is as late as that takes.
    assert.ok(taken >= REDROOM.homeTicks, `after ${taken / HZ} s`);
  }
});

test('an alert on the way up does not send him to the thermostat before the minute is over', () => {
  for (let n = 0; n < 8; n++) {
    const t = cut(['alex', 'rada']);
    while (t.since() < REDROOM.homeTicks - 1) {
      t.hold();
      if (t.since() > REDROOM.quietTicks) t.inside.round.temperature = REDROOM.homeMost;
      t.room.tick();
      assert.notEqual(t.room.snapshot().sebi!.state, 'GoToThermostat', `after ${t.since() / HZ} s`);
      assert.equal(t.room.snapshot().red!.thermostat, 'wall');
    }
  }
});

test('it goes on heating, up to the limit', () => {
  const t = cut();
  for (let i = 0; i < REDROOM.homeTicks - HZ; i++) {
    t.inside.open = ['sebi', 'living', 'kitchen', 'gaming', 'bath', 'bath2', 'hall'];
    t.inside.stat.on = true;
    t.inside.round.tick({ radiators: 60, windows: 0, away: false, most: REDROOM.homeMost });
    t.hold();
    t.room.tick();
  }
  assert.equal(t.room.snapshot().temperature, REDROOM.homeMost);
  assert.equal(t.room.snapshot().phase, 'playing');
});
