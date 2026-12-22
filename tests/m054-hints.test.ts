// M-054: who gets PLACE, and the private hints of the items.
import assert from 'node:assert/strict';
import test from 'node:test';
import { doors, DOOR_ROOMS, heaters, landmarks, mountPoint, roomAt, type Point } from '../shared/level/apartment.ts';
import { allTargets, buildPoint, BUILDS, fits, isPart, ITEM_KINDS, placeId, FLOOR_ITEMS, RECIPES, type BuildId, type ItemKind } from '../shared/level/items.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { ITEMS } from '../shared/constants.ts';
import { radiatorStand } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { itemHints } from '../shared/strings.ro.ts';
import { facing } from './places.ts';

const KINDS: ItemKind[] = [...ITEM_KINDS, ...FLOOR_ITEMS];
const fresh = { open: [], things: [], builds: BUILDS.map((id) => ({ id, n: 0, total: RECIPES[id].length })), tv: { living: false, sebi: false } };
/** Free floor of `room` within `reach` of `at`, on a grid. */
function around(at: Point, reach: number, room = roomAt(at)): Point[] {
  const out: Point[] = [];
  for (let x = -reach; x <= reach; x += .15) for (let z = -reach; z <= reach; z += .15) {
    const p = { x: at.x + x, z: at.z + z };
    if (Math.hypot(x, z) <= reach && Math.hypot(x, z) > .05 && !blocked(p, []) && roomAt(p) === room) out.push(p);
  }
  return out;
}

test('the trap and the radiator are two places, at least 0.8 m apart', () => {
  const trap = buildPoint('trap'), bleed = buildPoint('bleed');
  assert.ok(Math.hypot(trap.x - bleed.x, trap.z - bleed.z) >= .8, 'apart');
  const h = heaters.find((r) => r.room === 'living')!;
  assert.ok(distanceTo(bleed, h.box) < .2, 'at the radiator');
  // Sebi steps on the trap where he airs the room, and where he closes that radiator.
  for (const p of [landmarks.airLiving, radiatorStand('living')]) assert.ok(Math.hypot(p.x - trap.x, p.z - trap.z) <= ITEMS.trapReach);
});

