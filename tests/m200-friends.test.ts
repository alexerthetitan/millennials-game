// M-200: the friends nobody plays are in the flat until 16 °C, and count as nobody.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { ACTS, CHARACTERS, HZ, type Character } from '../shared/constants.ts';
import { bedSpot, friendIn, inSight, placesFor, SOFA_SEAT } from '../shared/friends.ts';
import { useLayout, type Layout } from '../shared/level/layout.ts';
import { blocked } from '../shared/level/motion.ts';
import { PC_SEAT, seatById, standUp } from '../shared/level/seats.ts';
import type { Intent } from '../shared/protocol.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')) as Layout);
type Session = { character: Character; pose: Intent; seat?: { id: string } };
type Inside = { sessions: Map<string, Session>; closed: string[]; round: { temperature: number }; sebi: { pose: Intent }; items: { all?: unknown } };
function start(...who: Character[]) {
  const room = new Room('PALS'), inside = room as unknown as Inside;
  for (const it of who) { room.join(it, 'PALS'); room.pick(it, it); }
  room.start();
  inside.closed = [];
  Object.assign(inside.sebi.pose, { x: 14, z: 2 });
  const of = (it: Character) => [...inside.sessions.values()].find((s) => s.character === it)!;
  const sit = (it: Character, id: string) => {
    const seat = seatById(id)!, at = standUp(seat, seat, [], []);
    of(it).pose = { ...at, yaw: Math.atan2(-(seat.x - at.x), -(seat.z - at.z)) };
    room.use(it, { kind: 'sit', yaw: of(it).pose.yaw, id });
  };
  const friend = (it: Character) => room.snapshot().friends?.find((f) => f.character === it);
  return { room, inside, of, sit, friend };
}

test('every friend nobody plays has a place of their own, whoever is played', () => {
  for (let mask = 1; mask < 16; mask++) {
    const played = CHARACTERS.filter((_, i) => mask >> i & 1), there = placesFor(played);
    assert.deepEqual(there.map(([who]) => who).sort(), CHARACTERS.filter((it) => !played.includes(it)).sort());
    assert.equal(new Set(there.map(([, place]) => place)).size, there.length);
  }
});

test('alone: three friends in the picture, one player in the game; with four, none', () => {
  const { room } = start('rada'), state = room.snapshot();
  assert.deepEqual(state.players.map((p) => p.character), ['rada']);
  assert.equal(state.friends?.length, 3);
  assert.equal(start(...CHARACTERS).room.snapshot().friends?.length ?? 0, 0);
});

test('from the flip on they are gone, and in a chase out of the picture', () => {
  const { room, inside } = start('rada'), state = room.snapshot();
  assert.ok(friendIn(state, 'klax'));
  assert.equal(friendIn({ ...state, moment: { kind: 'chase' } as never }, 'klax'), undefined);
  inside.round.temperature = ACTS.horror;
  room.tick();
  assert.equal(room.snapshot().friends?.length ?? 0, 0);
});

test('the sofa friend keeps their half; the other half is free', () => {
  const { sit, of } = start('rada');
  sit('rada', SOFA_SEAT);
  assert.equal(of('rada').seat, undefined);
  sit('rada', 'livingSofaEast');
  assert.equal(of('rada').seat?.id, 'livingSofaEast');
});

test('the friend at the PC gives the chair to whoever wants it, walks without a jump, and comes back', () => {
  const { room, of, sit, friend } = start('rada');
  assert.equal(friend('marica')!.seat, PC_SEAT);
  sit('rada', PC_SEAT);
  assert.equal(of('rada').seat, undefined);
  let ticks = 0, last = friend('marica')!;
  const step = () => {
    room.tick();
    const now = friend('marica')!;
    // Getting up and sitting down are drawn by the seat's own clips.
    if (!last.seat && !now.seat) {
      assert.ok(Math.hypot(now.x - last.x, now.z - last.z) <= 1.3 / HZ, 'no jump');
      assert.ok(!blocked(now, []), `on free floor: ${now.x} ${now.z}`);
    }
    last = now;
  };
  while (!of('rada').seat && ticks++ < 6 * HZ) step();
  assert.equal(of('rada').seat?.id, PC_SEAT);
  assert.ok(ticks < 4 * HZ, `they wait ${ticks / HZ} s`);
  for (let i = 0; i < 4 * HZ; i++) step();
  room.use('rada', { kind: 'stand', yaw: 0 });
  room.tick();
  of('rada').pose = { x: 9, z: 3, yaw: 0 };
  for (let i = 0; i < 20 * HZ && !friend('marica')!.seat; i++) { of('rada').pose = { x: 9, z: 3, yaw: 0 }; step(); }
  assert.equal(friend('marica')!.seat, PC_SEAT);
});

test('they never get up or walk into whoever waits for the chair', () => {
  const { room, of, sit, friend } = start('rada');
  sit('rada', PC_SEAT);
  const at = { ...of('rada').pose };
  for (let i = 0; i < 5 * HZ && !of('rada').seat; i++) {
    const it = friend('marica')!;
    if (!it.seat) assert.ok(Math.hypot(it.x - at.x, it.z - at.z) > .35, `${Math.hypot(it.x - at.x, it.z - at.z)} m apart`);
    room.tick();
  }
  assert.equal(of('rada').seat?.id, PC_SEAT);
});

test('on a phone they are drawn from anywhere in their room, and not through the walls', () => {
  assert.ok(inSight({ x: 4.6, z: 9.7 }, bedSpot()));
  assert.ok(!inSight({ x: 9.6, z: 3 }, bedSpot()));
});

test('whoever asks for the chair and walks off, or does something else, is not put into it', () => {
  for (const change of ['walk', 'use'] as const) {
    const { room, of, sit } = start('rada');
    sit('rada', PC_SEAT);
    for (let i = 0; i < 5 * HZ; i++) {
      room.tick();
      if (i === 5 && change === 'walk') of('rada').pose = { ...of('rada').pose, x: of('rada').pose.x - .4 };
      if (i === 5 && change === 'use') room.use('rada', { kind: 'throw', yaw: 0 });
    }
    assert.equal(of('rada').seat, undefined, change);
  }
});

test('two want the chair: whoever asked first has it', () => {
  const { room, of, sit } = start('rada', 'klax');
  sit('rada', PC_SEAT); sit('klax', PC_SEAT);
  for (let i = 0; i < 5 * HZ && !of('rada').seat; i++) room.tick();
  assert.equal(of('rada').seat?.id, PC_SEAT);
  assert.equal(of('klax').seat, undefined);
});
