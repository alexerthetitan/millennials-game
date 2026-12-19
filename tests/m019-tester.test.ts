import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { feeds } from '../host/cameras.ts';
import { roomAt, rooms } from '../shared/level/apartment.ts';

const dir = new URL('../shared/apartment/', import.meta.url);
const manifest = existsSync(new URL('manifest.json', dir)) ? JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8')) : null;

// M-021 raised the budgets to the graphics pass targets (Task 21: phone ≤ 20 MB, TV ≤ 60 MB).
test('packed apartment stays inside the download budgets (phone ≤ 20 MB, TV ≤ 60 MB)', { skip: !manifest }, () => {
  const size = (path: string) => statSync(new URL(path, dir)).size;
  const lightmaps = (lite: string) => rooms.reduce((t, r) =>
    t + size(`lightmaps/${r.id}-on${lite}.ktx2`) + size(`lightmaps/${r.id}-off${lite}.ktx2`), 0);
  const phone = size('phone/apartment.glb') + lightmaps('-lite');
  const tv = size('tv/apartment.glb') + lightmaps('');
  assert.ok(phone <= 20e6, `phone ${phone}`);
  assert.ok(tv <= 60e6, `tv ${tv}`);
  assert.equal(phone, manifest.bytes.phoneTotal);
  assert.equal(tv, manifest.bytes.tvTotal);
});

test('M-019 tester: every TV camera stands inside the room it films and every room has one feed', () => {
  for (const feed of feeds) assert.equal(roomAt(feed), feed.id, feed.id);
  assert.deepEqual(feeds.map((f) => f.id).sort(), rooms.map((r) => r.id).sort());
});
