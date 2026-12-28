import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { BARE, HZ, LEVELS, type Levels, SEBI_TV } from '../shared/constants.ts';
import { doors, landmarks, roomAt, rooms, SEBI_SCREEN, livingScreen } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { filmOf, hearsTv } from '../shared/tv-sound.ts';
import { facing } from './places.ts';

// M-092: Sebi's own TV: off until a player turns it on; he watches it, turns it off, and leaves it alone for a while.
const stand = { x: 2.6, z: 3.1 }, before = { ...stand, yaw: facing(stand, SEBI_SCREEN) };
const far = { x: 9.5, z: 2.6, yaw: 0 };
type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; round: { elapsed: number; act: number; temperature: number };
  sebi: { cycleLeft: number; outings: number[]; pose: Pose; path: unknown[]; state: string; alerts: number }; open: string[]; openedAt: Map<string, number>; ballot: { held: number } };

function start(levels: Levels, players = 2) {
  const room = new Room('FILM', undefined, { levels });
  for (const [i, who] of ['alex', 'rada', 'marica', 'klax'].slice(0, players).entries()) { room.join('s' + i, 'FILM'); room.pick('s' + i, who); }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside, sebi = inside.sebi;
  const put = (at: Pose, i = 0) => { inside.sessions.get([...inside.sessions.keys()][i])!.pose = { ...at }; };
  for (let i = 0; i < players; i++) put({ ...far, x: far.x + i * .5 }, i);
  // He is in the kitchen, on his routine, with no hunt soon.
  sebi.pose = { ...landmarks.patrol.kitchen, yaw: 0 }; sebi.path = [];
  const calm = () => { sebi.cycleLeft = 100 * HZ; };
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { calm(); room.tick(); } };
  const until = (done: () => boolean, max: number) => { for (let i = 0; i < max; i++) { tick(); if (done()) return i + 1; } return 0; };
  const press = () => { const at = inside.sessions.get([...inside.sessions.keys()][0])!.pose; room.use('s0', { kind: 'tv', id: 'sebi', yaw: at.yaw }); };
  const on = () => room.snapshot().items!.tv.sebi;
  const watching = () => sebi.state === 'Distracted' && room.snapshot().sebi!.lure?.kind === 'film' && !sebi.path.length;
  return { room, inside, sebi, put, tick, until, press, on, watching };
}

test('M-092: off at the start; USE from a step back turns it on and off; at the dresser the dresser comes first', () => {
  const t = start(LEVELS);
  assert.equal(t.on(), undefined);
  t.tick(HZ);
  assert.equal(t.on(), undefined, 'nobody but a player turns it on');
  t.press();
  assert.equal(t.on(), undefined, 'not from the living room');
  t.put(before);
  assert.deepEqual(allTargets(before, before.yaw, { act: 1 }).map((o) => o.kind)[0], 'tv');
  const items = t.room.snapshot().items;
  for (const x of [2.2, 2.7, 3.2]) assert.equal(allTargets({ x, z: 3.9 }, Math.PI, { act: 1, items })[0]?.kind, 'open');
  assert.equal(allTargets(before, before.yaw, { act: 1, items })[0]?.kind, 'tv');
  // M-091: the tilt decides at the dresser, and never takes the TV away from a step back.
  for (const [pitch, kind] of [[-.13, 'open'], [-.8, 'open'], [.15, 'tv']] as const) assert.equal(allTargets({ x: 2.7, z: 3.9 }, Math.PI, { act: 1, items, pitch })[0]?.kind, kind);
  for (const pitch of [-.8, -.13, .3]) assert.equal(allTargets(before, before.yaw, { act: 1, items, pitch })[0]?.kind, 'tv');
  t.press();
  const first = t.on()!;
  assert.ok(first);
  t.press();
  assert.equal(t.on(), undefined);
  t.press();
  assert.equal(t.on()!.clip, (first.clip + 1) % SEBI_TV.clips.length, 'the next clip');
});

test('M-092: he watches for 25 s, closes no radiator meanwhile, turns it off without a vote, and rests from it for 2 minutes', () => {
  const t = start(BARE, 4);
  t.put(before); t.press(); t.put(far);
  assert.ok(t.until(t.watching, 30 * HZ), 'he comes');
  t.inside.open.push('kitchen'); t.inside.openedAt.set('kitchen', -1e6);
  const outings = t.sebi.outings.length, held = t.until(() => !t.watching(), 60 * HZ);
  assert.ok(Math.abs(held - SEBI_TV.watchTicks) <= 2, `${held / HZ} s`);
  assert.ok(t.inside.open.includes('kitchen'));
  assert.equal(t.sebi.outings.length, outings);
  assert.equal(t.on(), undefined);
  assert.equal(t.inside.ballot.held, 0);
  assert.equal(t.room.snapshot().vote, undefined);
  t.put(before); t.press(); t.put(far);
  assert.ok(t.on());
  const again = t.until(() => t.room.snapshot().sebi!.lure?.kind === 'film', 200 * HZ);
  assert.ok(again >= SEBI_TV.restTicks - 2, `again after ${again / HZ} s`);
});

