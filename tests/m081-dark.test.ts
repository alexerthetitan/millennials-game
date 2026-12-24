// M-081: caught from 16 °C on, the player's own screen goes black until they wake up in Baia 2. It comes and it ends in every case.
import assert from 'node:assert/strict';
import test from 'node:test';
import { closing, createDark, DARK, FLOOR, floorEye, toDoor, waking } from '../client/dark.ts';
import { beside, createDarkSound, GLOOM, louder } from '../client/darksound.ts';
import { EYE_HEIGHT, HZ, LOCKUP } from '../shared/constants.ts';
import { doors, furniture, rooms } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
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
  // The rolling pin while he pushes them in.
  heard.length = 0;
  const other = createDark(), quiet = createDarkSound(other, (name) => heard.push({ name, at: 0 }));
  const put = snap(1, { held: true, lockUp: true, closed: [] }), free = snap(2, {});
  other.update(put, 'alex', roundNow(), { held: true, calm: false }); quiet.update(put, 'alex', ear);
  other.update(free, 'alex', roundNow(), { held: false, calm: false }); quiet.update(free, 'alex', ear);
  await new Promise((r) => setTimeout(r, 1000));
  assert.deepEqual(heard, []);
});
