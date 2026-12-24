// M-085 step 1, Sebi's 24 new lines: each one is in a pool, has its mouth in both takes, and the catch lines keep to
// where they fit.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CATCH_LINES, CHASE_LINES, HORROR_IDLE, IDLE_LINES, LOST_LINES, MOVE_LINES, Pool, RADIATOR_LINES, Sebi, SHUT_LINES, SLIP_LINES } from '../server/sebi.ts';
import { HZ } from '../shared/constants.ts';

type Line = { id: string; pool?: string; phase: string; duration_s: number; horror_duration_s: number };
const { lines } = JSON.parse(readFileSync('shared/audio/sebi/manifest.json', 'utf8')) as { lines: Line[] };
const fresh = lines.filter((l) => /^N\d+$/.test(l.id));
const POOLS: Record<string, readonly string[]> = { catch: CATCH_LINES, chase: CHASE_LINES, hunt_lost: LOST_LINES, radiator_found: RADIATOR_LINES,
  thermostat_moved: MOVE_LINES, slip_oil: SLIP_LINES, locked_in: SHUT_LINES, idle_alone: IDLE_LINES, horror_only: HORROR_IDLE };

test('M-085: all 24 are in the pool the manifest names, the horror ones only there', () => {
  assert.equal(fresh.length, 24);
  for (const { id, pool, phase } of fresh) {
    assert.deepEqual(Object.keys(POOLS).filter((name) => POOLS[name].includes(id)), [pool], id);
    if (phase === 'horror') assert.equal(pool, 'horror_only');
  }
});

test('M-085: his mouth has cues for both takes, as long as the sound', () => {
  for (const variant of ['normal', 'horror'] as const) {
    const sync = JSON.parse(readFileSync(`shared/sebi/lipsync-${variant}.json`, 'utf8')) as Record<string, { d: number; c: [number, string][] }>;
    for (const l of fresh) {
      const { d, c } = sync[l.id];
      assert.ok(Math.abs(d - (variant === 'normal' ? l.duration_s : l.horror_duration_s)) < .1, `${l.id} ${variant}`);
      assert.ok(c.some(([, shape]) => shape !== 'X' && shape !== 'A'), `${l.id} ${variant}: it opens`);
    }
  }
});

type Inner = { spoke: Map<string, number>; quietUntil: number; catchLine(world: unknown, hiding: boolean): string | undefined };
const world = (act: number, elapsed: number) => ({ round: { act, elapsed } });
/** Every line he could say, by a run of draws far apart. */
function drawn(act: number, hiding: boolean) {
  const sebi = new Sebi(0) as unknown as Inner, ids: (string | undefined)[] = [];
  for (let i = 0; i < 40; i++) ids.push(sebi.catchLine(world(act, i * 300 * HZ), hiding));
  return ids;
}

test('M-085: over a hiding place L16 comes first; the kitchen is named only before 16 °C', () => {
  assert.equal(drawn(2, true)[0], 'L16');
  assert.deepEqual([...new Set(drawn(2, true))].sort(), ['L16', 'N1', 'N3']);
  assert.deepEqual([...new Set(drawn(2, false))].sort(), ['N1', 'N2', 'N3']);
  assert.deepEqual([...new Set(drawn(3, true))].sort(), ['L16', 'N1']);
  assert.deepEqual([...new Set(drawn(3, false))].sort(), ['N1', 'N2']);
});

test('M-085: after a chase he does not talk over himself, nor say the same within 4 minutes', () => {
  const sebi = new Sebi(0) as unknown as Inner;
  sebi.quietUntil = 50;
  assert.equal(sebi.catchLine(world(2, 49), false), undefined);
  for (const id of CATCH_LINES) sebi.spoke.set(id, 60);
  assert.equal(sebi.catchLine(world(2, 100), false), undefined);
  assert.equal(sebi.catchLine(world(2, 100), true), 'L16', 'out of a hiding place there is always one');
});

test('M-085: the new lines come up within a round: anywhere after the first, the old ones in their order', () => {
  const old = CHASE_LINES.filter((id) => !/^N/.test(id)), places = new Set<number>();
  for (let i = 0; i < 200; i++) {
    const pool = new Pool(CHASE_LINES, Math.random, true), said = CHASE_LINES.map(() => pool.draw()!);
    assert.equal(said[0], 'C1');
    assert.deepEqual(said.filter((id) => !/^N/.test(id)), old);
    assert.deepEqual([...said].sort(), [...CHASE_LINES].sort());
    places.add(said.indexOf('N4'));
  }
  assert.equal(places.size, CHASE_LINES.length - 1);
});