test('M-092: turned off while he is on his way, he goes on, and it does not pull him again at once', () => {
  const t = start(LEVELS);
  t.put(before); t.press();
  assert.ok(t.until(() => t.sebi.state === 'Distracted', 5 * HZ));
  t.press(); t.tick(2);
  assert.notEqual(t.sebi.state, 'Distracted');
  t.press(); t.put(far);
  assert.equal(t.until(() => t.room.snapshot().sebi!.lure?.kind === 'film', 100 * HZ), 0);
});

test('M-092: whoever is in his room when he comes has 5 s to walk out, then he is after them', () => {
  const t = start(BARE);
  t.put(before); t.press();
  // Beside the TV, in front of his eyes.
  t.put({ x: 2, z: 4.1, yaw: 0 });
  assert.ok(t.until(() => t.sebi.state === 'Distracted' && roomAt(t.sebi.pose) === 'sebi' && t.room.snapshot().sebi!.seen.includes('alex'), 40 * HZ), 'he sees them');
  const left = t.until(() => t.sebi.state === 'EjectPlayer', 20 * HZ);
  assert.ok(left >= SEBI_TV.graceTicks - 2 && left <= SEBI_TV.graceTicks + 2, `${left / HZ} s`);
});

test('M-092: the 5 s hold when somebody turns the TV off in front of him, on every level', () => {
  for (const levels of [BARE, LEVELS]) {
    const t = start(levels);
    t.inside.round.elapsed = 200 * HZ;
    t.put(before); t.press();
    t.put({ x: 2.6, z: 3.4, yaw: Math.PI });
    assert.ok(t.until(() => roomAt(t.sebi.pose) === 'sebi' && t.room.snapshot().sebi!.seen.includes('alex'), 40 * HZ));
    t.tick(HZ);
    t.press();
    assert.equal(t.on(), undefined);
    const left = t.until(() => t.sebi.state === 'EjectPlayer', 4 * HZ - 3);
    assert.equal(left, 0, `${levels === BARE ? 'bare' : 'the game'}: after ${left / HZ} s`);
  }
});

test('M-092: turned off during the film it rests the whole 2 minutes from then', () => {
  const t = start(BARE);
  t.put(before); t.press(); t.put(far);
  assert.ok(t.until(t.watching, 30 * HZ));
  t.tick(20 * HZ);
  t.put(before); t.press(); t.press(); t.put(far);
  // On again within one tick is the same film to him; off for a moment is not.
  t.put(before); t.press(); t.put(far); t.tick(2); t.put(before); t.press(); t.put(far);
  const again = t.until(() => t.room.snapshot().sebi!.lure?.kind === 'film', 200 * HZ);
  assert.ok(again >= SEBI_TV.restTicks - 4, `${again / HZ} s`);
});

test('M-121: at 16 °C his film goes out; USE turns it on again, he comes, switches it off, and nobody votes', () => {
  const t = start(LEVELS);
  t.put(before); t.press();
  assert.ok(t.on());
  t.inside.round.temperature = 16; t.tick(3);
  assert.equal(t.inside.round.act, 3);
  assert.equal(t.on(), undefined);
  assert.equal(allTargets(before, before.yaw, { act: 3 })[0]?.kind, 'tv');
  t.press(); t.tick(5);
  assert.ok(t.on(), 'it stays on');
  const inner = t.room as unknown as { lures(): { kind: string; id: string }[]; fix(lure: object): void };
  const lure = inner.lures().find((l) => l.id === 'sebi')!;
  assert.equal(lure.kind, 'tv');
  t.inside.round.elapsed++;
  inner.fix(lure);
  assert.equal(t.on(), undefined);
  assert.equal(t.inside.ballot.held, 0);
});

