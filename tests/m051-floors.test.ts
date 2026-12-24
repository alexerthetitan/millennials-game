// M-051: no secrets on the floors, a ghost's one help per floor, the rainbow floor, the cockroaches over the code.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { Lock, type Puzzle, type Rainbow } from '../server/puzzles.ts';
import { route } from '../server/navigation.ts';
import { announce, playing } from '../shared/announce.ts';
import { COLOURS, colourName } from '../shared/rainbow.ts';
import { blocked, targetsInView } from '../shared/level/motion.ts';
import { ACTS, GHOST, HZ, LAST, PUZZLE, RAINBOW, RATS, ROACHES, SEARCH, SNATCH, STAIRS } from '../shared/constants.ts';
import { ratRuns, torchAfter } from '../shared/roaches.ts';
import { redObjective } from '../shared/highlight.ts';
import { DIGIT, DIGIT_SPOTS, digitSpot, lights } from '../shared/level/digits.ts';
import { containerById, frontPoint } from '../shared/level/items.ts';
import { onCamera } from '../shared/level/cameras.ts';
import { ANOMALIES, DIGIT_ROOMS, HOME, PADLOCK, SEARCHED, TOP } from '../shared/level/stairs.ts';
import { redPoints } from '../shared/level/red.ts';
import { FRONT_OPEN, landmarks, onStairs, roomAt, stairPoints, type Point, type RoomId } from '../shared/level/apartment.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; since: number; puzzle?: Puzzle; hurried: number }; arrive(floor: number): void;
  closed: string[]; red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; openTop(): void;
  sebi: { state: string; coming: number; pose: Point & { yaw: number }; snapshot(): { state: string }; frozen(): string | undefined } };

/** A group on `floor`; Sebi on the stairs, far away. */
function setup(floor: number, characters = ['alex', 'rada', 'marica']) {
  const room = new Room('FLOO');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'FLOO'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).carrying = 'thermostat';
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session(characters[0]), false);
  for (let f = 1; f <= floor; f++) inside.arrive(f);
  inside.sebi.coming = 1e6;
  const socket = (c: string) => 'p' + characters.indexOf(c);
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); };
  return { room, inside, tokens, session, socket, run, view: () => room.snapshot().stairs!, me: (c: string) => room.snapshot().players.find((p) => p.character === c)! };
}

test('a ghost at Bunica\'s: one knock on this floor makes Sebi 5 s later, not once he is on the last flight', () => {
  const t = setup(2);
  t.room.ghost('p1', { kind: 'help' });
  assert.equal(t.inside.sebi.coming, 1e6, 'the living have no such button');
  t.session('rada').ghost = t.session('marica').ghost = true;
  t.room.ghost('p1', { kind: 'help' });
  t.room.ghost('p1', { kind: 'help' });
  assert.equal(t.inside.sebi.coming, 1e6 + GHOST.delayTicks, 'once');
  assert.equal(t.me('rada').helped, true);
  t.inside.sebi.coming = STAIRS.stepsTicks;
  t.room.ghost('p2', { kind: 'help' });
  assert.equal(t.inside.sebi.coming, STAIRS.stepsTicks);
  assert.equal(t.me('marica').helped, undefined, 'and not spent on nothing');
  t.run(1);
  t.inside.arrive(3);
  assert.equal(t.me('rada').helped, undefined, 'a new floor, a new help');
});

// ── Step 2: the rainbow floor ───────────────────────────────────────────────────────────────────────────────────
const rainbowOf = (t: ReturnType<typeof setup>) => t.inside.climb!.puzzle as Rainbow;
/** Everybody named steps on a square of the colour just called, or (`wrong`) on one of another colour. */
function stand(t: ReturnType<typeof setup>, right: string[], wrong: string[] = []) {
  const p = rainbowOf(t), of = (yes: boolean) => p.squares.filter((_, i) => (p.colours[i] === p.call) === yes)[0];
  for (const c of right) t.session(c).pose = { ...of(true), yaw: 0 };
  for (const c of wrong) t.session(c).pose = { ...of(false), yaw: 0 };
}
/** Runs until the unicorn calls; false when it is over. */
function untilCall(t: ReturnType<typeof setup>) {
  for (let i = 0; i < 400; i++) { if (rainbowOf(t).open) return false; if (rainbowOf(t).phase === 'call') return true; t.run(1); }
  assert.fail('nothing was called');
}
const hall = { x: 6.8, z: 6.05, yaw: 0 };

