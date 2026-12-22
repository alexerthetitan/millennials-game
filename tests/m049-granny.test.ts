// M-049: Bunica turns at the adverts. Nobody is told when; she chases whoever moves out, slams the door, and every way
// this can go ends with the door open and her on her chair.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import type { Adverts } from '../server/granny.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, GRANNY_FILMS, GRANNY_TIMES as T, HZ, PUZZLE, WALK_SPEED } from '../shared/constants.ts';
import { filmAt, headTime, heardAt, lampLevel, pose, possessed, SWAP, torchLevel, type Adverts as View } from '../shared/granny/act.ts';
import { ghostLine, puzzleLine, whoKnows } from '../shared/highlight.ts';
import { doors, FRONT_OPEN, landmarks, roomAt, stairPoints, type Point } from '../shared/level/apartment.ts';
import { blocked, distanceTo, move } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { GRANNY } from '../shared/level/stairs.ts';
import { route } from '../server/navigation.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; ghost?: boolean; carrying?: string; items?: string[]; hidden?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; puzzle?: Adverts; hurried: number }; arrive(floor: number): void; closed: string[]; dark: string[];
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: { state: string; coming: number } };
const leaf = doors.find((door) => door.id === 'living')!.box, IN = { x: 8.6, z: 3.4 }, OUT = { x: 7.9, z: 6.2 };

/** A group on Bunica's floor, out in the hall; Sebi far away. */
function setup(characters = ['alex', 'rada']) {
  const room = new Room('GRAN');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'GRAN'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).carrying = 'thermostat';
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session(characters[0]), false);
  inside.arrive(1);
  inside.arrive(2);
  inside.sebi.coming = 1e6;
  characters.forEach((c, i) => { session(c).pose = { x: OUT.x - .5 * i, z: OUT.z, yaw: 0 }; });
  const socket = (c: string) => 'p' + characters.indexOf(c);
  const tv = () => { const p = room.snapshot().stairs!.puzzle!; assert.equal(p.kind, 'adverts'); return p.kind === 'adverts' ? p : undefined!; };
  const step = (c: string, x = .3, z = .3) => { room.input(socket(c), { x, z, yaw: 0 }); room.tick(); room.input(socket(c), { x: 0, z: 0, yaw: 0 }); };
  const put = (c: string, at: Point) => { session(c).pose = { ...at, yaw: 0 }; };
  /** Ticks until it is so; checks on the way that nobody is shut in with her. */
  const until = (so: () => boolean, most: number, each = () => {}) => {
    for (let i = 0; i < most; i++) {
      if (so()) return i;
      room.tick();
      each();
      const now = room.snapshot(), g = tv().granny;
      assert.equal(roomAt(g), 'living', 'she never leaves her room');
      if (now.closed.includes('living')) for (const s of inside.sessions.values()) assert.ok(s.ghost || roomAt(s.pose) !== 'living', 'nobody is shut in');
    }
    assert.fail('never came: ' + JSON.stringify(tv()));
  };
  /** Somebody walks in, the adverts come and the grace is over. */
  const adverts = (who = [characters[1] ?? characters[0]]) => {
    who.forEach((c, i) => put(c, { x: IN.x + i * .6, z: IN.z }));
    until(() => tv().tv === 'adverts', 25 * HZ);
    for (let i = 0; i < T.graceTicks; i++) room.tick();
  };
  const good = () => tv().tv === 'show' && tv().granny.act === 'sit' && !room.snapshot().closed.includes('living') && !tv().bolted;
  return { room, inside, tokens, session, socket, tv, step, put, until, adverts, good, mistakes: () => room.snapshot().stairs!.mistake?.n ?? 0 };
}

