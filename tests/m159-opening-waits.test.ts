import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openingFlow, patience } from '../host/opening/flow.ts';
import { OPENING_WAIT_MS } from '../shared/opening.ts';

const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function stage(cast: string[]) {
  const node = () => ({ className: '', dataset: {}, classList: { add() {}, remove() {} }, append() {}, remove() {}, replaceChildren() {}, contains: () => false }) as any;
  Object.assign(globalThis, { document: { hidden: false, createElement: node, body: node() }, window: { addEventListener() {}, removeEventListener() {} } });
  const said: string[] = [];
  let raise: (ok: boolean) => void = () => {}, played = 0;
  const wall = { curtain: new Promise<boolean>((done) => { raise = done; }), playOpening({ onStart }: any) { played++; onStart(); return { skip() {}, stop() {} }; }, dispose() {} };
  const flow = openingFlow(node(), { emit: (_event: string, step: string) => said.push(step) } as any, () => wall as any, () => {});
  flow.loading({ opening: { cast } } as any);
  return { flow, said, raise: (ok = true) => raise(ok), get played() { return played; } };
}

test('M-159: two players and a quick READY: the opening scene still comes when it is loaded 20 s later', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const s = stage(['alex', 'rada']);
  s.flow.intro();
  t.mock.timers.tick(20_000); await settle();
  assert.deepEqual(s.said, []);
  s.raise(); await settle();
  assert.equal(s.played, 1);
  assert.deepEqual(s.said, ['started']);
});

test('M-159: it does not wait for ever, nor for a scene that cannot be', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const slow = stage(['alex']);
  slow.flow.intro();
  t.mock.timers.tick(patience(1)); await settle();
  assert.deepEqual(slow.said, ['over']);
  const broken = stage(['alex']);
  broken.flow.intro(); broken.raise(false); await settle();
  assert.deepEqual(broken.said, ['over']);
});

test('M-159: the server is more patient than the TV', () => {
  for (const players of [1, 2, 3, 4]) assert.ok(patience(players) + 2000 < OPENING_WAIT_MS);
});
