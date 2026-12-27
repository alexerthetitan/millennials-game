// M-171: the song of Proprietara's flat: who hears it, when it makes room, and that every page is at the same place in it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { HZ } from '../shared/constants.ts';
import { LANDING, onStairs, rooms } from '../shared/level/apartment.ts';
import type { GrannyView, Snapshot } from '../shared/protocol.ts';

type Act = GrannyView['act'];
class Param { value: number; to = 0; constructor(v = 1) { this.value = v; } setTargetAtTime(v: number) { this.to = v; } cancelScheduledValues() {} setValueAtTime() {} linearRampToValueAtTime() {} }
class Gain { gain: Param; constructor(_: unknown, o?: { gain?: number }) { this.gain = new Param(o?.gain); } connect<T>(to: T) { return to; } disconnect() {} }
/** Every start of the song, and where in it. */
const starts: Source[] = [];
class Source extends Gain { playbackRate = new Param(); at = 0; stopped = false; start(_: number, at: number) { this.at = at; starts.push(this); } stop() { this.stopped = true; } }
class Context { state = 'running'; currentTime = 0; destination = {}; createGain() { return new Gain(this); } resume() { return Promise.resolve(); } }
Object.assign(globalThis, { AudioContext: Context, GainNode: Gain, AudioBufferSourceNode: Source, addEventListener() {}, document: { addEventListener() {}, hidden: false } });
const { audio } = await import('../shared/sound.ts');
const { atHers, createSong, songAt, songLevel, SONG } = await import('../shared/granny/song.ts');

const middle = (id: typeof rooms[number]['id']) => { const [r] = rooms.find((room) => room.id === id)!.areas; return { x: r.x + r.w / 2, z: r.z + r.d / 2 }; };
function state({ at = middle('hall'), act = 'sit' as Act, inside = true, ghost = false, tv = 'show', phase = 'playing' } = {}) {
  return { phase, players: [{ character: 'rada', ghost, ...at }], sebi: { state: 'wander' }, stairs: { floor: 2, since: 50, hello: inside ? 100 : undefined, puzzle: { kind: 'adverts', tv, since: 0, granny: { act, since: 0, x: 0, z: 0, yaw: 0, look: 0 } } } } as unknown as Snapshot;
}

test('from the first step into her flat, in all of it, and not before', () => {
  for (const { id } of rooms) {
    const at = middle(id);
    assert.ok(songLevel(state({ at }), 'rada') > 0, id);
    assert.ok(songLevel(state({ at })) > 0, `${id}, on the TV`);
  }
  const at = { x: LANDING.x + 1, z: LANDING.z + 1 };
  assert.ok(onStairs(at) && !songLevel(state({ at }), 'rada') && !songLevel(state({ at })), 'not on the stairs');
  assert.equal(songLevel(state({ inside: false }), 'rada'), 0);
  assert.equal(songLevel(state({ phase: 'lost' }), 'rada'), 0);
  assert.equal(atHers(state(), 'alex'), false, 'nobody of that name there');
});
test('under her own TV it is quieter, on the players\' pages', () => {
  assert.equal(songLevel(state({ at: middle('living') }), 'rada'), SONG.living);
});
test('nothing that her TV does is heard in it: no sign of what comes', () => {
  assert.equal(new Set(['show', 'adverts', 'off'].map((tv) => songLevel(state({ tv }), 'rada'))).size, 1);
});
test('it makes room from the moment she gets up until the door is shut; nor does it tell that she stands in the dark', () => {
  for (const act of ['stand', 'chase', 'hold', 'throw', 'slam'] as const) { assert.equal(songLevel(state({ act }), 'rada'), 0, act); assert.equal(songLevel(state({ act })), 0, act); }
  for (const act of ['back', 'down', 'sit', 'lurk'] as const) assert.ok(songLevel(state({ act }), 'rada') > 0, act);
});
test('every page is at the same place in it, also one that joins late', () => {
  assert.equal(songAt(100, 100 / HZ), SONG.from);
  assert.ok(Math.abs(songAt(100, 100 / HZ + SONG.long + 7) - SONG.from - 7) < 1e-9);
  for (let s = 0; s < 400; s += 3.7) { const at = songAt(100, s); assert.ok(at >= 0 && at < SONG.long); }
});
/** A page for `seconds`: its sound card's clock is right, the round's runs `slow` behind and trembles. `act`: what she does then. */
function hear(seconds: number, slow: number, act: (t: number) => Act = () => 'sit') {
  const ctx = audio().context as unknown as Context, song = createSong({ phone: false, buffer: () => ({}) as AudioBuffer }), t0 = ctx.currentTime, FRAME = 1 / 20;
  starts.length = 0;
  let at = 0, before = 1, late = 0, most = 0, quickest = 0;
  for (let t = 0; t < seconds; t += FRAME) {
    ctx.currentTime = t0 + t;
    const live = starts.at(-1), n = starts.length;
    if (live) at += FRAME * live.playbackRate.value;
    const s = 100 / HZ + t * (1 - slow) + .02 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    song.update(state({ act: act(t) }), undefined, s, false);
    if (starts.length > n) { at = starts.at(-1)!.at - SONG.pad; before = 1; }
    const rate = starts.at(-1)?.playbackRate.value ?? 1, off = ((songAt(100, s) - at) % SONG.long + SONG.long * 1.5) % SONG.long - SONG.long / 2;
    if (act(t) === 'sit') late = Math.max(late, Math.abs(off));
    most = Math.max(most, Math.abs(rate - 1)); quickest = Math.max(quickest, Math.abs(rate - before) / FRAME); before = rate;
  }
  song.dispose();
  return { starts: starts.length, late, most, quickest };
}
test('a clock that runs slow or fast: one start in ten minutes, no jump, and never far from the other pages', () => {
  for (const slow of [0, .02, .025, -.01]) {
    const it = hear(600, slow);
    assert.equal(it.starts, 1, `${slow}: ${it.starts} starts`);
    assert.ok(it.late < .5, `${slow}: ${it.late.toFixed(2)} s off`);
    assert.ok(it.most <= .0301 && it.quickest < .0016, `${slow}: rate ${it.most}, ${it.quickest} a second`);
  }
});
test('after a chase it starts once more, at the right place', () => {
  const it = hear(240, .02, (t) => t > 60 && t < 75 ? 'chase' : 'sit');
  assert.equal(it.starts, 2);
  assert.ok(it.late < .5, `${it.late}`);
});
test('the files hold the loop and what lies before and after it', () => {
  for (const name of ['song-tv', 'song-phone']) {
    const file = readFileSync(new URL(`../shared/granny/audio/${name}.m4a`, import.meta.url)), at = file.indexOf('mvhd') + 4;
    const seconds = file.readUInt32BE(at + 16) / file.readUInt32BE(at + 12);
    assert.ok(seconds >= SONG.long + 2 * SONG.pad - .01, `${name}: ${seconds} s`);
    assert.ok(file.length < 1_600_000, name);
  }
});
