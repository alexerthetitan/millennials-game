// M-115b: the thermostat hangs at 23 °C, the door falls shut, everybody holds it; whoever is not still while he listens is heard.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createJolts } from '../client/still.ts';
import { Door } from '../server/door.ts';
import { Room } from '../server/room.ts';
import { cues } from '../shared/cues.ts';
import { CHARACTERS, HZ, ROUND, type Character } from '../shared/constants.ts';
import { DOOR, DOOR_ID, doorGap, doorRows, listening, SCRIPTS, SIDE } from '../shared/door.ts';
import { roomAt, type Point } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import { shotOf, type MomentView } from '../shared/moment.ts';

/** They tap `rate` times a second each and are still while he listens. Returns the bar at the end and how long it took. */
function play(rate: number, who: Character[], { lost = 0, loud = false } = {}) {
  const door = new Door([...who], 0, lost);
  let now = 0, low = 1;
  while (!door.end && now < 60 * HZ) {
    now++;
    const quiet = listening(door.view().door!, now - 1);
    who.forEach((c, i) => { if ((!quiet || loud) && Math.floor((now + i * 3) * rate / HZ) > Math.floor((now - 1 + i * 3) * rate / HZ)) door.tap(c, now); });
    door.tick(now);
    low = Math.min(low, door.bar);
  }
  return { won: door.end!.won, seconds: now / HZ, bar: door.bar, low, view: door.view().door! };
}

test('about four taps a second each hold it, alone and together; one does not', () => {
  for (const n of [1, 2, 3, 4]) for (const lost of [0, 1]) {
    const who = CHARACTERS.slice(0, n), good = play(4, who, { lost });
    assert.ok(good.won, `${n} players, script ${lost}`);
    assert.ok(good.seconds > 12 && good.seconds < 24, `${good.seconds} s`);
    assert.ok(good.low < .6, 'it is never safe');
    assert.equal(play(1, who, { lost }).won, false);
    assert.equal(play(0, who, { lost }).won, false);
  }
});

test('each one lost makes the next one easier, three times at most', () => {
  const left = [0, 2, 4, 6, 8].map((lost) => { const door = new Door(['alex'], 0, lost); for (let now = 1; now <= 3 * HZ; now++) door.tick(now); return door.bar; });
  assert.ok(left[1] > left[0] && left[2] > left[1], String(left));
  assert.equal(left[3], left[2]);
  assert.equal(left[4], left[2]);
});

test('in the quiet a tap is heard, and he strikes harder; what was on its way when it began is not', () => {
  const door = new Door(['alex', 'rada'], 0);
  let now = 0;
  while (!listening(door.view().door!, now)) { now++; if (now % 5 === 0) door.tap('alex', now); door.tick(now); }
  const from = now;
  door.tap('alex', now + 3);
  assert.equal(door.view().door!.heard, undefined);
  while (now < from + DOOR.graceTicks + 4) door.tick(++now);
  // Their picture showed the last blow still.
  door.tap('alex', now, from + 2);
  assert.equal(door.view().door!.heard, undefined);
  const bar = door.bar, blows = door.view().door!.blows.length;
  door.tap('rada', now, now - 2, true);
  assert.deepEqual(door.view().door!.heard, { who: 'rada', tick: now });
  assert.ok(door.bar < bar);
  assert.equal(listening(door.view().door!, now), false);
  for (let i = 0; i < DOOR.heardTicks; i++) door.tick(++now);
  const after = door.view().door!.blows;
  assert.equal(after.length, blows + 1);
  assert.equal(after.at(-1)!.hard, DOOR.heard);
});

test('a phone that moves while he strikes is nothing', () => {
  const door = new Door(['alex'], 0);
  door.tick(1);
  const bar = door.bar;
  door.tap('alex', 1, 1, true);
  assert.equal(door.bar, bar);
  assert.equal(door.view().door!.heard, undefined);
});

test('who taps on through the quiet loses more than who is still', () => {
  const still = play(4, ['alex']), loud = play(4, ['alex'], { loud: true });
  assert.ok(loud.view.heard);
  assert.ok(loud.bar < still.bar - .1 || !loud.won, `${loud.bar} ${still.bar}`);
});

