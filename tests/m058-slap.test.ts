// M-058: a slap for a friend: when it is offered, what it costs (nothing), and what every screen hears of it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Items } from '../server/items.ts';
import { Room } from '../server/room.ts';
import { cues } from '../shared/cues.ts';
import { approachable } from '../shared/highlight.ts';
import { ACTS, HZ, SLAP, type Character } from '../shared/constants.ts';
import { doors, type Point } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked } from '../shared/level/motion.ts';
import { CLIP_TICKS, HIT_TICKS, landing, maySlap, slapSide } from '../shared/level/slap.ts';
import type { Intent, Player, Snapshot } from '../shared/protocol.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));

type Session = { character: Character; pose: Intent; hidden?: string; ghost?: boolean; carrying?: string; valve?: unknown; exiting?: number; sweaterUntil?: number; socket: string | null; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: { elapsed: number; temperature: number }; closed: string[]; sebi: { pose: Intent }; phase: string };

/** Every round of this file is dealt the same: what lies about must not decide whether USE is free. */
const deal = () => { let seed = 6; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647; };

const bare = (room: Room) => { const { items } = room as unknown as { items: Items }; items.things = items.things.filter((t) => t.in); };

/** Free floor of the living room with nothing in reach whichever way one looks, and a metre of the same round it. */
const MIDDLE = (() => {
  deal();
  const room = new Room('FREE');
  room.join('p', 'FREE');
  room.pick('p', 'alex');
  room.start();
  // M-110: with four players a magazine lies on the sofa and one on the table: not in this file.
  bare(room);
  const { items } = room.snapshot();
  const quiet = (p: Point) => !blocked(p, []) && Array.from({ length: 24 }, (_, i) => i).every((i) => !allTargets(p, i * Math.PI / 12, { items }).length);
  for (let x = 7.2; x < 11; x += .05) for (let z = 1; z < 5; z += .05) {
    if ([[0, 0], [0, -.7], [0, .7], [.7, 0], [-.7, 0], [.7, -.7]].every(([dx, dz]) => quiet({ x: x + dx, z: z + dz }))) return { x, z };
  }
  throw new Error('no quiet floor');
})();
const who = ['alex', 'rada', 'marica', 'klax'] as const;

/** Alex looks north at Rada, 0.7 m away, who looks back at them. The other two stand far off. */
function setup() {
  deal();
  const room = new Room('SLAP', undefined, { ejects: false });
  who.forEach((c, i) => { room.join('p' + i, 'SLAP'); room.pick('p' + i, c); });
  room.start();
  bare(room);
  const inside = room as unknown as Inside, session = (c: Character) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const seat = (c: Character, x: number, z: number, yaw: number) => { session(c).pose = { x, z, yaw }; };
  seat('alex', MIDDLE.x, MIDDLE.z, 0);
  seat('rada', MIDDLE.x, MIDDLE.z - .7, Math.PI);
  const slap = (from: Character = 'alex', to: Character = 'rada', yaw = session(from).pose.yaw) => {
    const before = room.snapshot().slaps?.length ?? 0;
    room.use('p' + who.indexOf(from), { kind: 'slap', yaw, id: to });
    return (room.snapshot().slaps?.length ?? 0) > before;
  };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) room.tick(); };
  return { room, inside, session, seat, slap, ticks };
}

test('M-058: face from the front half, back of the head from behind; one at a time, over after its clips', () => {
  const s = setup();
  s.ticks(1);
  assert.ok(s.slap());
  const slap = s.room.snapshot().slaps![0];
  assert.deepEqual({ ...slap, tick: 0 }, { by: 'alex', to: 'rada', side: 'face', tick: 0 });
  s.ticks(HIT_TICKS - 1);
  assert.equal(s.room.snapshot().slaps![0].hit, undefined);
  s.ticks(1);
  assert.equal(s.room.snapshot().slaps![0].hit, true);
  s.ticks(CLIP_TICKS - HIT_TICKS);
  assert.equal(s.room.snapshot().slaps, undefined);
  const at = { x: 0, z: 0 };
  assert.equal(slapSide(at, { x: 0, z: -.7, yaw: Math.PI }), 'face');
  assert.equal(slapSide(at, { x: 0, z: -.7, yaw: 0 }), 'back');
  assert.equal(slapSide(at, { x: 0, z: -.7, yaw: Math.PI / 2 + .1 }), 'face');
  assert.equal(slapSide(at, { x: 0, z: -.7, yaw: Math.PI / 2 - .1 }), 'back');
});

