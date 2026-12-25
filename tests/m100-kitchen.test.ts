// M-100: the kitchen's switch, the fridge and the door that take turns, and drawers whose hitbox is the drawer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';
import { HZ, ITEMS } from '../shared/constants.ts';
import { doors, furniture, rooms, type Point } from '../shared/level/apartment.ts';
import { allTargets, containerById, containers, frontPoint, slotIn, shutPoint } from '../shared/level/items.ts';
import { fitKitchen } from '../shared/level/kitchen.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked } from '../shared/level/motion.ts';
import { hinges, inSweep, openLeaves } from '../shared/level/swing.ts';
import { rig } from '../shared/props.ts';
import { createTurning } from '../shared/players/turning.ts';
import { itemHints } from '../shared/strings.ro.ts';
import { facing } from './places.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; hidden?: string; act?: { do: string; tick: number; yaw?: number }; hints?: { take(): string | undefined } };
type Inside = { sessions: Map<string, Session>; closed: string[]; round: { elapsed: number }; items: { open: Set<string>; slam?: unknown }; sebi: { snapshot(): Point; tick(...a: unknown[]): void } };
const IN_DOOR = { x: 8.42, z: 6.19 };

function start() {
  const room = new Room('FRDG', undefined, { ejects: false, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']]) { room.join(socket, 'FRDG'); room.pick(socket, character); }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const front = frontPoint(containerById('fridge')!), before = { x: front.x + .5, z: front.z };
  const put = (c: string, at: Point, look: Point = front) => { session(c).pose = { ...at, yaw: facing(at, look) }; };
  put('alex', before);
  put('rada', { x: 11.6, z: 6.3 });
  const press = () => room.use('one', { kind: 'open', id: 'fridge', yaw: facing(session('alex').pose, front) });
  const run = (ticks: number, each: (i: number) => void = () => {}) => { for (let i = 0; i < ticks; i++) { room.tick(); each(i); assert.ok(inside.closed.includes('kitchen') || !inside.items.open.has('fridge'), 'never both open'); } };
  return { room, inside, session, put, press, run, front };
}

test('the switch is on the free side of the door: left of it for somebody in the kitchen who looks at the door, clear of its leaf', () => {
  const at = rooms.find((r) => r.id === 'kitchen')!.switch, { box } = doors.find((d) => d.id === 'kitchen')!, leaf = openLeaves.get('kitchen')!;
  // Looking west, left is south (+z).
  assert.ok(at.z - .04 > box.z + box.d + .06, 'clear of the frame');
  assert.ok(at.z > leaf.z + leaf.d + .5, 'not behind the open leaf');
  const stand = { x: at.x + .7, z: at.z - .35 };
  assert.ok(!blocked(stand, []));
  assert.ok(allTargets(stand, facing(stand, at), {}).some((t) => t.kind === 'light' && t.id === 'kitchen'));
});

test('the fridge: door first, then the fridge, one after the other; the hand goes to the door', () => {
  const t = start();
  t.press();
  assert.deepEqual([...t.inside.items.open], [], 'not at once');
  const { act, pose } = t.session('alex');
  assert.equal(act?.do, 'use');
  // Towards the leaf: from the fridge's front that is to the left.
  const turn = Math.atan2(Math.sin(act!.yaw! - pose.yaw), Math.cos(act!.yaw! - pose.yaw));
  assert.ok(turn > .3 && turn < 2, String(turn));
  let shut = -1, open = -1;
  t.run(HZ * 2, (i) => { if (shut < 0 && t.inside.closed.includes('kitchen')) shut = i; if (open < 0 && t.inside.items.open.has('fridge')) open = i; });
  assert.ok(shut >= 0 && open - shut >= ITEMS.fridge.after - 1, `${shut} ${open}`);
  assert.ok(open <= HZ, 'within a second');
  // Shut, it opens at once, and a second press shuts it.
  t.press();
  assert.ok(!t.inside.items.open.has('fridge'));
  t.press();
  assert.ok(t.inside.items.open.has('fridge'));
});

test('pressed twice on the way it still ends open', () => {
  const t = start();
  t.press(); t.run(2); t.press(); t.run(HZ);
  assert.ok(t.inside.items.open.has('fridge'));
});

test('whoever opens the kitchen door shuts the fridge: a player, and Sebi on his way; that is no slam', () => {
  for (const who of ['player', 'sebi']) {
    const t = start();
    t.press(); t.run(HZ);
    assert.ok(t.inside.items.open.has('fridge'));
    if (who === 'player') {
      const at = { x: 9, z: 6.4 };
      t.put('rada', at, IN_DOOR);
      t.room.use('two', { kind: 'door', id: 'kitchen', yaw: facing(at, IN_DOOR) });
    } else {
      const tick = t.inside.sebi.tick.bind(t.inside.sebi);
      t.inside.sebi.tick = (world: unknown) => { tick(world); const { closed } = world as { closed: string[] }, i = closed.indexOf('kitchen'); if (i >= 0) closed.splice(i, 1); };
    }
    t.room.tick();
    assert.ok(!t.inside.closed.includes('kitchen'), who);
    assert.ok(!t.inside.items.open.has('fridge'), who);
    assert.equal(t.inside.items.slam, undefined);
  }
});

test('somebody in the doorway is not hit: it waits for them, then opens; if they stay it gives up and says why', () => {
  const t = start();
  t.put('rada', IN_DOOR);
  t.press();
  t.run(HZ, () => assert.ok(!t.inside.closed.includes('kitchen')));
  t.put('rada', { x: 7.6, z: 6.19 });
  t.run(HZ);
  assert.ok(t.inside.items.open.has('fridge'));
  const u = start();
  u.put('rada', IN_DOOR);
  u.press();
  let said: string | undefined;
  u.run(HZ * 3, () => { said ??= u.session('alex').hints?.take(); });
  assert.equal(said, itemHints.doorway);
  u.put('rada', { x: 7.6, z: 6.19 });
  u.run(HZ);
  assert.ok(!u.inside.closed.includes('kitchen') && !u.inside.items.open.has('fridge'), 'given up for good');
});

test('whoever opens the fridge from the threshold steps into the kitchen; a player whose phone is gone does not hold the door', () => {
  for (const at of [{ x: 8.64, z: 6.2 }, { x: 8.6, z: 6 }, { x: 8.6, z: 6.4 }]) {
    const t = start();
    t.put('alex', at);
    t.press(); t.run(HZ);
    assert.ok(t.inside.items.open.has('fridge'), `${at.x} ${at.z}`);
    const { pose } = t.session('alex');
    assert.ok(pose.x > 8.485 && !blocked(pose, t.inside.closed), `stands ${JSON.stringify(pose)}`);
    assert.ok(Math.hypot(pose.x - at.x, pose.z - at.z) < .95, `out of both leaves' way, no further:  ${JSON.stringify(at)} ${JSON.stringify(pose)}`);
  }
  const t = start();
  t.put('rada', IN_DOOR);
  t.session('rada').socket = null;
  t.press(); t.run(HZ);
  assert.ok(t.inside.items.open.has('fridge'));
  assert.ok(!blocked(t.session('rada').pose, t.inside.closed));
});

test('nobody is caught between the two: wherever somebody stands near them, they end on free floor and can walk off', () => {
  for (let x = 8.6; x < 10.4; x += .15) for (let z = 5; z < 6.6; z += .15) {
    if (blocked({ x, z }, [])) continue;
    const t = start();
    t.put('rada', { x, z });
    t.press(); t.run(HZ);
    const at = t.session('rada').pose;
    assert.ok(!blocked(at, t.inside.closed), `${x} ${z}`);
    // And back: the door opens on them.
    const c = t.inside.closed;
    c.splice(c.indexOf('kitchen'), 1);
    t.run(HZ);
    const p = t.session('rada').pose;
    assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some((i) => !blocked({ x: p.x + .3 * Math.sin(i * Math.PI / 4), z: p.z + .3 * Math.cos(i * Math.PI / 4) }, t.inside.closed)), `out: ${x} ${z}`);
  }
});

test('they walk off, hide or leave: the fridge stays shut', () => {
  for (const change of [(s: Session) => { s.pose = { ...s.pose, x: 11.6, z: 6.3 }; }, (s: Session) => { s.hidden = 'x'; }, (s: Session) => { s.socket = null; }]) {
    const t = start();
    t.press(); t.run(1);
    change(t.session('alex'));
    t.run(HZ);
    assert.ok(!t.inside.items.open.has('fridge'));
  }
});

test('the body turns to the door and back, no further than it has to', () => {
  const body = createTurning(), who = (yaw?: number) => ({ character: 'alex' as const, ...(yaw === undefined ? {} : { act: { do: 'use' as const, tick: 0, yaw } }) });
  assert.equal(body.at(who(), 1, 0), 0);
  let turn = 0;
  for (let ms = 0; ms <= 500; ms += 16) turn = body.at(who(3), -3, ms);
  assert.ok(Math.abs(turn - (6 - 2 * Math.PI)) < .02, String(turn));
  for (let ms = 516; ms <= 1500; ms += 16) turn = body.at(who(), -3, ms);
  assert.equal(turn, 0);
});

test('the switch of the loaded kitchen goes to its place, once', () => {
  const root = new THREE.Group(), at = rooms.find((r) => r.id === 'kitchen')!.switch;
  for (const [name, w] of [['shell__kitchen__switch', .08], ['shell__kitchen__switch_rocker', .044]] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.012, w, w), new THREE.MeshBasicMaterial());
    m.name = name; m.position.set(8.49, 1.2, 5.656); root.add(m);
  }
  root.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) {
    fitKitchen(root);
    for (const name of ['shell__kitchen__switch', 'shell__kitchen__switch_rocker']) assert.ok(Math.abs(root.getObjectByName(name)!.position.z - at.z) < .001);
  }
});

