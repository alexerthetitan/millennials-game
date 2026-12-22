// M-057, Sebi's possessed voice in its new, slower style: every line has its files, the lengths in the code are those of
// the take that is heard, nothing is said over the end of a line unless it is urgent, the flip to 16 °C does not change a
// line under way, the mouth is shut in the breath and the pause, and the midnight question waits for L19.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { Lecture } from '../server/lecture.ts';
import { CHASE_LINES, Pool, Sebi, WARNINGS } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { CHECK, CYCLE, HORROR, HZ, LECTURE, TALK } from '../shared/constants.ts';
import { HORROR_SECONDS, isPossessed, LINE_SECONDS, lineSeconds } from '../shared/voice-lines.ts';
import { world } from './places.ts';

type Files = { ogg: string; m4a: string };
type Line = { id: string; duration_s: number; horror_duration_s?: number; horror_style?: string; horror_voice_start_s?: number; files: Files & { horror?: Files } };
const dir = 'shared/audio/sebi/';
const { lines } = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8')) as { lines: Line[] };
type Kind = 'talk' | 'news' | 'urgent';
type Inner = { act: number; quietUntil: number; say(id: string, now: number, gap?: number, kind?: Kind): boolean;
  sayFrom(pool: Pool, now: number, kind?: Kind): boolean; sayQueued(now: number): void; taped(now: number): void };
const possessed = () => {
  const sebi = new Sebi(0, { random: () => 0 }), inner = sebi as unknown as Inner;
  inner.act = 3;
  return { sebi, inner, said: () => sebi.snapshot().say };
};
const ticks = (seconds: number) => Math.ceil((seconds + .4) * HZ);

test('every line of the manifest has its files, and no file is left over', () => {
  const want = new Set<string>();
  for (const { files } of lines) for (const f of [files.ogg, files.m4a, files.horror?.ogg, files.horror?.m4a]) if (f) want.add(f);
  for (const f of want) assert.ok(existsSync(dir + f), f);
  for (const folder of ['ogg', 'm4a', 'horror/ogg', 'horror/m4a']) {
    for (const f of readdirSync(dir + folder)) assert.ok(want.has(`${folder}/${f}`), `${folder}/${f} is in the manifest`);
  }
  assert.deepEqual(lines.filter((l) => !l.files.horror).map((l) => l.id), ['S1', 'S2', 'S3'], 'only said below 16 °C');
});

test('the seconds in the code equal the manifest, both takes; L24 and S1 to S3 are always normal', () => {
  assert.deepEqual(LINE_SECONDS, Object.fromEntries(lines.map((l) => [l.id, l.duration_s])));
  assert.deepEqual(HORROR_SECONDS, Object.fromEntries(lines.filter((l) => l.horror_duration_s !== undefined).map((l) => [l.id, l.horror_duration_s])));
  assert.equal(lineSeconds('L19', false), 5.96);
  assert.equal(lineSeconds('L19', true), 8.13);
  for (const id of ['L24', 'S1', 'S2', 'S3']) { assert.ok(!isPossessed(id, true)); assert.equal(lineSeconds(id, true), LINE_SECONDS[id]); }
});

test('the mouth is shut in the opening breath and in the pause', () => {
  const sync = JSON.parse(readFileSync('shared/sebi/lipsync-horror.json', 'utf8')) as Record<string, { d: number; c: [number, string][] }>;
  for (const { id, horror_style: style, horror_voice_start_s: start } of lines) {
    if (!style || style === 'instant') continue;
    const cues = sync[id].c, shut = cues.map(([t, v], i) => ({ v, from: t, long: (cues[i + 1]?.[0] ?? sync[id].d) - t })).filter((c) => c.v === 'X');
    if (style === 'full') assert.ok(shut[0].from === 0 && shut[0].long >= start! - .1, `${id}: shut in the breath`);
    assert.ok(shut.some((c) => c.from > 0 && c.long >= (style === 'full' ? 1 : .35)), `${id}: shut in the pause`);
  }
});

test('in the horror act nothing is said over the end of a possessed line, unless it is urgent', () => {
  for (const id of Object.keys(HORROR_SECONDS)) {
    const { sebi, inner, said } = possessed(), end = 100 + ticks(HORROR_SECONDS[id]);
    assert.ok(inner.say(id, 100, 0, 'urgent'));
    assert.equal(said()!.horror, true, id);
    const next = id === 'X5' ? 'X4' : 'X5';
    assert.ok(!inner.say(next, end - 1, 0, 'news'), `${id}: still speaking`);
    assert.ok(inner.say(next, end, 0, 'news'), `${id}: over`);
    assert.ok(inner.say('L16', end + 1, 0, 'urgent'), 'a catch cuts in');
    assert.equal(sebi.snapshot().say!.id, 'L16');
  }
});

test('news waits for his sentence: 8 s in the horror act, 5 s before it', () => {
  assert.equal(TALK.queueTicks, 5 * HZ);
  assert.equal(TALK.horrorQueueTicks, 8 * HZ);
  // L06 lasts 8.0 s possessed, 5.8 s normal. News that comes 2 s into it is said right after it.
  for (const [act, seconds] of [[2, 5.79], [3, 8.04]]) {
    const { inner, said } = possessed();
    inner.act = act;
    inner.say('L06', 0, 0, 'urgent');
    inner.sayFrom(new Pool(['P1'], () => 0), 2 * HZ, 'news');
    for (let now = 2 * HZ + 1; now < 12 * HZ; now++) inner.sayQueued(now);
    assert.deepEqual([said()!.id, said()!.tick], ['P1', ticks(seconds)], 'act ' + act);
  }
});