test('rainbow: every square can be stood on, five colours each on two of them at least, new ones every round', () => {
  const t = setup(1), p = rainbowOf(t);
  assert.ok(p.squares.length >= 10, String(p.squares.length));
  for (const [i, s] of p.squares.entries()) {
    assert.ok([0, .1, .2, .3, .4].some((r) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
      const at = { x: s.x + r * Math.cos(k * Math.PI / 4), z: s.z + r * Math.sin(k * Math.PI / 4) };
      return !blocked(at, t.inside.closed) && route({ x: 8, z: 9.6 }, at).length > 0 && p.on(at) === i;
    })), 'square ' + i);
  }
  const seen = new Set<string>();
  for (const c of ['alex', 'rada', 'marica']) t.session(c).pose = { ...hall };
  for (let round = 0; round < 3; round++) {
    assert.ok(untilCall(t));
    assert.equal(new Set(p.colours).size, COLOURS.length);
    for (let c = 0; c < COLOURS.length; c++) assert.ok(p.colours.filter((x) => x === c).length >= 2);
    seen.add(p.colours.join());
    stand(t, ['alex', 'rada', 'marica']);
    t.run(RAINBOW.runTicks);
  }
  assert.ok(seen.size > 1);
});

test('rainbow: three rounds that count open the bathroom for good; the colours are dark while they run', () => {
  const t = setup(1, ['alex', 'rada']);
  assert.ok(t.inside.closed.includes('bath'));
  t.run(200);
  assert.equal(rainbowOf(t).phase, 'idle', 'nothing before somebody walks in');
  t.session('alex').pose = { x: 5.9, z: 4.5, yaw: 0 };
  t.room.use('p0', { kind: 'door', yaw: 0, id: 'bath' });
  assert.ok(t.inside.closed.includes('bath'), 'locked');
  t.run(RAINBOW.startTicks - 2);
  assert.equal(rainbowOf(t).phase, 'idle', 'rada is still outside');
  t.run(4);
  assert.equal(rainbowOf(t).phase, 'show');
  for (let round = 0; round < 3; round++) {
    assert.ok(untilCall(t));
    const seen = t.view().puzzle!;
    assert.ok(seen.kind === 'rainbow' && seen.colours === undefined && seen.call !== undefined);
    assert.equal(announce(t.room.snapshot())!.big, colourName(seen.call));
    stand(t, ['alex', 'rada']);
    t.run(RAINBOW.runTicks);
    const now = t.view().puzzle!;
    assert.ok(now.kind === 'rainbow' && now.counted && now.colours && !now.wrong);
  }
  assert.equal(t.view().mistake, undefined);
  t.run(RAINBOW.checkTicks + 2);
  assert.ok(!t.inside.closed.includes('bath'));
  t.session('alex').pose = { x: 5.9, z: 4.5, yaw: 0 };
  t.room.use('p0', { kind: 'door', yaw: 0, id: 'bath' });
  assert.ok(!t.inside.closed.includes('bath'), 'and it stays open');
});