test('the model\'s fridge opens towards the kitchen door, hinged on the table\'s edge; the porthole is hinged on its right', () => {
  const root = flat(), { box } = furniture.find((f) => f.id === 'fridge')!;
  // East of the hall's wall the game stands .485 m further east than the model.
  const bounds = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o), leaf = root.getObjectByName('kitchen__fridge__open_door_fridge')!;
  fitKitchen(root);
  const once = bounds(leaf);
  fitKitchen(root);
  assert.ok(once.equals(bounds(leaf)), 'turned once');
  const size = once.getSize(new THREE.Vector3());
  assert.ok(size.z < .08 && size.x > .65, 'it faces south');
  assert.ok(Math.abs(once.max.z - box.z - box.d) < .02, `flush with its floor ${once.max.z}`);
  const body = bounds(root.getObjectByName('kitchen__fridge')!);
  assert.ok(body.min.x + .485 > 8.485 && body.min.z > 4.78, `out of the walls ${body.min.x + .485} ${body.min.z}`);
  assert.ok(body.max.x + .485 < box.x + box.w + .04);
  const c = containerById('fridge')!;
  assert.deepEqual(c.front, { x: 0, z: 1 });
  const edge = (node: THREE.Object3D, front: Point) => { const part = rig(node, new THREE.Vector3(front.x, 0, front.z), (g) => g)!; return part.pivot.getWorldPosition(new THREE.Vector3()); };
  assert.ok(Math.abs(edge(leaf, c.front).x - once.max.x) < .02, 'the hinge is by the table');
  assert.ok(Math.abs(hinges.get('fridge')!.x - once.max.x - .485) < .05 && Math.abs(hinges.get('fridge')!.z - once.max.z) < .05, 'the same for whoever stands in its way');
  // Its porthole faces west: right is south.
  const porthole = root.getObjectByName('hall__washingMachine__open_door')!, was = bounds(porthole);
  assert.ok(Math.abs(edge(porthole, { x: -1, z: 0 }).z - was.max.z) < .02, 'hinged on the right');
});

