// M-085 steps 2 and 3, the players' own voices: every line has its files, its text and its length, the budget holds, nothing is
// said over Sebi, and an exchange happens once per pair and stops when it is no longer the two of them alone.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { Chatter, EXCHANGES, type ChatStage, type Speaker } from '../server/chatter.ts';
import { CHARACTERS, CHATTER, HZ, type Character } from '../shared/constants.ts';
import { landmarks } from '../shared/level/apartment.ts';
import { earshot } from '../shared/level/earshot.ts';
import { PLAYER_LINES, type Moment } from '../shared/player-lines.ts';
import { playerVoice } from '../shared/strings.ro.ts';

const dir = 'shared/audio/players/';
type Line = { id: string; who: Character; text: string; duration: number; whisper: boolean; files: { ogg: string; m4a: string } };
const { lines } = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8')) as { lines: Line[] };
const { patrol } = landmarks;

test('M-085: every line has both files, its text and its length, and nothing is left over', () => {
  assert.equal(lines.length, 108);
  assert.deepEqual(Object.keys(PLAYER_LINES).sort(), lines.map((l) => l.id).sort());
  assert.deepEqual(Object.keys(playerVoice).sort(), lines.map((l) => l.id).sort());
  for (const l of lines) {
    for (const kind of ['ogg', 'm4a'] as const) { assert.equal(l.files[kind], `${kind}/${l.id}.${kind}`); assert.ok(existsSync(dir + l.files[kind]), l.files[kind]); }
    assert.equal(playerVoice[l.id], l.text);
    const { who, seconds, whisper } = PLAYER_LINES[l.id];
    assert.deepEqual([who, seconds, !!whisper], [l.who, l.duration, l.whisper], l.id);
  }
  for (const kind of ['ogg', 'm4a']) assert.equal(readdirSync(dir + kind).length, 108);
});

