import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { CLIP_INFO, evalPlan, planLine } from '../shared/sebi/talk.ts';
import { LINE_SECONDS, lineSeconds } from '../shared/voice-lines.ts';

// M-031: Sebi's final model. The talk director's plan, the packed lip sync and the packed files.

const clipLen = Object.fromEntries(Object.keys(CLIP_INFO).map((name) => [name, 3]));
const env = Array.from({ length: 30 * 6 }, (_, i) => (i % 40 < 28 ? .4 + .5 * Math.abs(Math.sin(i / 3)) : 0));

test('a gesture never follows itself, and the plan covers the whole line', () => {
  for (const phase of ['comedy', 'lecture', 'unease', 'horror', 'win'] as const) {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = planLine({ env, phase, seed, clipLen });
      for (let i = 1; i < plan.chunks.length; i++) assert.notEqual(plan.chunks[i].clip, plan.chunks[i - 1].clip, `${phase} ${seed}`);
      assert.ok(plan.chunks[0].start <= 0, 'starts at the line');
      assert.ok(plan.chunks.at(-1)!.end >= plan.dur, 'lasts to its end');
    }
  }
});

test('gesture weights stay in range, and the horror act barely moves the arms', () => {
  const most = (phase: 'lecture' | 'horror') => {
    const plan = planLine({ env, phase, seed: 7, clipLen });
    let top = 0;
    for (let t = -.5; t < plan.dur + 1.5; t += 1 / 30) {
      const state = evalPlan(plan, t);
      for (const chunk of state.chunks) {
        assert.ok(chunk.weight >= 0 && Number.isFinite(chunk.weight));
        top = Math.max(top, chunk.weight);
      }
      assert.ok(state.blink >= 0 && state.blink <= 1);
    }
    return top;
  };
  const lecture = most('lecture'), horror = most('horror');
  assert.ok(lecture > .8, `a lecture gestures (${lecture})`);
  assert.ok(horror < .2, `the horror act hardly does (${horror})`);
});

test('the same seed plans the same line (each page may plan its own, the shape is what matters)', () => {
  assert.deepEqual(planLine({ env, phase: 'comedy', seed: 3, clipLen }), planLine({ env, phase: 'comedy', seed: 3, clipLen }));
});

test('every recorded line has mouth cues in both voices, as long as its sound', () => {
  for (const variant of ['normal', 'horror'] as const) {
    const sync = JSON.parse(readFileSync(new URL(`../shared/sebi/lipsync-${variant}.json`, import.meta.url), 'utf8')) as
      Record<string, { d: number; c: [number, string][]; e: number[]; f: number }>;
    for (const id of Object.keys(LINE_SECONDS)) {
      // S1 to S3 are only said below 16 °C, with a rough mouth: no cues were made for them (M-057).
      if (/^S\d$/.test(id)) continue;
      const seconds = lineSeconds(id, variant === 'horror')!;
      const line = sync[id];
      assert.ok(line, `${variant} ${id} has cues`);
      assert.ok(line.c.length > 1 && line.c.every(([t, v], i) => t >= 0 && /^[A-HX]$/.test(v) && (i === 0 || t >= line.c[i - 1][0])),
        `${variant} ${id} cues in order`);
      // Rhubarb's duration is the recording's; the manifest's is rounded.
      assert.ok(Math.abs(line.d - seconds) < .15, `${variant} ${id}: ${line.d} vs ${seconds}`);
      assert.ok(line.e.length > 0 && line.f === 30);
    }
  }
});

test('the packed model exists for both profiles, with the possessed maps, and stays small', () => {
  for (const [profile, limit] of [['tv', 8], ['phone', 4]] as const) {
    const glb = new URL(`../shared/sebi/${profile}/sebi.glb`, import.meta.url);
    assert.ok(existsSync(glb), `${profile} glb`);
    assert.ok(statSync(glb).size < limit * 1024 * 1024, `${profile} under ${limit} MB`);
    for (const name of ['body', 'head', 'hands', 'glow']) {
      assert.ok(existsSync(new URL(`../shared/sebi/${profile}/possessed-${name}.ktx2`, import.meta.url)), `${profile} ${name}`);
    }
  }
});
