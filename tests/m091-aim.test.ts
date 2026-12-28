// M-091: USE takes what the player looks at.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHolds } from '../client/hold.ts';
import { Room } from '../server/room.ts';
import { doors, rooms, type Point } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { bestFirst, blocked, doorsInReach, nearby, targetsInView, tilted, type Scene, type Target } from '../shared/level/motion.ts';

const DEG = Math.PI / 180, SHUT = doors.map((d) => d.id as string);
const face = (a: Point, b: Point) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const middle = (d: typeof doors[number]) => ({ x: d.box.x + d.box.w / 2, z: d.box.z + d.box.d / 2 });
function* around(at: Point) {
  for (let x = at.x - 1.5; x <= at.x + 1.5; x += .1) for (let z = at.z - 1.5; z <= at.z + 1.5; z += .1) if (!blocked({ x, z }, SHUT)) yield { x, z };
}
/** How often USE takes `want`, `off` degrees beside it, over every place it can be reached from. */
function share(kind: string, off: number, scene: Scene = {}) {
  let n = 0, ok = 0;
  const count = (p: Point, at: Point, id: string) => {
    for (const side of off ? [-1, 1] : [1]) { const t = allTargets(p, face(p, at) + side * off * DEG, scene)[0]; n++; if (t?.kind === kind && t.id === id) ok++; }
  };
  if (kind === 'light') for (const r of rooms) for (const p of around(r.switch)) { if (nearby(p).light === r.id) count(p, r.switch, r.id); }
  if (kind === 'door') for (const d of doors) for (const p of around(middle(d))) { if (doorsInReach(p).some((q) => q.id === d.id)) count(p, middle(d), d.id); }
  assert.ok(n > 500, `${n} places`);
  return ok / n;
}

test('a switch is easy to hit beside its door, and a door looked at stays a door', () => {
  assert.ok(share('light', 0) > .99);
  assert.ok(share('light', 20) > .9, 'was .79');
  assert.ok(share('door', 0) > .98);
  assert.ok(share('door', 5) > .95);
});

test('with Sebi after them, or an item in the hand, the switch does not get in the way of the door', () => {
  assert.ok(share('door', 10, { chased: true }) > .95);
  assert.ok(share('door', 10, { selected: 'zara' }) > .95);
});

test('small things go before a door within 25 degrees, not beyond, and not when they only say that they work', () => {
  const door = (): Target => ({ kind: 'door', id: 'd', distance: .8, score: .2, off: 15 * DEG, aside: 15 * DEG });
  const small = (kind: Target['kind'], off: number, more = {}): Target => ({ kind, id: 's', distance: 1, score: 1, off: off * DEG, aside: off * DEG, ...more });
  const first = (t: Target) => bestFirst([door(), t], {})[0].id;
  for (const kind of ['light', 'pick', 'thermostat'] as const) {
    assert.equal(first(small(kind, 24)), 's', kind);
    assert.equal(first(small(kind, 26)), 'd', kind);
  }
  assert.equal(first(small('thermostat', 10, { idle: true })), 'd');
  assert.equal(first(small('radiator', 10)), 'd', 'not a small thing');
  for (const kind of ['light', 'thermostat'] as const) assert.equal(bestFirst([door(), small(kind, 20)], { selected: 'zara' })[0].id, 'd', 'or USE throws the item');
  // The door looked at straight.
  assert.equal(bestFirst([{ ...door(), off: 2 * DEG }, small('light', 20)], {})[0].id, 'd');
});

test('looking up or down counts, the resting tilt does not', () => {
  const at = { distance: .8, off: 0, score: .2 };
  assert.equal(tilted(at, -.13, [0, .1]).score, .2, 'at rest: as before');
  assert.equal(tilted(at, undefined, [2, 2.1]).score, .2);
  const down = -.9;
  assert.ok(tilted(at, down, [0, .3]).score < tilted(at, down, [1.2, 1.3]).score);
  assert.ok(tilted(at, .5, [2, 2.1]).score < tilted(at, .5, [0, .3]).score);
  // It never takes anything out of the list the server checks.
  const p = { x: rooms[3].switch.x - .8, z: rooms[3].switch.z }, yaw = face(p, rooms[3].switch);
  const ids = (pitch?: number) => targetsInView(p, yaw, { pitch }).map((t) => t.kind + t.id).sort();
  assert.deepEqual(ids(-1.2), ids());
  assert.deepEqual(ids(1.1), ids());
});

test('from the flip a switch is no target', () => {
  for (const r of rooms) for (const p of around(r.switch)) {
    if (nearby(p).light !== r.id) continue;
    const kinds = (act: number) => targetsInView(p, face(p, r.switch), { act }).map((t) => t.kind);
    assert.ok(kinds(2).includes('light'));
    assert.ok(!kinds(3).includes('light'));
  }
});

test('the server holds what the phone shows as held', () => {
  const targets = [{ kind: 'radiator', id: 'sebi', distance: 1, score: .1 }, { kind: 'thermostat', id: 'sebi', distance: 1, score: .2 }];
  const room = { heldNow: [], stat: { tape: 9 }, forces: () => false, shutOn: () => false };
  const held = (input: object, valve?: object) => (Room.prototype as unknown as { holdTarget(p: object, t: object[]): Target }).holdTarget.call(room, { input, valve }, targets)?.kind;
  assert.equal(held({ on: 'thermostat:sebi' }), 'thermostat');
  assert.equal(held({ on: 'thermostat:sebi' }, { on: 'radiator:sebi' }), 'thermostat');
  assert.equal(held({ on: 'door:bath' }), 'radiator', 'not one of its own: its own best');
  assert.equal(held({}), 'radiator');
});

test('a finger lifted from a control is told from one the browser took away', () => {
  const win = new EventTarget(), before = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = win;
  try {
    const seen: boolean[] = [], el = { setPointerCapture() {}, contains: () => false } as unknown as HTMLElement;
    createHolds(new AbortController().signal).hold(el, { down() {}, up: (cancelled) => { seen.push(cancelled); } });
    const send = (type: string) => (el as unknown as Record<string, (e: object) => void>)['on' + type]({ type, pointerId: 1, pointerType: 'touch' });
    const touches = (type: string) => { const e = new Event(type); Object.assign(e, { touches: [] }); win.dispatchEvent(e); };
    send('pointerdown'); send('pointerup'); send('lostpointercapture');
    send('pointerdown'); send('pointercancel');
    send('pointerdown'); touches('touchend'); send('pointerup');
    send('pointerdown'); touches('touchcancel');
    assert.deepEqual(seen, [false, true, false, true]);
  } finally { (globalThis as Record<string, unknown>).window = before; }
});