test('rainbow: one mistake a round however many stand wrong, the hidden and the held are not judged, six rounds are the most', () => {
  const t = setup(1);
  for (const c of ['alex', 'rada', 'marica']) t.session(c).pose = { ...hall };
  let rounds = 0;
  while (untilCall(t)) {
    t.inside.sebi.coming = 5000;
    stand(t, ['alex'], ['rada', 'marica']);
    if (rounds === 1) t.session('rada').hidden = t.session('marica').hidden = 'builtInWardrobe';
    t.run(RAINBOW.runTicks);
    const p = t.view().puzzle!;
    assert.ok(p.kind === 'rainbow');
    if (rounds === 1) { assert.ok(p.counted); t.session('rada').hidden = t.session('marica').hidden = undefined; }
    else assert.deepEqual(p.wrong, ['rada', 'marica']);
    rounds++;
    assert.equal(t.view().mistake!.n, rounds > 1 ? rounds - 1 : 1);
    t.run(RAINBOW.checkTicks);
  }
  assert.equal(rounds, RAINBOW.most);
  assert.equal(t.inside.climb!.hurried, 3);
});

test('rainbow: no new round while Sebi hunts, a ghost shows the colours for a second, and it ends with nobody watching', () => {
  const t = setup(1);
  t.session('marica').ghost = true;
  for (const c of ['alex', 'rada']) t.session(c).pose = { ...hall };
  assert.ok(untilCall(t));
  t.room.ghost('p2', { kind: 'help' });
  const lit = () => { const p = t.view().puzzle!; return p.kind === 'rainbow' && !!p.colours; };
  assert.ok(lit());
  t.run(RAINBOW.glimpseTicks + 1);
  assert.ok(!lit());
  assert.equal(t.me('marica').helped, true);
  // (tick by hand: his own legs are not the point)
  const p = rainbowOf(t), flat = { hunted: true } as never;
  let now = 1e6;
  for (let i = 0; i < 400; i++) p.tick(now++, [], flat);
  assert.equal(p.phase, 'idle');
  const before = p.rounds;
  for (let i = 0; i < 400; i++) p.tick(now++, [], flat);
  assert.equal(p.rounds, before);
  for (let i = 0; i < 3000; i++) p.tick(now++, [], { hunted: false } as never);
  assert.ok(p.open, 'nobody judged: it still opens');
});

/** In front of this digit, `off` radians beside it, `d` metres away. */
type Place = { room: RoomId; spot: number };
const before = (digit: Place, d = 1.2, off = 0) => {
  const s = digitSpot(digit), x = s.x + s.normal.x * d, z = s.z + s.normal.z * d;
  return { x, z, yaw: Math.atan2(-(s.x - x), -(s.z - z)) + off };
};
const patches = (t: ReturnType<typeof setup>) => { const p = t.view().puzzle!; assert.ok(p.kind === 'lock'); return p.digits; };

test('cockroaches: 3 s of light bares a digit, two lights take half, and they come back over it', () => {
  const t = setup(3), lock = t.inside.climb!.puzzle as Lock, [a, b] = lock.digits;
  assert.doesNotMatch(JSON.stringify(t.view().puzzle), /"digit":|"place":/, 'nobody is told what is under them');
  for (const room of DIGIT_ROOMS) DIGIT_SPOTS[room].forEach((_, spot) => {
    const it = { room, spot };
    assert.ok(lights(before(it), it) && !lights(before(it, 1.2, .5), it) && !lights(before(it, 2.6), it), room + spot);
  });
  t.session('alex').pose = before(a);
  t.run(ROACHES.clearTicks - 2);
  assert.equal(patches(t).find((d) => d.room === a.room)!.digit, undefined);
  t.run(3);
  assert.deepEqual(patches(t).filter((d) => d.digit !== undefined).map((d) => [d.room, d.place, d.digit]), [[a.room, 1, a.digit]]);
  // He looks away: still readable for a moment, gone after 4 s.
  t.session('alex').pose = before(a, 1.2, Math.PI);
  t.run(ROACHES.backTicks / 2);
  assert.equal(patches(t).find((d) => d.room === a.room)!.digit, a.digit);
  t.run(ROACHES.backTicks / 2 + 1);
  assert.deepEqual(patches(t).map((d) => [d.gone, d.digit]), [[0, undefined], [0, undefined], [0, undefined]]);
  // Two of them, and a third does not make it faster still.
  for (const [i, c] of ['alex', 'rada', 'marica'].entries()) t.session(c).pose = before(b, 1 + i * .25);
  t.run(ROACHES.clearTicks / 2 + 1);
  assert.equal(patches(t).find((d) => d.room === b.room)!.place, 2);
  // Whoever hides holds no light.
  t.run(ROACHES.backTicks);
  for (const c of ['alex', 'rada', 'marica']) t.session(c).hidden = 'builtInWardrobe';
  t.run(ROACHES.backTicks + 1);
  assert.equal(patches(t).find((d) => d.room === b.room)!.gone, 0);
});

