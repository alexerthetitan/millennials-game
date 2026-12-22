// M-044: six pages of Sebi's notebook. In order, none twice before all six, remembered over a replay; the text reaches
// its finder's phone only; the items lie where they always did.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import { Items } from '../server/items.ts';
import { route } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { HZ, NOTEBOOK } from '../shared/constants.ts';
import { landmarks, RED, roomAt, type Point } from '../shared/level/apartment.ts';
import { allTargets, containerById, containers, frontPoint, pagePlaces, shutPoint, SPAWNS, TOOLBOX, type ItemKind } from '../shared/level/items.ts';
import { blocked, targetsInView } from '../shared/level/motion.ts';
import type { PageView } from '../shared/protocol.ts';
import { notebookPages } from '../shared/strings.ro.ts';
import { facing } from './places.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; items?: ItemKind[]; hidden?: string; page?: unknown };
type Inside = { sessions: Map<string, Session>; phase: string; round: ThermalRound; items: Items; climb?: { floor: number }; arrive(floor: number): void; openStairs(): void;
  sebi: { snapshot(): object; frozen(): string | undefined }; reading(): void };

const seeded = (n: number) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };

/** Free floor in front of a piece. */
function before(id: string): Point {
  const c = containerById(id)!, f = frontPoint(c);
  return { x: f.x + c.front.x * .45, z: f.z + c.front.z * .45 };
}

function setup(characters = ['alex', 'rada', 'marica']) {
  const room = new Room('PAGE', undefined, { ejects: false });
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'PAGE'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const socket = (c: string) => session(c).socket!;
  /** Opens the piece a page lies in and takes the page, through USE as a phone does. */
  const take = (c: string) => {
    const page = inside.items.pages[0];
    assert.ok(page, 'a page left');
    const at = before(page.in);
    session(c).pose = { ...at, yaw: facing(at, page) };
    if (!inside.items.open.has(page.in)) room.use(socket(c), { kind: 'open', yaw: facing(at, frontPoint(containerById(page.in)!)), id: page.in });
    room.use(socket(c), { kind: 'page', yaw: facing(at, page), id: String(page.id) });
  };
  const end = (how: 'won' | 'lost') => { inside.phase = how; };
  const replay = () => assert.equal(room.navigate('replay').ok, true);
  const shown = () => characters.map((_, i) => room.pageView('p' + i));
  return { room, inside, tokens, session, socket, take, end, replay, shown };
}

test('two pages a round, in two rooms, in furniture that opens; never in the toolbox or behind the red door', () => {
  const used = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const items = new Items(seeded(i));
    items.hide(NOTEBOOK.perRound, seeded(i + 1000));
    assert.equal(items.pages.length, 2);
    const [a, b] = items.pages.map((p) => containerById(p.in)!);
    assert.ok(a && b && a.room !== b.room);
    for (const c of [a, b]) { assert.ok(c.id !== TOOLBOX && c.room !== RED.door); used.add(c.id); }
  }
  assert.equal(used.size, pagePlaces().length, 'every piece gets its turn');
});

test('the items lie exactly where they did without pages', () => {
  for (let i = 0; i < 50; i++) {
    const plain = new Items(seeded(i)), paged = new Items(seeded(i));
    paged.hide(2);
    paged.arrange();
    assert.deepEqual(paged.things, plain.things);
  }
  const { pages, ...rest } = (() => { const items = new Items(seeded(1)); items.hide(2); return items.view(0); })();
  assert.equal(pages!.length, 2);
  assert.deepEqual(rest, new Items(seeded(1)).view(0));
});