test('the clock: nothing before somebody comes in; 5 s, 1.2 s of warning, 6 s in the dark, 8-14 s of show; the show goes on where it stopped', () => {
  const t = setup();
  for (let i = 0; i < 20 * HZ; i++) t.room.tick();
  assert.equal(t.tv().tv, 'show');
  assert.deepEqual(t.inside.dark.includes('living'), false, 'her lamp is on');
  assert.ok(t.inside.dark.includes('hall'));
  t.put('rada', IN);
  const first = t.until(() => t.tv().tv === 'warn', 200);
  assert.ok(Math.abs(first - T.firstTicks) <= 1, String(first));
  const ads: number[] = [];
  let was = { at: 0, from: 0 };
  for (let round = 0; round < 6; round++) {
    const warn = t.tv();
    ads.push(warn.film.from);
    if (round) assert.ok(warn.since - was.at >= T.show[0] * HZ && warn.since - was.at <= T.show[1] * HZ);
    // Walking about in the show and the warning is fine, and so is the first 0.4 s; standing and turning always.
    t.until(() => t.tv().tv === 'adverts', T.warnTicks + 1, () => t.step('rada'));
    assert.equal(t.tv().since - warn.since, T.warnTicks);
    assert.deepEqual(t.tv().film, warn.film, 'the advert just goes on');
    assert.ok(t.inside.dark.includes('living'));
    for (let i = 1; i < T.graceTicks; i++) t.step('rada', i % 2 ? .3 : -.3, 0);
    for (let i = 0; i < 20; i++) { t.room.input('p1', { x: 0, z: 0, yaw: i }); t.room.tick(); }
    t.step('alex');
    const dark = t.tv().since;
    t.until(() => t.tv().tv === 'show', T.advertTicks);
    assert.equal(t.tv().since - dark, T.advertTicks);
    assert.ok(!t.inside.dark.includes('living'));
    const now = t.tv().film;
    if (round) assert.ok(Math.abs((was.from + (warn.since - was.at) / HZ) % GRANNY_FILMS.show - now.from) < .02, 'from where it stopped');
    was = now;
    if (round < 5) t.until(() => t.tv().tv === 'warn', 15 * HZ);
  }
  assert.deepEqual(ads, [0, 6.2, 17, 0, 6.2, 17]);
  assert.equal(t.mistakes(), 0);
});

test('nobody knows anything: no secret, no line, no countdown, for the living, the ghosts and after a reconnect', () => {
  const t = setup(['alex', 'rada', 'marica']);
  t.session('marica').ghost = true;
  const quiet = () => {
    for (let i = 0; i < 3; i++) if (t.room.secretView('p' + i)) assert.fail('a secret');
    const now = t.room.snapshot();
    assert.deepEqual(now.stairs!.puzzle!.knows, []);
    assert.equal(whoKnows(now.stairs!.puzzle), '');
    assert.equal(puzzleLine(now, null), '');
    assert.equal(ghostLine(now, null), '');
    assert.ok(!/"at":\d+,"until"|until|"next"/.test(JSON.stringify(now.stairs!.puzzle)));
  };
  quiet();
  t.adverts();
  quiet();
  t.room.disconnect('p1');
  quiet();
  assert.equal(t.room.join('p1', 'GRAN', t.tokens[1]).ok, true);
  quiet();
});