test('M-121: the living room\'s TV: USE at it turns it on and off, in every act, home only, whatever is in the hand', () => {
  const t = start(LEVELS), at = { x: 9.5, z: 2.9 }, near = { ...at, yaw: facing(at, livingScreen()) };
  const living = () => t.room.snapshot().items!.tv.living, press = () => t.room.use('s0', { kind: 'tv', id: 'living', yaw: near.yaw });
  t.put({ ...landmarks.patrol.hall, yaw: 0 }); press();
  assert.equal(living(), false, 'not from the hall');
  t.put(near); press();
  assert.equal(living(), true);
  assert.equal(t.on(), undefined, 'one TV at a time');
  press();
  assert.equal(living(), false);
  t.inside.round.temperature = 16; t.tick(3); t.put(near); press();
  assert.equal(living(), true, 'from 16 °C on');
  const items = t.room.snapshot().items;
  const kinds = (scene: object, pose: Pose = near) => allTargets(pose, pose.yaw, { act: 3, items, ...scene }).map((o) => o.kind + ':' + o.id);
  for (const floor of [1, 2, 3, 4]) assert.ok(!kinds({ stairs: { floor } }).some((k) => k.startsWith('tv')), `floor ${floor}`);
  for (const floor of [0, 5]) assert.ok(kinds({ stairs: { floor } }).includes('tv:living'), `floor ${floor}`);
  // Right at the unit: looking down at the screen it is the TV, lower down the drawer.
  const close = { x: 9.5, z: 3.7, yaw: near.yaw };
  assert.equal(kinds({ pitch: -.65 }, close)[0], 'tv:living');
  assert.ok(kinds({ pitch: -1.1 }, close)[0].startsWith('open:'));
  assert.equal(pickedUse('zara', { kind: 'tv' }, near, near.yaw, {}), undefined, 'USE is the TV\'s, not the magazine\'s');
  const spray = (x: number, state = 'Hunt') => pickedUse('spray', { kind: 'tv' }, near, near.yaw, { sebi: { ...t.room.snapshot().sebi!, state, x, z: near.z + 1 } as never });
  assert.equal(spray(near.x), 'spray', 'Sebi stands at it');
  assert.equal(spray(near.x - 6), undefined);
  assert.equal(spray(near.x, 'Stare'), undefined, 'the spray does nothing to him then');
});

test('M-092: everybody is at the same second of the same clip; heard in his room, dull by his door (M-098)', () => {
  const [a, b] = SEBI_TV.clips, tv = { since: 10 * HZ, clip: 0 };
  assert.deepEqual(filmOf(tv, 12), { clip: 0, at: 2 });
  assert.equal(filmOf(tv, 10 + a + 3).clip, 1);
  assert.ok(Math.abs(filmOf(tv, 10 + a + 3).at - 3) < 1e-6);
  assert.equal(filmOf(tv, 10 + a + b + 1).clip, 2);
  assert.equal(filmOf({ since: 0, clip: 4 }, SEBI_TV.clips[4] + 1).clip, 0, 'and round again');
  assert.equal(hearsTv(before, true).level, 1);
  assert.equal(hearsTv(far, false).level, 0);
  const leaf = doors.find((door) => door.id === 'sebi')!.box, byDoor = [[-1, 0], [1, 0], [0, -1], [0, 1]]
    .map(([dx, dz]) => ({ x: leaf.x + leaf.w / 2 + dx * .7, z: leaf.z + leaf.d / 2 + dz * .7 })).find((at) => roomAt(at) === 'hall')!;
  const open = hearsTv(byDoor, false), shut = hearsTv(byDoor, true);
  assert.ok(open.level > shut.level && shut.level > 0 && open.level < .6 && open.top < 2000);
  for (const room of ['living', 'kitchen', 'andrei', 'gaming', 'bath', 'bath2'] as const) for (const { x, z, w, d } of rooms.find((r) => r.id === room)!.areas)
    assert.equal(hearsTv({ x: x + w / 2, z: z + d / 2 }, false).level, 0, room);
});

test('M-189: the living room\'s TV has a film too: since when and which clip, the next one each time; heard there and by its door', () => {
  const t = start(LEVELS), at = { x: 9.5, z: 2.9 }, near = { ...at, yaw: facing(at, livingScreen()) };
  const film = () => t.room.snapshot().items!.tv.film, press = () => t.room.use('s0', { kind: 'tv', id: 'living', yaw: near.yaw });
  t.put(near);
  assert.equal(film(), undefined);
  press();
  assert.deepEqual(film(), { since: t.inside.round.elapsed, clip: 4 });
  press();
  assert.equal(film(), undefined, 'off: nothing to hear');
  press();
  assert.equal(film()!.clip, 0);
  assert.ok(t.until(() => !film(), 60 * HZ), 'Sebi switches it off');
  t.put(near); press();
  assert.equal(film()!.clip, 1);
  press(); press();
  assert.equal(film()!.clip, 4, 'never begins with the two quiet ones');
  assert.equal(hearsTv(near, true, 'living').level, 1);
  assert.equal(hearsTv(near, false).level, 0, 'his own is not heard there');
  assert.equal(hearsTv(before, false, 'living').level, 0);
  const leaf = doors.find((door) => door.id === 'living')!.box, hall = { x: leaf.x + leaf.w / 2, z: leaf.z + leaf.d / 2 + .7 };
  assert.equal(roomAt(hall), 'hall');
  const open = hearsTv(hall, false, 'living'), shut = hearsTv(hall, true, 'living');
  assert.ok(open.level > shut.level && shut.level > 0 && open.level < .6);
  for (const room of ['kitchen', 'andrei', 'gaming', 'bath', 'bath2'] as const) for (const { x, z, w, d } of rooms.find((r) => r.id === room)!.areas)
    assert.equal(hearsTv({ x: x + w / 2, z: z + d / 2 }, false, 'living').level, 0, room);
});