test('cockroaches: a ghost bares one digit for 4 s; a wrong code puts the torches out and calls the rats', () => {
  const t = setup(3);
  t.session('marica').ghost = true;
  t.run(1);
  t.room.ghost('p2', { kind: 'help' });
  t.run(1);
  assert.equal(patches(t).filter((d) => d.digit !== undefined).length, 1);
  t.run(ROACHES.helpTicks + ROACHES.backTicks);
  assert.equal(patches(t).filter((d) => d.digit !== undefined).length, 0);
  const front = frontPoint(containerById(PADLOCK)!), lock = t.inside.climb!.puzzle as Lock;
  t.session('alex').pose = { x: front.x + .5, z: front.z, yaw: Math.PI / 2 };
  t.room.unlock('p0', lock.code === '000' ? '111' : '000');
  assert.equal(t.room.scares.hits.at(-1)!.id, 'rats');
  const lit = t.session('rada'), digit = lock.digits[0];
  lit.pose = before(digit);
  t.run(RATS.darkTicks - 2);
  assert.equal(digit.gone, 0, 'no light, no fleeing');
  assert.ok(t.room.scares.mayHit('tv') && t.room.scares.hits.filter((h) => h.id === 'tv').length === 0, 'none of the three places');
  for (const calm of [false, true]) {
    const levels = Array.from({ length: 100 }, (_, i) => torchAfter(i / 20, calm));
    assert.equal(torchAfter(2, calm), 0);
    assert.equal(torchAfter(RATS.darkTicks / HZ, calm), 1);
    if (calm) assert.ok(levels.every((v, i) => !i || Math.abs(v - levels[i - 1]) < .1), 'a plain fade');
  }
  const here = [t.session('alex').pose, before({ room: 'living', spot: 3 })], runs = ratRuns(1, here);
  assert.equal(runs.length, RATS.count);
  assert.deepEqual(runs, ratRuns(1, here), 'the same on every screen');
  assert.ok(runs.every((r, i) => Math.hypot(r.by.x - here[i % 2].x, r.by.z - here[i % 2].z) < .4 && Math.hypot(r.from.x - here[i % 2].x, r.from.z - here[i % 2].z) > .5));
  assert.deepEqual(ratRuns(1, []), []);
});

// ── Step 4: Sebi takes the thermostat, the hiding places ─────────────────────────────────────────────────────────
type Game = ReturnType<typeof setup>;
const land = (t: Game, who = ['alex', 'rada', 'marica']) => who.forEach((c, i) => { t.session(c).pose = { ...stairPoints.arrive[i], yaw: 0 }; });
const press = (t: Game, who = 'alex', kind: 'up' | 'down' = 'up') => {
  const at = kind === 'up' ? stairPoints.up : stairPoints.top;
  t.session(who).pose = { x: at.x - .65, z: kind === 'up' ? at.z : 12.1, yaw: 0 };
  t.room.use(t.socket(who), { kind, id: 'stairs', yaw: Math.atan2(-.65, -(at.z - t.session(who).pose.z)) });
};
/** Stands in front of a wrong thing and faces it. */
const facing = (id: string) => {
  const odd = ANOMALIES.find((a) => a.id === id)!;
  for (let d = .4; d <= odd.reach; d += .1) for (let k = 0; k < 24; k++) {
    const at = { x: odd.x + d * Math.cos(k * Math.PI / 12), z: odd.z + d * Math.sin(k * Math.PI / 12) }, yaw = Math.atan2(-(odd.x - at.x), -(odd.z - at.z));
    if (roomAt(at) === odd.room && !blocked(at, []) && route({ x: 8, z: 9.2 }, at).length && targetsInView(at, yaw, { act: 3, stairs: { floor: TOP, gate: false, odd: [id] } } as never)[0]?.kind === 'anomaly') return { ...at, yaw };
  }
  assert.fail(id + ' cannot be reached');
};
const find = (t: Game, id: string, who = 'alex') => { t.session(who).pose = facing(id); t.room.use(t.socket(who), { kind: 'anomaly', id, yaw: t.session(who).pose.yaw }); };
/** On floor 23 with its door just slammed behind them. */
function top(characters?: string[]) {
  const t = setup(TOP, characters);
  t.inside.openTop();
  t.inside.sebi.coming = 1e6;
  for (const [i, c] of (characters ?? ['alex', 'rada', 'marica']).entries()) t.session(c).pose = { x: 8, z: 9.4 - i * .5, yaw: 0 };
  t.run(1);
  assert.notEqual(t.view().hello, undefined, 'all are in: it slams');
  return t;
}

