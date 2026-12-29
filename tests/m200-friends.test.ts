// M-200: the friends nobody plays are in the flat until 16 °C, and count as nobody.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import type { Friends } from '../server/friends.ts';
import { Room } from '../server/room.ts';
import { CHASES } from '../shared/chases.ts';
import { ACTS, CHARACTERS, HZ, type Character } from '../shared/constants.ts';
import { bedSpot, buttonOf, friendIn, inSight, lastFriend, placesFor, SOFA_SEAT } from '../shared/friends.ts';
import { FRIEND, friendSeen } from '../shared/friendplace.ts';
import { useLayout, type Layout } from '../shared/level/layout.ts';
import { blocked } from '../shared/level/motion.ts';
import { PC_SEAT, seatById, standUp } from '../shared/level/seats.ts';
import { chaseOf } from '../shared/moment.ts';
import type { Intent } from '../shared/protocol.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')) as Layout);
type Session = { character: Character; pose: Intent; seat?: { id: string } };
type Inside = { sessions: Map<string, Session>; closed: string[]; round: { temperature: number }; sebi: { pose: Intent }; items: { all?: unknown }; friends: unknown };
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

test('nobody else plays: one of them comes to help, on time, and not the time after', () => {
  const { inside } = start('rada'), friends = inside.friends as unknown as Friends;
  const run = () => {
    const c = new Chase('stairs', 'rada', 0, { helper: () => friends.help(), unplayed: (who) => friends.is(who) });
    let over = false, seen = false;
    for (let now = 0; now < 90 * HZ && !over; now++) {
      const it = c.view(), part = CHASES.stairs.parts[it.part];
      if (part.do === 'choose' && it.picked === undefined && now >= it.at + 10) c.act({ part: it.part, at: now, pick: 0 }, now);
      if (friendSeen(it)) seen = true;
      // The one he is after does nothing right on the way down.
      if (part.do === 'hold') c.act({ part: it.part, at: now, hold: it.part !== 'down' }, now);
      else if (it.part !== 'down' && it.part !== 'trip' && c.turn === 'rada') for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now) c.act({ part: it.part, at: now }, now);
      over = c.tick(now, true);
    }
    return { seen, won: c.end?.won };
  };
  assert.deepEqual(run(), { seen: true, won: true });
  assert.deepEqual(run(), { seen: false, won: false });
  assert.deepEqual(run(), { seen: true, won: true });
});

test('whoever helps is in the picture where the scene has them, after 16 °C too, and only while they do', () => {
  const { room } = start('rada'), r = room as unknown as { moment?: unknown; round: { act: number } };
  r.round.act = 3;
  const chase = (part: string) => ({ kind: 'chase', view: () => ({ kind: 'chase', id: 'stairs', who: 'rada', friend: 'klax', part, at: 0, since: 0, closer: 0 }) });
  r.moment = chase('throw');
  const state = room.snapshot(), it = friendIn(state, 'klax');
  assert.deepEqual(state.friends, [{ character: 'klax', ...FRIEND.stairs }]);
  assert.equal(it?.x, FRIEND.stairs!.x);
  assert.equal(buttonOf(chaseOf(state.moment), state), undefined, 'nobody can press it');
  r.moment = chase('taken');
  assert.ok(buttonOf(chaseOf(room.snapshot().moment), room.snapshot()));
  assert.equal(friendIn(room.snapshot(), 'klax'), undefined);
  r.moment = undefined;
  assert.equal(room.snapshot().friends, undefined);
});

test('the finale alone: a friend nobody plays comes for the fridge, and the second push is made for them', () => {
  const { room, of } = start('rada'), r = room as unknown as { toFridge(who: Session): boolean; round: { act: number; elapsed: number }; chaseAct(socket: string, what: object): void; phase: string };
  r.round.act = 3;
  assert.ok(r.toFridge(of('rada')));
  const who = lastFriend(['rada'])!, seen = new Set<string>(), parts: string[] = [];
  for (let i = 0; i < 60 * HZ; i++) {
    room.input('rada', { x: 0, z: 0, yaw: 0, seq: i + 1 });
    const state = room.snapshot(), it = chaseOf(state.moment);
    if (!it) break;
    if (parts.at(-1) !== it.part) parts.push(it.part);
    if (friendIn(state, who)) seen.add(it.part);
    // One ring in it, their own, and nobody's name.
    const shown = buttonOf(it, state)!;
    assert.equal(shown.cast, undefined);
    if (it.part === 'push') assert.deepEqual(shown.marks, it.marks!.slice(0, 1));
    assert.equal(!!state.friends?.length, !!friendIn(state, who));
    const part = CHASES.fridge.parts[it.part], now = state.tick;
    if (part.do === 'choose' && it.picked === undefined && now >= it.at + 24) r.chaseAct('rada', { part: it.part, at: now, pick: 1 });
    // Only their own: never the second push.
    if (part.do === 'press') for (const [n, mark] of (it.marks ?? []).entries()) if (mark.hit === undefined && mark.at === now && !(it.part === 'push' && n)) r.chaseAct('rada', { part: it.part, at: now });
    room.tick();
  }
  assert.deepEqual(parts, ['place', 'bangs', 'backs', 'what', 'dives', 'table', 'pull', 'push', 'over', 'takes', 'out']);
  assert.deepEqual([...seen], ['dives', 'table', 'pull', 'push', 'over', 'takes', 'out']);
  assert.equal(r.phase, 'playing');
  assert.equal(room.snapshot().friends, undefined);
});
