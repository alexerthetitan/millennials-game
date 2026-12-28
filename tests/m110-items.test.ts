// M-110: eleven items, each with one job: the wrench on a radiator, the oil on the floor; what is in the hand
// goes before a door or a drawer unless they look straight at it.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Items } from '../server/items.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { cues } from '../shared/cues.ts';
import { ACTS, ITEMS } from '../shared/constants.ts';
import { doors, heaters, landmarks, onStairs, RED, roomAt, toRed, type Point, type RoomId } from '../shared/level/apartment.ts';
import { allTargets, FINDS, fusePoint, inHands, ITEM_KINDS, STRAIGHT, type ItemKind } from '../shared/level/items.ts';
import { blocked, distanceTo, RADIUS } from '../shared/level/motion.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { help, itemNames, loading } from '../shared/strings.ro.ts';
import { airOf, beamOf } from '../shared/torchlight.ts';
import { calm, facing } from './places.ts';

type Pose = Point & { yaw: number };
type Session = { character: string; pose: Pose; items?: ItemKind[]; ghost?: boolean };
type Him = { state: string; pose: Pose; path: Point[]; seen: string[]; stunned: number };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; open: string[]; items: Items; sebi: Him; heaters: number;
  stat: { on: boolean }; snatch(who: string): void; redUse(s: Session, kind: string, id: string): void; red: { thermostat: string } };

function start(act: 1 | 3 = 1) {
  const room = new Room('ONEJ', undefined, { ejects: true, freeTalk: true }); room.story = [];
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) { room.join(socket, 'ONEJ'); room.pick(socket, character); }
  assert.equal(room.start().ok, true);
  calm(room);
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  if (act === 3) { inside.round.temperature = ACTS.horror; for (let i = 0; i < ACTS.stareTicks + 3; i++) room.tick(); inside.red.thermostat = 'hung'; }
  const snap = () => room.snapshot(), him = inside.sebi;
  const put = (c: string, at: Point, look?: Point) => { session(c).pose = { ...at, yaw: look ? facing(at, look) : 0 }; };
  const sebi = (at: Point) => { Object.assign(him.pose, at); him.path = []; him.state = 'Routine'; him.seen = []; };
  const run = (ticks: number, each?: () => boolean | void) => { let n = 0; for (; n < ticks; n++) { room.tick(); if (each?.()) break; } return n; };
  let seq = 0;
  const hold = (on = true) => room.input('one', { x: 0, z: 0, yaw: session('alex').pose.yaw, seq: ++seq, hold: on } as never);
  return { hold, room, inside, him, session, snap, put, sebi, run };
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

