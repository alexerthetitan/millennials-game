// M-081: caught from 16 °C on, the player's own screen goes black until they wake up in Baia 2. It comes and it ends in every case.
import assert from 'node:assert/strict';
import test from 'node:test';
import { closing, createDark, DARK, FLOOR, floorEye, toDoor, waking } from '../client/dark.ts';
import { beside, createDarkSound, GLOOM, louder } from '../client/darksound.ts';
import { EYE_HEIGHT, HZ, LOCKUP } from '../shared/constants.ts';
import { doors, furniture, landmarks, rooms, type Point } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { grabbed } from '../client/blood.ts';
import { Room } from '../server/room.ts';
import { readFileSync } from 'node:fs';
import { roundNow } from '../shared/pause.ts';
import type { Snapshot } from '../shared/protocol.ts';

interface Shape { held?: boolean; ghost?: boolean; phase?: string; inside?: number; lockUp?: boolean; closed?: string[]; gone?: boolean }
const T = 1_000_000;
const snap = (tick: number, { held, ghost, phase = 'playing', inside, lockUp, closed = ['bath2'], gone }: Shape) => ({
  phase, act: 3, tick, closed, sebi: { state: lockUp ? 'LockUp' : 'EjectPlayer', x: 6, z: 8 },
  players: gone ? [] : [{ character: 'alex', x: 6, z: 9, yaw: 0, ...(held ? { held: 'ear' } : {}), ...(ghost ? { ghost: true } : {}), ...(inside !== undefined ? { locked: 'in' } : {}) }],
  ...(inside !== undefined ? { lockup: { shut: true, since: inside } } : {}),
} as unknown as Snapshot);
/** Snapshots at 20 Hz: `held` from 0, `then` from `at` seconds on. */
function play(then: Shape, at: number, { calm = false, seen = true } = {}) {
  const dark = createDark();
  let tick = 0;
  const go = (seconds: number, each?: (now: number, t: number) => void) => {
    for (const end = tick + seconds * HZ; tick < end; tick++) {
      const t = tick / HZ, now = T + t * 1000, shape = t < at ? { held: true } : then;
      dark.update(snap(tick, { ...shape, ...(shape.inside !== undefined ? { inside: at * HZ } : {}) }), 'alex', now, { held: !!shape.held && shape.phase === undefined, at: tick === 0 && seen ? now : undefined, calm });
      dark.look(now);
      each?.(now, t);
    }
  };
  return { dark, go };
}

test('black by 1.75 s, eyes open 1.5 s after the lock, on their feet by 6.3 s after it', () => {
  const { dark, go } = play({ inside: 0 }, 5);
  const black: number[] = [];
  go(15, (now, t) => { if (dark.black(now)) black.push(t); });
  assert.ok(Math.abs(black[0] - DARK.close[1]) < .06, String(black[0]));
  const shut = black.filter((t) => t < 5 + DARK.after);
  assert.ok(shut.length > (5 + DARK.after - DARK.close[1]) * HZ - 2, 'without a gap');
  assert.equal(dark.on, false);
  assert.deepEqual(dark.look(T + 15_000), { shut: 0, lid: 0, pull: 0, down: 0, veil: 0 });
});

test('it always ends: let go on the way, a ghost, a round over, gone from the room, no connection', () => {
  for (const at of [.4, 1.2, 3]) {
    const free = play({}, at);
    free.go(at + DARK.gone + .15);
    assert.equal(free.dark.on, false);
    assert.equal(free.dark.look(T + 60_000).shut, 0, `let go at ${at}`);
    for (const then of [{ ghost: true }, { phase: 'won' }, { phase: 'lost' }, { gone: true }]) {
      const over = play(then, at);
      over.go(at + .1);
      assert.equal(over.dark.look(T + (at + .1) * 1000).shut, 0, 'at once');
    }
  }
  const lost = play({ held: true }, 0);
  lost.go(3);
  lost.dark.leave(T + 3000);
  assert.equal(lost.dark.blind(T + 3000), false);
  assert.equal(lost.dark.look(T + 3500).shut, 0);
});

