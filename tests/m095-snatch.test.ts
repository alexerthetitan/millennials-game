// M-095: the film of the snatch: who is in it, what stands still, and how everybody wakes up.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { createDark, DARK, toFront } from '../client/dark.ts';
import { Room } from '../server/room.ts';
import { ACTS, CHARACTERS, HZ, SNATCH, type Character } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { FRONT_OPEN, onStairs } from '../shared/level/apartment.ts';
import { redPoints } from '../shared/level/red.ts';
import { doing } from '../shared/players/moves.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { castOf, filmOn, snatching, steady } from '../shared/snatch/story.ts';

interface Seat { character: Character; pose: { x: number; z: number; yaw: number }; carrying?: string; hidden?: string; ghost?: boolean }
interface Inside { round: { temperature: number; elapsed: number; extra: number }; sessions: Map<string, Seat>; closed: string[]; red: Record<string, unknown>;
  sebi: { state: string; target: unknown; lecture: unknown; holding: boolean; frozen(): Character | undefined }; leave(s: Seat, creak: boolean): void }
function start(who: readonly Character[] = CHARACTERS) {
  const room = new Room('FILM', { random: () => .4 } as never);
  who.forEach((c, i) => { room.join('p' + i, 'FILM'); room.pick('p' + i, c); });
  room.start();
  const t = room as unknown as Inside;
  t.round.temperature = ACTS.horror;
  room.tick();
  const seat = (c: Character) => [...t.sessions.values()].find((s) => s.character === c)!;
  const snatch = (c: Character) => {
    t.red = { ...t.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
    Object.assign(seat(c), { carrying: 'thermostat', pose: { ...redPoints.entry, yaw: 0 } });
    t.leave(seat(c), false);
  };
  return { room, t, seat, snatch, run(n: number) { for (let i = 0; i < n; i++) room.tick(); } };
}

test('there is a film and a sound for whoever carries it and whoever else is there', () => {
  const files = new Set<string>();
  for (const carrier of CHARACTERS) for (let mask = 0; mask < 16; mask++) {
    const cast = castOf(carrier, CHARACTERS.filter((_, i) => mask & 1 << i));
    assert.equal(cast[0], carrier);
    files.add(`film/${cast.join('-')}.mp4`).add(`sound/${carrier}-${cast.length}.m4a`);
  }
  assert.equal(files.size, 32 + 16);
  for (const file of files) assert.ok(existsSync(new URL('../shared/snatch/' + file, import.meta.url)), file);
});

test('while it is on nothing moves and the clock gets its time back; then the door is open and nobody has it', () => {
  const g = start(), { t } = g;
  g.snatch('marica');
  const before = structuredClone(g.room.snapshot()), left = 18_000 + t.round.extra - t.round.elapsed;
  assert.equal(before.stairs!.taken!.cast.join(), 'marica,rada,klax,alex');
  assert.equal(g.seat('marica').carrying, undefined);
  g.room.input('p0', { seq: 7, x: 1, z: 0, yaw: 1 });
  g.run(SNATCH.stillTicks - 1);
  const during = g.room.snapshot();
  assert.ok(snatching(during.stairs!.taken, during.tick) && !filmOn(during.stairs!.taken, during.tick));
  assert.deepEqual(during.players.map((p) => [p.x, p.z]), before.players.map((p) => [p.x, p.z]));
  assert.equal(during.temperature, before.temperature);
  assert.equal(during.players[0].ack, 7);
  assert.equal(doing(during.players[0], during).act!.clip, 'GetUpBack');
  assert.equal(doing(during.players[0], during).act!.t, 0, 'flat on their back');
  g.run(1);
  assert.equal(18_000 + t.round.extra - t.round.elapsed, left);
  const after = g.room.snapshot();
  assert.ok(!snatching(after.stairs!.taken, after.tick) && after.closed.includes(FRONT_OPEN));
  assert.equal(after.red!.thermostat, 'hidden');
  assert.ok(after.sebi!.away, 'he is gone');
  g.run(HZ);
  const up = g.room.snapshot();
  assert.ok(doing(up.players[0], up).act!.t > .5, 'they get up');
  g.run(5 * HZ);
  assert.ok(up.players.every((p) => !p.held && !onStairs(p)));
});

test('he was busy with somebody: that is over, and they are in it like the others', () => {
  const g = start();
  Object.assign(g.t.sebi, { state: 'EjectPlayer', target: 'rada', holding: true });
  assert.equal(g.t.sebi.frozen(), 'rada');
  g.snatch('alex');
  assert.equal(g.t.sebi.frozen(), undefined);
  assert.ok(g.room.snapshot().stairs!.taken!.cast.includes('rada'));
  assert.equal(g.room.snapshot().players.find((p) => p.character === 'rada')!.held, undefined);
});

test('a ghost is not in it; whoever was hiding is', () => {
  const g = start();
  g.seat('klax').ghost = true;
  g.seat('rada').hidden = 'sebiCurtain';
  g.snatch('alex');
  assert.equal(g.room.snapshot().stairs!.taken!.cast.join(), 'alex,rada,marica');
  assert.equal(g.seat('rada').hidden, undefined);
});

test('no cue sounds over the film', () => {
  const g = start(), before = g.room.snapshot();
  g.snatch('alex');
  assert.deepEqual(cues(before, g.room.snapshot(), 'alex'), []);
});

test('the phone: black behind the film, then the eyes of M-081, once; a ghost sees on', () => {
  const dark = createDark(), taken = { tick: 100, cast: ['alex', 'rada'] as Character[] };
  const state = (tick: number) => ({ tick, phase: 'playing', players: [{ character: 'alex' }, { character: 'klax', ghost: true }], stairs: { taken } }) as unknown as Snapshot;
  const at = (tick: number) => (tick - 100) / HZ * 1000, see = (tick: number, who: Character = 'alex') => dark.update(state(tick), who, at(tick), { held: false, calm: false });
  see(101, 'klax');
  assert.equal(dark.on, false);
  see(101);
  assert.ok(dark.black(at(101)) && dark.fell && dark.waking);
  assert.equal(dark.since(at(101)), undefined, 'no heartbeat under the film');
  const end = SNATCH.filmTicks / HZ * 1000;
  see(100 + SNATCH.filmTicks);
  assert.ok(dark.black(end) && dark.look(end).down === 1);
  assert.ok(!dark.blind(end + DARK.open[1] * 1000 + 1));
  assert.ok(SNATCH.stillTicks / HZ >= SNATCH.filmTicks / HZ + DARK.open[1] - .05, 'the round waits for their eyes');
  assert.equal(dark.look(end + DARK.rise[1] * 1000 + 1).down, 0);
  assert.equal(dark.on, false);
  see(100 + SNATCH.stillTicks + 90);
  assert.equal(dark.on, false, 'not again');
});

test('they wake up facing the front door only if no wall hides it', () => {
  const straight = toFront({ x: 7.8, z: 7 }, [FRONT_OPEN])!;
  assert.ok(Math.cos(straight) < -.99, 'south');
  assert.equal(toFront({ x: 6.4, z: 6.6 }, [FRONT_OPEN]), undefined);
});

test('whoever got out of Baia 2 is in it, whoever is still inside is not', () => {
  for (const [state, inIt] of [['in', false], ['out', true]] as const) {
    const g = start(), cells = (g.room as unknown as { lockup: { cells: Map<string, unknown> } }).lockup.cells;
    cells.set('rada', { state });
    g.snatch('alex');
    assert.equal(g.room.snapshot().stairs!.taken!.cast.includes('rada'), inIt, state);
  }
});

test('a page that missed a pause puts its clock back; jitter does not', () => {
  assert.equal(steady(1000, 1200), 1000);
  assert.equal(steady(1000, 900), 900);
  assert.equal(steady(1000, 4000), 4000);
});