test('M-058: a metre at most, in front, no wall and no shut door between', () => {
  const s = setup();
  s.seat('rada', MIDDLE.x, MIDDLE.z - 1.05, 0);
  assert.ok(!s.slap(), 'too far');
  s.seat('rada', MIDDLE.x, MIDDLE.z - .95, 0);
  assert.ok(!s.slap('alex', 'rada', Math.PI), 'behind the slapper');
  assert.ok(!s.slap('alex', 'marica'), 'somebody else');
  assert.ok(!s.slap('alex', 'alex'));
  assert.ok(s.slap(), 'in reach');
  // The rule alone: through a door that is open, and one that is shut; through a wall.
  const door = doors.find((d) => d.id === 'living')!.box, mid = { x: door.x + door.w / 2, z: door.z + door.d / 2 }, across = door.w < door.d;
  const state = setup().room.snapshot(), put = (d: number) => across ? { x: mid.x + d, z: mid.z } : { x: mid.x, z: mid.z + d };
  const a = put(.4), b = put(-.4), yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  Object.assign(state.players.find((p) => p.character === 'rada')!, b);
  assert.ok(maySlap({ ...state, closed: [] }, 'alex', { ...a, yaw }, 'rada'));
  assert.ok(!maySlap({ ...state, closed: ['living'] }, 'alex', { ...a, yaw }, 'rada'));
  const beside = across ? { x: 0, z: door.d / 2 + .15 } : { x: door.w / 2 + .15, z: 0 };
  Object.assign(state.players.find((p) => p.character === 'rada')!, { x: b.x + beside.x, z: b.z + beside.z });
  assert.ok(!maySlap({ ...state, closed: [] }, 'alex', { x: a.x + beside.x, z: a.z + beside.z, yaw }, 'rada'), 'a wall');
});

test('M-058: whatever USE can do comes first', () => {
  const s = setup();
  // Anywhere in the flat: where the slapper has any target at all, no slap; where there is none, one.
  let targets = 0, free = 0;
  for (let x = 1; x < 11; x += .5) for (let z = 1; z < 9; z += .5) {
    const t = setup(), at = { x, z };
    if (blocked(at, []) || blocked({ x, z: z - .5 }, [])) continue;
    t.seat('alex', x, z, 0);
    t.seat('rada', x, z - .5, 0);
    const may = maySlap(t.room.snapshot(), 'alex', { ...at, yaw: 0 }, 'rada');
    const state = t.room.snapshot(), any = allTargets(at, 0, { windows: state.windows, act: 1, heat: state.heat, items: state.items, sebi: approachable(state.sebi) ? state.sebi : undefined, closed: state.closed }).length > 0;
    if (!may) continue;
    assert.equal(t.slap(), !any, `${x} ${z}`);
    if (any) targets++; else free++;
  }
  assert.ok(targets > 20 && free > 5, `${targets} with a target, ${free} without`);
  // Sebi to talk to, and something in the arms.
  s.inside.sebi.pose = { x: MIDDLE.x + .1, z: MIDDLE.z - 1, yaw: 0 };
  assert.ok(!s.slap(), 'Sebi stands there');
  s.inside.sebi.pose = { x: 1, z: 1, yaw: 0 };
  s.session('alex').carrying = 'clothes';
  assert.ok(!s.slap(), 'hands full');
  s.session('alex').carrying = undefined;
  s.session('rada').carrying = 'clothes';
  assert.ok(s.slap(), 'the other one may carry something');
  s.ticks(CLIP_TICKS);
  assert.equal(s.session('rada').carrying, 'clothes', 'and keeps it');
});