test('M-085: every player has a line for every moment, every pair three exchanges, the last one whispered', () => {
  const moments: Moment[] = ['cold', 'scared', 'ear', 'works', 'fails', 'win', 'loss', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
  for (const who of CHARACTERS) for (const moment of moments) assert.ok(Object.values(PLAYER_LINES).some((l) => l.who === who && l.moment === moment), who + ' ' + moment);
  assert.equal(EXCHANGES.length, 18);
  for (const pair of new Set(EXCHANGES.map((e) => e.pair))) {
    const three = EXCHANGES.filter((e) => e.pair === pair);
    assert.deepEqual(three.map((e) => e.whisper), [false, false, true], pair);
    assert.ok(PLAYER_LINES[three[2].a].whisper || PLAYER_LINES[three[2].b].whisper);
  }
});

test('M-085: the same room is clear, next door muffled, further away nothing', () => {
  assert.equal(earshot(patrol.kitchen, patrol.kitchen), 'clear');
  assert.equal(earshot(patrol.kitchen, patrol.living), 'muffled');
  assert.equal(earshot(patrol.kitchen, patrol.hall), 'muffled');
  assert.equal(earshot(patrol.kitchen, patrol.sebi), undefined);
  assert.equal(earshot(patrol.gaming, patrol.living), undefined);
});

type Room = keyof typeof patrol;
const person = (who: Character, room: Room, more: Partial<Speaker> = {}): Speaker => ({ who, ...patrol[room], yaw: 0, connected: true, hidden: false, busy: false, ...more });
function flat(...living: Speaker[]) {
  const chatter = new Chatter(() => 0), stage: ChatStage = { now: 0, act: 1, temperature: 10, heating: false, closed: [], living, talking: false, hush: false };
  /** Runs `ticks`, and everybody keeps moving (else they get cold). */
  const run = (ticks: number, change: Partial<ChatStage> = {}, still = false) => {
    Object.assign(stage, change);
    for (let i = 0; i < ticks; i++) {
      stage.now++;
      if (!still) stage.living = stage.living.map((p) => ({ ...p, x: p.x + (stage.now % 2 ? .06 : -.06) }));
      chatter.tick(stage);
    }
    return chatter.log.map((l) => l.id);
  };
  return { chatter, stage, run };
}
const works = (f: ReturnType<typeof flat>, who: Character) => { f.chatter.note('works', f.stage.now + 1, { who }); return f.run(1); };

test('M-085: the budget: 10 s between any two, 25 s for the same player, each line twice at most', () => {
  const f = flat(person('alex', 'kitchen'), person('rada', 'sebi'), person('klax', 'gaming'));
  assert.equal(works(f, 'alex').length, 1);
  f.run(60);
  assert.equal(works(f, 'rada').length, 1, 'too soon after Alex');
  f.run(11 * HZ + 60);
  f.chatter.note('fails', f.stage.now + 1, { who: 'rada' });
  assert.equal(f.run(1).length, 2);
  f.run(20 * HZ);
  assert.equal(works(f, 'rada').length, 2, 'Rada spoke less than 25 s ago');
  // A scare may come right after somebody else.
  assert.equal(works(f, 'alex').length, 3);
  f.chatter.note('scared', f.stage.now + 1, { who: 'klax' });
  assert.equal(f.run(1).length, 4);
  for (let i = 0; i < 20; i++) { f.run(40 * HZ); works(f, 'alex'); }
  const mine = f.chatter.log.filter((l) => l.by === 'alex').map((l) => l.id);
  assert.equal(mine.length, 4, 'two lines, twice each');
  assert.equal(new Set(mine.slice(0, 2)).size, 2, 'not the same again before the other one');
});

test('M-085: one line at a time in a room', () => {
  const f = flat(person('alex', 'kitchen'), person('rada', 'kitchen'), person('klax', 'kitchen'));
  for (const who of ['alex', 'rada'] as const) f.chatter.note('scared', 1, { who });
  assert.equal(f.run(1).length, 1);
});

test('M-085: never over Sebi: dropped while he speaks, cut off when he begins; only what goes on waits for him', () => {
  const f = flat(person('alex', 'kitchen'), person('rada', 'kitchen'), person('klax', 'kitchen'));
  f.run(1, { talking: true });
  assert.equal(works(f, 'alex').length, 0);
  assert.equal(f.run(5 * HZ, { talking: false }).length, 0, 'not said later either');
  assert.equal(works(f, 'alex').length, 1);
  assert.ok(f.chatter.view());
  f.run(1, { talking: true });
  assert.equal(f.chatter.view(), undefined);
  assert.equal(f.chatter.log[0].cut, true);
  // The ear: he speaks first.
  f.run(30 * HZ, { talking: false });
  f.stage.living = f.stage.living.map((p) => p.who === 'rada' ? { ...p, held: 'ear' as const } : p);
  f.run(3 * HZ, { talking: true });
  assert.equal(f.chatter.log.length, 1);
  f.run(2, { talking: false });
  assert.equal(PLAYER_LINES[f.chatter.log[1].id].moment, 'ear');
  assert.equal(f.chatter.log[1].by, 'rada');
});

test('M-074: whoever hides in the middle of a line falls silent at once', () => {
  const f = flat(person('alex', 'kitchen'), person('rada', 'kitchen'), person('klax', 'kitchen'));
  assert.equal(works(f, 'alex').length, 1);
  assert.ok(f.chatter.view());
  f.stage.living = f.stage.living.map((p) => p.who === 'alex' ? { ...p, hidden: true } : p);
  f.run(1);
  assert.equal(f.chatter.view(), undefined);
  assert.equal(f.chatter.log[0].cut, true);
});

test('M-085: cold after standing still, once; not in a hunt, nor when it is warm, hidden or in a lecture', () => {
  const cold = (more: Partial<Speaker>, change: Partial<ChatStage> = {}) => flat(person('alex', 'kitchen', more)).run(40 * HZ, change, true);
  assert.equal(cold({}).length, 1);
  assert.equal(cold({ hidden: true }).length, 0);
  assert.equal(cold({ held: 'lecture' }).length, 0);
  assert.equal(cold({ connected: false }).length, 0);
  assert.equal(cold({}, { temperature: 18 }).length, 0);
  assert.equal(cold({}, { sebi: { ...patrol.gaming, hunting: true, easy: false } }).length, 0);
});

test('M-085: a chase is called by somebody near it, not by the one he is after, nor from the other end of the flat', () => {
  const chase = (room: Room) => {
    const f = flat(person('alex', 'kitchen'), person('rada', room));
    f.run(1);
    f.run(3 * HZ, { sebi: { ...patrol.hall, hunting: true, easy: false, chasing: 'alex' } });
    return f.chatter.log.filter((l) => PLAYER_LINES[l.id].moment === 'T3').map((l) => l.by);
  };
  assert.deepEqual(chase('kitchen'), ['rada']);
  assert.deepEqual(chase('gaming'), []);
});

const calm = { ...patrol.gaming, hunting: false, easy: true };
test('M-085: two alone for 8 s: one speaks, the other answers .25 s after; once per pair', () => {
  const f = flat(person('alex', 'kitchen'), person('rada', 'kitchen'));
  assert.equal(f.run(CHATTER.pairTicks - 1, { sebi: calm }).length, 0);
  const said = f.run(10 * HZ);
  assert.equal(said.length, 2);
  assert.equal(said[0].slice(0, 3), said[1].slice(0, 3));
  const [a, b] = f.chatter.log, gap = (b.tick - a.tick) / HZ - PLAYER_LINES[a.id].seconds;
  assert.ok(Math.abs(gap - .25) <= .06, String(gap));
  assert.equal(f.run(200 * HZ).length, 2);
});

test('M-085: from 16 °C on only the whispered one', () => {
  for (const [i, x] of CHARACTERS.entries()) for (const y of CHARACTERS.slice(i + 1)) {
    const said = flat(person(x, 'kitchen'), person(y, 'kitchen')).run(20 * HZ, { sebi: calm, act: 3, temperature: 17 });
    assert.equal(said.length, 2, x + y);
    assert.equal(Number(said[0].slice(1, 3)) % 3, 0);
  }
});

test('M-085: no exchange with a third one there, with Sebi next door, or in a hunt', () => {
  const two = () => [person('alex', 'kitchen'), person('rada', 'kitchen')];
  assert.equal(flat(...two(), person('klax', 'kitchen', { hidden: true })).run(30 * HZ, { sebi: calm }).length, 0);
  assert.equal(flat(...two()).run(30 * HZ, { sebi: { ...calm, ...patrol.living } }).length, 0);
  assert.equal(flat(...two()).run(30 * HZ, { sebi: { ...calm, easy: false } }).length, 0);
  assert.equal(flat(person('alex', 'kitchen'), person('rada', 'living')).run(30 * HZ, { sebi: calm }).length, 0);
});

test('M-085: the answer is not said when one leaves, is caught, or Sebi comes', () => {
  const broken = (change: (f: ReturnType<typeof flat>) => void) => {
    const f = flat(person('alex', 'kitchen'), person('rada', 'kitchen'));
    f.run(CHATTER.pairTicks + 5, { sebi: calm });
    assert.equal(f.chatter.log.length, 1);
    change(f);
    return f.run(12 * HZ).length;
  };
  assert.equal(broken((f) => { f.stage.living = [f.stage.living[0], person('rada', 'hall')]; }), 1);
  assert.equal(broken((f) => { f.stage.living = [f.stage.living[0], { ...f.stage.living[1], held: 'slap' }]; }), 1);
  assert.equal(broken((f) => { f.stage.living = [f.stage.living[0]]; }), 1);
  assert.equal(broken((f) => { f.stage.sebi = { ...calm, ...patrol.hall }; }), 1);
  assert.equal(broken((f) => { f.stage.talking = true; }), 1);
});

test('M-085: the last word is one player\'s, a living one if there is any', () => {
  const chatter = new Chatter(() => 0);
  const won = chatter.outro(true, [{ who: 'klax', ghost: true }, { who: 'rada', ghost: false }])!;
  assert.deepEqual([PLAYER_LINES[won].who, PLAYER_LINES[won].moment], ['rada', 'win']);
  assert.equal(PLAYER_LINES[chatter.outro(false, [{ who: 'klax', ghost: true }])!].moment, 'loss');
  assert.equal(chatter.outro(false, []), undefined);
});

test('M-085: at most 12 lines of one player in a round, whatever happens to them', () => {
  const f = flat(person('alex', 'kitchen'));
  const moments: Moment[] = ['works', 'fails', 'scared', 'cold', 'zara', 'T6', 'ear'];
  for (let i = 0; i < 200; i++) { f.chatter.note(moments[i % moments.length], f.stage.now + 1, { who: 'alex' }); f.run(40 * HZ); }
  assert.ok(f.chatter.log.length <= CHATTER.most, String(f.chatter.log.length));
});

test('M-085: "it works" waits for the end of what Sebi says about it', () => {
  const f = flat(person('alex', 'kitchen'));
  f.run(1);
  f.chatter.note('works', f.stage.now, { who: 'alex', after: HZ, wait: CHATTER.waitTicks });
  assert.equal(f.run(4 * HZ, { talking: true }).length, 0);
  assert.equal(f.run(2, { talking: false }).length, 1);
});