test('after every quiet comes a blow, and the door is shut again before the next one opens it', () => {
  for (const script of SCRIPTS) script.forEach((step, i) => { if ('quiet' in step) assert.ok('blow' in script[i + 1] && i > 0); });
  assert.equal(doorGap(0, []), 0);
  assert.ok(doorGap(.12, [{ t: 0, hard: 1 }]) > .1);
  assert.equal(doorGap(2, [{ t: 0, hard: 1.6 }]), 0);
});

test('two stand, the others sit; nobody in the side wall', () => {
  for (let n = 1; n <= 4; n++) {
    const rows = doorRows(CHARACTERS.slice(0, n));
    assert.equal(rows.length, n);
    assert.equal(rows.filter((r) => r.seated).length, Math.max(0, n - 2));
    for (const { x } of rows) assert.ok(x < SIDE - .25);
  }
});

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; hidden?: string; carrying?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: { temperature: number; phase: string }; closed: string[]; red: { thermostat: string }; home(player: Session): void; beginEnding(): void };
function hung(characters: string[], change: (inside: Inside) => void = () => {}) {
  const room = new Room('DOOR');
  characters.forEach((c, i) => { room.join('p' + i, 'DOOR'); room.pick('p' + i, c); });
  room.start();
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.round.temperature = 16;
  room.tick();
  inside.red.thermostat = 'hung';
  inside.beginEnding();
  inside.round.temperature = ROUND.target;
  change(inside);
  inside.home(session(characters[0]));
  return { room, inside, session };
}

test('hung at 23 °C it is not won yet: the door is shut and everybody alive is at it, ghosts tap too', () => {
  const { room, inside, session } = hung(['alex', 'rada', 'klax'], ({ sessions }) => {
    const [, rada, klax] = [...sessions.values()];
    rada.hidden = 'sebiWardrobe';
    klax.ghost = true;
  });
  const state = room.snapshot();
  assert.equal(state.phase, 'playing');
  assert.equal(state.moment?.kind, 'door');
  assert.ok(state.closed.includes(DOOR_ID));
  assert.deepEqual(state.moment!.kind === 'door' && [...state.moment!.door!.who].sort(), ['alex', 'rada']);
  assert.equal(session('rada').hidden, undefined);
  for (const c of ['alex', 'rada']) { assert.equal(roomAt(session(c).pose), 'sebi'); assert.equal(blocked(session(c).pose, inside.closed), false); }
  const bar = (state.moment as { bar: number }).bar;
  room.tap('p2');
  assert.ok((room.snapshot().moment as { bar: number }).bar > bar);
});

test('held, they have won; lost, the door falls shut again and nobody is dead', () => {
  const { room } = hung(['alex', 'rada']);
  let begun = room.snapshot().moment!.since;
  for (let i = 0; i < 40 * HZ && room.snapshot().moment!.since === begun; i++) room.tick();
  assert.equal(room.snapshot().phase, 'playing');
  assert.ok(room.snapshot().moment!.since > begun);
  assert.equal(room.snapshot().players.filter((p) => p.ghost).length, 0);
  begun = room.snapshot().moment!.since;
  for (let i = 0; i < 40 * HZ && room.snapshot().phase === 'playing'; i++) {
    const it = room.snapshot().moment;
    if (it?.kind === 'door' && !listening(it.door!, i + 1e6) && !it.door!.quiet.some((q) => q.to === undefined) && i % 5 === 0) { room.tap('p0'); room.tap('p1'); }
    room.tick();
  }
  assert.equal(room.snapshot().phase, 'won');
});

