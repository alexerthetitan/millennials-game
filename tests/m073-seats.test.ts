// M-073: sitting on the chairs and the sofa, and Marică's PC with its three hints for the whole team.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Computer } from '../server/pc.ts';
import { route } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import type { Items } from '../server/items.ts';
import { EJECT, HZ, PC, type Character } from '../shared/constants.ts';
import { furniture } from '../shared/level/apartment.ts';
import type { BuildId, ItemKind } from '../shared/level/items.ts';
import { useLayout, type Layout } from '../shared/level/layout.ts';
import { blocked, RADIUS } from '../shared/level/motion.ts';
import { PC_SEAT, SEAT, seatBefore, seatById, seatInView, seats, standUp } from '../shared/level/seats.ts';
import { createSeating } from '../shared/players/seating.ts';
import { pcLeft, pcRows } from '../shared/pc.ts';
import { maySlap } from '../shared/level/slap.ts';
import type { Intent, Player } from '../shared/protocol.ts';

const layout = JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')) as Layout;
useLayout(layout);

type Session = { character: Character; pose: Intent; seat?: { id: string; pc?: boolean }; ghost?: boolean; hidden?: string; carrying?: string; items?: ItemKind[] };
type Inside = { sessions: Map<string, Session>; closed: string[]; items: Items; round: { elapsed: number; temperature: number };
  sebi: { pose: Intent; state: string; target: string | null; smack?: unknown; startChase(p: unknown): void }; computer: Computer };
const WHO: Character[] = ['klax', 'rada', 'alex', 'marica'];
function start(n = 1) {
  const room = new Room('SEAT'), inside = room as unknown as Inside;
  for (let i = 0; i < n; i++) { room.join('p' + i, 'SEAT'); room.pick('p' + i, WHO[i]); }
  room.start();
  inside.closed = [];
  // Far from everybody.
  Object.assign(inside.sebi.pose, { x: 14, z: 2 });
  const of = (i: number) => [...inside.sessions.values()].find((s) => s.character === WHO[i])!;
  /** Beside the seat, looking at it. */
  const near = (i: number, id: string) => {
    const seat = seatById(id)!, at = standUp(seat, seat, [], []);
    of(i).pose = { ...at, yaw: Math.atan2(-(seat.x - at.x), -(seat.z - at.z)) };
  };
  /** What the phones saw open when they pressed. */
  let saw = 0;
  const use = (i: number, kind: 'sit' | 'stand' | 'pc' | 'hint' | 'hide', id?: string) => room.use('p' + i, { kind, yaw: of(i).pose.yaw, id, ...(kind === 'hint' ? { slot: saw } : {}) });
  const sit = (i: number, id: string) => { near(i, id); use(i, 'sit', id); };
  let seq = 0;
  const push = (i: number, x: number, z: number) => { room.input('p' + i, { x, z, yaw: of(i).pose.yaw, seq: seq++ }); room.tick(); };
  const shown = (i: number) => room.snapshot().players.find((p) => p.character === WHO[i])!;
  return { see: (n: number) => { saw = n; }, room, inside, of, near, use, sit, push, shown };
}

test('the seats stand where their furniture does, each with free floor beside it', () => {
  assert.deepEqual(seats.map((s) => s.id), ['kitchenStoolWest', 'kitchenStoolWest2', 'kitchenStoolSouth', 'andreiChair', 'gamingChair', 'livingSofaWest', 'livingSofaEast']);
  for (const seat of seats) {
    const up = standUp(seat, { x: 0, z: 0 }, [], []);
    assert.ok(!blocked(up, []) && Math.hypot(up.x - seat.x, up.z - seat.z) <= SEAT.out, seat.id);
    assert.equal(seatInView(up, Math.atan2(-(seat.x - up.x), -(seat.z - up.z)), seats.filter((s) => s !== seat).map((s) => s.id))?.id, seat.id);
    const box = furniture.find((f) => f.id === seat.piece)!.box;
    // Pushed in under the table: out with who sits on it, clear of the table top.
    const x = seat.x - Math.sin(seat.yaw) * (seat.pull ?? 0), z = seat.z - Math.cos(seat.yaw) * (seat.pull ?? 0);
    assert.ok(x > box.x && x < box.x + box.w && z > box.z && z < box.z + box.d, seat.id);
    assert.equal(!!seat.pull, seat.id === 'kitchenStoolSouth', seat.id);
  }
  assert.ok(!seats.some((s) => furniture.find((f) => f.id === s.piece)!.kind === 'bed'));
});