test('a step in the dark: a mistake, she gets up, runs slower than they do, puts them in the hall and slams the door for 6 s', () => {
  const t = setup();
  t.session('rada').items = ['ceai'];
  t.adverts();
  assert.equal(t.tv().granny.act, 'sit');
  const coming = t.inside.sebi.coming;
  t.step('rada');
  assert.equal(t.tv().granny.act, 'stand');
  assert.equal(t.mistakes(), 1);
  assert.ok(coming - t.inside.sebi.coming >= PUZZLE.hurryTicks, 'and Sebi comes sooner');
  assert.ok(!t.room.snapshot().closed.includes(GRANNY.id) && t.room.snapshot().closed.includes(GRANNY.set.id), 'only the chair is out of the way');
  let last = { ...t.tv().granny }, fastest = 0;
  const watch = () => {
    const g = t.tv().granny;
    fastest = Math.max(fastest, Math.hypot(g.x - last.x, g.z - last.z) * HZ);
    last = { ...g };
  };
  t.until(() => roomAt(t.session('rada').pose) !== 'living', 8 * HZ, watch);
  assert.equal(roomAt(t.session('rada').pose), 'hall');
  assert.ok(distanceTo(t.session('rada').pose, leaf) < 1.2, 'in front of the door');
  assert.deepEqual([t.session('rada').ghost, t.session('rada').items], [undefined, ['ceai']]);
  t.until(() => t.room.snapshot().closed.includes('living'), 8 * HZ, watch);
  assert.ok(t.room.snapshot().slam === 'living');
  assert.ok(fastest > 0 && fastest <= .9 * WALK_SPEED + .02, String(fastest));
  // Shut and locked: USE does nothing; it opens by itself.
  const use = () => t.room.use('p1', { kind: 'door', id: 'living', yaw: 0 });
  t.put('rada', { x: 7.92, z: 5.2 });
  t.room.input('p1', { x: 0, z: 0, yaw: 0 });
  use();
  assert.ok(t.tv().bolted && t.room.snapshot().closed.includes('living'));
  const shut = t.until(() => !t.room.snapshot().closed.includes('living'), 7 * HZ);
  assert.ok(Math.abs(shut - T.boltTicks) <= 2, String(shut));
  t.until(t.good, 8 * HZ);
  assert.ok(t.room.snapshot().closed.includes(GRANNY.id));
  const from = t.tv().since;
  t.until(() => t.tv().tv === 'warn', 15 * HZ);
  assert.ok(t.tv().since - from >= T.show[0] * HZ, 'the show runs its full time');
});

test('two at once: one is caught while the other hides or runs round the table; both end up outside', () => {
  for (const how of ['hide', 'run', 'stand']) {
    const t = setup(['alex', 'rada', 'marica']);
    t.adverts(['rada', 'marica']);
    t.step('rada');
    if (how === 'hide') t.session('marica').hidden = 'livingWardrobe';
    let i = 0;
    const each = () => { i++; if (how === 'run' && roomAt(t.session('marica').pose) === 'living') t.room.input('p2', { x: Math.sin(i / 20), z: Math.cos(i / 20), yaw: 0 }); };
    t.until(() => t.room.snapshot().closed.includes('living'), 30 * HZ, each);
    for (const c of ['rada', 'marica']) { assert.notEqual(roomAt(t.session(c).pose), 'living', how + ' ' + c); assert.equal(t.session(c).hidden, undefined); }
    const [a, b] = ['rada', 'marica'].map((c) => t.session(c).pose);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= .3, 'not in one spot');
    t.room.input('p2', { x: 0, z: 0, yaw: 0 });
    t.until(t.good, 12 * HZ);
  }
});

test('they run out by themselves: she shuts the door behind them', () => {
  const t = setup();
  t.adverts();
  t.step('rada');
  t.put('rada', { x: 7.92, z: 4.4 });
  t.room.input('p1', { x: 0, z: -1, yaw: Math.PI });
  t.until(() => t.room.snapshot().closed.includes('living'), 15 * HZ);
  assert.notEqual(roomAt(t.session('rada').pose), 'living');
  t.until(t.good, 12 * HZ);
});

test('a phone drops in every state: they come back in the hall, and it always ends well', () => {
  for (const state of ['show', 'warn', 'adverts', 'stand', 'chase', 'slam', 'back', 'down']) {
    const t = setup();
    const at = () => t.tv().granny.act === 'sit' ? t.tv().tv : t.tv().granny.act;
    t.put('rada', IN);
    if (!['show', 'warn', 'adverts'].includes(state)) { t.adverts(); t.step('rada'); }
    t.until(() => at() === state, 30 * HZ);
    t.room.disconnect('p1');
    assert.notEqual(roomAt(t.session('rada').pose), 'living', state);
    for (let i = 0; i < 10; i++) t.room.tick();
    assert.equal(t.room.join('p1', 'GRAN', t.tokens[1]).ok, true);
    t.until(t.good, 30 * HZ);
  }
});

