// M-075: the balcony's door shuts: bodies, sight, Sebi's way to his radiator, and nobody locked in behind its open leaf.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { Director, type Stage } from '../server/horror.ts';
import { radiatorStand, route, sees } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { Shades } from '../server/shades.ts';
import { cues } from '../shared/cues.ts';
import { doorLight } from '../shared/characters/light.ts';
import { HORROR, HZ } from '../shared/constants.ts';
import { BALCONY, balconyDoorway, DOOR_ROOMS, doors, landmarks, roomAt, toRed, type Point } from '../shared/level/apartment.ts';
import { allTargets, canBoard, canChain } from '../shared/level/items.ts';
import { useLayout } from '../shared/level/layout.ts';
import { hangBalcony } from '../shared/level/model.ts';
import { blocked, distanceTo, move, RADIUS } from '../shared/level/motion.ts';
import { clearLine } from '../shared/level/plush.ts';
import { shadeAim, shadeSpot } from '../shared/level/shades.ts';
import { hinges, inSweep, openLeaves } from '../shared/level/swing.ts';
import { calm, facing } from './places.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));

const b = balconyDoorway, MIDDLE = { x: b.x + b.w / 2, z: b.z + b.d / 2 };
/** On the balcony, and in the room, a step from the door. */
const OUT = { x: .5, z: MIDDLE.z }, IN = { x: 1.75, z: MIDDLE.z };
type Pose = Point & { yaw: number };
interface Inside { sessions: Map<string, { character?: string; pose: Pose }>; closed: string[]; open: string[];
  sebi: { state: string; pose: Pose; path: Point[]; travel(state: string, to: Point): void } }

