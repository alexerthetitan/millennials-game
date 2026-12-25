// M-110: twelve items, each with one job: the wrench on a radiator, the oil on the floor, the head torch; what is in the hand
// goes before a door or a drawer unless they look straight at it.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Items } from '../server/items.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { cues } from '../shared/cues.ts';
import { ACTS, ITEMS } from '../shared/constants.ts';
import { doors, heaters, landmarks, RED, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { allTargets, FINDS, FLOOR_ITEMS, inHands, ITEM_KINDS, STRAIGHT, type ItemKind } from '../shared/level/items.ts';
import { blocked } from '../shared/level/motion.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { itemNames } from '../shared/strings.ro.ts';
import { calm, facing } from './places.ts';

type Pose = Point & { yaw: number };
type Session = { character: string; pose: Pose; items?: ItemKind[]; ghost?: boolean };
type Him = { state: string; pose: Pose; path: Point[]; seen: string[]; stunned: number };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; open: string[]; items: Items; sebi: Him; heaters: number;
  stat: { on: boolean }; snatch(s: Session): void; redUse(s: Session, kind: string, id: string): void; red: { thermostat: string } };

function start(act: 1 | 3 = 1) {
  const room = new Room('ONEJ', undefined, { ejects: true, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) { room.join(socket, 'ONEJ'); room.pick(socket, character); }
  assert.equal(room.start().ok, true);
  calm(room);
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  if (act === 3) { inside.round.temperature = ACTS.horror; for (let i = 0; i < ACTS.stareTicks + 3; i++) room.tick(); inside.red.thermostat = 'hung'; }
  const snap = () => room.snapshot(), him = inside.sebi;
  const put = (c: string, at: Point, look?: Point) => { session(c).pose = { ...at, yaw: look ? facing(at, look) : 0 }; };
  const sebi = (at: Point) => { Object.assign(him.pose, at); him.path = []; him.state = 'Routine'; him.seen = []; };
  const run = (ticks: number, each?: () => boolean | void) => { let n = 0; for (; n < ticks; n++) { room.tick(); if (each?.()) break; } return n; };
  return { room, inside, him, session, snap, put, sebi, run };
}
const near = (at: Point, d: number, room: RoomId) => {
  for (let a = 0; a < 36; a++) { const p = { x: at.x + Math.cos(a / 18 * Math.PI) * d, z: at.z + Math.sin(a / 18 * Math.PI) * d }; if (!blocked(p, doors.map((x) => x.id)) && roomAt(p) === room) return p; }
  throw new Error('no floor there');
};
const middle = (b: { x: number; z: number; w: number; d: number }) => ({ x: b.x + b.w / 2, z: b.z + b.d / 2 });

/** Alex in front of this room's radiator, the wrench in the bag: what the phone offers, and USE. */
function wrench(t: ReturnType<typeof start>, room: RoomId) {
  const { box, normal } = heaters.find((h) => h.room === room)!, c = middle(box);
  const deep = Math.abs(normal.x) > .5 ? box.w / 2 : box.d / 2;
  const along = Math.abs(normal.x) > .5 ? { x: 0, z: box.d / 2 } : { x: box.w / 2, z: 0 };
  const at = [.4, .5, .6, .75, .9].flatMap((d) => [0, .5, -.5, .9, -.9].map((k) => ({ x: c.x + normal.x * (deep + d) + along.x * k, z: c.z + normal.z * (deep + d) + along.z * k }))).find((p) => !blocked(p, t.snap().closed) && roomAt(p) === room);
  assert.ok(at, 'floor before the radiator in ' + room);
  t.put('alex', at, c);
  t.session('alex').items = ['cheie'];
  const { pose } = t.session('alex'), s = t.snap();
  const target = allTargets(pose, pose.yaw, { items: s.items, selected: 'cheie', closed: s.closed, act: s.act })[0];
  assert.equal(target?.id, 'wrench:' + room);
  assert.equal(pickedUse('cheie', target, pose, pose.yaw, s), 'place');
  t.room.use('one', { kind: 'place', yaw: pose.yaw, id: target.id, slot: 0, item: 'cheie' });
}

test('twelve items and Bunica\'s remote, each with a name', () => {
  assert.deepEqual([...ITEM_KINDS, ...FINDS].length + FLOOR_ITEMS.length, 12);
  assert.deepEqual(Object.keys(itemNames).sort(), [...ITEM_KINDS, ...FLOOR_ITEMS, ...FINDS].sort());
});

test('the wrench: one tap on any radiator, open or shut; it is open, twice as hot as long as it is open, and seen and heard', () => {
  for (const { room } of heaters) for (const open of [false, true]) {
    const t = start();
    t.sebi(landmarks.patrol[room === 'kitchen' ? 'living' : 'kitchen']);
    t.inside.closed = [];
    t.inside.open = open ? [room] : [];
    const before = t.snap();
    wrench(t, room as RoomId);
    assert.deepEqual(t.session('alex').items, [], room + ': used up');
    assert.deepEqual(t.inside.open, [room]);
    t.inside.stat.on = true;
    assert.equal(t.inside.heaters, ITEMS.wrench);
    assert.equal(t.snap().items!.hot?.room, room);
    assert.ok(cues(before, { ...t.snap(), tick: before.tick + 1 }, 'alex').some((c) => c.name === 'steamBurst'));
    t.inside.open = [];
    assert.equal(t.inside.heaters, 0, 'shut by Sebi it gives nothing');
    t.inside.open = [room];
    assert.equal(t.inside.heaters, ITEMS.wrench, 'opened again it is as hot');
  }
});

test('the wrench: one a round, and nowhere but on a radiator', () => {
  const t = start();
  t.sebi(landmarks.patrol.kitchen);
  t.put('alex', landmarks.patrol.hall);
  t.session('alex').items = ['cheie'];
  t.room.use('one', { kind: 'item', yaw: 0, id: 'cheie', slot: 0 });
  assert.equal(t.session('alex').items!.length, 1);
  wrench(t, 'living');
  t.session('alex').items = ['cheie'];
  const { pose } = t.session('alex');
  assert.ok(!allTargets(pose, pose.yaw, { items: t.snap().items, selected: 'cheie' }).some((o) => o.kind === 'place'));
  t.room.use('one', { kind: 'place', yaw: pose.yaw, id: 'wrench:living', slot: 0, item: 'cheie' });
  assert.equal(t.session('alex').items!.length, 1);
});

test('the oil: poured ahead, he slips on it and is down for 5 s, once; no act and no socks needed', () => {
  for (const act of [1, 3] as const) {
    const t = start(act), at = landmarks.patrol.kitchen;
    t.sebi(landmarks.patrol.bath2);
    t.put('rada', landmarks.patrol.bath2);
    t.put('alex', near(at, 1.2, 'kitchen'), at);
    t.session('alex').items = ['ulei'];
    const { pose } = t.session('alex');
    assert.equal(pickedUse('ulei', undefined, pose, pose.yaw, t.snap()), 'pour');
    t.sebi(landmarks.patrol.living);
    t.room.use('one', { kind: 'item', yaw: pose.yaw, id: 'ulei', slot: 0 });
    assert.deepEqual(t.session('alex').items, []);
    const pool = t.snap().items!.things.find((x) => x.kind === 'ulei' && x.thrown)!;
    assert.ok(pool);
    t.put('alex', landmarks.patrol.bath2);
    t.sebi(pool);
    const before = t.snap();
    t.run(1);
    const after = t.snap();
    assert.equal(after.items!.dazed?.by, 'oil', 'act ' + act);
    assert.ok(!after.items!.things.some((x) => x.id === pool.id), 'gone');
    const heard = cues(before, after, 'alex').map((c) => c.name);
    assert.ok(heard.includes('slipThud') && heard.includes(act === 3 ? 'sebiAuHorror' : 'sebiAu'), heard.join());
    const was = { x: t.him.pose.x, z: t.him.pose.z };
    t.run(ITEMS.slipTicks - 3);
    assert.ok(Math.hypot(t.him.pose.x - was.x, t.him.pose.z - was.z) <= 1, 'down: he slides, no more');
    assert.ok(t.him.stunned > 0);
    t.run(5);
    assert.equal(t.him.stunned, 0, 'and up again');
  }
});

test('the head torch: off in the bag, on and off with USE, off when it leaves the bag', () => {
  const t = start();
  t.put('alex', landmarks.patrol.gaming);
  t.session('alex').items = ['lanterna'];
  const lit = () => t.snap().players.find((p) => p.character === 'alex')!.torch;
  const use = () => t.room.use('one', { kind: 'item', yaw: 0, id: 'lanterna', slot: 0 });
  assert.equal(lit(), undefined);
  use();
  assert.equal(lit(), true);
  assert.deepEqual(t.session('alex').items, ['lanterna'], 'not used up');
  use();
  assert.equal(lit(), undefined);
  use();
  t.room.use('one', { kind: 'discard', yaw: 0, id: 'lanterna', slot: 0 });
  assert.equal(lit(), undefined);
  t.session('alex').items = ['lanterna'];
  assert.equal(lit(), undefined, 'picked up again it is off');
});

test('the item in the hand goes before a door or a drawer, unless they look straight at it', () => {
  const t = start(), at = landmarks.patrol.hall, s = t.snap();
  for (const kind of ['door', 'open'] as const) for (const item of ['zara', 'haine', 'ulei', 'sclipici', 'lanterna'] as const) {
    assert.ok(pickedUse(item, { kind, off: STRAIGHT + .02 }, at, 0, s), `${item} beside a ${kind}`);
    assert.equal(pickedUse(item, { kind, off: STRAIGHT - .02 }, at, 0, s), undefined, `${item}, straight at a ${kind}`);
  }
  assert.equal(pickedUse('zara', { kind: 'pick', off: .4 }, at, 0, s), undefined, 'a thing to pick up still goes first');
});

test('the chain does not outlast the flip on Andrei\'s door, the climb, or the way into the red room', () => {
  const chain = (t: ReturnType<typeof start>, door: string) => { t.inside.closed.push(door); t.inside.items.chain = { door, until: 1e9 }; };
  const flip = start();
  flip.put('alex', landmarks.clothes);
  chain(flip, RED.door);
  flip.inside.round.temperature = ACTS.horror;
  flip.run(2);
  assert.equal(flip.inside.items.chain, undefined);
  const up = start(3);
  chain(up, 'bath');
  up.inside.snatch(up.session('alex'));
  assert.equal(up.inside.items.chain, undefined);
  const red = start(3);
  chain(red, 'bath');
  red.inside.redUse(red.session('alex'), 'red', 'andrei');
  assert.equal(red.inside.items.chain, undefined);
});

test('what he has in his hands: the magazine while he stands over it, the mug while he sits', () => {
  const him = (more: object) => ({ x: 9, z: 3, yaw: 0, state: 'Routine', lectures: 0, ...more }) as never;
  assert.equal(inHands(him({ state: 'Distracted', lure: { kind: 'zara' } }), 0), 'zara');
  assert.equal(inHands(him({ state: 'Distracted', lure: { kind: 'zara' } }), 1.2), undefined, 'still on his way');
  assert.equal(inHands(him({ state: 'Tea' }), 0), 'ceai');
  assert.equal(inHands(him({}), 0), undefined);
});