test('a page that joins while they are held is black at once, one that joins inside never', () => {
  const late = play({ inside: 0 }, 2, { seen: false });
  late.go(.05);
  assert.ok(late.dark.black(T));
  const inside = play({ inside: 0 }, 0);
  inside.go(3, (now) => assert.ok(!inside.dark.blind(now)));
});

test('let go and caught again: black again, from the start', () => {
  const dark = createDark();
  const step = (t: number, held: boolean, at?: number) => dark.update(snap(t * HZ, { held }), 'alex', T + t * 1000, { held, at, calm: false });
  step(0, true, T); step(3, false); step(3.1, true, T + 3100);
  assert.equal(dark.look(T + 3200).shut, 0);
  assert.ok(dark.black(T + 5000));
});

test('calm: in and out in .4 s, no look that fails, no tilt', () => {
  for (let t = 0; t < 8; t += .05) {
    const last = closing(t, true);
    assert.ok(last.pull === 0 && last.shut === 0);
    const look = waking(t, true);
    assert.ok(look.down === 0 && look.lid === 0);
  }
  assert.equal(closing(DARK.close[0] + DARK.calm, true).veil, 1);
  assert.equal(waking(DARK.calm, true).veil, 0);
});

test('the wake-up: one look that fails, then open; up by themselves, or at once when they move', () => {
  assert.equal(waking(0, false).lid, 1);
  assert.ok(Math.abs(waking(.6, false).lid - (1 - DARK.ajar)) < 1e-9);
  assert.equal(waking(1.2, false).lid, 1);
  assert.deepEqual(waking(DARK.open[1], false), { shut: 0, lid: 0, pull: 0, down: 1, veil: 0 });
  assert.equal(waking(DARK.rise[1], false).down, 0);
  assert.equal(waking(2.5 + DARK.quick, false, 2.5).down, 0);
  for (let t = 0, last = 1; t < 6; t += .02) { const { down } = waking(t, false, 3.6); assert.ok(last - down < .12 && down <= last + 1e-9); last = down; }
});