test('its camera stands in the room, off the walls, and leaves with the scene', () => {
  for (const who of [['alex'], ['alex', 'rada'], ['alex', 'rada', 'klax', 'marica']]) {
    const { room } = hung(who), state = room.snapshot();
    for (const wall of [true, false]) for (let t = 0; t < 10 * HZ; t += 3) {
      const shot = shotOf({ ...state, moment: { ...state.moment!, door: { ...(state.moment as { door: object }).door, quiet: [{ from: state.tick + 60 }] } } as never }, state.tick + t, wall)!;
      assert.equal(shot.feed, 'sebi');
      assert.equal(roomAt(shot), 'sebi');
      for (const [dx, dz] of [[.15, 0], [-.15, 0], [0, .15], [0, -.15]]) assert.equal(roomAt({ x: shot.x + dx, z: shot.z + dz }), 'sebi');
    }
    assert.equal(shotOf({ ...state, moment: undefined }, state.tick, true), undefined);
  }
});

test('a trembling hand and one knock are nothing, a phone that is moved is heard', () => {
  const jolts = createJolts(), g = { x: 0, y: 9.8, z: 0 };
  let now = 0;
  const feel = (dx: number, spin = 0) => jolts.feel({ ...g, x: dx }, spin, now += 50);
  for (let i = 0; i < 60; i++) assert.equal(feel(Math.sin(i) * .8, 12), false);
  assert.equal(feel(5), false);
  for (let i = 0; i < 12; i++) assert.equal(feel(0), false);
  assert.ok([5, -5, 5, -5, 5, -5, 5].map((x) => feel(x)).includes(true));
  jolts.reset();
  assert.ok([90, 90, 90, 90, 90].map((spin) => jolts.feel(undefined, spin, now += 50)).includes(true));
});

test('his blows are heard on every screen, once each, and the quiet has his breath and nothing high', () => {
  const { room } = hung(['alex', 'rada']), heard: string[] = [];
  let before = room.snapshot();
  for (let i = 0; i < 9 * HZ; i++) {
    if (i % 4 === 0 && !listening((before.moment as MomentView).door!, before.tick)) { room.tap('p0'); room.tap('p1'); }
    room.tick();
    const now = room.snapshot();
    heard.push(...cues(before, now).map((cue) => cue.name));
    before = now;
  }
  const blows = (before.moment as MomentView).door!.blows.length;
  assert.equal(heard.filter((name) => name === 'doorShove').length, blows);
  assert.equal(heard.filter((name) => name === 'sebiBreath').length, 1);
  assert.ok(heard.includes('heartbeat'));
});

test('sixty readings a second: one knock is one jolt, a phone that is carried off is heard', () => {
  const jolts = createJolts();
  let now = 0;
  const feel = (dx: number) => jolts.feel({ x: dx, y: 9.8, z: 0 }, 0, now += 16);
  for (let i = 0; i < 60; i++) feel(0);
  assert.ok(![6, -6, 6, -5, 3, 0, 0].map(feel).includes(true));
  for (let i = 0; i < 60; i++) feel(0);
  assert.ok(Array.from({ length: 40 }, (_, i) => feel(i % 8 < 4 ? 6 : -6)).includes(true));
});

test('every phone gone: the door waits; one gone: they keep their place in the next try', () => {
  const { room } = hung(['alex', 'rada']);
  for (let i = 0; i < 10; i++) room.tick();
  room.disconnect('p1');
  const first = (room.snapshot().moment as MomentView).since;
  for (let i = 0; i < 20 * HZ && (room.snapshot().moment as MomentView).since === first; i++) room.tick();
  assert.deepEqual([...(room.snapshot().moment as MomentView).door!.who].sort(), ['alex', 'rada']);
  room.disconnect('p0');
  const before = room.snapshot();
  for (let i = 0; i < 8 * HZ; i++) room.tick();
  assert.equal(room.snapshot().tick, before.tick);
});

test('held: the win comes in the tick the moment goes', () => {
  const { room } = hung(['alex']);
  for (let i = 0; i < 60 * HZ && room.snapshot().phase === 'playing'; i++) {
    const it = room.snapshot().moment as MomentView | undefined;
    assert.ok(it, 'no picture of the flat in between');
    if (i % 3 === 0 && !listening(it.door!, room.snapshot().tick)) room.tap('p0');
    room.tick();
  }
  assert.equal(room.snapshot().phase, 'won');
});