test('every page can be taken from in front of its piece, with a full bag too, and the piece still shuts', () => {
  for (const c of pagePlaces()) {
    // The most items that can lie in it at once.
    const kinds = (Object.entries(SPAWNS) as [ItemKind, readonly string[]][]).filter(([, places]) => places.includes(c.id)).map(([kind]) => kind);
    const items = new Items(() => 0, Object.fromEntries(kinds.map((kind) => [kind, [c.id]])));
    while (!items.pages.some((p) => p.in === c.id)) items.hide(2);
    const page = items.pages.find((p) => p.in === c.id)!, at = before(c.id);
    assert.ok(!blocked(at, []) && route(landmarks.patrol.hall, at).length, c.id);
    const best = (look: Point, full: boolean) => allTargets(at, facing(at, look), { items: items.view(0), full })[0];
    assert.notEqual(best(page, true)?.kind, 'page', `${c.id}: not through a shut door`);
    items.toggle(c.id, 0, false);
    // What the flat itself has there (a switch, a tap) is out of the way: it is there without a page too.
    const flat = targetsInView(at, facing(at, page), {})[0];
    for (const full of [true, false]) {
      const target = best(page, full);
      assert.ok(target?.kind === 'page' || flat && target?.kind === flat.kind, `${c.id}: ${target?.kind}`);
    }
    assert.ok(allTargets(at, facing(at, shutPoint(c)), { items: items.view(0), full: true }).some((t) => t.kind === 'open'), `${c.id}: shuts`);
  }
});

