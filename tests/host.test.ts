import { menuKey } from '../host/menu.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { feeds, roomOccupants, timer } from '../host/cameras.ts';
import { Room } from '../server/room.ts';
import { HZ } from '../shared/constants.ts';
import { furniture, roomAt, rooms, walls, type Point } from '../shared/level/apartment.ts';
import { door, walkTo } from './places.ts';
import type { Snapshot } from '../shared/protocol.ts';

const code = 'ABCD';

test('the eight fixed feeds cover the apartment and leave the center grid slot free', () => {
  assert.deepEqual(feeds.map(({ id }) => id).sort(), rooms.map(({ id }) => id).sort());
  assert.deepEqual(feeds.map(({ slot }) => slot).sort((a, b) => a - b), [0, 1, 2, 3, 5, 6, 7, 8]);

  for (const feed of feeds) {
    const room = rooms.find(({ id }) => id === feed.id);
    assert.ok(room);
    const liesInRoom = ({ x, z }: Point) => room.areas.some((area) => (
      x >= area.x && x <= area.x + area.w && z >= area.z && z <= area.z + area.d
    ));
    assert.ok(liesInRoom(feed), `${feed.id} camera is outside its room`);
    assert.ok(liesInRoom({ x: feed.tx, z: feed.tz }), `${feed.id} camera aims outside its room`);
    assert.ok(Math.hypot(feed.tx - feed.x, feed.tz - feed.z) > 0.1, `${feed.id} has no usable look direction`);
    assert.ok(room.areas.some((area) => {
      const x = Math.min(Math.abs(feed.x - area.x), Math.abs(feed.x - area.x - area.w));
      const z = Math.min(Math.abs(feed.z - area.z), Math.abs(feed.z - area.z - area.d));
      return Math.hypot(x, z) <= 0.5;
    }), `${feed.id} camera is over half a metre from a corner`);
    // Never inside a wall solid (M-019: the SE pilaster once swallowed the living camera).
    assert.ok(!walls.some((w) => feed.x > w.x && feed.x < w.x + w.w && feed.z > w.z && feed.z < w.z + w.d),
      `${feed.id} camera sits inside a wall`);
    // No tall furniture right under a ceiling camera (M-019: the kitchen camera sat on the fridge).
    const under = furniture.filter(({ box: b, height }) => height > 1.5
      && roomAt({ x: b.x + b.w / 2, z: b.z + b.d / 2 }) === feed.id
      && feed.x > b.x - .5 && feed.x < b.x + b.w + .5 && feed.z > b.z - .5 && feed.z < b.z + b.d + .5);
    assert.deepEqual(under.map(({ id }) => id), [], `${feed.id} camera is blocked by tall furniture`);
  }
});

test('each feed lists its own occupants using only character IDs; a dropped phone stays only during a round', () => {
  for (const feed of feeds) {
    const character = {
      character: 'alex' as const,
      connected: true,
      x: feed.tx,
      z: feed.tz,
      yaw: 0,
      inventory: ['phone-only item'],
      token: 'phone-only resume token',
    };
    const offline = { ...character, character: 'rada' as const, connected: false };
    const state: Snapshot = { phase: 'playing', cleared: false, temperature: 0, heating: false, act: 1, holdTicks: 0, tick: 0, players: [character, { ...offline, x: feed.tx, z: feed.tz }], dark: [], closed: [], windows: [], clothes: [], water: [] };
    for (const camera of feeds) {
      assert.deepEqual(roomOccupants(state, camera.id), camera.id === feed.id ? ['alex', 'rada'] : [], `${feed.id} shown on ${camera.id}`);
      assert.deepEqual(roomOccupants({ ...state, phase: 'won' }, camera.id), camera.id === feed.id ? ['alex'] : []);
    }
  }
});

test('a moving player switches feeds at the doorway and returns after reconnecting', () => {
  const room = new Room(code);
  const joined = room.join('one', code);
  assert.equal(joined.ok, true);
  assert.equal(room.pick('one', 'alex').ok, true);
  assert.equal(room.join('two', code).ok, true);
  assert.equal(room.pick('two', 'rada').ok, true);
  assert.equal(room.start().ok, true);
  assert.deepEqual(roomOccupants(room.snapshot(), 'living').sort(), ['alex', 'rada']);
  assert.deepEqual(roomOccupants(room.snapshot(), 'hall'), []);

  const advance = (x: number, z: number, ticks: number) => {
    for (let tick = 0; tick < ticks; tick++) {
      room.input('one', { x, z, yaw: 0 });
      room.tick();
    }
  };
  // Walk to just inside the living-room door, then step south through it into the hall.
  const living = door('living');
  const inDoorway = { x: living.x + living.w / 2, z: living.z - .25 };
  const alex = () => room.snapshot().players.find((p) => p.character === 'alex')!;
  assert.ok(walkTo(inDoorway, alex, (x, z) => room.input('one', { x, z, yaw: 0 }), () => room.tick()));
  advance(0, 1, 1);
  assert.equal(roomAt(alex()), 'living');
  assert.deepEqual(roomOccupants(room.snapshot(), 'living').sort(), ['alex', 'rada']);
  advance(0, 1, 5);
  assert.equal(roomAt(alex()), 'hall');
  assert.deepEqual(roomOccupants(room.snapshot(), 'living'), ['rada']);
  assert.deepEqual(roomOccupants(room.snapshot(), 'hall'), ['alex']);

  room.disconnect('one');
  assert.deepEqual(roomOccupants(room.snapshot(), 'hall'), ['alex'], 'a dropped phone stays on the map mid-round (M-021)');
  assert.equal(room.join('returning-one', code, joined.token).ok, true);
  const resumed = room.snapshot();
  assert.deepEqual(roomOccupants(resumed, 'hall'), ['alex']);
  assert.equal(JSON.stringify(resumed).includes(joined.token), false);
});

test('the timer starts at fifteen minutes, counts in server seconds and clamps at zero', () => {
  assert.equal(timer(0), '15:00');
  assert.equal(timer(HZ - 1), '15:00');
  assert.equal(timer(HZ), '14:59');
  assert.equal(timer(60 * HZ), '14:00');
  assert.equal(timer((15 * 60 - 1) * HZ), '00:01');
  assert.equal(timer(15 * 60 * HZ), '00:00');
  assert.equal(timer(16 * 60 * HZ), '00:00');

  const room = new Room(code);
  assert.equal(room.join('one', code).ok, true);
  assert.equal(room.pick('one', 'alex').ok, true);
  assert.equal(room.join('two', code).ok, true);
  assert.equal(room.pick('two', 'rada').ok, true);
  for (let tick = 0; tick < 3 * HZ; tick++) room.tick();
  assert.equal(room.start().ok, true);
  assert.equal(room.snapshot().tick, 0);
  for (let tick = 0; tick < HZ; tick++) room.tick();
  assert.equal(timer(room.snapshot().tick), '14:59');
});

test('keyboard menus wrap, activate and return without acting on unrelated keys', () => {
  assert.equal(menuKey('ArrowLeft',0,3),2);
  assert.equal(menuKey('ArrowRight',2,3),0);
  assert.equal(menuKey('Enter',1,3),'activate');
  assert.equal(menuKey('Escape',0,0),'back');
  assert.equal(menuKey('Enter',0,0),undefined);
  assert.equal(menuKey('x',1,3),undefined);
});
