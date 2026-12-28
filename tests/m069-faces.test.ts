// M-069: the face layer (blink, moods, lips), what the round makes them feel, and that it leaves the clothes' shapes alone.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFace, MOODS, mouthFor, OWN, type Mood } from '../shared/characters/face.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { CATCH_HIT_TICKS, HIT_TICKS } from '../shared/level/slap.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { createFeelings, MOOD_TABLE } from '../shared/players/moods.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { CLOTH } from '../shared/sebi/driver.ts';
import { load } from './model-file.ts';

/** A head of two meshes with every shape of a face and one of a sleeve. */
function head(names: readonly string[] = [...OWN, 'el_L0']) {
  const root = new THREE.Group(), meshes = [0, 1].map(() => {
    const mesh = new THREE.Mesh();
    mesh.morphTargetDictionary = Object.fromEntries(names.map((n, i) => [n, i]));
    mesh.morphTargetInfluences = names.map(() => 0);
    root.add(mesh);
    return mesh;
  });
  const value = (n: string, which = 0) => meshes[which].morphTargetInfluences![meshes[which].morphTargetDictionary![n]];
  return { root, value, set: (n: string, v: number) => { for (const m of meshes) m.morphTargetInfluences![m.morphTargetDictionary![n]] = v; } };
}
const run = (face: ReturnType<typeof createFace>, seconds: number, each?: (t: number) => void) => { for (let t = 0; t < seconds; t += 1 / 60) { face.update(1 / 60); each?.(t); } };

test('M-069: a blink shuts the eye and opens it again, every few seconds, and two characters not together', () => {
  const times = (seed: number) => {
    const { root, value } = head(), face = createFace(root, seed), out: number[] = [];
    let was = 0, most = 0;
    run(face, 120, (t) => { const v = value('blink_L'); assert.equal(v, value('blink_R', 1)); if (v && !was) out.push(t); was = v; most = Math.max(most, v); });
    assert.ok(most > .9, String(most));
    return out;
  };
  const one = times(1), two = times(2);
  assert.ok(one.length > 20 && one.length < 50, String(one.length));
  assert.ok(one.filter((t) => two.some((u) => Math.abs(t - u) < .2)).length < one.length / 3);
});

test('M-069: a mood for some seconds goes back to the one before, also when another came in between', () => {
  const { root, value } = head(), face = createFace(root, 1);
  face.setMood('worried');
  run(face, 1);
  face.setMood('pain', 1, .6);
  run(face, .4);
  assert.ok(value('scared_mouth') > .6);
  face.setMood('angry', 1, 1);
  run(face, .9);
  assert.ok(value('brows_angry') > 1.8);
  run(face, 1.5);
  assert.ok(value('brows_angry') < .01 && Math.abs(value('brows_scared') - .8) < .01);
});

test('M-069: talking, the mouth is the line\'s and the brows stay the mood\'s; then the mood has it back', () => {
  const { root, value } = head(), face = createFace(root, 1);
  face.setMood('angry');
  run(face, 1);
  const snarl = value('snarl');
  for (let t = 0; t < 1; t += 1 / 60) { face.setViseme('D'); face.update(1 / 60); }
  assert.ok(value('viseme_D') > .94 && value('snarl') < snarl * .35 && value('brows_angry') > 1.9);
  face.setViseme(null);
  run(face, 1.5);
  assert.ok(value('viseme_D') < .01 && value('snarl') > snarl * .98);
  assert.deepEqual([0, .2, .5, 1].map(mouthFor), [null, 'B', 'C', 'D']);
});

test('M-069: only its own shapes; rest() clears them all; a scene\'s clock held stands still and a jump lands in the mood', () => {
  const { root, value, set } = head(), face = createFace(root, 3);
  set('el_L0', .4);
  for (const mood of Object.keys(MOODS) as Mood[]) { face.setMood(mood); run(face, 1); assert.equal(value('el_L0'), .4, mood); }
  face.setMood('happy');
  face.at(5);
  assert.ok(value('smile_big') > .9);
  const now = OWN.map((n) => value(n));
  face.at(5);
  assert.deepEqual(OWN.map((n) => value(n)), now);
  // A paused round: its clock creeps back a hair every frame.
  for (let i = 1; i < 300; i++) face.at(5 - i * .0005);
  assert.deepEqual(OWN.map((n) => value(n)), now);
  face.rest();
  assert.ok(OWN.every((n) => value(n) === 0 && value(n, 1) === 0) && value('el_L0') === .4);
});

