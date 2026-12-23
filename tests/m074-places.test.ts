// M-074, step 1: one player per hiding place, 20 s of rest after it, two in each place of the red room.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { HIDE, HZ } from '../shared/constants.ts';
import { outlineState } from '../shared/highlight.ts';
import { placeShut } from '../shared/level/places.ts';
import { byAndreiBed } from './places.ts';

type Seat = { character: string | null; pose: { x: number; z: number; yaw: number }; hidden?: string; socket: string | null };
type Inner = { sessions: Map<string, Seat>; lose(player: Seat): void; reset(): void; found(spot: string): unknown; scares: { on: boolean } };
const WHO = ['alex', 'rada', 'marica', 'klax'] as const;

function round(n = 2) {
  const room = new Room('ABCD'), sockets = ['a', 'b', 'c', 'd'].slice(0, n), tokens: string[] = [];
  sockets.forEach((s, i) => { tokens.push((room.join(s, 'ABCD') as { token: string }).token); room.pick(s, WHO[i]); });
  room.start();
  const inner = room as unknown as Inner, seat = (i: number) => [...inner.sessions.values()].find((s) => s.character === WHO[i])!;
  const bed = () => { for (let i = 0; i < n; i++) if (seat(i) && !seat(i).hidden) Object.assign(seat(i).pose, byAndreiBed); };
  bed();
  const wait = (ticks: number) => { for (let i = 0; i < ticks; i++) { room.tick(); bed(); } };
  return { room, inner, seat, tokens, wait, state: () => room.snapshot() };
}

test('two press USE in the same tick: only the first gets in, and the others see why', () => {
  const { room, seat, state } = round();
  room.use('a', { kind: 'hide', yaw: byAndreiBed.yaw });
  room.use('b', { kind: 'hide', yaw: byAndreiBed.yaw });
  assert.equal(seat(0).hidden, 'andreiBed');
  assert.equal(seat(1).hidden, undefined);
  assert.deepEqual(placeShut('andreiBed', state().players, state().rests, state().tick), { by: 'alex' });
  assert.equal(outlineState('hide', 'andreiBed', state()), 'shut');
  assert.equal(outlineState('hide', 'sebiBed', state()), 'neutral');
});

test('out and in between two ticks does not get around the rest, and after 20 s the place is free', () => {
  const { room, seat, wait, state } = round();
  room.hide('a', 'andreiBed');
  room.hide('a', null);
  Object.assign(seat(0).pose, byAndreiBed);
  room.hide('b', 'andreiBed'); room.hide('a', 'andreiBed');
  assert.deepEqual([seat(0).hidden, seat(1).hidden], [undefined, undefined]);
  assert.equal(state().rests?.andreiBed, state().tick + HIDE.restTicks);
  assert.equal(HIDE.restTicks, 20 * HZ);
  wait(HIDE.restTicks - 1);
  room.hide('b', 'andreiBed');
  assert.equal(seat(1).hidden, undefined, 'one tick too early');
  wait(1);
  room.hide('b', 'andreiBed');
  assert.equal(seat(1).hidden, 'andreiBed');
  assert.equal(state().rests, undefined);
});

test('the rest starts however its player left: a ghost, found by Sebi, gone from the room', () => {
  for (const how of ['ghost', 'found', 'gone']) {
    const { room, inner, seat, wait, state } = round();
    room.hide('a', 'andreiBed');
    const one = seat(0) as Seat & { slipped?: boolean };
    if (how === 'ghost') inner.lose(one);
    else if (how === 'found') { one.slipped = true; inner.found('andreiBed'); assert.equal(one.hidden, undefined); }
    else for (const [token, s] of inner.sessions) if (s === one) inner.sessions.delete(token);
    wait(1);
    room.hide('b', 'andreiBed');
    assert.equal(seat(1).hidden, undefined, how);
    assert.ok(state().rests?.andreiBed, how);
  }
});

test('a dropped phone does not hold the place; back again, both stay until one leaves', () => {
  const { room, seat, tokens, wait, state } = round();
  room.hide('a', 'andreiBed');
  room.disconnect('a');
  wait(1);
  assert.equal(seat(0).hidden, 'andreiBed', 'still hidden');
  assert.ok(state().rests?.andreiBed);
  wait(HIDE.restTicks);
  room.hide('b', 'andreiBed');
  assert.equal(seat(1).hidden, 'andreiBed');
  room.join('a2', 'ABCD', tokens[0]);
  wait(2);
  assert.deepEqual([seat(0).hidden, seat(1).hidden], ['andreiBed', 'andreiBed']);
  room.hide('b', null);
  wait(1);
  assert.deepEqual(placeShut('andreiBed', state().players, state().rests, state().tick), { by: 'alex' });
  assert.equal(state().rests, undefined, 'not empty yet: no rest');
});

test('the red room: two in each place, the third is refused, and the rest waits for the last one out', () => {
  const people = WHO.map((character) => ({ character, connected: true, hidden: undefined as string | undefined }));
  people[0].hidden = 'redBed';
  assert.equal(placeShut('redBed', people, undefined, 5), undefined);
  assert.equal(placeShut('redBed', people, { redBed: 50 }, 5), undefined, 'a friend in there: no rest for the second');
  people[1].hidden = 'redBed';
  assert.deepEqual(placeShut('redBed', people, undefined, 5), { by: 'alex' });
  assert.equal(placeShut('redCurtain', people, undefined, 5), undefined);
  people[0].hidden = people[1].hidden = undefined;
  assert.deepEqual(placeShut('redBed', people, { redBed: 50 }, 5), { rest: 45 });
});
