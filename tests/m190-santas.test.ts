// M-190: the sound of the Santas' film finds the picture again after a call or a locked screen: the page's audio stood still, the round did not.
import assert from 'node:assert/strict';
import test from 'node:test';

const video = () => ({ src: '', readyState: 0, style: {}, dataset: {}, paused: true, hidden: false, className: '', append() {}, remove() {}, pause() {}, load() {}, removeAttribute() {}, parentNode: null });
const begun: number[] = [];
const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
class Node { gain = param(); connect(to: unknown) { return to; } start(_: number, from: number) { begun.push(from); } stop() {} }
const clock = { currentTime: 0, state: 'running' };
class Context extends Node { destination = {}; get currentTime() { return clock.currentTime; } get state() { return clock.state; } createGain() { return new Node(); } resume() { return Promise.resolve(); } decodeAudioData = async () => ({ duration: 60 }); }
Object.assign(globalThis, { AudioContext: Context, GainNode: Node, AudioBufferSourceNode: Node, addEventListener() {}, document: { hidden: false, addEventListener() {}, createElement: video }, fetch: async () => new Response(new Blob(['x'])) });

test('19: the sound follows the picture after the audio has stood still', async (c) => {
  const { createSantasFilm } = await import('../shared/santas/film.ts');
  c.mock.timers.enable({ apis: ['setInterval', 'Date'] });
  let now = 0;
  c.mock.method(performance, 'now', () => now);
  const pass = async (seconds: number, heard = true) => { for (let k = 0; k < seconds * 25; k++) { now += 40; if (heard) clock.currentTime += .04; c.mock.timers.tick(40); } await new Promise((next) => setTimeout(next, 30)); };
  const film = createSantasFilm(() => ({ append() {} }) as never, { volume: 1, size: 'phone' });
  film.update({ phase: 'playing', act: 3, tick: 100, players: [], stairs: { santas: { tick: 100, end: 2000, by: 'alex' } } } as never);
  await pass(.04);
  assert.equal(begun.length, 1);
  await pass(2);
  assert.equal(begun.length, 1, 'together: left alone');
  clock.state = 'interrupted'; await pass(3, false); clock.state = 'running';
  await pass(.2);
  assert.equal(begun.length, 2);
  assert.ok(Math.abs(begun[1]! - 5.2) < .3, `from ${begun[1]}`);
  await pass(2);
  assert.equal(begun.length, 2);
  film.dispose();
});