test('M-058: 20 s for the slapper, 5 s for whoever got one', () => {
  const s = setup();
  s.seat('marica', MIDDLE.x + .7, MIDDLE.z - .7, Math.PI / 2);
  assert.ok(s.slap());
  assert.ok(!s.slap('marica'), 'they are in the middle of one');
  s.ticks(CLIP_TICKS + 1);
  assert.ok(!s.slap('marica'), 'left alone for 5 s');
  s.ticks(SLAP.safeTicks - CLIP_TICKS - 2);
  assert.ok(!s.slap('marica'));
  assert.equal(s.room.snapshot().players.find((p) => p.character === 'rada')!.slapSafe, true);
  s.ticks(1);
  assert.ok(s.slap('marica'), 'then again');
  s.ticks(SLAP.restTicks - SLAP.safeTicks - 1);
  assert.equal(s.room.snapshot().players.find((p) => p.character === 'alex')!.slapRest, true);
  assert.ok(!s.slap(), '19.95 s');
  s.ticks(1);
  assert.ok(s.slap(), '20 s');
});

test('M-058: never with somebody who is out of it, on either end', () => {
  const state = setup().room.snapshot();
  const at = { x: MIDDLE.x, z: MIDDLE.z, yaw: 0 };
  const as = (c: Character, more: Partial<Player>, base = state): Snapshot => ({ ...base, players: base.players.map((p) => p.character === c ? { ...p, ...more } : p) });
  assert.ok(maySlap(state, 'alex', at, 'rada'));
  const out: Partial<Player>[] = [{ hidden: 'bed' }, { ghost: true }, { connected: false }, { held: 'ear' }, { held: 'lecture' }, { sweater: true }, { valve: .1 }, { exiting: .1 }, { locked: 'in' }];
  for (const more of out) for (const c of ['alex', 'rada'] as const) assert.ok(!maySlap(as(c, more), 'alex', at, 'rada'), `${c} ${JSON.stringify(more)}`);
  assert.ok(!maySlap(as('rada', { x: at.x + 30, z: at.z - .7 }), 'alex', { ...at, x: at.x + 30 }, 'rada'), 'the red room');
  const vote = { vote: { id: 1 } } as unknown as Partial<Snapshot>, zoom = { sebi: { ...state.sebi!, ceiling: { room: 'living', zoom: true } } } as Partial<Snapshot>;
  for (const more of [{ paused: 'menu' }, { phase: 'won' }, vote, zoom] as Partial<Snapshot>[]) assert.ok(!maySlap({ ...state, ...more }, 'alex', at, 'rada'), Object.keys(more).join());
});

test('M-058: off from 16 °C on by one constant; with it on, still never in a scare, a scene or a puzzle', () => {
  assert.equal(SLAP.horror, false);
  const state = { ...setup().room.snapshot(), act: 3, flipTick: 0, tick: 2000 } as Snapshot;
  const at = { x: MIDDLE.x, z: MIDDLE.z, yaw: 0 };
  assert.ok(!maySlap(state, 'alex', at, 'rada'));
  assert.ok(maySlap(state, 'alex', at, 'rada', true));
  assert.ok(!maySlap({ ...state, tick: ACTS.stareTicks - 1 }, 'alex', at, 'rada', true), 'the flip');
  const stairs = { floor: 1, since: 0, gate: false, here: 0, all: 4 };
  assert.ok(!maySlap({ ...state, act: 1, stairs }, 'alex', at, 'rada'), 'the stairwell');
  assert.ok(maySlap({ ...state, stairs }, 'alex', at, 'rada', true));
  const never: object[] = [{ taken: { tick: 1990, cast: ['alex'] } }, { lift: {} }, { lift: { from: 1990 } }, { mistake: { kind: 'lock', tick: 1990 } },
    { puzzle: { kind: 'rainbow', phase: 'show' } }, { puzzle: { kind: 'adverts', tv: 'adverts' } }];
  for (const more of never) assert.ok(!maySlap({ ...state, stairs: { ...stairs, ...more } } as Snapshot, 'alex', at, 'rada', true), JSON.stringify(more));
  // On the server as well.
  const s = setup();
  s.inside.round.temperature = ACTS.horror;
  s.ticks(1);
  s.seat('alex', MIDDLE.x, MIDDLE.z, 0);
  s.seat('rada', MIDDLE.x, MIDDLE.z - .7, 0);
  s.ticks(ACTS.stareTicks + 1);
  assert.ok(!s.slap());
});