test('with both in reach a part always goes where its recipe holds it, whatever is nearer', () => {
  const trap = buildPoint('trap'), bleed = buildPoint('bleed');
  let both = 0;
  for (const part of [...RECIPES.trap, ...RECIPES.bleed]) {
    const mine = fits('trap', part) ? trap : bleed, other = mine === trap ? bleed : trap;
    for (const p of around(mine, ITEMS.buildReach - .05)) {
      for (const look of [mine, other, { x: (trap.x + bleed.x) / 2, z: (trap.z + bleed.z) / 2 }]) {
        const options = allTargets(p, facing(p, look), { items: fresh, selected: part });
        if (look === mine) assert.equal(options[0]?.id, fits('trap', part) ? 'trap' : 'bleed', `${part} from ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
        const places = options.filter((o) => o.kind === 'place');
        if (places.length) both++;
        assert.ok(places.length < 2 || places.every((o) => fits(o.id as 'trap', part)));
      }
    }
  }
  assert.ok(both > 80, 'enough standing points: ' + both);
});

test('every door opens with any item that is no part picked, and no such item gets PLACE anywhere', () => {
  const state = { temperature: 14, items: fresh };
  for (const kind of KINDS.filter((k) => !isPart(k))) {
    for (const { id, box } of doors) {
      const at = { x: box.x + box.w / 2, z: box.z + box.d / 2 };
      let opened = 0;
      for (const room of DOOR_ROOMS.get(id)!) for (const p of around(at, .9, room)) {
        const yaw = facing(p, at), top = allTargets(p, yaw, { items: fresh, selected: kind })[0];
        assert.notEqual(top?.kind, 'place');
        if (top?.kind !== 'door') continue;
        assert.equal(pickedUse(kind, top, p, yaw, state), undefined, `${kind} at ${id}`);
        opened++;
      }
      assert.ok(opened > 0, `${id} opens with ${kind}`);
    }
    for (const id of BUILDS) for (const p of around(buildPoint(id, 'sebi', mountPoint), 1).slice(0, 40)) {
      assert.ok(!allTargets(p, facing(p, buildPoint(id, 'sebi', mountPoint)), { items: fresh, selected: kind }).some((o) => o.kind === 'place'), kind + ' at ' + id);
    }
  }
  // The magazine is thrown by a radiator, too.
  assert.equal(pickedUse('zara', { kind: 'radiator' }, landmarks.patrol.living, 0, state), 'throw');
});

// ── Step 2: the hints ───────────────────────────────────────────────────────────────────────────────────────────
type Pose = Point & { yaw: number };
type Session = { character: string | null; pose: Pose; items?: ItemKind[]; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; noises: { kind: string }[]; round: ThermalRound; climb?: unknown;
  items: { builds: Map<string, { n: number; until?: number; done?: boolean }>; tvSince?: number; oldTv?: unknown } };

function start() {
  const room = new Room('HINT', undefined, { ejects: false, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) { room.join(socket, 'HINT'); room.pick(socket, character); }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  const alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  room.tick();
  /** Stand 0.6 m in front of a spot, on free floor of the room it is used from, and press PLACE with `kind`. */
  const place = (id: BuildId, kind: ItemKind) => {
    const target = placeId(id, id === 'barricade' ? 'gaming' : undefined), at = buildPoint(id, 'sebi', mountPoint), look = around(at, 1, id === 'barricade' ? 'hall' : id === 'jam' ? 'sebi' : 'living')
      .find((p) => allTargets(p, facing(p, at), { items: room.snapshot().items, selected: kind }).some((o) => o.kind === 'place' && o.id === target))!;
    alex.pose = { ...look, yaw: facing(look, at) };
    alex.items = [kind];
    inside.noises.length = 0;
    room.use('one', { kind: 'place', yaw: alex.pose.yaw, id: target, slot: 0 });
    return { line: room.takeHint('one'), clank: inside.noises.some((n) => n.kind === 'clank'), kept: alex.items.length === 1 };
  };
  const item = (kind: ItemKind, at: Point = landmarks.patrol.hall) => {
    alex.pose = { ...at, yaw: 0 };
    alex.items = [kind];
    room.use('one', { kind: 'item', yaw: 0, id: kind, slot: 0 });
    return room.takeHint('one');
  };
  const wait = (ticks: number) => { for (let i = 0; i < ticks; i++) inside.round.tick({ radiators: 0, windows: 0, away: false }); };
  return { room, inside, alex, place, item, wait };
}
const orders = <T>(list: readonly T[]): T[][] => list.length < 2 ? [[...list]] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));

test('every recipe in every order of its parts: the first missing part is hinted, quietly; then it goes in and says so', () => {
  for (const id of BUILDS) for (const order of orders(RECIPES[id])) {
    const t = start(), left = [...order], lines = itemHints.builds[id] as { in: Record<string, string[]>; missing: Record<string, Record<string, string[]>>; done: string[] };
    let n = 0;
    while (left.length) {
      for (const part of [...left]) {
        t.wait(ITEMS.hintTicks);
        const got = t.place(id, part), next = RECIPES[id][n];
        assert.equal(got.clank, false, `${id}: ${part} belongs here`);
        if (part !== next) {
          assert.ok(got.kept);
          assert.ok(lines.missing[part][next].includes(got.line!), `${id}: ${part} before ${next}: ${got.line}`);
          continue;
        }
        n++;
        left.splice(left.indexOf(part), 1);
        assert.equal(got.kept, false);
        assert.ok((left.length ? lines.in[part] : lines.done).includes(got.line!), `${id}: ${part} in: ${got.line}`);
      }
    }
  }
});

test('a part that does not belong clanks and says "nu, nu", once per 4 s; the lines take turns; nobody else hears of it', () => {
  const t = start(), said: string[] = [];
  for (let i = 0; i < 4; i++) {
    const first = t.place('trap', 'cuie');
    assert.ok(first.clank && first.kept && first.line);
    said.push(first.line!);
    const again = t.place('trap', 'cuie');
    assert.deepEqual([again.clank, again.line], [false, undefined], 'pressed again at once: nothing');
    assert.equal(t.room.takeHint('two'), undefined, 'not the other phone');
    assert.ok(!JSON.stringify(t.room.snapshot()).includes(first.line!), 'not the TV');
    t.wait(ITEMS.hintTicks);
  }
  assert.deepEqual(said, [itemHints.no.alex, ...itemHints.no.shared, itemHints.no.alex]);
});

test('an item with nothing to do here has its line, and a player who cannot answer gets none', () => {
  const t = start();
  for (const kind of KINDS) {
    if (['zara', 'cupon', 'haine', 'papuci'].includes(kind)) continue; // they work anywhere at home
    if (kind === 'bunica') t.inside.items.oldTv = { x: 0, z: 0, since: 0 };
    if (kind === 'boiler') (t.inside.round as { temperature: number }).temperature = 23;
    t.wait(ITEMS.hintTicks);
    assert.equal(t.item(kind, { x: 6.0, z: 5.6 }), itemHints.notHere[kind], kind);
    assert.equal(t.item(kind, { x: 6.0, z: 5.6 }), undefined, kind + ' again at once');
  }
  t.inside.items.tvSince = 0;
  t.wait(ITEMS.hintTicks);
  assert.equal(t.item('telecomanda', landmarks.patrol.living), itemHints.tvOn);
  // On a floor of the climb.
  t.inside.climb = undefined;
  const floor = start();
  assert.equal(floor.item('zara'), undefined, 'at home it is thrown');
  t.wait(ITEMS.hintTicks);
  t.alex.ghost = true;
  assert.equal(t.item('carpa'), undefined, 'a ghost gets none');
});

test('the lines: one for every item, none names a whole recipe or how many parts there are', () => {
  const words: Record<string, RegExp> = { scandura: /sc[âa]ndur/i, cuie: /cui/i, ciocan: /ciocan/i, cheie: /chei/i, galeata: /g[ăa]leat/i, carpa: /c[âa]rp/i,
    moneda: /moned|b[ăa]nu/i, guma: /gum/i, banda: /band/i, ciorapi: /ciorap/i, ulei: /ulei/i };
  const all: string[] = [];
  const walk = (v: unknown) => { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(itemHints);
  assert.ok(all.length > 60);
  for (const line of all) {
    for (const id of BUILDS) assert.ok(!RECIPES[id].every((part) => words[part].test(line)), line);
    assert.doesNotMatch(line, /\b(trei|patru) (piese|lucruri|obiecte)|\d\/\d/i, line);
    assert.ok(line.length <= 66, line.length + ': ' + line);
  }
  for (const id of BUILDS) for (const [n, next] of RECIPES[id].entries()) for (const part of RECIPES[id].slice(n + 1)) {
    assert.ok((itemHints.builds[id].missing as Record<string, Record<string, string[]>>)[part]?.[next]?.length, `${id}: ${part} before ${next}`);
  }
  for (const kind of KINDS) {
    if (!['zara', 'cupon', 'haine', 'papuci'].includes(kind)) assert.ok(itemHints.notHere[kind], kind);
  }
});