test('the open fridge stays in the kitchen, clear of the counter, and nobody stands in its leaf', () => {
  const h = hinges.get('fridge')!;
  for (let a = 0; a <= 110; a += 5) {
    const r = a * Math.PI / 180, tip = { x: h.x + h.length * (h.along.x * Math.cos(r) + h.out.x * Math.sin(r)), z: h.z + h.length * (h.along.z * Math.cos(r) + h.out.z * Math.sin(r)) };
    assert.ok(tip.x > 8.48 && tip.z > 5.5 && tip.z < 6.6, `${a}: ${tip.x} ${tip.z}`);
  }
  for (let x = 8.7; x < 9.9; x += .1) for (let z = 5.8; z < 6.5; z += .1) {
    if (blocked({ x, z }, ['kitchen'])) continue;
    const t = start();
    t.inside.closed.push('kitchen');
    t.put('rada', { x: 11.6, z: 6.3 }); t.put('alex', { x, z });
    t.run(1);
    t.inside.items.open.add('fridge');
    t.run(HZ);
    const { pose } = t.session('alex');
    assert.ok(!inSweep('fridge', pose, .1) && !blocked(pose, ['kitchen']), `${x.toFixed(1)} ${z.toFixed(1)} -> ${pose.x.toFixed(2)} ${pose.z.toFixed(2)}`);
  }
});