test('paused in the middle of the chase: nothing moves, and it goes on', () => {
  const t = setup();
  type Peer = { id: string; handshake: { headers: object }; on: (e: string, f: (...a: never[]) => void) => void; emit: () => void; join: () => void };
  let connect: (peer: Peer) => void = () => {};
  const hub = { on: (_: string, f: (peer: Peer) => void) => { connect = f; }, to: () => ({ emit: () => {} }) };
  const tick = bind(hub as unknown as Hub, t.room, '', '');
  const heard = new Map<string, (on: boolean) => void>();
  connect({ id: 'tv', handshake: { headers: { origin: 'http://tv:5173' } }, on: (e, f) => { heard.set(e, f as never); }, emit: () => {}, join: () => {} });
  t.adverts();
  t.step('rada');
  t.until(() => t.tv().granny.act === 'chase', 3 * HZ);
  tick();
  const before = JSON.stringify(t.tv());
  heard.get('pause')!(true);
  for (let i = 0; i < 100; i++) tick();
  assert.equal(JSON.stringify(t.tv()), before);
  heard.get('pause')!(false);
  tick();
  assert.notEqual(JSON.stringify(t.tv()), before);
  t.until(t.good, 40 * HZ);
});

test('the way: the remote, the door and her chair can be reached with her things in the room; nobody stands in her seat', () => {
  const closed = [FRONT_OPEN, GRANNY.id, GRANNY.set.id], t = setup();
  t.room.tick();
  const remote = t.room.snapshot().items!.things.find((x) => x.kind === 'bunica')!;
  for (const from of [stairPoints.arrive[0], landmarks.patrol.kitchen, landmarks.patrol.sebi]) {
    let at: Point = { x: from.x, z: from.z };
    for (const to of [...route(at, landmarks.patrol.living), landmarks.patrol.living]) {
      for (let i = 0; i < 400 && Math.hypot(to.x - at.x, to.z - at.z) > .06; i++) {
        const d = Math.hypot(to.x - at.x, to.z - at.z);
        at = move(at, (to.x - at.x) / d * .05, (to.z - at.z) / d * .05, closed);
      }
    }
    assert.ok(Math.hypot(at.x - landmarks.patrol.living.x, at.z - landmarks.patrol.living.z) < .3, JSON.stringify(at));
  }
  let near = Infinity;
  for (let x = 8; x < 12; x += .05) for (let z = 1; z < 4.6; z += .05) if (!blocked({ x, z }, closed)) near = Math.min(near, Math.hypot(x - remote.x, z - remote.z));
  assert.ok(near < 1);
  // Somebody stands where her chair was: they are beside it when she sits again.
  t.adverts();
  t.step('rada');
  t.until(() => t.tv().granny.act === 'back', 30 * HZ);
  // (Not a thing a player can do with the door shut: it opens at once.)
  t.put('rada', { x: GRANNY.x, z: GRANNY.z });
  t.room.tick();
  assert.ok(!t.room.snapshot().closed.includes('living'));
  t.until(() => t.tv().granny.act === 'sit', 9 * HZ);
  assert.ok(!blocked(t.session('rada').pose, t.room.snapshot().closed));
});

test('Sebi opens her door; a floor change leaves nothing of hers behind', () => {
  const t = setup();
  t.adverts();
  t.step('rada');
  t.until(() => !!t.tv().bolted, 20 * HZ);
  t.inside.closed = t.inside.closed.filter((id) => id !== 'living');
  t.room.tick();
  assert.ok(!t.tv().bolted, 'no bolt on an open door');
  t.inside.arrive(3);
  t.room.tick();
  const now = t.room.snapshot();
  assert.ok(!now.closed.includes('living') && !now.closed.includes(GRANNY.id) && !now.closed.includes(GRANNY.set.id));
  assert.ok(now.dark.includes('living'));
});