test('the snatch: it is gone from their hands at once and he is off with it; the door stands open, no page is told where it is', () => {
  const t = setup(0);
  assert.equal(t.view().taken!.cast[0], 'alex');
  assert.equal(t.inside.sebi.snapshot().state, 'Stairs');
  assert.equal(t.session('alex').carrying, undefined);
  t.run(SNATCH.stillTicks);
  assert.ok(t.inside.closed.includes(FRONT_OPEN));
  assert.equal(t.room.snapshot().red!.thermostat, 'hidden');
  land(t);
  assert.equal(t.view().gate, true, 'our own floor has nothing to search');
  press(t);
  assert.equal(t.view().floor, 1);
  t.room.use('p0', { kind: 'hang', yaw: 0, id: 'thermostat' });
  assert.equal(t.room.snapshot().red!.thermostat, 'hidden');
});

test('the carrier drops, or everybody but one does, in the middle of the snatch: it is still taken and the way is free', () => {
  const t = setup(0);
  t.run(3);
  t.room.disconnect('p0');
  t.room.disconnect('p1');
  t.run(SNATCH.stillTicks + 2);
  assert.equal(t.room.snapshot().red!.thermostat, 'hidden');
  assert.equal(t.room.join('p9', 'FLOO', t.tokens[0]).ok, true);
  land(t);
  assert.equal(t.view().gate, true);
});

test('USE on the flight up: nothing before the floor is searched, nothing while somebody is missing, no item needed', () => {
  const t = setup(3), lock = t.inside.climb!.puzzle as Lock, front = frontPoint(containerById(PADLOCK)!);
  land(t);
  press(t);
  assert.equal(t.view().floor, 3, 'not searched');
  t.session('alex').pose = { x: front.x + .5, z: front.z, yaw: Math.PI / 2 };
  t.room.unlock('p0', lock.code);
  assert.notEqual(t.view().done, undefined);
  t.run(SEARCH.doorTicks + 1);
  t.session('rada').pose = { x: 8, z: 7, yaw: 0 };
  land(t, ['alex', 'marica']);
  press(t);
  assert.equal(t.view().floor, 3, 'rada is missing');
  assert.deepEqual([t.view().here, t.view().all], [2, 3]);
  t.session('rada').pose = { x: 8.4, z: 12.1, yaw: 0 };
  press(t);
  assert.equal(t.view().floor, TOP, 'the floor passed without its item');
});