function start() {
  const room = new Room('BALC', undefined, { ejects: true, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) { room.join(socket, 'BALC'); room.pick(socket, character); }
  assert.equal(room.start().ok, true);
  calm(room);
  const inside = room as unknown as Inside, me = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  const put = (at: Point, look: Point) => { me.pose = { x: at.x, z: at.z, yaw: facing(at, look) }; };
  const use = () => room.use('one', { kind: 'door', id: BALCONY, yaw: me.pose.yaw });
  return { room, inside, me, put, use, shut: () => room.snapshot().closed.includes(BALCONY) };
}

test('it starts open; USE shuts and opens it from both sides, and both are heard', () => {
  const t = start();
  assert.equal(t.shut(), false);
  for (const from of [IN, OUT]) {
    t.put(from, MIDDLE);
    assert.equal(allTargets(from, t.me.pose.yaw, {})[0]?.id, BALCONY);
    const before = t.room.snapshot();
    t.use();
    assert.equal(t.shut(), true);
    const after = t.room.snapshot();
    assert.ok(cues(before, after, 'alex').some((c) => c.name === 'doorClose'));
    t.use();
    assert.equal(t.shut(), false);
    assert.ok(cues(after, t.room.snapshot(), 'alex').some((c) => c.name === 'doorOpen'));
  }
  // Nobody shuts it on a body in its opening.
  t.put(MIDDLE, OUT);
  t.use();
  assert.equal(t.shut(), false);
  // From the hall it is no target.
  assert.ok(!allTargets({ x: 5.2, z: 4.3 }, Math.PI / 2, {}).some((o) => o.id === BALCONY));
});

test('shut it holds bodies and his sight, like the glass door of the living room; open it holds neither', () => {
  let open: Point = IN, shut: Point = IN;
  for (let i = 0; i < 20; i++) { open = move(open, -.07, 0, []); shut = move(shut, -.07, 0, [BALCONY]); }
  assert.ok(open.x < b.x - RADIUS);
  assert.ok(shut.x >= b.x + b.w + RADIUS - 1e-6);
  const him = { ...IN, yaw: facing(IN, OUT) };
  assert.equal(sees(him, OUT, [], []), true);
  assert.equal(sees(him, OUT, [BALCONY], []), false);
  assert.equal(clearLine(IN, OUT, [BALCONY]), true, 'a player sees through the glass');
});

test('no boards and no chain on it, in any act', () => {
  assert.deepEqual(DOOR_ROOMS.get(BALCONY), ['sebi', 'sebi']);
  for (const act of [1, 2, 3]) { assert.equal(canBoard(BALCONY, act), false); assert.equal(canChain(BALCONY, { act, closed: [BALCONY] } as never), false); }
  for (const at of [IN, OUT]) for (const selected of ['scandura', 'lant'] as const) {
    const yaw = facing(at, MIDDLE), items = start().room.snapshot().items;
    assert.ok(!allTargets(at, yaw, { items, selected, closed: [BALCONY] }).some((o) => o.kind === 'place' && o.id.endsWith(BALCONY)));
  }
});

test('Sebi opens it on his way to his radiator, and nobody else is needed', () => {
  const t = start(), stand = radiatorStand('sebi'), him = t.inside.sebi;
  assert.ok(stand.x < b.x, 'he stands on the balcony');
  Object.assign(him.pose, landmarks.patrol.sebi);
  t.inside.closed.push(BALCONY);
  him.travel('Routine', stand);
  let opened = false, n = 0;
  while (distanceTo(him.pose, { ...stand, w: 0, d: 0 }) > .1 && n++ < 20 * HZ) {
    t.room.tick();
    opened ||= !t.shut();
    if (t.shut()) assert.ok(distanceTo(him.pose, b) > .01, 'never through the shut leaf');
  }
  assert.ok(opened, 'open');
  assert.ok(n < 20 * HZ, 'and there');
});

test('behind the open leaf there is a way out, and whoever it opens onto ends on free floor', () => {
  const leaf = openLeaves.get(BALCONY)!;
  assert.ok(blocked({ x: leaf.x + .3, z: leaf.z + .02 }, []), 'the open leaf is solid');
  const pocket = { x: 1.6, z: 1.15 };
  assert.equal(blocked(pocket, []), false);
  assert.ok(route(landmarks.patrol.sebi, pocket).length, 'in');
  assert.ok(route(pocket, landmarks.patrol.hall).length, 'and out');
  assert.ok(route(landmarks.patrol.hall, OUT).length, 'and the balcony');
  for (const [from, to] of [[true, false], [false, true]]) for (let x = 1.19; x < 2.05; x += .07) for (let z = .7; z < 2.6; z += .06) {
    const t = start(), was = from ? [BALCONY] : [];
    if (blocked({ x, z }, was) || !inSweep(BALCONY, { x, z }, RADIUS)) continue;
    Object.assign(t.inside, { closed: was });
    t.put({ x, z }, MIDDLE);
    t.room.tick();
    if (to) t.use(); else t.inside.closed = [];
    if (t.shut() !== to) continue; // nowhere to step: it stays as it is
    for (let i = 0; i < 12; i++) t.room.tick();
    if (to) assert.equal(t.me.pose.x > MIDDLE.x, x > MIDDLE.x, `${x.toFixed(2)}, ${z.toFixed(2)}: not through the shut door`);
    assert.equal(blocked(t.me.pose, t.inside.closed), false, `${x.toFixed(2)}, ${z.toFixed(2)}`);
    assert.ok(route(t.me.pose, landmarks.patrol.hall).length, `${x.toFixed(2)}, ${z.toFixed(2)}: a way out`);
  }
});

test('the red room keeps its balcony: open, its leaf only a picture', () => {
  const leaf = openLeaves.get(BALCONY)!, at = toRed({ x: leaf.x + .5, z: leaf.z + .02 });
  assert.equal(blocked(at, []), false);
  assert.equal(blocked(at, [BALCONY]), false);
  assert.equal(blocked(toRed(MIDDLE), [BALCONY]), false);
});

test('act 3: it may open by itself when nobody looks, in Sebi\'s room; the silhouette stands in it only while it is open', () => {
  const opened: string[] = [], d = new Director(() => 0), now = 3 * HORROR.changeTicks[1];
  d.reset(0);
  const stage: Stage = { now: 1, act: 3, hunting: false, eyes: [], closed: [BALCONY], stuck: [], tvOn: true, clothesInHall: true, pile: landmarks.patrol.hall, tvAt: landmarks.patrol.living,
    open: (id) => opened.push(id), clothes() {}, tv() {} };
  d.tick(stage);
  assert.equal(d.tick({ ...stage, now })?.room, 'sebi');
  assert.deepEqual(opened, [BALCONY]);
  const spot = shadeSpot('sebi-balcony')!;
  assert.ok(shadeAim(spot, IN, []));
  assert.equal(shadeAim(spot, IN, [BALCONY]), undefined);
  const wall = new Shades() as unknown as { fitsWall(s: typeof spot, stage: unknown): boolean }, view = { phones: [], away: [], sebi: landmarks.patrol.gaming };
  assert.equal(wall.fitsWall(spot, { ...view, closed: [] }), true);
  assert.equal(wall.fitsWall(spot, { ...view, closed: [BALCONY] }), false);
});

test('the model\'s leaf, modelled open, hangs shut in its opening; it has light of its own on both sides', () => {
  const root = new THREE.Group(), frame = new THREE.Group(), leaf = new THREE.Group(), h = hinges.get(BALCONY)!;
  frame.name = 'sebi__decor__balcony_door';
  leaf.name = frame.name + '__open_leaf';
  // Standing open: from the hinge into the room, as thick as it is.
  const board = new THREE.Mesh(new THREE.BoxGeometry(h.length, 2, .077));
  board.position.set(h.x + h.length / 2, 1, h.z + .077 / 2);
  leaf.add(board); frame.add(leaf); root.add(frame);
  root.updateMatrixWorld(true);
  hangBalcony(root);
  const box = new THREE.Box3().setFromObject(root.getObjectByName('door__' + BALCONY)!);
  assert.ok(box.min.x >= b.x && box.max.x <= b.x + b.w && box.min.z >= b.z && box.max.z <= b.z + b.d, JSON.stringify(box));
  for (const side of [-1, 1]) {
    const lit = doorLight(BALCONY, 'sebi', false, { x: side, z: 0 })!, dark = doorLight(BALCONY, 'sebi', true, { x: side, z: 0 })!;
    assert.ok(lit.x > .1 && lit.x < 1.2 && dark.x < lit.x, `${side}: ${lit.toArray()} ${dark.toArray()}`);
  }
  assert.equal(doors.filter((d) => roomAt({ x: d.box.x, z: d.box.z }) === 'sebi' && d.id === BALCONY).length, 1);
});

test('shut, nothing on the other side is in reach but the door itself', () => {
  const heat = { open: [], thermostat: undefined } as unknown as NonNullable<Parameters<typeof allTargets>[2]>['heat'];
  let open = 0;
  for (let z = 1; z < 2.8; z += .05) for (let a = 0; a < 24; a++) {
    const at = { x: b.x + b.w + RADIUS, z }, yaw = a / 24 * 2 * Math.PI;
    if (blocked(at, [BALCONY])) continue;
    if (allTargets(at, yaw, { closed: [], heat }).some((o) => o.kind === 'radiator')) open++;
    assert.ok(!allTargets(at, yaw, { closed: [BALCONY], heat }).some((o) => o.kind === 'radiator' || o.kind === 'open'), `z ${z.toFixed(2)}`);
  }
  assert.ok(open > 0, 'through the open door it is, as before');
  assert.ok(allTargets(IN, facing(IN, MIDDLE), { closed: [BALCONY] }).some((o) => o.id === BALCONY));
  assert.ok(allTargets({ x: .5, z: 1.9 }, Math.PI / 2, { closed: [BALCONY], heat }).some((o) => o.kind === 'radiator'), 'and from the balcony');
});
