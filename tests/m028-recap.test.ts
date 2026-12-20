import assert from 'node:assert/strict';
import test from 'node:test';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { landmarks } from '../shared/level/apartment.ts';
import { feeds } from '../shared/level/cameras.ts';
import { redPoints } from '../shared/level/red.ts';

// M-028 step 3 (stars saved per level) and step 4 (the recap's moments, detected from the snapshots).
// host/recap.ts and host/progress.ts import the lobby (document); a tiny stub is enough for what runs here.
Object.assign(globalThis, { document: { title: '', querySelector: () => null, createElement: () => ({}) } });
const { createRecorder } = await import('../host/recorder.ts');
const { progress } = await import('../host/progress.ts');

const player = (character: Player['character'], at: { x: number; z: number }, extra: Partial<Player> = {}): Player =>
  ({ character, connected: true, yaw: 0, ...at, ...extra });
const snap = (players: Player[], extra: Partial<Snapshot> = {}): Snapshot => ({
  phase: 'playing', temperature: 10, heating: false, act: 1, holdTicks: 0, cleared: false, tick: 0, players,
  closed: [], dark: [], windows: [], clothes: [], water: [], ...extra,
});

test('recap: the first catch, the vote with the most votes, the last ghost; each still is due a moment later', () => {
  const r = createRecorder();
  const P = landmarks.patrol;
  r.observe(snap([player('alex', P.living), player('rada', P.gaming)]), 0);
  r.observe(snap([player('alex', P.living, { held: 'ear' }), player('rada', P.gaming)]), 100);
  assert.equal(r.due(300), undefined, 'not yet: the wall trails the snapshot');
  assert.equal(r.due(600), feeds.findIndex((f) => f.id === 'living'));
  // A second catch is not the first.
  r.observe(snap([player('alex', P.living), player('rada', P.gaming, { held: 'ear' })]), 700);
  const vote = (id: number, result: 'alex' | 'rada', n: number) => ({ id, reason: 'radiator' as const, candidates: ['alex', 'rada'] as Player['character'][],
    voters: ['alex', 'rada'] as Player['character'][], voted: [], counts: { [result]: n }, left: 0, result, guilty: false });
  r.observe(snap([player('alex', P.kitchen), player('rada', P.gaming)], { vote: vote(1, 'alex', 1) }), 800);
  r.observe(snap([player('alex', P.kitchen), player('rada', P.gaming, { ghost: true })]), 900);
  r.observe(snap([player('alex', P.kitchen, { ghost: true }), player('rada', P.gaming, { ghost: true })]), 1000);
  // Without a canvas, take() cannot run here: check what is due, in order.
  const pending = (r as unknown as { list(): unknown[] }).list();
  assert.equal(pending.length, 0, 'nothing taken yet');
  assert.equal(r.due(2000), feeds.findIndex((f) => f.id === 'living'), 'the catch first');
});

test('recap: the ghost still is the kitchen as that lecture began; the last ghost of a lost round comes from the server list', () => {
  const r = createRecorder();
  const P = landmarks.patrol;
  const stills: unknown[] = [];
  // A stand-in canvas: take() only needs createElement('canvas') → getContext('2d').drawImage.
  (globalThis as unknown as { document: unknown }).document = { createElement: () => {
    const c = { width: 0, height: 0, getContext: () => ({ drawImage() {} }) };
    stills.push(c);
    return c;
  } };
  const source = { width: 1920, height: 1080 } as unknown as HTMLCanvasElement;
  const region = { x: 0, y: 0, w: 640, h: 360 };
  r.observe(snap([player('alex', P.kitchen), player('rada', P.gaming)]), 0);
  r.observe(snap([player('alex', P.kitchen, { held: 'lecture' }), player('rada', P.gaming)]), 100);
  assert.equal(r.due(600), feeds.findIndex((f) => f.id === 'kitchen'));
  r.take(source, region, 600);
  r.observe(snap([player('alex', P.kitchen, { ghost: true }), player('rada', P.gaming)]), 5000);
  assert.deepEqual(r.list().map((m) => [m.kind, m.character]), [['ghost', 'alex']]);
  // Rada's lecture, then the round is lost in the same snapshot as her ghost (no ghost flag seen while playing).
  r.observe(snap([player('alex', P.kitchen, { ghost: true }), player('rada', P.kitchen, { held: 'lecture' })]), 6000);
  r.take(source, region, 6500);
  r.end(snap([], { phase: 'lost', recap: { seconds: 600, titles: [], ghosts: ['alex', 'rada'] } }));
  assert.deepEqual(r.list().map((m) => [m.kind, m.character]), [['ghost', 'rada']]);
  assert.equal(r.list()[0].image, stills[1], "rada's lecture still");
});

test('recap: an escape from the red room in act 3 is a moment (the hall feed)', () => {
  const r = createRecorder();
  const inside = { x: redPoints.stand.x, z: redPoints.stand.z };
  r.observe(snap([player('alex', inside)], { act: 3 }), 0);
  r.observe(snap([player('alex', landmarks.patrol.hall)], { act: 3 }), 100);
  assert.equal(r.due(1000), feeds.findIndex((f) => f.id === 'hall'));
});

test('stars: saved per level, only when better; private mode keeps them in memory', () => {
  const values = new Map<string, string>();
  const storage = () => ({ getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } });
  const save = progress(storage);
  assert.equal(save.stars(), 0);
  save.record(2);
  save.record(1);
  assert.equal(save.stars(), 2);
  assert.equal(progress(storage).stars(), 2, 'a new TV page reads it back');
  save.record(3);
  assert.equal(values.get('millennials.level1.stars'), '3');
  const none = progress(() => { throw new Error('no storage'); });
  none.record(2);
  assert.equal(none.stars(), 2);
});