test('eleven items (M-126: the saxophone), each with a name', () => {
  assert.deepEqual([...ITEM_KINDS, ...FINDS].length, 11);
  assert.deepEqual(Object.keys(itemNames).sort(), [...ITEM_KINDS, ...FINDS].sort());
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

test('the item in the hand goes before a door or a drawer, unless they look straight at it', () => {
  const t = start(), at = landmarks.patrol.hall, s = t.snap();
  for (const kind of ['door', 'open'] as const) for (const item of ['zara', 'haine', 'ulei', 'sclipici'] as const) {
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
  up.inside.snatch('alex');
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

test('the chain shuts a door hard: whoever stands in it steps aside, a player and Sebi', () => {
  const box = doors.find((d) => d.id === 'kitchen')!.box, c = middle(box), t = start();
  t.inside.closed = t.inside.closed.filter((id) => id !== 'kitchen');
  t.put('alex', near(c, .8, 'hall'), c);
  t.put('rada', c);
  t.sebi(c);
  t.session('alex').items = ['lant'];
  t.room.use('one', { kind: 'place', yaw: t.session('alex').pose.yaw, id: 'chain:kitchen', slot: 0 });
  assert.equal(t.inside.items.chain?.door, 'kitchen');
  assert.ok(t.snap().closed.includes('kitchen'));
  for (const p of [t.session('rada').pose, t.him.pose]) assert.ok(distanceTo(p, box) >= RADIUS - 1e-6);
});

test('chained in: letting go of USE starts over, and it works with the thermostat in their arms', () => {
  for (const carrying of [undefined, 'thermostat']) {
    const c = middle(doors.find((d) => d.id === 'kitchen')!.box), t = start();
    t.sebi(landmarks.patrol.living);
    t.inside.closed.push('kitchen');
    t.inside.items.chain = { door: 'kitchen', until: 1e9 };
    t.put('alex', near(c, .8, 'kitchen'), c);
    (t.session('alex') as { carrying?: string }).carrying = carrying;
    t.run(ITEMS.unchainTicks - 5, () => { t.hold(); });
    t.hold(false); t.run(2);
    t.run(ITEMS.unchainTicks - 5, () => { t.hold(); });
    assert.ok(t.inside.items.chain, 'still on');
    t.run(8, () => { t.hold(); });
    assert.equal(t.inside.items.chain, undefined);
  }
});

test('a dropped phone: they come back where the chain holds the door', () => {
  const room = new Room('DROP', undefined, { ejects: true, freeTalk: true }), joined = room.join('one', 'DROP'); room.story = [];
  assert.ok(joined.ok);
  room.pick('one', 'alex'); room.join('two', 'DROP'); room.pick('two', 'rada');
  room.start(); calm(room);
  const inside = room as unknown as Inside, alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  alex.pose = { ...landmarks.patrol.gaming, yaw: 0 };
  inside.closed.push('gaming');
  inside.items.chain = { door: 'gaming', until: 1e9 };
  room.disconnect('one');
  room.tick();
  assert.ok(room.join('three', 'DROP', joined.token).ok);
  assert.equal(roomAt(alex.pose), 'gaming');
});

test('the beam goes to the wall or the shut door ahead, whatever furniture stands there', () => {
  const at = { ...landmarks.patrol.living, yaw: 0 }, all = doors.map((d) => d.id as string);
  const north = beamOf(at, all);
  assert.ok(Math.abs(at.z - north.reach - .03) < .25, 'to the outer wall: ' + north.reach);
  assert.equal(north.leaves, false);
  const door = middle(doors.find((d) => d.id === 'kitchen')!.box), from = near(door, 1.2, 'kitchen'), look = { ...from, yaw: facing(from, door) };
  assert.ok(beamOf(look, all).reach < 1.3);
  assert.equal(beamOf(look, []).leaves, true);
  assert.ok(!onStairs(at));
});

test('no help text speaks of parts and builds', () => {
  assert.doesNotMatch(JSON.stringify([help, loading]), /construc|piese/i);
});

test('a second fuse waits until the first one is out', () => {
  const t = start(), f = fusePoint();
  t.put('alex', near(f, 1, 'hall'), f);
  t.session('alex').items = ['siguranta', 'siguranta'];
  const use = () => t.room.use('one', { kind: 'item', yaw: t.session('alex').pose.yaw, id: 'siguranta', slot: 0 });
  use();
  assert.equal(t.session('alex').items!.length, 1);
  use();
  assert.equal(t.session('alex').items!.length, 1, 'kept');
  // And its button is not there meanwhile.
  const box = fusePoint(), button = (fuse?: number) => [{ x: 0, z: .8 }, { x: 0, z: -.8 }, { x: .8, z: 0 }, { x: -.8, z: 0 }]
    .map((d) => pickedUse('siguranta', undefined, { x: box.x + d.x, z: box.z + d.z }, 0, { closed: [], items: { open: [], things: [], tv: { living: false }, fuse } } as never)).find(Boolean);
  assert.equal(button(), 'fuse');
  assert.equal(button(5), undefined);
});

test('a beam in the red room stays in it', () => {
  const at = { ...toRed(landmarks.patrol.sebi), yaw: 0 }, { reach, area, leaves } = beamOf(at, []);
  assert.ok(reach < 5 && !leaves && at.x > area[0] && at.x < area[2]);
});

test('the light of a beam that goes along the hall is not cut where its two pieces meet', () => {
  const all = doors.map((door) => door.id), along = beamOf({ x: 6.2, z: 4.2, yaw: Math.PI }, all);
  assert.ok(along.reach > 3 && along.area[3] >= 4.2 + along.reach - .1, `${along.reach} ${along.area}`);
  assert.ok(!along.leaves);
});

test('the beam in the air does not come out behind the wall beside the hand', () => {
  const all = doors.map((door) => door.id), body = { x: 5.8, z: 6.2 }, wide = .33;
  // The hand is in front of the hall's middle wall, the body looks past its end.
  const near = airOf(body, { x: 6.1, z: 6.6, yaw: -Math.PI / 2 }, all, 2.6, wide);
  assert.ok(near.reach < .6, String(near.reach));
  // Along the hall: as wide as the hall lets it, all of it on this side of the walls.
  const at = { x: 8.1, z: 9, yaw: 0 }, { reach, left, right } = airOf(at, at, all, 2.6, wide);
  assert.ok(reach > 2.5 && right < wide && left <= wide && at.x + right * reach < 8.6, JSON.stringify({ reach, left, right }));
  // In the middle of a room nothing holds it.
  assert.deepEqual(airOf({ x: 9.5, z: 2.5 }, { x: 9.5, z: 2.5, yaw: 0 }, all, .5, wide), { reach: .5, left: wide, right: wide });
});

test('M-117: the lens is lit from the front and nothing from behind; with full hands it looks out of the breast pocket, and goes along when they bend', async () => {
  const { createHandlamps } = await import('../shared/players/handlamp.ts'), THREE = await import('three');
  const root = new THREE.Group(), hand = new THREE.Group(), chest = new THREE.Group();
  hand.name = 'RightHand';
  hand.position.set(.2, .9, 0);
  chest.name = 'UpperChest';
  chest.position.set(0, .9, 0);
  root.add(hand, chest);
  // A box for a body, its front 12 cm ahead; the rest pose looks to +z, the game's people to -z.
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(.4, .6, .24, 24, 24, 1).translate(0, 1.2, 0)), model = new THREE.Group();
  model.rotation.y = Math.PI;
  model.add(cloth);
  root.add(model);
  root.updateMatrixWorld(true);
  const rig = { root, height: 1.7, meshes: [cloth], standing: (work: () => unknown) => work(), stands: { chest: chest.matrixWorld.clone().invert().multiply(model.matrixWorld) } };
  const lamps = createHandlamps(['rada']);
  const follow = () => { lamps.follow('rada', rig as never, { turn: 0, air: () => ({ reach: 2, left: .3, right: .3 }), level: 1, busy: true }); root.updateMatrixWorld(true); };
  follow();
  const upright = lamps.parts[0].position.z;
  chest.rotation.x = -.6;
  follow();
  assert.ok(lamps.parts[0].position.z < upright - .1, 'bent, it is further ahead');
  chest.rotation.x = 0;
  follow();
  const out = -.12 - lamps.parts[0].children[1].getWorldPosition(new THREE.Vector3()).z;
  assert.ok(out > .005 && out < .04, `the lens is at the cloth: ${out}`);
  const lens = lamps.parts[0].children[1], at = lens.getWorldPosition(new THREE.Vector3());
  const seen = (x: number, z: number) => { const from = at.clone().add(new THREE.Vector3(x, .1, z)); return new THREE.Raycaster(from, at.clone().sub(from).normalize()).intersectObject(lens).length > 0; };
  assert.equal(seen(0, -1), true, 'from the front');
  for (const [x, z] of [[0, 1], [.7, .8], [-.7, .8], [1, .1], [-1, .1]]) assert.equal(seen(x, z), false, `from behind, ${x} ${z}`);
});
