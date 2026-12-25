// M-114: the scenes on the player's page: which picture at which moment, and the files that come a piece at a time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchGently, lossPart, openingFrame } from '../client/reels.ts';
import { openingPlan } from '../shared/opening.ts';
import type { Character } from '../shared/constants.ts';

const ALL: Character[] = ['alex', 'klax', 'marica', 'rada'];

test('with all four the opening is the video from end to end', () => {
  const plan = openingPlan(ALL);
  assert.ok(Math.abs(plan.seconds - 30.5) < 1e-9);
  for (let t = 0; t < 30.4; t += .1) assert.ok(Math.abs(openingFrame(plan, t) - t) < .06, `${t}: ${openingFrame(plan, t)}`);
});

test('with fewer the shots of the others are never seen, and the logo is whole', () => {
  const whole = openingPlan(ALL).cuts;
  for (const cast of [['alex'], ['marica'], ['rada', 'klax'], ['marica', 'rada']] as Character[][]) {
    const plan = openingPlan(cast), mine = new Set(plan.cuts.map(({ id }) => id));
    for (let t = .01; t < plan.logo - .01; t += .05) {
      const at = openingFrame(plan, t), shot = whole.findLast(({ from }) => from <= at + .01)!;
      assert.ok(mine.has(shot.id), `${cast} at ${t.toFixed(2)}: ${shot.id}`);
    }
    assert.ok(Math.abs(openingFrame(plan, plan.seconds) - 30.5) < 1e-9);
  }
});

test('a loss without scares ends before the door opens again', () => {
  assert.equal(lossPart(false), undefined);
  assert.deepEqual(lossPart(true), { from: 2.5, to: 17 });
});

test('a file comes in pieces and is whole at the end; one given at once is taken so', async () => {
  const bytes = Uint8Array.from({ length: 1000 }, (_, i) => i % 251), asked: string[] = [];
  const real = globalThis.fetch;
  try {
    globalThis.fetch = (async (_url: string, { headers }: { headers: { Range: string } }) => {
      asked.push(headers.Range);
      const [from, to] = headers.Range.slice(6).split('-').map(Number);
      return new Response(bytes.slice(from, to + 1), { status: 206, headers: { 'content-type': 'video/mp4', 'content-range': `bytes ${from}-${Math.min(to, 999)}/1000` } });
    }) as unknown as typeof fetch;
    const blob = await fetchGently('x', () => true, { piece: 300, rest: 0 });
    assert.deepEqual(new Uint8Array(await blob!.arrayBuffer()), bytes);
    assert.equal(blob!.type, 'video/mp4');
    assert.equal(asked.length, 4);
    let left = 2;
    assert.equal(await fetchGently('x', () => left-- > 0, { piece: 300, rest: 0 }), undefined, 'called off half way');
    globalThis.fetch = (async () => new Response(bytes, { status: 200, headers: { 'content-type': 'video/mp4' } })) as unknown as typeof fetch;
    assert.equal((await fetchGently('x', () => true))!.size, 1000);
    globalThis.fetch = (async () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })) as unknown as typeof fetch;
    await assert.rejects(fetchGently('x', () => true));
  } finally { globalThis.fetch = real; }
});