test('M-069: every character\'s file has what the moods need, on every mesh of the head', async () => {
  const files = [...Object.values(PLAYER_MODELS).flatMap((it) => [it.tv, it.phone]), ...['adita/tv/adita', 'adita/phone/adita', 'granny/tv/granny', 'granny/phone/granny'].map((it) => new URL(`../shared/${it}.glb`, import.meta.url).href)];
  for (const url of files) {
    const { scene } = await load(url), meshes: THREE.Mesh[] = [];
    scene.traverse((o) => { if ((o as THREE.Mesh).morphTargetDictionary) meshes.push(o as THREE.Mesh); });
    const face = createFace(scene, 1);
    face.setMood('pain');
    run(face, 1);
    const moved = meshes.filter((m) => m.morphTargetInfluences!.some((v) => v));
    // Face, mouth and eyes; Adiță's head too.
    assert.equal(moved.length, url.includes('adita') ? 4 : 3, url);
    for (const mesh of moved) for (const [name, i] of Object.entries(mesh.morphTargetDictionary!)) if (CLOTH.test(name)) assert.equal(mesh.morphTargetInfluences![i], 0);
    for (const name of Object.values(MOODS).flatMap(({ s }) => Object.keys(s)).filter((n) => n !== 'frown_mouth')) assert.ok(meshes.some((m) => name in m.morphTargetDictionary!), `${url} ${name}`);
  }
});

// ── What the round makes them feel ──────────────────────────────────────────────────────────────────────────────
const far = { x: 100, z: 100, yaw: 0 };
function round(over: object = {}) {
  const player = (character: Character, x = 9, more: Partial<Player> = {}): Player => ({ character, connected: true, x, z: 3, yaw: 0, ...more });
  let state = { phase: 'playing', act: 1, tick: 100, temperature: 8, closed: [], dark: [], windows: [], clothes: [], water: [], players: [player('alex'), player('rada')], sebi: { ...far, state: 'Routine', seen: [], target: null }, ...over } as unknown as Snapshot;
  const feelings = createFeelings();
  feelings.update(state);
  return {
    next(change: object = {}, ticks = 1) { state = { ...state, ...change, tick: state.tick + ticks }; feelings.update(state); return this; },
    mood: (who: Character = 'alex') => feelings.of(state.players.find((p) => p.character === who)!, state).mood,
    player,
    get tick() { return state.tick; },
    get sebi() { return state.sebi!; },
  };
}

test('M-069: a slap hurts from the tick of its sound, then they are angry, then it is over', () => {
  const r = round(), slap = { by: 'rada', to: 'alex', side: 'face', tick: 100 };
  r.next({ slaps: [slap] }, HIT_TICKS - 1);
  assert.equal(r.mood(), 'neutral');
  r.next({ slaps: [{ ...slap, hit: true }] });
  assert.deepEqual([r.mood(), r.mood('rada')], ['pain', 'neutral']);
  r.next({ slaps: undefined }, .7 * HZ);
  assert.equal(r.mood(), 'angry');
  r.next({}, 2 * HZ);
  assert.equal(r.mood(), 'neutral');
  // One that missed is nothing.
  r.next({ slaps: [{ ...slap, tick: r.tick, hit: false }] }, HIT_TICKS + 1);
  assert.equal(r.mood(), 'neutral');
});

test('M-069: caught in the comedy: pain at his hand, by the ear, suspicious in the kitchen, amused after it; the others grin', () => {
  const r = round();
  r.next({ sebi: { ...r.sebi, slap: { victim: 'alex', tick: 101 } }, players: [r.player('alex', 9, { held: 'slap' }), r.player('rada')] });
  assert.deepEqual([r.mood(), r.mood('rada')], ['neutral', 'amused']);
  r.next({}, CATCH_HIT_TICKS);
  assert.equal(r.mood(), 'pain');
  r.next({ sebi: { ...r.sebi, slap: undefined }, players: [r.player('alex', 9, { held: 'ear' }), r.player('rada')] }, 60);
  assert.deepEqual([r.mood(), r.mood('rada')], ['pain', 'neutral']);
  r.next({ players: [r.player('alex', 9, { held: 'lecture' }), r.player('rada')] }, 10);
  assert.equal(r.mood(), 'suspicious');
  r.next({ players: [r.player('alex'), r.player('rada')] });
  assert.equal(r.mood(), 'amused');
});