test('nowhere in Baia 2 is the eye inside something, and it looks at the door', () => {
  const room = rooms.find((r) => r.id === LOCKUP.room)!.areas[0];
  const leaf = doors.find((d) => d.id === LOCKUP.room)!.box;
  let low = 0, places = 0;
  for (let x = room.x; x < room.x + room.w; x += .1) for (let z = room.z; z < room.z + room.d; z += .1) {
    if (blocked({ x, z }, ['bath2'])) continue;
    places++;
    const eye = floorEye({ x, z });
    assert.ok(eye.y >= FLOOR.eye && eye.y <= EYE_HEIGHT && Math.hypot(eye.x - x, eye.z - z) <= FLOOR.aside);
    for (const f of furniture) if (f.solid && !f.hidden && distanceTo(eye, f.box) < FLOOR.near - 1e-6 && f.box.x > 5 && f.box.z > 10.2 && f.box.x < 7.1) assert.ok(eye.y > f.height, f.id);
    if (eye.y === FLOOR.eye) low++;
    const yaw = toDoor({ x, z }), dx = leaf.x + leaf.w / 2 - x, dz = leaf.z + leaf.d / 2 - z;
    assert.ok((-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / Math.hypot(dx, dz) > .999);
  }
  assert.ok(places > 20 && low / places > .8, `${low} of ${places} on the floor`);
});

test('in the black: louder, but the heart, the slam and the bolt; the steps ahead and to the left, the feet behind', () => {
  assert.equal(louder('footstep', true), GLOOM.louder);
  assert.equal(louder('footstep', false), 1);
  for (const name of ['heartbeat', 'omenSlam', 'bolt'] as const) assert.equal(louder(name, true), 1);
  const ear = { x: 0, z: 0, yaw: 0 };
  const him = beside(ear, -.35), feet = beside(ear, .3, true);
  assert.ok(him.x < 0 && him.z < 0 && feet.x > 0 && feet.z > 0);
});

test('the sounds: the heart alone before the door gives, then door, body, slam, bolt; nothing after a release', async () => {
  const dark = createDark(), heard: { name: string; at: number }[] = [], from = Date.now();
  const gloom = createDarkSound(dark, (name) => heard.push({ name, at: Date.now() - from }));
  const ear = { x: 6, z: 9, yaw: 0 };
  const step = (tick: number, shape: Shape, at?: number) => { const s = snap(tick, shape); dark.update(s, 'alex', roundNow(), { held: !!shape.held, at, calm: false }); gloom.update(s, 'alex', ear); };
  step(0, { held: true }, roundNow() - 3000);
  step(1, { held: true, lockUp: true, closed: [] });
  assert.ok(gloom.cue({ name: 'doorOpen', volume: 1 }, roundNow()), 'its own cue waits');
  assert.equal(heard.length, 0);
  await new Promise((r) => setTimeout(r, 1200));
  assert.deepEqual(heard.map((h) => h.name), ['doorOpen', 'dropThud', 'clothesDrop']);
  assert.ok(heard[0].at >= GLOOM.open * 1000 - 5);
  step(24, { inside: 24 });
  assert.ok(gloom.cue({ name: 'doorClose', volume: 1 }, roundNow()) && gloom.cue({ name: 'bolt', volume: 1 }, roundNow()));
  await new Promise((r) => setTimeout(r, 600));
  assert.deepEqual(heard.slice(3).map((h) => h.name), ['omenSlam', 'doorClose', 'bolt']);
  // A round over while he pushes them in.
  heard.length = 0;
  const other = createDark(), quiet = createDarkSound(other, (name) => heard.push({ name, at: 0 }));
  const put = snap(1, { held: true, lockUp: true, closed: [] }), free = snap(2, { phase: 'lost' });
  other.update(put, 'alex', roundNow(), { held: true, calm: false }); quiet.update(put, 'alex', ear);
  other.update(free, 'alex', roundNow(), { held: false, calm: false }); quiet.update(free, 'alex', ear);
  await new Promise((r) => setTimeout(r, 1000));
  assert.deepEqual(heard, []);
});

/** The real server; each page's black over its own snapshots. */
function real(temperature: number) {
  const room = new Room('DARK');
  for (const c of ['alex', 'rada'] as const) { room.join(c, 'DARK'); room.pick(c, c); }
  assert.ok(room.start().ok);
  const inside = room as unknown as { sessions: Map<string, { character: string; pose: object; items?: string[]; hidden?: string }>; round: object; red: { thermostat: string };
    players(): { character: string }[]; sebi: { pose: object; state: string; stare: number; path: object[]; spared: Map<string, number>; startChase(p: object): void; grab(p: object): void } };
  Object.assign(inside.round, { act: temperature >= 16 ? 3 : 1, temperature, ...(temperature >= 16 ? { flipTick: 1 } : {}) });
  inside.red.thermostat = 'hung';
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  // M-130: act 1's scenes have the kitchen and the bathroom too; not in here.
  for (const id of ['bill', 'slipper', 'bath']) (room as unknown as { rhythm: { skip(id: string): void } }).rhythm.skip(id);
  const put = (c: string, at: Point) => { session(c).pose = { ...session(c).pose, x: at.x, z: at.z }; };
  put('alex', landmarks.patrol.kitchen); put('rada', landmarks.patrol.gaming);
  for (let i = 0; i < 3; i++) room.tick();
  const pages = (['alex', 'rada'] as const).map((me) => ({ me, dark: createDark(), last: undefined as Snapshot | undefined, black: 0, ends: 0, was: false }));
  const step = () => {
    room.tick();
    const state = room.snapshot(), now = T + state.tick * 1000 / HZ;
    for (const page of pages) {
      const grab = grabbed(page.last, state, page.me);
      page.dark.update(state, page.me, now, { held: grab.held, at: grab.caught ? now : undefined, calm: false });
      page.dark.look(now);
      const black = page.dark.black(now);
      if (black) page.black++;
      page.was = black;
      page.last = state;
    }
    return state;
  };
  const grab = (c: string) => {
    Object.assign(inside.sebi, { stare: 0, path: [], pose: { ...session(c).pose, yaw: 0 } });
    const who = inside.players().find((p) => p.character === c)!;
    inside.sebi.startChase(who); inside.sebi.grab(who);
  };
  const run = (seconds: number, until: (state: Snapshot) => boolean = () => false) => { for (let i = 0; i < seconds * HZ; i++) if (until(step())) return true; return false; };
  return { room, pages, session, grab, run, seat: (c: string) => room.snapshot().players.find((p) => p.character === c)! };
}

test('on the server: whoever is caught sees nothing until Baia 2, the other sees everything; then the other way round', () => {
  const t = real(16), [alex, rada] = t.pages;
  t.grab('alex');
  assert.ok(t.run(12, () => t.seat('alex').locked === 'in'));
  assert.ok(alex.was && alex.black > HZ && rada.black === 0);
  t.run(3);
  const first = alex.black;
  // He may lose them on the way (the test puts him there in the middle of his round of the doors): again.
  let caught = false;
  for (let i = 0; i < 6 && !caught; i++) { t.grab('rada'); caught = t.run(10, () => t.seat('rada').locked === 'in' && !t.seat('rada').held); }
  assert.ok(caught);
  t.run(1);
  assert.ok(rada.was);
  t.run(8);
  assert.ok(!alex.dark.on && !rada.dark.on);
  assert.equal(alex.black, first);
});

test('on the server: Bunica\'s rolling pin works in the black, and they see again', () => {
  const t = real(16), [alex] = t.pages;
  t.session('alex').items = ['facalet'];
  t.grab('alex');
  t.run(2.5);
  assert.ok(alex.was && t.seat('alex').held === 'ear');
  t.room.use('alex', { kind: 'item', yaw: 0, id: 'facalet', slot: 0 });
  t.run(DARK.gone + .2);
  assert.equal(t.seat('alex').held, undefined);
  assert.equal(alex.dark.on, false);
});

test('on the server: before 16 °C nothing goes black, and he takes them to the kitchen', () => {
  const t = real(10), [alex] = t.pages;
  t.grab('alex');
  let held = false;
  t.run(20, () => { held ||= t.seat('alex').held === 'ear'; return t.seat('alex').held === 'lecture'; });
  assert.ok(held && alex.black === 0 && !alex.dark.on && t.seat('alex').locked === undefined);
});

test('locked in before the black has closed: no jump', () => {
  const { dark, go } = play({ inside: 0 }, 1.2);
  let last = 0;
  go(2.5, (now) => { const { shut } = dark.look(now); assert.ok(shut >= last && shut - last < .1); last = shut; });
  assert.equal(last, 1);
});

test('a page that wakes up late does not go black again for what is over', () => {
  const dark = createDark();
  dark.update(snap(0, { held: true }), 'alex', T, { held: true, at: T, calm: false });
  dark.update(snap(200, { inside: 200 }), 'alex', T + 20_000, { held: false, calm: false, late: 10 });
  assert.equal(dark.black(T + 20_000), false);
});

test('while it is black the page takes HIT and nothing else', () => {
  const play = readFileSync('client/play.ts', 'utf8');
  assert.match(play, /if \(swing\(\)\) \{[^\n]*\n\s*if \(held \|\| blind\(\)\) return;/);
  assert.match(play, /if \(blind\(\) && !\(e\.code === 'KeyE' && swing\(\)\)\) return;/);
  assert.match(play, /swing = \(\) => heldBy === 'ear' && latest\.sebi\?\.state !== 'LockUp'/);
});
