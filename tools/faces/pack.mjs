// One unsigned byte per channel at 30 Hz, with M-159's [minimum, span] header.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { OWN } from '../../shared/characters/face.ts';
import { player } from './player.js';

const { fps, frames } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const shapes = Object.keys(frames[0].s);
assert.equal(fps, 30);
assert(frames.length >= 2 * fps && frames.length <= 3 * fps);
assert(shapes.every(name => OWN.includes(name)));
const rows = frames.map(({ head, eye, s }) => {
  assert.deepEqual(Object.keys(s), shapes);
  assert.deepEqual(head, [0, 0, 0]);
  assert(eye.length === 2 && eye.every(Number.isFinite));
  assert(Object.values(s).every(v => v >= 0 && v <= 1));
  assert(!(s.look_L * s.look_R || s.look_D * s.look_U));
  return [...head, ...eye, ...Object.values(s)];
});
const range = rows[0].map((_, channel) => {
  const values = rows.map(r => r[channel]), low = Math.min(...values);
  return [low, +(Math.max(...values) - low).toFixed(4)];
});
const raw = Buffer.from(rows.flatMap(r => r.map((v, j) => {
  const [low, span] = range[j];
  return span ? Math.round((v - low) * 255 / span) : 0;
})));
const track = { fps, shapes, range, data: raw.toString('base64') };
const { sample, count } = player(track);
assert.equal(count, rows.length);
assert.deepEqual(sample(-1), sample(0));
assert.deepEqual(sample(99), sample((count - 1) / fps));
for (const [i, row] of rows.entries()) {
  const { head, eyes, shapes: s } = sample(i / fps);
  [...head, ...eyes, ...Object.values(s)].forEach((v, j) => {
    assert(Math.abs(v - row[j]) <= range[j][1] / 510 + .00001);
  });
}
// A unit blink alone is insufficient if either brow is still opening the lids.
const shut = frames.findIndex(f => f.s.blink_L === 1 && f.s.blink_R === 1);
assert(shut >= 0);
const closed = sample(shut / fps).shapes;
assert.equal(closed.blink_L, 1);
assert.equal(closed.blink_R, 1);
for (const name of ['eyes_wide', 'brows_up', 'brows_scared', 'look_L', 'look_R', 'look_U', 'look_D']) {
  assert.equal(closed[name], 0);
}
const file = JSON.stringify(track) + '\n';
writeFileSync(new URL('./alex-rat.json', import.meta.url), file);
console.log({ count, channels: range.length, bytes: raw.length, json: file.length, gzip: gzipSync(file).length });