test('in order, none twice before all six, kept over a replay and a lost round; then from the start', () => {
  const t = setup(), said: number[] = [];
  const names = ['alex', 'rada', 'marica'];
  for (let round = 0; round < 3; round++) {
    for (let k = 0; k < 2; k++) {
      const who = names[(round + k) % 3];
      t.take(who);
      const page = t.room.pageView(t.socket(who))!;
      assert.deepEqual(page, { n: said.length + 1, total: 6, text: notebookPages[said.length] });
      assert.equal(t.shown().filter(Boolean).length, 1, 'one phone only');
      assert.equal(t.session(who).items!.length, 0, 'no bag slot');
      said.push(page.n);
      t.room.fold(t.socket(who));
      assert.deepEqual(t.shown(), [null, null, null]);
    }
    assert.equal(t.inside.items.pages.length, 0);
    t.end(round === 1 ? 'lost' : 'won');
    assert.deepEqual(t.room.snapshot().pages?.found, said.length);
    t.replay();
  }
  assert.deepEqual(said, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(t.room.snapshot().pages, { found: 0, total: 6 });
  t.take('alex');
  assert.equal(t.room.pageView(t.socket('alex'))!.n, 1);
});

test('one left to find: one page lies in the flat; none found: the count stays', () => {
  const t = setup();
  t.take('alex'); t.end('won'); t.replay();
  for (let round = 0; round < 2; round++) { t.take('alex'); t.take('alex'); t.end('won'); t.replay(); }
  assert.equal(t.room.snapshot().pages!.found, 5);
  assert.equal(t.inside.items.pages.length, 1);
  t.end('lost'); t.replay();
  assert.equal(t.room.snapshot().pages!.found, 5);
  t.take('rada');
  assert.equal(t.room.pageView(t.socket('rada'))!.n, 6);
});

test('Sebi puts it away: after its reader, holding them, checking their hiding place; one taken in a chase waits', () => {
  const t = setup(), sebi = t.inside.sebi, real = sebi.snapshot.bind(sebi), frozen = sebi.frozen.bind(sebi);
  let extra = {}, held: string | undefined;
  sebi.snapshot = () => ({ ...real(), target: null, check: undefined, ...extra });
  sebi.frozen = () => held ?? frozen();
  const open = () => !!t.room.pageView(t.socket('alex'));
  t.take('alex');
  extra = { target: 'rada' }; t.inside.reading(); assert.ok(open(), 'after someone else');
  extra = { target: 'alex' }; t.inside.reading(); assert.ok(!open());
  extra = {}; t.inside.reading(); assert.ok(!open(), 'and it stays away');
  extra = { target: 'alex' }; t.take('alex'); t.inside.reading(); assert.ok(!open(), 'not over a chase');
  extra = {}; t.inside.reading(); assert.ok(open(), 'once he lets go');
  held = 'alex'; t.inside.reading(); assert.ok(!open(), 'held');
  held = undefined;
  t.end('won'); t.replay();
  t.inside.sebi.snapshot = () => ({ ...real(), target: null, check: undefined, ...extra });
  t.take('alex');
  t.session('alex').hidden = 'sebiBed';
  extra = { check: { spot: 'andreiBed', phase: 'coming' } }; t.inside.reading(); assert.ok(open(), 'another hiding place');
  extra = { check: { spot: 'sebiBed', phase: 'coming' } }; t.inside.reading(); assert.ok(!open());
});

test('the climb: no page on the floors, the ones at home are still there after it', () => {
  const t = setup(), left = structuredClone(t.inside.items.pages);
  t.inside.openStairs();
  t.inside.arrive(1);
  assert.equal(t.room.snapshot().items!.pages, undefined);
  t.inside.arrive(5);
  assert.deepEqual(t.room.snapshot().items!.pages, left);
});

test('the wire: the text goes to the finder alone, again after a reconnect; the found ones to everyone from the recap on', () => {
  const t = setup(['alex', 'rada']);
  type Heard = { id: string; handshake: { headers: object }; log: [string, unknown][]; on: (e: string, f: (...a: never[]) => void) => void; emit: (e: string, v: unknown) => void; join: () => void };
  let connect: (peer: Heard) => void = () => {};
  const everyone: string[] = [];
  const hub = { on: (_: string, f: (peer: Heard) => void) => { connect = f; }, to: () => ({ emit: (_: string, v: unknown) => { everyone.push(JSON.stringify(v)); } }) };
  const tick = bind(hub as unknown as Hub, t.room, '', '');
  const phone = (id: string, token: string) => {
    const handlers = new Map<string, (...a: unknown[]) => void>();
    const peer: Heard = { id, handshake: { headers: {} }, log: [], on: (e, f) => { handlers.set(e, f as never); }, emit: (e, v) => { peer.log.push([e, structuredClone(v)]); }, join: () => {} };
    connect(peer);
    handlers.get('join')!('PAGE', token, () => {});
    const last = <T>(event: string) => peer.log.filter(([e]) => e === event).at(-1)?.[1] as T;
    return { last, count: (event: string) => peer.log.filter(([e, v]) => e === event && v).length, say: (event: string) => handlers.get(event)!(), log: peer.log };
  };
  const alex = phone('a', t.tokens[0]), rada = phone('b', t.tokens[1]);
  t.take('alex');
  tick();
  assert.equal(alex.last<PageView>('page').text, notebookPages[0]);
  tick();
  assert.equal(alex.count('page'), 1, 'sent once');
  assert.equal(rada.count('page'), 0);
  // A refresh with the page open: it is back. A tap puts it away for good.
  alex.say('disconnect');
  const again = phone('c', t.tokens[0]);
  assert.equal(again.last<PageView>('page').n, 1);
  again.say('fold');
  assert.equal(again.last('page'), null);
  assert.deepEqual(rada.last('pages'), [], 'nothing to read again during the round');
  t.end('lost');
  t.room.sweep();
  const late = phone('d', t.tokens[1]);
  assert.deepEqual(late.last('pages'), [notebookPages[0]]);
  t.replay();
  t.take('rada');
  tick();
  assert.deepEqual(again.last('pages'), [notebookPages[0]], 'in the next round: the earlier ones');
  // No screen's snapshot ever carried a page's words.
  assert.ok(everyone.length > 3);
  for (const text of notebookPages) assert.ok(everyone.every((json) => !json.includes(text)));
  assert.ok(everyone.some((json) => json.includes('"pages":{"found":1,"total":6,"last":{"character":"alex"')));
});

test('who may take one: not a ghost, not from another room, not twice', () => {
  const t = setup();
  const page = t.inside.items.pages[0], at = before(page.in);
  t.inside.items.toggle(page.in, 0, false);
  t.room.use(t.socket('rada'), { kind: 'page', yaw: 0, id: String(page.id) });
  assert.equal(t.room.snapshot().pages!.found, 0, 'too far');
  for (const c of ['alex', 'rada']) t.session(c).pose = { ...at, yaw: facing(at, page) };
  assert.equal(roomAt(at), containers.find((c) => c.id === page.in)!.room);
  (t.session('alex') as { ghost?: boolean }).ghost = true;
  for (const c of ['alex', 'rada', 'rada']) t.room.use(t.socket(c), { kind: 'page', yaw: facing(at, page), id: String(page.id) });
  assert.equal(t.room.snapshot().pages!.found, 1);
  assert.equal(t.room.snapshot().pages!.last!.character, 'rada');
  for (let i = 0; i < 2 * HZ; i++) t.room.tick();
  assert.ok(t.room.pageView(t.socket('rada')));
});