test('floors 2 and 3 open by themselves; the cabinet takes 6 s of USE in all, only while the TV runs its adverts', () => {
  for (const floor of [2, 3]) {
    const t = setup(floor);
    t.run(SEARCH.doorTicks + 1);
    assert.ok(t.inside.closed.includes(FRONT_OPEN), 'floor ' + floor);
  }
  const t = setup(2), puzzle = t.inside.climb!.puzzle as unknown as { tv: string; tick(...a: unknown[]): unknown };
  const cabinet = containerById(SEARCHED)!, at = frontPoint(cabinet), n = cabinet.front;
  const hold = (ticks: number, tv: string) => {
    for (let i = 0; i < ticks; i++) {
      Object.defineProperty(puzzle, 'tv', { value: tv, writable: true, configurable: true });
      t.session('alex').pose = { x: at.x + n.x * .5, z: at.z + n.z * .5, yaw: Math.atan2(n.x, n.z) };
      t.room.input('p0', { x: 0, z: 0, yaw: Math.atan2(n.x, n.z), hold: true });
      (t.inside as unknown as { valves(): void }).valves();
    }
  };
  hold(SEARCH.holdTicks / 2, 'show');
  const half = t.view().search!;
  assert.ok(half > .4 && half < .6, String(half));
  hold(SEARCH.holdTicks, 'watch');
  assert.equal(t.view().search, half, 'nothing while she looks');
  hold(SEARCH.holdTicks / 2 + 1, 'show');
  assert.notEqual(t.view().done, undefined);
});

test('Sebi due on a floor whose door is still shut finds nobody locked in for good', () => {
  const t = setup(1);
  t.inside.sebi.coming = 1;
  t.run(60 * HZ);
  assert.ok(t.inside.closed.includes(FRONT_OPEN) || t.view().shut, 'said on every page');
  t.inside.sebi.coming = 1e6;
  for (let i = 0; i < 400 * HZ && t.view().done === undefined; i += HZ) t.run(HZ);
  assert.ok(t.room.snapshot().phase !== 'playing' || t.inside.closed.includes(FRONT_OPEN));
});

// ── Step 5: floor 23 ─────────────────────────────────────────────────────────────────────────────────────────────
test('floor 23: one wrong thing in each open room, each can be reached and is in the picture of its room\'s camera', () => {
  assert.equal(new Set(ANOMALIES.map((a) => a.room)).size, 7);
  for (const odd of ANOMALIES) { facing(odd.id); assert.ok(onCamera(odd.room, odd, odd.y + .1), odd.id); }
});

test('floor 23: the door slams behind all, or 10 s after the first; who is outside stands in the hall, a phone that dropped too', () => {
  const t = setup(TOP);
  t.inside.openTop();
  t.inside.sebi.coming = 1e6;
  t.room.disconnect('p2');
  t.session('alex').pose = { x: 8, z: 8.4, yaw: 0 };
  t.session('rada').pose = { ...stairPoints.arriveTop[1], yaw: 0 };
  t.run(LAST.waitTicks - 2);
  assert.equal(t.view().hello, undefined);
  t.run(4);
  assert.notEqual(t.view().hello, undefined);
  assert.equal(t.view().shut, true);
  for (const c of ['rada', 'marica']) { assert.ok(!onStairs(t.session(c).pose), c); assert.ok(!blocked(t.session(c).pose, t.inside.closed), c); }
  assert.equal(t.room.join('p8', 'FLOO', t.tokens[2]).ok, true);
  t.run(2);
  assert.equal(roomAt(t.session('marica').pose), 'hall');
});