test('M-069: from 16 °C: his attack is fright, then pain; a hunt, being seen and the dark frighten; nobody is glad of a degree', () => {
  const r = round({ act: 3, temperature: 16.9 });
  assert.equal(r.mood(), 'worried');
  r.next({ temperature: 17 });
  assert.equal(r.mood(), 'worried');
  r.next({ dark: ['living', 'living-tvwall'] });
  assert.equal(r.mood(), 'surprised');
  r.next({}, HZ);
  assert.equal(r.mood(), 'scared');
  r.next({}, 2 * HZ);
  assert.equal(r.mood(), 'worried');
  r.next({ sebi: { ...r.sebi, seen: ['alex'] } });
  assert.deepEqual([r.mood(), r.mood('rada')], ['scared', 'worried']);
  r.next({ sebi: { ...r.sebi, slap: { victim: 'alex', tick: r.tick + 1, strike: { kind: 'scratch' } } }, players: [r.player('alex', 9, { held: 'slap' }), r.player('rada')] });
  assert.equal(r.mood(), 'scared');
  r.next({}, .5 * HZ);
  assert.equal(r.mood(), 'pain');
});

test('M-069: a degree more makes everybody glad once, not when it falls and comes back; near him they worry; a lost round is sad', () => {
  const r = round({ temperature: 8.9 });
  r.next({ temperature: 9 });
  assert.deepEqual([r.mood(), r.mood('rada')], ['happy', 'happy']);
  r.next({ temperature: 8.9 }, 2 * HZ);
  r.next({ temperature: 9 });
  assert.equal(r.mood(), 'neutral');
  r.next({ sebi: { ...r.sebi, x: 11, z: 3 } });
  assert.equal(r.mood(), 'worried');
  r.next({ phase: 'lost' });
  assert.equal(r.mood(), 'sad');
  for (const row of Object.values(MOOD_TABLE)) for (const { mood } of row) assert.ok(mood in MOODS);
});

test('M-110: the wrench on a radiator makes everybody glad, once', () => {
  const r = round(), items = (more: object = {}) => ({ items: { things: [], open: [], tv: { living: false }, ...more } });
  r.next(items());
  assert.equal(r.mood(), 'neutral');
  r.next(items({ hot: { room: 'bath', tick: 1 } }));
  assert.equal(r.mood(), 'happy');
  r.next(items({ hot: { room: 'bath', tick: 1 } }), 3 * HZ);
  r.next(items({ hot: { room: 'bath', tick: 1 } }));
  assert.equal(r.mood(), 'neutral');
});

test('M-069: a change that comes with a picture of the same tick is not missed', () => {
  const r = round({ players: [{ character: 'alex', connected: true, x: 9, z: 3, yaw: 0, held: 'lecture' }] });
  r.next({ players: [r.player('alex')] }, 0);
  r.next();
  assert.equal(r.mood(), 'amused');
});

test('M-129: under the cockroaches they panic, and once the last strokes are done they are worried', () => {
  const r = round(), brush = (end?: { tick: number; won: boolean }) => ({ vermin: { brush: { kind: 'brush', since: 100, bar: 0, who: 'alex', ...(end ? { end } : {}) } } });
  assert.equal(r.next(brush(), .5 * HZ).mood(), 'neutral');
  assert.equal(r.next(brush(), 1.5 * HZ).mood(), 'panic');
  assert.equal(r.mood('rada'), 'neutral');
  const end = { tick: r.tick, won: true };
  assert.equal(r.next(brush(end), .5 * HZ).mood(), 'panic');
  assert.equal(r.next(brush(end), .7 * HZ).mood(), 'worried');
  assert.equal(r.next({ vermin: undefined }, HZ).mood(), 'neutral');
});
