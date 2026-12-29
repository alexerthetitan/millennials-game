import assert from 'node:assert/strict';
import { test } from 'node:test';
import { furniture } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import { help, loading } from '../shared/strings.ro.ts';

test('bath 2: nobody stands in the shower tray', () => {
  const { x, z, w, d } = furniture.find((piece) => piece.id === 'bath2Shower')!.box;
  for (let i = 0; i <= 8; i++) for (let k = 0; k <= 8; k++) assert.ok(blocked({ x: x + w * i / 8, z: z + d * k / 8 }, []));
});

test('with the calm switch on, no help text speaks of flickering lights', () => {
  for (const page of loading.pages) assert.doesNotMatch((page.calm ?? page.lines).join(' '), /pâlpâi/i);
  assert.doesNotMatch(JSON.stringify(help), /pâlpâi/i);
});