test('horror act: the tape line waits for the end of the line he lifted the thermostat with', () => {
  for (const act of [2, 3]) {
    const { inner, said } = possessed();
    inner.act = act;
    // Said a minute before: the 4-minute rule does not hold for it.
    (inner as unknown as { spoke: Map<string, number> }).spoke.set('T2', -60 * HZ);
    inner.say('T1', 0, 0, 'news');
    inner.taped(3 * HZ);
    assert.equal(said()!.id, act === 3 ? 'T1' : 'T2', 'act ' + act);
    for (let now = 4 * HZ; now < 10 * HZ; now++) inner.sayQueued(now);
    assert.deepEqual([said()!.id, said()!.tick], ['T2', act === 3 ? ticks(5.96) : 3 * HZ]);
  }
});

test('horror act: a lift line still waiting for its turn is not said after the tape line', () => {
  const { inner, said } = possessed();
  inner.say('L18', 0, 0, 'urgent');
  inner.sayFrom((inner as unknown as { pools: { move: Pool } }).pools.move, HZ, 'news');
  inner.taped(4 * HZ);
  for (let now = 4 * HZ; now < 15 * HZ; now++) inner.sayQueued(now);
  assert.deepEqual([said()!.id, said()!.n], ['T2', 2]);
});

test('a line under way at the flip to 16 °C keeps its normal take and its length', () => {
  const sebi = new Sebi(0, { random: () => 0 }), inner = sebi as unknown as Inner;
  inner.act = 2;
  inner.say('L05', 1000);
  sebi.flip();
  inner.act = 3;
  assert.equal(sebi.snapshot().say!.horror, undefined, 'the pages play the normal take');
  assert.equal(inner.quietUntil, 1000 + ticks(LINE_SECONDS.L05));
  assert.ok(inner.say('X5', inner.quietUntil, 0, 'news'));
  assert.equal(sebi.snapshot().say!.horror, true);
  sebi.concede(3000);
  assert.equal(sebi.snapshot().say!.horror, undefined, 'the win line is comedy');
});

test('the pools still take the lines that are short in the normal voice first', () => {
  const { inner, said } = possessed();
  // P3 (2.5 s) and E2 (5.0 s) are both longer than 3 s possessed.
  inner.sayFrom(new Pool(['E2', 'P3'], () => .99), 100);
  assert.equal(said()!.id, 'P3');
});

test('the lines fit the moments they are said in', () => {
  // Over a hiding place: X4 ends before he is done looking, L20 at most .8 s after (it was .5).
  const look = (CHECK.warnTicks + CHECK.holdTicks) / HZ;
  assert.ok(HORROR_SECONDS.X4 < look && HORROR_SECONDS.L20 - look < .8);
  // The hunt warning: H1 to H3 before the hunt, the stare from the ceiling as long as X1.
  for (const id of WARNINGS) assert.ok(HORROR_SECONDS[id] < CYCLE.signsHorror[id === 'H4' ? 1 : 0] + .2, id);
  assert.ok(HORROR_SECONDS.X1 <= HORROR.stareTicks / HZ);
  // Catches and chases speak at once.
  for (const id of ['L16', 'L09', 'L22', 'L17_alex', 'L17_rada', 'L17_marica', 'L17_klax', ...CHASE_LINES]) {
    assert.equal(lines.find((l) => l.id === id)!.horror_style, 'instant', id);
  }
});

test("the first midnight question's clock starts when L19 has ended; it can be answered before that", () => {
  const wait = Math.ceil(8.13 * HZ), pick = LECTURE.midnight.pickTicks;
  const lecture = new Lecture('alex', { midnight: true, random: () => 0 });
  lecture.begin(wait);
  assert.equal(lecture.view().stage, 'pick', 'on the phone from the start');
  for (let i = 0; i < wait; i++) { assert.equal(lecture.view().seconds, pick / HZ); lecture.tick(); }
  for (let i = 0; i < pick - 1; i++) lecture.tick();
  assert.equal(lecture.view().stage, 'pick');
  assert.equal(lecture.view().seconds, 1);
  lecture.tick();
  assert.equal(lecture.view().stage, 'miss');
  const quick = new Lecture('alex', { midnight: true, random: () => 0 });
  quick.begin(wait);
  quick.tick();
  quick.answer(0);
  assert.notEqual(quick.view().stage, 'pick');
  for (let i = 0; i < LECTURE.midnight.beatTicks; i++) quick.tick();
  assert.equal(quick.view().seconds, pick / HZ, 'the second question has its own clock');
});

test('in the kitchen: the clock waits only for an L19 that is said', () => {
  for (const heard of [true, false]) {
    const round = new ThermalRound();
    Object.assign(round, { act: 3 });
    const sebi = new Sebi(0, { random: () => .3 }), inner = sebi as unknown as Inner & Record<string, unknown>;
    const w = world({ round, closed: [], dark: [], players: [] });
    // L19 less than 4 minutes ago: he says nothing.
    if (!heard) (inner.spoke as Map<string, number>).set('L19', 0);
    Object.assign(inner, { act: 3, state: 'EjectPlayer', holding: true, target: 'alex', path: [], pull: 0 });
    round.tick();
    sebi.tick(w);
    assert.equal(sebi.snapshot().say?.id, heard ? 'L19' : undefined);
    for (let i = 0; i < 6 * HZ; i++) { round.tick(); sebi.tick(w); }
    assert.equal(sebi.lecture!.view().seconds, heard ? 8 : 2);
  }
});