test('looked at straight, a chair comes before a drawer and a hiding place, but not while he is after them', () => {
  const seat = seatById(PC_SEAT)!, at = { x: seat.x, z: seat.z - .9 }, yaw = Math.atan2(-(seat.x - at.x), -(seat.z - at.z));
  for (const other of ['open', 'hide']) {
    assert.equal(seatBefore(other, at, yaw, [], false)?.id, PC_SEAT);
    assert.equal(seatBefore(other, at, yaw + SEAT.straight + .05, [], false), undefined);
    assert.equal(seatBefore(other, at, yaw, [], true), undefined);
    assert.equal(seatBefore(other, at, yaw, [PC_SEAT], false), undefined);
  }
  for (const other of ['pick', 'door', 'thermostat', undefined]) assert.equal(seatBefore(other, at, yaw, [], false), undefined);
});

test('getting up is never into a gap without a way out', () => {
  for (const seat of seats) {
    const up = standUp(seat, seat, [], []);
    assert.ok(route(up, { x: 6, z: 9 }).length, seat.id);
    // And beside a friend who took that spot.
    assert.ok(route(standUp(seat, seat, [up], []), { x: 6, z: 9 }).length, seat.id);
  }
});

test('a moved chair takes its seat along, turned with it; a hidden one has none', () => {
  try {
    useLayout({ ...layout, pieces: [...layout.pieces, { id: 'gamingChair', x: 3.5, z: 11, rot: 90, from: { x: 4.19, z: 11.45 } }, { id: 'livingSofa', x: 10, z: .6, rot: 0, hidden: true, from: { x: 10, z: .5 } }] });
    const seat = seatById('gamingChair')!;
    assert.ok(Math.hypot(seat.x - 3.5, seat.z - 11) < .05);
    assert.ok(Math.abs(seat.yaw - -10 * Math.PI / 180) < 1e-6);
    assert.equal(seatById('livingSofaWest'), undefined);
  } finally { useLayout(layout); }
});

test('sit down: fixed there, everybody hears of it, one to a seat', () => {
  const { sit, of, shown, near, use } = start(2);
  sit(0, 'andreiChair');
  const seat = seatById('andreiChair')!;
  assert.equal(shown(0).seat, 'andreiChair');
  assert.deepEqual([of(0).pose.x, of(0).pose.z], [seat.x, seat.z]);
  sit(1, 'andreiChair');
  assert.equal(of(1).seat, undefined);
  sit(1, 'livingSofaWest');
  assert.equal(shown(1).seat, 'livingSofaWest');
  // Nor from across the room, hidden, or with something in the arms.
  use(1, 'stand');
  use(1, 'sit', 'gamingChair');
  assert.equal(of(1).seat, undefined);
  of(1).carrying = 'clothes';
  near(1, 'livingSofaEast');
  use(1, 'sit', 'livingSofaEast');
  assert.equal(of(1).seat, undefined);
});

test('the stick gets up at once, but not the push they sat down with', () => {
  const { sit, of, push } = start();
  sit(0, 'gamingChair');
  push(0, 0, 1);
  push(0, 0, 1);
  assert.ok(of(0).seat, 'the stick they walked here with');
  push(0, 0, 0);
  assert.ok(of(0).seat);
  push(0, 0, 1);
  assert.equal(of(0).seat, undefined);
  assert.ok(!blocked(of(0).pose, []));
});