/** The drawers as they are in the model that ships. */
function parts() {
  const file = readFileSync(new URL('../shared/apartment/phone/apartment.glb', import.meta.url)), json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  return (json.nodes as { name?: string; mesh?: number; translation?: number[]; scale?: number[] }[]).flatMap((n) => {
    if (n.mesh === undefined || !n.translation || !/__open_drawer/.test(n.name ?? '')) return [];
    const ends = [0, 2].map((k) => json.meshes[n.mesh!].primitives.reduce(([lo, hi]: number[], p: { attributes: { POSITION: number } }) => {
      const a = json.accessors[p.attributes.POSITION];
      return [Math.min(lo, n.translation![k] + a.min[k] / 32767 * n.scale![k]), Math.max(hi, n.translation![k] + a.max[k] / 32767 * n.scale![k])];
    }, [Infinity, -Infinity]));
    return [{ name: n.name!, x: ends[0] as number[], z: ends[1] as number[] }];
  });
}
test('a bank of drawers is as wide as its drawers, and the TV unit\'s collider as wide as the furniture', () => {
  // East of the hall's wall the game stands .485 m further east than the model.
  const all = parts(), wide = (id: string, names: RegExp) => {
    const c = containerById(id)!, mine = all.filter((p) => names.test(p.name)).filter((p) => (p.x[0] + p.x[1]) / 2 + .485 > c.box.x && (p.x[0] + p.x[1]) / 2 + .485 < c.box.x + c.box.w);
    assert.ok(mine.length, id);
    for (const p of mine) { assert.ok(Math.abs(p.x[0] + .485 - c.box.x) < .03, `${id} from ${p.x[0] + .485}`); assert.ok(Math.abs(p.x[1] + .485 - c.box.x - c.box.w) < .03, `${id} to ${p.x[1] + .485}`); }
  };
  wide('livingTvUnit', /livingTvUnit/); wide('livingTvUnitRight', /livingTvUnit/); wide('kitchenCounter', /kitchenCounter/);
  const unit = furniture.find((f) => f.id === 'livingTvUnit')!.box;
  assert.ok(Math.abs(unit.x - containerById('livingTvUnit')!.box.x) < .03, 'nothing to bump into before the first drawer');
  assert.ok(!blocked({ x: 8.8, z: 4.3 }, []), 'floor where the collider stood over nothing');
});

test('USE finds a drawer in front of it, not half a room along the furniture', () => {
  for (const c of containers.filter((it) => it.piece)) {
    const length = c.front.x ? c.box.d : c.box.w, f = frontPoint(c);
    assert.ok(length <= .62, c.id);
    // A metre along the wall from its end, looking straight at the furniture: something else, or nothing.
    for (const way of [-1, 1]) {
      const off = way * (length / 2 + 1), stand = { x: f.x + c.front.x * .5 + (c.front.x ? 0 : off), z: f.z + c.front.z * .5 + (c.front.x ? off : 0) };
      assert.ok(!allTargets(stand, Math.atan2(c.front.x, c.front.z), { items: { open: [], things: [], builds: [], tv: { living: false } } }).some((t) => t.kind === 'open' && t.id === c.id), c.id);
    }
    for (const n of [1, 2, 3, 4]) for (let i = 0; i < n; i++) {
      const at = slotIn(c, i, n), t = (c.front.x ? at.z - c.box.z : at.x - c.box.x) / length;
      assert.ok(t > .2 && t < .95, 'in the drawer');
      if (n < 4 && i) { const next = slotIn(c, i - 1, n); assert.ok(Math.hypot(at.x - next.x, at.z - next.z) > .1, `${c.id}: apart`); }
    }
  }
});