test('M-058: it ends at once when something real happens to one of them, and misses whoever walked off', () => {
  for (const c of ['alex', 'rada'] as const) for (const more of [{ hidden: 'bed' }, { ghost: true }] as Partial<Session>[]) {
    const s = setup();
    assert.ok(s.slap());
    s.ticks(3);
    assert.equal(s.room.snapshot().slaps?.length, 1);
    Object.assign(s.session(c), more);
    s.ticks(1);
    assert.equal(s.room.snapshot().slaps, undefined, `${c} ${JSON.stringify(more)}`);
  }
  const flip = setup();
  assert.ok(flip.slap());
  flip.inside.round.temperature = ACTS.horror;
  flip.ticks(1);
  assert.equal(flip.room.snapshot().slaps, undefined, '16 °C');
  const s = setup();
  assert.ok(s.slap());
  s.seat('rada', MIDDLE.x, MIDDLE.z - 1.3, 0);
  const seen: Snapshot[] = [s.room.snapshot()];
  for (let i = 0; i < CLIP_TICKS; i++) { s.ticks(1); seen.push(s.room.snapshot()); }
  assert.equal(seen[HIT_TICKS].slaps![0].hit, false);
  assert.ok(seen.slice(1).every((now, i) => !landing(seen[i], now).length && !cues(seen[i], now).some((cue) => cue.name === 'slap')), 'no sound');
});

test('M-058: one sound at the hit: on the TV, near on the two phones, none far away', () => {
  const s = setup();
  assert.ok(s.slap());
  const heard: Record<string, [number, number][]> = { tv: [], alex: [], marica: [] };
  let before = s.room.snapshot();
  s.seat('marica', 1.5, 9, 0);
  for (let i = 1; i <= CLIP_TICKS; i++) {
    s.ticks(1);
    const now = s.room.snapshot();
    for (const [name, me] of [['tv', undefined], ['alex', 'alex'], ['marica', 'marica']] as const) for (const cue of cues(before, now, me)) if (cue.name === 'slap') heard[name].push([i, cue.volume]);
    before = now;
  }
  assert.deepEqual(heard.tv, [[HIT_TICKS + 2, .5]]);
  assert.deepEqual(heard.alex, [[HIT_TICKS + 2, 1]]);
  assert.deepEqual(heard.marica, []);
});

test('M-058: with and without slaps it is the same round: Sebi, positions, doors, catches, the recap', () => {
  const play = (slaps: boolean) => {
    const s = setup(), log: unknown[] = [];
    // At 12 °C he hears whoever runs.
    s.inside.round.temperature = 12;
    let given = 0;
    for (let i = 0; i < 90 * HZ; i++) {
      // Alex and Rada walk side by side, up and down; every now and then one slaps the other.
      const x = Math.sin(i / 6) * .4;
      s.room.input('p0', { x, z: 0, yaw: 0, seq: i });
      s.room.input('p1', { x, z: 0, yaw: 0, seq: i });
      if (slaps && i % 5 === 0) { given += Number(s.slap('alex', 'rada')); given += Number(s.slap('rada', 'alex', Math.PI)); }
      s.room.tick();
      const { players, slaps: _, ...rest } = s.room.snapshot();
      log.push(JSON.stringify([rest, players.map(({ slapRest: _a, slapSafe: _b, ...p }) => p)]));
    }
    return { log, given, recap: (s.room as unknown as { recap(): unknown }).recap() };
  };
  const without = play(false), withThem = play(true);
  assert.ok(withThem.given >= 4, `${withThem.given} slaps`);
  assert.equal(withThem.log.findIndex((line, i) => line !== without.log[i]), -1);
  assert.deepEqual(withThem.recap, without.recap);
});