test('up beside whoever stands in the way, never into them or the furniture', () => {
  const { sit, of, use } = start(3);
  for (const seat of seats) {
    sit(0, seat.id);
    const first = standUp(seat, seat, [], []);
    of(1).pose = { ...first, yaw: 0 };
    of(2).pose = { ...standUp(seat, seat, [first], []), yaw: 0 };
    use(0, 'stand');
    assert.equal(of(0).seat, undefined, seat.id);
    assert.ok(!blocked(of(0).pose, []), seat.id);
    for (const i of [1, 2]) assert.ok(Math.hypot(of(0).pose.x - of(i).pose.x, of(0).pose.z - of(i).pose.z) >= 2 * RADIUS, seat.id);
  }
});

for (const degrees of [18.5, 21]) test(`he catches somebody who sits: on their feet first (${degrees} degrees)`, () => {
  const { room, inside, sit, of } = start();
  Object.assign(inside.round, { temperature: degrees });
  // The new act's own scene first.
  for (let i = 0; i < 3; i++) room.tick();
  sit(0, 'livingSofaWest');
  const seat = seatById('livingSofaWest')!;
  inside.closed = [];
  Object.assign(inside.sebi.pose, { x: seat.x, z: seat.z + EJECT.grab - .05 });
  inside.sebi.startChase(room.snapshot().players[0]);
  for (let i = 0; i < 3 * HZ && !room.snapshot().sebi?.slap; i++) room.tick();
  const slap = room.snapshot().sebi?.slap;
  assert.equal(slap?.victim, 'klax');
  assert.equal(of(0).seat, undefined);
  assert.ok(!blocked(of(0).pose, inside.closed));
});

test('a phone that drops, a new layout and a new round clear the seat; nobody slaps or hides from one', () => {
  const { room, sit, of, use } = start(2);
  sit(0, 'livingSofaWest');
  use(0, 'hide', 'sebiBed');
  assert.equal(of(0).hidden, undefined);
  sit(1, 'livingSofaEast');
  assert.ok(!maySlap(room.snapshot(), 'klax', of(0).pose, 'rada'));
  room.disconnect('p0');
  assert.equal(of(0).seat, undefined);
  assert.ok(!blocked(of(0).pose, []));
  room.relayout();
  assert.equal(of(1).seat, undefined);
});

test('three hints for the whole team, whoever asks and however fast', () => {
  const { room, inside, sit, use, of, see } = start(4);
  sit(1, 'livingSofaWest');
  use(1, 'pc', 'on');
  assert.equal(room.snapshot().pc, undefined, 'only from its own chair');
  sit(0, PC_SEAT);
  use(0, 'hint');
  assert.equal(inside.computer.open.length, 0, 'it is off');
  use(0, 'pc', 'on');
  assert.deepEqual(room.snapshot().pc, { by: 'klax', open: [], more: true });
  // Presses that queued up on a slow line are one press.
  for (let i = 0; i < 5; i++) use(0, 'hint');
  assert.equal(inside.computer.open.length, 1);
  for (let i = 0; i < 9; i++) for (let p = 0; p < 4; p++) { see(i); use(p, 'hint'); }
  assert.deepEqual(room.snapshot().pc, { by: 'klax', open: ['barricade', 'jam', 'bleed'], more: false, spent: true });
  // M-096: his signs put it off, not they: it is still whole, and the next one sees what is open.
  of(0).seat!.pc = false;
  assert.equal(room.snapshot().smashed, undefined);
  use(0, 'stand');
  assert.equal(room.snapshot().pc, undefined);
  sit(2, PC_SEAT);
  use(2, 'pc', 'on');
  assert.equal(room.snapshot().pc?.open.length, PC.hints);
  // He is after them: off, and it does not come on.
  inside.sebi.startChase(room.snapshot().players.find((p) => p.character === 'alex'));
  room.tick();
  assert.equal(room.snapshot().pc, undefined);
  use(2, 'pc', 'on');
  assert.equal(room.snapshot().pc, undefined);
  assert.ok(of(2).seat, 'still sitting there');
});