/** The flat as it ships, its meshes as their boxes: enough to open its furniture. */
function flat() {
  type Node = { name?: string; mesh?: number; extras?: object; children?: number[]; translation?: [number, number, number]; rotation?: [number, number, number, number]; scale?: [number, number, number] };
  const file = readFileSync(new URL('../shared/apartment/phone/apartment.glb', import.meta.url)), json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  const build = (i: number): THREE.Object3D => {
    const n = json.nodes[i] as Node, o = new THREE.Object3D();
    Object.assign(o, { name: n.name ?? '', userData: { ...n.extras } });
    if (n.translation) o.position.set(...n.translation);
    if (n.rotation) o.quaternion.set(...n.rotation);
    if (n.scale) o.scale.set(...n.scale);
    for (const p of n.mesh === undefined ? [] : json.meshes[n.mesh].primitives as { attributes: { POSITION: number } }[]) {
      const a = json.accessors[p.attributes.POSITION], unit = a.normalized ? 32767 : 1, low = new THREE.Vector3(...a.min as [number, number, number]).divideScalar(unit), high = new THREE.Vector3(...a.max as [number, number, number]).divideScalar(unit);
      const size = high.clone().sub(low), at = high.clone().add(low).divideScalar(2);
      o.add(new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z).translate(at.x, at.y, at.z), new THREE.MeshBasicMaterial()));
    }
    for (const c of n.children ?? []) o.add(build(c));
    return o;
  };
  const root = new THREE.Group();
  for (const i of json.scenes[0].nodes as number[]) root.add(build(i));
  root.updateMatrixWorld(true);
  return root;
}
test('every door, flap and drawer of the furniture opens out into the room, the washing machine\'s too, in Xer\'s layout', () => {
  useLayout(readLayout(fileURLToPath(new URL('../public/levels/apartment-layout.json', import.meta.url))));
  try {
    const washer = containerById('washingMachine')!;
    assert.deepEqual(washer.front, { x: -1, z: 0 }, 'it stands turned: its porthole faces west');
    const at = frontPoint(washer), stand = { x: at.x - .5, z: at.z };
    assert.ok(!blocked(stand, []) && allTargets(stand, facing(stand, at), { items: { open: [], things: [], builds: [], tv: { living: false } } }).some((t) => t.kind === 'open' && t.id === washer.id));
    // What lies in the machine hangs clear of its leaf, on the other side.
    for (const n of [1, 2]) for (let i = 0; i < n; i++) assert.ok(slotIn(washer, i, n).z < washer.box.z + washer.box.d / 2, 'away from the hinge');
    const root = flat();
    fitKitchen(root);
    let seen = 0;
    for (const c of containers) {
      const front = new THREE.Vector3(c.front.x, 0, c.front.z), nodes: THREE.Object3D[] = [];
      root.traverse((node) => { if (new RegExp(`__${c.piece ?? c.id}__open_`).test(node.name) && !node.name.endsWith('__pivot') && !node.parent!.name.endsWith('__pivot')) nodes.push(node); });
      for (const node of nodes) {
        const middle = () => new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3()), before = middle(), part = rig(node, front, (g) => g)!;
        assert.ok(part, node.name);
        if (part.offset) part.pivot.position.add(part.offset); else part.pivot.quaternion.setFromAxisAngle(part.axis!, part.angle!);
        part.pivot.updateMatrixWorld(true);
        const out = middle().sub(before).dot(front);
        assert.ok(out > (part.offset ? .15 : Math.abs(part.angle!) < .5 ? .03 : .1), `${node.name} comes out ${out.toFixed(2)}`);
        part.pivot.position.set(0, 0, 0);
        seen++;
      }
    }
    assert.ok(seen > 30, String(seen));
  } finally { useLayout(undefined); }
});

test('opened from anywhere, the next USE takes what is in the fridge, from where its leaf sent them', () => {
  let spots = 0, straight = 0;
  for (let x = 8.6; x < 10.4; x += .15) for (let z = 5.6; z < 6.6; z += .15) {
    if (blocked({ x, z }, ['kitchen'])) continue;
    const t = start(), c = containerById('fridge')!, me = t.session('alex');
    t.inside.closed.push('kitchen');
    t.put('alex', { x, z });
    const targets = (yaw: number, open: string[]) => allTargets(me.pose, yaw, { closed: t.inside.closed, items: { open, things: [{ id: 1, kind: 'ceai', in: 'fridge', ...slotIn(c, 0, 1) }], builds: [], tv: { living: false } } });
    if (targets(me.pose.yaw, [])[0]?.id !== 'fridge') continue;
    t.press(); t.run(HZ / 2);
    assert.ok(t.inside.items.open.has('fridge'));
    spots++;
    if (targets(me.pose.yaw, ['fridge'])[0]?.kind === 'pick') straight++;
    const item = slotIn(c, 0, 1);
    assert.equal(targets(facing(me.pose, item), ['fridge'])[0]?.kind, 'pick', `${x.toFixed(2)} ${z.toFixed(2)}`);
    assert.equal(targets(facing(me.pose, shutPoint(c)), ['fridge']).some((it) => it.kind === 'open'), true, 'and it can be shut');
  }
  assert.ok(spots > 20 && straight / spots > .85, `without turning: ${straight} of ${spots}`);
});

test('a fridge left open by the last round moves nobody in the next', () => {
  const t = start();
  t.inside.closed.push('kitchen'); t.inside.items.open.add('fridge'); t.run(5);
  t.room.start();
  t.put('alex', { x: 9, z: 5.95 });
  t.run(HZ);
  assert.ok(Math.abs(t.session('alex').pose.z - 5.95) < .01);
});