test('floor 23: seven finds in any order, the thermostat holds until the last, then down to the ground floor and home', () => {
  const t = top(), ids = ANOMALIES.map((a) => a.id).reverse(), wall = { x: 4.77, z: 3.3 }, stand = landmarks.thermostat;
  const take = (who: string) => { t.session(who).pose = { ...stand, yaw: Math.atan2(-(wall.x - stand.x), -(wall.z - stand.z)) }; t.room.use(t.socket(who), { kind: 'take', id: 'thermostat', yaw: t.session(who).pose.yaw }); };
  for (const [i, id] of ids.entries()) {
    take('rada');
    assert.equal(t.session('rada').carrying, undefined, 'not yet');
    assert.ok(t.view().shut);
    // 6/7: the finder's phone drops and comes back.
    if (i === 6) { t.room.disconnect('p2'); t.run(5); assert.equal(t.room.join('p2', 'FLOO', t.tokens[2]).ok, true); assert.equal(t.view().odd!.length, 1); }
    find(t, id, i % 2 ? 'alex' : 'marica');
    assert.equal(t.view().find!.n, i + 1);
    assert.equal(t.view().odd!.length, 6 - i);
  }
  assert.equal(t.view().shut, undefined, 'open for good');
  take('rada');
  assert.equal(t.session('rada').carrying, 'thermostat');
  // Without it nobody goes down; the carrier's phone drops, somebody else picks it up.
  t.session('rada').pose = { ...stairPoints.arriveTop[0], yaw: 0 };
  t.room.disconnect('p1');
  assert.equal(t.room.snapshot().red!.thermostat, 'floor');
  t.session('alex').pose = { ...stairPoints.arriveTop[2], yaw: 0 };
  t.session('marica').pose = { ...stairPoints.arriveTop[3], yaw: 0 };
  assert.equal(t.view().gate, false);
  const at = t.session('rada').pose;
  t.session('marica').pose = { x: at.x + .5, z: at.z, yaw: Math.PI / 2 };
  t.room.use('p2', { kind: 'take', id: 'thermostat', yaw: Math.PI / 2 });
  assert.equal(t.session('marica').carrying, 'thermostat');
  assert.equal(t.view().gate, true);
  press(t, 'alex', 'down');
  assert.equal(t.view().floor, HOME);
  assert.equal(t.session('marica').carrying, 'thermostat');
});

test('floor 23: a room is named after a silence, then the thing glows; a find starts it again; sooner alone', () => {
  for (const [who, wait] of [[['alex', 'rada'], LAST.hintTicks], [['alex'], LAST.hintSoloTicks]] as const) {
    const t = top([...who]);
    t.run(wait - 2);
    assert.equal(t.view().hint, undefined);
    t.run(3);
    const room = t.view().hint!.room;
    assert.ok(ANOMALIES.some((a) => a.room === room));
    assert.equal(t.view().glow, undefined);
    t.run(LAST.glowTicks);
    const glowing = t.view().glow!.id;
    assert.equal(ANOMALIES.find((a) => a.id === glowing)!.room, room);
    find(t, glowing);
    assert.deepEqual([t.view().hint, t.view().glow], [undefined, undefined]);
  }
});

test('floor 23: a ghost makes one thing glow for 6 s; no Sebi before the last find; the last living one caught ends the round', () => {
  const t = top();
  t.session('marica').ghost = true;
  t.run(1);
  t.room.ghost('p2', { kind: 'help' });
  assert.ok(t.view().glow);
  t.run(LAST.helpTicks + 1);
  assert.equal(t.view().glow, undefined);
  t.inside.sebi.coming = STAIRS.followTicks;
  const due = t.inside.sebi.coming;
  t.run(100);
  assert.ok(t.inside.sebi.snapshot().state === 'Stairs' && (t.inside.sebi.coming >= due - 100), 'on the stairs');
  t.session('alex').ghost = t.session('rada').ghost = true;
  t.run(3);
  assert.equal(t.room.snapshot().phase, 'lost');
});

