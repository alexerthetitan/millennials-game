// M-171: the song of Proprietara's flat: who hears it, when it makes room, and that every page is at the same place in it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { HZ } from '../shared/constants.ts';
import { atHers, songAt, songLevel, SONG } from '../shared/granny/song.ts';
import { LANDING, onStairs, rooms } from '../shared/level/apartment.ts';
import type { GrannyView, Snapshot } from '../shared/protocol.ts';

type Act = GrannyView['act'];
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
test('the files hold the loop and what lies before and after it', () => {
  for (const name of ['song-tv', 'song-phone']) {
    const file = readFileSync(new URL(`../shared/granny/audio/${name}.m4a`, import.meta.url)), at = file.indexOf('mvhd') + 4;
    const seconds = file.readUInt32BE(at + 16) / file.readUInt32BE(at + 12);
    assert.ok(seconds >= SONG.long + 2 * SONG.pad - .01, `${name}: ${seconds} s`);
    assert.ok(file.length < 1_600_000, name);
  }
});
