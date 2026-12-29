// M-199: the struggle is played where he catches them, torn loose it stays on their screen, and the third catch kills.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { useLayout } from '../shared/level/layout.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { STRUGGLE } from '../shared/chases.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { inRed, landmarks, RED, roomAt, type Point } from '../shared/level/apartment.ts';

type Session = { character: string; pose: Point & { yaw: number }; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; shouldered: Map<string, number>; sebi: object; closed: string[] };
/** He has Alex, at `at`, for the `n`th time (0: the first). */
function caught(at: Point, n = 0, names = ['alex', 'rada'], ejects = false) {
  const room = new Room('AICI', Date.now, { ejects }), inside = room as unknown as Inside;
  names.forEach((c, i) => { room.join('p' + i, 'AICI'); room.pick('p' + i, c); });
  room.start();
  const me = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  let seq = 0;
  const tick = (k = 1) => { while (k--) { names.forEach((_, i) => room.input('p' + i, { x: 0, z: 0, yaw: 0, seq: ++seq })); room.tick(); } };
  inside.round.temperature = ACTS.horror;
  tick(3);
  if (n) inside.shouldered.set('alex', n);
  me.pose = { ...at, yaw: 0 };
  Object.assign((inside.sebi as { pose: Point }).pose, at);
  Object.assign(inside.sebi, { holding: true, state: 'EjectPlayer', target: 'alex', grip: { player: { character: 'alex', connected: true, ...me.pose } } });
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  let waited = 0, from = me.pose;
  for (; waited < 9 * HZ && !view(); waited++) { from = { ...me.pose }; tick(); }
  const run = (press: boolean) => { for (let i = 0; view() && i < 30 * HZ; i++) { const it = view()!, now = room.snapshot().tick; if (press) for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct('p0', { part: it.part, at: now }); tick(); } };
  const hurt = () => room.snapshot().players.find((p) => p.character === 'alex')!.hurt;
  return { room, inside, me, tick, view, run, hurt, waited, from };
}
const file = 'public/levels/apartment-layout.json';
if (existsSync(file)) useLayout(readLayout(file));

test('it is played in the room where he catches them', () => {
  for (const room of ['hall', 'sebi', 'andrei', 'gaming', 'living'] as const) {
    const at = landmarks.patrol[room], t = caught(at);
    assert.equal(roomAt(at), room);
    assert.equal(t.view()?.stand?.room, room, room);
    assert.ok(Math.hypot(t.me.pose.x - at.x, t.me.pose.z - at.z) < 2.5, `${room}: ${t.me.pose.x} ${t.me.pose.z}`);
  }
});

test('torn loose twice, it stays on their screen; the third time there is nothing to press and they are dead', () => {
  for (const names of [['alex', 'rada'], ['alex']]) {
    for (let n = 0; n < STRUGGLE.escapes; n++) {
      const t = caught(landmarks.patrol.hall, n, names);
      assert.ok(t.view()!.marks);
      assert.equal(t.hurt(), undefined, 'not during the picture');
      t.run(true); t.tick(2);
      assert.equal(t.me.ghost, undefined);
      assert.equal(t.hurt(), n + 1);
      assert.equal(t.room.snapshot().players.find((p) => p.character === 'rada')?.hurt, undefined);
    }
    const t = caught(landmarks.patrol.hall, STRUGGLE.escapes, names);
    assert.equal(t.view()!.part, 'last');
    t.run(true); t.tick(2);
    assert.equal(t.hurt(), undefined);
    if (names.length > 1) assert.equal(t.me.ghost, true);
    assert.equal(t.room.snapshot().phase, names.length > 1 ? 'playing' : 'lost');
  }
});

test('back at a checkpoint they can tear loose once at least, however often they had before it', () => {
  for (const [before, after] of [[0, 0], [1, 1], [STRUGGLE.escapes, STRUGGLE.escapes - 1], [STRUGGLE.escapes + 1, STRUGGLE.escapes - 1]]) {
    const t = caught(landmarks.patrol.hall, STRUGGLE.escapes, ['alex']), room = t.room as unknown as { mark(place: string): never; deaths: { reach(mark: never): void } };
    // The checkpoint as it was made when they had torn loose so often.
    const now = new Map(t.inside.shouldered);
    t.inside.shouldered = new Map(before ? [['alex', before]] : []);
    room.deaths.reach(room.mark('dark'));
    t.inside.shouldered = now;
    t.run(true); t.tick(2);
    const lost = t.room.snapshot();
    assert.equal(lost.phase, 'lost');
    assert.deepEqual(t.room.again(0), { ok: true });
    assert.equal(t.inside.shouldered.get('alex') ?? 0, after, `${before}`);
  }
});

test('where there is no floor for it he pulls them along, does not stand about, and it begins near where they got to', () => {
  for (const { x, z } of [{ x: 7.85, z: 8 }, { x: 8.2, z: 5.9 }, landmarks.patrol.bath, landmarks.patrol.bath2, landmarks.patrol.kitchen]) {
    const t = caught({ x, z }, 0, ['alex', 'rada'], true);
    assert.ok(t.view(), `${x} ${z}`);
    assert.ok(t.waited < 5 * HZ, `${x} ${z}: ${t.waited / HZ} s`);
    assert.ok(Math.hypot(t.from.x - t.me.pose.x, t.from.z - t.me.pose.z) < 1.8, `${x} ${z}: from ${t.from.x} ${t.from.z} to ${t.me.pose.x} ${t.me.pose.z}`);
  }
});

test('caught in the red room, it is played there and they stay there', () => {
  for (const [x, z] of [[3.5, 3.3], [2.2, 2.4], [3, 4.2]]) {
    const t = caught({ x: x + RED.dx, z }, 0, ['alex', 'rada'], true);
    assert.ok(t.view() && inRed(t.view()!.stand!), `${x} ${z} ${JSON.stringify(t.view()?.stand)}`);
    assert.ok(t.waited < 5 * HZ, `${t.waited}`);
    t.run(true); t.tick(2);
    assert.ok(inRed(t.me.pose), `${t.me.pose.x}`);
    assert.equal(t.me.ghost, undefined);
  }
});
