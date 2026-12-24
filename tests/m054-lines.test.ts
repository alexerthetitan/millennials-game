// M-054 step 6: when Sebi says the lines of bank v3 (the boards, the jam and the spray are tested with their items).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { CHASE_LINES, IDLE_LINES, LEAVE_LINES, Sebi, SLIP_LINES, SWEATER_LINES } from '../server/sebi.ts';
import { HZ, TALK } from '../shared/constants.ts';
import { LINE_SECONDS } from '../shared/voice-lines.ts';

type Talker = Pick<Sebi, 'snapshot' | 'stun'> & { lastTick: number; act: number; stunned: number; sweep?: object; pools: Record<string, unknown>; spoke: Map<string, number>; quietUntil: number; talkedAt: number;
  warn(now: number): void; mutter(world: object): void; idleAt: number; cycle: string; state: string; pose: { x: number; z: number; yaw: number } };
const him = () => new Sebi(0) as unknown as Talker;
const said = (s: Talker) => s.snapshot().say?.id;

test('the oil: U1 the first time, U2 or a new one the next (M-085); the fuse: F1', () => {
  const s = him();
  s.lastTick = 100;
  assert.ok(s.stun(20, 'slip'));
  assert.equal(said(s), 'U1');
  s.stunned = 0; s.lastTick += 60 * HZ;
  s.stun(20, 'slip');
  assert.ok(['U2', 'N15', 'N16'].includes(said(s)!), said(s));
  s.stunned = 0; s.lastTick += 60 * HZ;
  s.stun(20);
  assert.equal(said(s), 'F1');
});

test('a floor: M1 on the stairs, a warning of the old kind when it was said lately', () => {
  const s = him();
  s.sweep = {};
  s.warn(100);
  assert.equal(said(s), 'M1');
  s.warn(100 + 90 * HZ);
  assert.match(said(s)!, /^H/);
  s.warn(101 + TALK.repeatTicks);
  assert.equal(said(s), 'M1');
  s.sweep = undefined;
  s.warn(101 + 2 * TALK.repeatTicks);
  assert.match(said(s)!, /^H/, 'not at home');
});

test('fourteen degrees: D5 around then only', () => {
  for (const [temperature, five] of [[13.2, false], [14, true], [14.8, false]] as const) {
    const s = him(), lines = new Set<string>();
    for (let k = 1; k < 30; k++) {
      Object.assign(s, { act: 2, cycle: 'calm', state: 'Routine', idleAt: 0, quietUntil: 0, talkedAt: -Infinity });
      s.mutter({ round: { elapsed: k * (TALK.repeatTicks + 1), act: 2, temperature }, players: [] });
      lines.add(said(s)!);
    }
    assert.equal(lines.has('D5'), five, String(temperature));
    assert.ok([...lines].every((id) => (IDLE_LINES as readonly string[]).includes(id) || id === 'D5'));
  }
});

test('every line these pools and events name is recorded, and said', () => {
  for (const id of [...CHASE_LINES, ...IDLE_LINES, ...LEAVE_LINES, ...SLIP_LINES, ...SWEATER_LINES]) assert.ok(id in LINE_SECONDS, id);
  const code = readFileSync('server/sebi.ts', 'utf8') + readFileSync('server/room.ts', 'utf8');
  const v3 = Object.keys(LINE_SECONDS).filter((id) => /^(B[1-3]|U[12]|S[1-3]|F1|J[12]|K1|M[1-4]|C[4-6]|D[4-6]|G[1-4]|W01)$/.test(id));
  assert.equal(v3.length, 27);
  assert.deepEqual(v3.filter((id) => !code.includes(`'${id}'`)), []);
});
