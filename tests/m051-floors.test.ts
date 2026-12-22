// M-051: no secrets on the floors, a ghost's one help per floor, the rainbow floor, the cockroaches over the code.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import type { Lock, Puzzle, Rainbow } from '../server/puzzles.ts';
import { route } from '../server/navigation.ts';
import { announce } from '../shared/announce.ts';
import { COLOURS, colourName } from '../shared/rainbow.ts';
import { blocked } from '../shared/level/motion.ts';
import { ACTS, GHOST, HZ, RAINBOW, RATS, ROACHES, STAIRS } from '../shared/constants.ts';
import { ratRuns, torchAfter } from '../shared/roaches.ts';
import { digitSpot, lights } from '../shared/level/digits.ts';
import { containerById, frontPoint } from '../shared/level/items.ts';
import { DIGIT_ROOMS, PADLOCK } from '../shared/level/stairs.ts';
import { redPoints } from '../shared/level/red.ts';
import type { Point, RoomId } from '../shared/level/apartment.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; since: number; puzzle?: Puzzle; hurried: number }; arrive(floor: number): void;
  closed: string[]; red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: { state: string; coming: number } };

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

/** In front of the digit of `room`, `off` radians beside it, `d` metres away. */
const before = (room: RoomId, d = 1.2, off = 0) => {
  const s = digitSpot(room), x = s.x + s.normal.x * d, z = s.z + s.normal.z * d;
  return { x, z, yaw: Math.atan2(-(s.x - x), -(s.z - z)) + off };
};
const patches = (t: ReturnType<typeof setup>) => { const p = t.view().puzzle!; assert.ok(p.kind === 'lock'); return p.digits; };

test('cockroaches: 3 s of light bares a digit, two lights take half, and they come back over it', () => {
  const t = setup(3), lock = t.inside.climb!.puzzle as Lock, [a, b] = lock.digits;
  assert.doesNotMatch(JSON.stringify(t.view().puzzle), /"digit":|"place":/, 'nobody is told what is under them');
  for (const room of DIGIT_ROOMS) assert.ok(lights(before(room), room) && !lights(before(room, 1.2, .5), room) && !lights(before(room, 2.6), room), room);
  t.session('alex').pose = before(a.room);
  t.run(ROACHES.clearTicks - 2);
  assert.equal(patches(t).find((d) => d.room === a.room)!.digit, undefined);
  t.run(3);
  assert.deepEqual(patches(t).filter((d) => d.digit !== undefined).map((d) => [d.room, d.place, d.digit]), [[a.room, 1, a.digit]]);
  // He looks away: still readable for a moment, gone after 4 s.
  t.session('alex').pose = before(a.room, 1.2, Math.PI);
  t.run(ROACHES.backTicks / 2);
  assert.equal(patches(t).find((d) => d.room === a.room)!.digit, a.digit);
  t.run(ROACHES.backTicks / 2 + 1);
  assert.deepEqual(patches(t).map((d) => [d.gone, d.digit]), [[0, undefined], [0, undefined], [0, undefined]]);
  // Two of them, and a third does not make it faster still.
  for (const [i, c] of ['alex', 'rada', 'marica'].entries()) t.session(c).pose = before(b.room, 1 + i * .5);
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
  assert.ok(t.room.scares.mayHit('other') && t.room.scares.hits.filter((h) => h.id === 'other').length === 0, 'none of the three places');
  for (const calm of [false, true]) {
    const levels = Array.from({ length: 100 }, (_, i) => torchAfter(i / 20, calm));
    assert.equal(torchAfter(2, calm), 0);
    assert.equal(torchAfter(RATS.darkTicks / HZ, calm), 1);
    if (calm) assert.ok(levels.every((v, i) => !i || Math.abs(v - levels[i - 1]) < .1), 'a plain fade');
  }
  const here = [t.session('alex').pose, before('living')], runs = ratRuns(1, here);
  assert.equal(runs.length, RATS.count);
  assert.deepEqual(runs, ratRuns(1, here), 'the same on every screen');
  assert.ok(runs.every((r, i) => Math.hypot(r.by.x - here[i % 2].x, r.by.z - here[i % 2].z) < .4 && Math.hypot(r.from.x - here[i % 2].x, r.from.z - here[i % 2].z) > .5));
  assert.deepEqual(ratRuns(1, []), []);
});