test('he comes into the room: the PC is off and stays off while he is there; his signs put it off once', () => {
  const { room, inside, sit, use } = start();
  sit(0, PC_SEAT);
  use(0, 'pc', 'on');
  Object.assign(inside.sebi.pose, { x: 3.2, z: 10 });
  room.tick();
  assert.equal(room.snapshot().pc, undefined);
  use(0, 'pc', 'on');
  assert.equal(room.snapshot().pc, undefined);
  Object.assign(inside.sebi.pose, { x: 14, z: 2 });
  use(0, 'pc', 'on');
  assert.ok(room.snapshot().pc);
  Object.assign(inside.sebi, { cycle: 'signs', cycleLeft: 50 });
  room.tick();
  assert.equal(room.snapshot().pc, undefined);
  use(0, 'pc', 'on');
  room.tick();
  assert.ok(room.snapshot().pc);
});

test('which build: the most parts found first, never one that is made or seen', () => {
  const builds = new Map<BuildId, { n: number; done?: boolean; until?: number }>([['barricade', { n: 0 }], ['bleed', { n: 0 }], ['jam', { n: 0 }], ['trap', { n: 0 }]]);
  assert.equal(new Computer().next(builds, []), 'barricade');
  const pc = new Computer();
  assert.equal(pc.hint(builds, [['ulei'], ['galeata', 'carpa']]), 'bleed');
  builds.set('jam', { n: 2 });
  assert.equal(pc.hint(builds, [['ulei']]), 'jam');
  builds.set('barricade', { n: 3, until: 99 });
  assert.equal(pc.hint(builds, []), 'trap');
  assert.equal(pc.next(builds, []), undefined);
  // Nothing useful left spends nothing.
  const made = new Computer();
  for (const build of builds.values()) build.done = true;
  assert.equal(made.hint(builds, []), undefined);
  assert.equal(made.open.length, 0);
});

test('on every screen the body glides onto its seat and off it; one first seen there sits there', () => {
  const seat = seatById('andreiChair')!, from = { x: seat.x - .5, z: seat.z, yaw: 0 };
  const who = (more: object) => ({ character: 'alex', connected: true, ...from, ...more }) as Player;
  const sitting = who({ seat: seat.id, x: seat.x, z: seat.z }), bodies = createSeating();
  bodies.at(who({}), from, 0);
  const first = bodies.at(sitting, sitting, 16), half = bodies.at(sitting, sitting, 240), there = bodies.at(sitting, sitting, 700);
  assert.ok(Math.abs(first.x - from.x) < .01 && half.x > from.x + .1 && half.x < seat.x - .1);
  assert.deepEqual([there.x, there.z, there.yaw, there.still], [seat.x, seat.z, seat.yaw, true]);
  const up = bodies.at(who({}), from, 716);
  assert.ok(Math.abs(up.x - seat.x) < .01);
  assert.equal(bodies.at(who({}), from, 1200).x, from.x);
  assert.equal(createSeating().at(sitting, sitting, 0).x, seat.x);
});

test('the PC shows recipes from the game, one button, and what is left', () => {
  const rows = pcRows({ open: ['trap'], more: true });
  assert.deepEqual(rows.map((row) => [row.parts.length, !!row.shut, !!row.next]), [[2, false, false], [3, true, true], [3, true, false]]);
  assert.ok(!pcRows({ open: ['trap'], more: false }).some((row) => row.next));
  assert.deepEqual([[], ['jam'], ['jam', 'trap'], ['jam', 'trap', 'bleed']].map((open) => pcLeft({ open: open as BuildId[] })), ['Mai ai 3', 'Mai ai 2', 'Mai ai 1', 'Gata']);
});