// ── Step 6: the opening messages ─────────────────────────────────────────────────────────────────────────────────
test('the opening message: about 4 s as the first one walks in, the same everywhere, then the floor starts; the small line until it is done', () => {
  const big = { 1: 'Atenție la culori!', 2: 'Lidl: oferte ucigaș de atractive!', 3: 'Auziți cum foșnesc pereții?' } as Record<number, string>;
  for (const floor of [1, 2, 3]) {
    const t = setup(floor);
    t.run(3);
    assert.equal(announce(t.room.snapshot()), undefined, 'not on the landing');
    assert.equal(playing(t.view()), false);
    for (const [i, c] of ['alex', 'rada', 'marica'].entries()) t.session(c).pose = { x: 8, z: 9.6 - i * .5, yaw: 0 };
    t.run(1);
    const said = announce(t.room.snapshot())!;
    assert.deepEqual([said.big, said.small], [big[floor], undefined]);
    assert.equal(playing(t.view()), true);
    if (floor === 1) { t.run(PUZZLE.helloTicks - 3); assert.equal((t.inside.climb!.puzzle as Rainbow).phase, 'idle', 'no round while it is up'); t.run(4); }
    else t.run(PUZZLE.helloTicks + 1);
    assert.notEqual(announce(t.room.snapshot())?.big, big[floor]);
    assert.equal(redObjective(t.room.snapshot(), 'alex'), 'Găsiți termostatul');
  }
  const t = top();
  assert.equal(announce(t.room.snapshot())!.big, 'Găsește anomaliile!');
  const held = t.room.snapshot();
  held.players[0].held = 'lecture';
  assert.equal(announce(held), undefined, 'a lecture comes first');
  for (const { id } of ANOMALIES) find(t, id);
  assert.equal(playing(t.view()), false);
});

test('floor 23: walking in with the stick, nobody is caught in the shut doorway, and nobody gets back out', () => {
  for (const who of [['alex'], ['alex', 'rada']]) for (let k = 0; k < 40; k++) {
    const t = setup(TOP, who), socket = 'p' + (who.length - 1), last = t.session(who.at(-1)!);
    t.inside.openTop();
    t.inside.sebi.coming = 1e6;
    if (who.length > 1) t.session('alex').pose = { x: 8, z: 8.4, yaw: 0 };
    last.pose = { x: 8, z: 11 + k * .003, yaw: 0 };
    for (let i = 0; i < 80 && t.view().hello === undefined; i++) { t.room.input(socket, { x: 0, z: -1, yaw: 0 }); t.run(1); }
    assert.notEqual(t.view().hello, undefined);
    assert.ok(!blocked(last.pose, t.inside.closed), `stands free at ${last.pose.z}`);
    const back = k % 2 ? 1 : -1, z = last.pose.z;
    for (let i = 0; i < 20; i++) { t.room.input(socket, { x: 0, z: back, yaw: 0 }); t.run(1); }
    assert.ok(!onStairs(last.pose), 'in the flat');
    if (back < 0) assert.ok(last.pose.z < z - .3, 'and can walk on');
  }
  // However somebody got out there: back in.
  const t = top(['alex', 'rada']);
  t.session('rada').pose = { ...stairPoints.arriveTop[0], yaw: 0 };
  t.run(1);
  assert.equal(roomAt(t.session('rada').pose), 'hall');
});

test('M-103: the digits hang somewhere else each round, and two players can stand before every place and light it', () => {
  const seen = new Set<string>(), codes = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const lock = new Lock();
    codes.add(lock.code);
    for (const { room, spot } of lock.digits) seen.add(room + spot);
  }
  assert.equal(seen.size, DIGIT_ROOMS.reduce((n, room) => n + DIGIT_SPOTS[room].length, 0), 'every place comes up');
  assert.ok(codes.size > 200, 'and the code is new');
  for (const room of DIGIT_ROOMS) DIGIT_SPOTS[room].forEach((at, spot) => {
    assert.ok(at.y - DIGIT.h / 2 > .4 && at.y + DIGIT.h / 2 < 2.45, 'on the wall');
    const stands: Point[] = [];
    for (let x = at.x - 2.2; x <= at.x + 2.2; x += .15) for (let z = at.z - 2.2; z <= at.z + 2.2; z += .15) {
      const front = (x - at.x) * at.normal.x + (z - at.z) * at.normal.z, pose = { x, z, yaw: Math.atan2(-(at.x - x), -(at.z - z)) };
      if (front > Math.hypot(x - at.x, z - at.z) * .6 && !blocked(pose, [FRONT_OPEN]) && lights(pose, { room, spot }) && route(stairPoints.middle, pose).length) stands.push(pose);
    }
    assert.ok(stands.some((a) => stands.some((b) => Math.hypot(a.x - b.x, a.z - b.z) >= .5)), `${room} ${spot}`);
  });
});
