// M-098: in an online round the TV page plays only its music: the players hear the rest on their own pages.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

class Param { value = 1; cancelScheduledValues() {} setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime(v: number) { this.value = v; } }
class Node { gain = new Param(); to?: Node; constructor(_ctx?: unknown, options?: { gain?: number }) { if (options?.gain !== undefined) this.gain.value = options.gain; } connect(to: Node) { this.to = to; return to; } }
class Context { state = 'running'; currentTime = 0; destination = new Node(); createGain() { return new Node(); } resume() { return Promise.resolve(); } }
Object.assign(globalThis, { AudioContext: Context, GainNode: Node, addEventListener() {}, document: { addEventListener() {}, hidden: false } });
const { audio, onlyMusic, isOnlyMusic } = await import('../shared/sound.ts');
/** What comes out at the end of the line. */
const level = (from: unknown) => { let k = 1; for (let node = from as Node | undefined; node; node = node.to) k *= node.gain.value; return k; };

test('effects shut, music open; and both open again', () => {
  onlyMusic(true);
  const { out, music } = audio();
  assert.ok(isOnlyMusic());
  assert.equal(level(out), 0, 'also when it was asked for before there was any sound');
  assert.ok(level(music) > .5);
  onlyMusic(false);
  assert.ok(level(out) > .5 && level(out) === level(music));
});

test('only the TV page of npm run online, during a round and in the scenes (M-114)', () => {
  assert.match(readFileSync(new URL('../host/main.ts', import.meta.url), 'utf8'), /onlyMusic\(!!import\.meta\.env\?\.VITE_ONLINE && \(state\.phase === 'playing' \|\| state\.phase === 'intro' \|\| over && !recapped\)\)/);
});