test('the picture: she changes in the dark, never more than three flashes a second, and a steady fade for who asked for it', () => {
  const view = (tv: View['tv'], look = 1.2): View => ({ kind: 'adverts', knows: [], tv, since: 0, film: { at: 0, from: 17 }, breaks: 1, takes: [0, 0, 0],
    granny: { act: 'sit', since: 0, ...GRANNY.stand, yaw: 0, look } });
  assert.ok(!possessed(view('warn'), SWAP - .01) && possessed(view('warn'), SWAP) && possessed(view('adverts'), 9) && !possessed(view('show'), 0));
  assert.ok(lampLevel(view('warn'), SWAP) < .06 && lampLevel(view('show'), 0) < .06);
  for (const calm of [false, true]) {
    assert.ok(torchLevel(view('warn'), SWAP, calm) < .02 && torchLevel(view('show'), 0, calm) === 0, 'nor does a torch show it');
    assert.ok(torchLevel(view('warn'), 1.2, calm) > .99 && torchLevel(view('adverts'), 0, calm) === 1);
  }
  assert.equal(lampLevel({ ...view('show'), breaks: 0 }, 0), 1, 'nothing to come back from');
  for (const calm of [false, true]) for (const tv of ['warn', 'show'] as const) {
    let ups = 0, was = lampLevel(view(tv), 0, calm);
    for (let t = 0; t < 1.2; t += .005) { const now = lampLevel(view(tv), t, calm); if (now > was + .1) ups++; was = now; }
    assert.ok(ups <= (calm ? 0 : 3), `${tv} ${ups}`);
  }
  // Her head stops at whoever she looks at, and goes no further than it can.
  assert.equal(headTime(0), 0);
  assert.ok(headTime(1.2) > .8 && headTime(1.2) < 1.1 && headTime(9) === 47 / 30);
  assert.deepEqual(pose(view('adverts'), 5, 5), { clip: 'HeadTurn', time: headTime(1.2), seat: 1 });
  assert.ok(lampLevel(view('warn'), 1.4) < .3, 'a late packet does not light the lamp again');
  assert.equal(pose(view('warn'), .2, 3).clip, 'SitIdle');
  assert.deepEqual(filmAt(view('warn'), 4), { film: 'ad', at: 1 });
});

test('her TV: full in her room, duller in the hall, softer still through the shut door, nothing in the far rooms', () => {
  const at = (p: Point, shut = false) => heardAt({ x: p.x, z: p.z }, shut), hall = { x: 7.9, z: 6.2 };
  assert.equal(at(IN).level, 1);
  assert.ok(at(hall).level < 1 && at(hall).level > .4 && at(hall).top < at(IN).top);
  assert.ok(at(hall, true).level < at(hall).level && at(hall, true).top < at(hall).top);
  for (const room of ['kitchen', 'bath', 'sebi', 'gaming'] as const) assert.equal(at(landmarks.patrol[room]).level, 0, room);
});

test('caught while a leaf pushes them aside: they stay in the hall; and a new floor knows of no slam', () => {
  const t = setup();
  t.adverts();
  t.step('rada');
  t.until(() => t.tv().granny.act === 'chase', 3 * HZ);
  t.put('rada', { x: 7.95, z: 4.35 });
  t.inside.closed.push('living');
  t.room.tick();
  (t.inside as unknown as { putOut(s: Session): void }).putOut(t.session('rada'));
  for (let i = 0; i < 10; i++) { t.room.tick(); assert.equal(roomAt(t.session('rada').pose), 'hall'); }
  t.inside.closed = t.inside.closed.filter((id) => id !== 'living');
  t.until(() => t.room.snapshot().slam === 'living', 20 * HZ);
  t.inside.arrive(3);
  t.room.tick();
  assert.equal(t.room.snapshot().slam, undefined);
});
