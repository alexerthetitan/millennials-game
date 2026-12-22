import assert from 'node:assert/strict';
import test from 'node:test';
import { exits, spot, walked } from '../host/win/leave.ts';
import { DOOR, LINE } from '../host/win/places.ts';
import { AFTER, afterFailure, CREDITS_AT, LEAVING_SONG, END_SONG, levelAt, SCARE_AT, sceneSeconds, skipTo, spare, WIN_SECONDS } from '../host/win/timeline.ts';
import { HIS_SUBTITLES } from '../host/win/titles.ts';
import { BILL, MOUTH, WAKE } from '../host/win/wake/data.ts';
import { win } from '../shared/strings.ro.ts';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Room } from '../server/room.ts';

const casts = Array.from({ length: 15 }, (_, n) => LINE.filter((_c, i) => (n + 1) >> i & 1));

test('M-045: four players leave at the preview\'s times, Sebi last', () => {
  const all = exits(LINE);
  assert.deepEqual(all.map((e) => e.who), ['klax', 'rada', 'marica', 'alex', 'sebi']);
  assert.deepEqual(all.map((e) => +e.start.toFixed(1)), [3.6, 6.4, 9.8, 13, 17.6]);
});

test('M-045: with fewer players there are no holes, and the room is empty before he wakes up', () => {
  for (const cast of casts) {
    const all = exits(cast);
    assert.equal(all.length, cast.length + 1);
    assert.equal(all.at(-1)!.who, 'sebi');
    assert.equal(all[0].start, 3.6);
    for (let i = 1; i < all.length; i++) assert.ok(all[i].start - all[i - 1].start < 4.7);
    for (const exit of all) assert.ok(walked(exit, AFTER.away[0]) >= exit.length, `${cast} ${exit.who}`);
  }
});

test('M-045: nobody jumps on the way, walks into another or steps on Adiță, and all go through the door', () => {
  for (const cast of casts) {
    const all = exits(cast), before = new Map<string, { x: number; z: number }>();
    for (let t = 2; t < AFTER.wake; t += .05) {
      const here = all.filter((e) => walked(e, t) < e.length).map((e) => ({ who: e.who, ...spot(e, walked(e, t)) }));
      for (const [i, a] of here.entries()) {
        const was = before.get(a.who);
        if (was) assert.ok(Math.hypot(a.x - was.x, a.z - was.z) < .045, `${a.who} at ${t}`);
        before.set(a.who, a);
        // He lies from x 8.9 (his head) to 10.6.
        assert.ok(a.x < 8.85 || Math.abs(a.z - 3.42) > .66, `${a.who} on him at ${t.toFixed(2)}: ${a.x.toFixed(2)} ${a.z.toFixed(2)}`);
        for (const b of here.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .4, `${cast}: ${a.who} and ${b.who} at ${t.toFixed(2)}`);
      }
    }
    for (const exit of all) assert.ok(Math.abs(spot(exit, exit.length - .9).x - DOOR.x) < .06);
  }
});

const at = (t: number) => CREDITS_AT + t;

test('M-045: the timeline is the preview\'s', () => {
  assert.equal(AFTER.wake, 26.5);
  assert.ok(Math.abs(SCARE_AT.from - 43) < .01 && Math.abs(SCARE_AT.to - 43.93) < .01);
  const starts = Object.values(WAKE.voice).map(({ start }) => +(AFTER.wake + start).toFixed(2));
  assert.deepEqual(starts, [29.7, 31.65, 34.05, 39.15, 44.05]);
  assert.equal(AFTER.wake + WAKE.seconds, AFTER.black);
  assert.equal(MOUTH.length, WAKE.seconds * WAKE.fps + 1);
  assert.ok(BILL.length > 300);
  assert.deepEqual(HIS_SUBTITLES.map(([, , words]) => words), Object.values(win.wake));
  for (const [i, [from, to]] of HIS_SUBTITLES.entries()) assert.ok(from < to && (!i || HIS_SUBTITLES[i - 1][1] <= from));
  for (const { file } of [...Object.values(WAKE.voice), WAKE.hit]) assert.ok(existsSync(fileURLToPath(new URL(`../host/win/wake/audio/${file}.m4a`, import.meta.url))), file);
});

test('M-045: the music is out before he wakes up, and nothing of it or of him is near the hit', () => {
  assert.equal(levelAt(LEAVING_SONG, at(AFTER.wake)), 0);
  const quiet = at(AFTER.wake + WAKE.hit.start - 1), over = at(AFTER.wake + WAKE.hit.start + WAKE.hit.seconds);
  assert.ok(END_SONG[0][0] > over);
  for (const { start, end } of Object.values(WAKE.voice)) assert.ok(at(AFTER.wake + end) < quiet || at(AFTER.wake + start) >= over);
});

test('M-045: the three skips: to the credits, to Adiță, to the recap; without him the second one ends it', () => {
  assert.equal(skipTo(5, true), CREDITS_AT);
  assert.equal(skipTo(at(0), true), at(AFTER.wake));
  assert.equal(skipTo(at(20), true), at(AFTER.wake));
  assert.equal(skipTo(at(AFTER.wake), true), undefined);
  assert.equal(skipTo(at(43.5), true), undefined);
  assert.equal(skipTo(at(5), false), undefined);
});

test('M-045: without his files the credits end as they did; a break in his scene opens the recap, not the video', () => {
  assert.equal(sceneSeconds(false), WIN_SECONDS);
  assert.ok(Math.abs(sceneSeconds(true) - 81.1) < 1e-9);
  assert.equal(afterFailure('scene', at(10), true), 'video');
  assert.equal(afterFailure('scene', at(30), true), undefined);
});

test('M-045: with the scares switched off the clock goes straight over the scare', () => {
  assert.equal(spare(at(42.4)), at(42.4));
  for (let t = AFTER.spared + .001; t < AFTER.black; t += .1) assert.equal(spare(at(t)), at(AFTER.black));
  assert.equal(spare(at(52)), at(52));
  assert.ok(AFTER.spared < SCARE_AT.from);
});

test('M-045: his scare counts once, for an ending C that still waits too, and only on the win screen', () => {
  const won = (owed: boolean) => {
    const room = new Room('POST'), used: string[] = [];
    room.prepared('tv', true);
    const inside = room as unknown as { phase: string; owed: boolean; endings: { used(e: string): void } };
    inside.owed = owed;
    inside.endings.used = (e) => { used.push(e); };
    room.scaredAfter();
    assert.equal(room.scares.hits.length, 0, 'not in the lobby');
    inside.phase = 'won';
    return { room, used };
  };
  const waiting = won(true);
  waiting.room.scaredAfter();
  waiting.room.scaredAfter();
  assert.deepEqual(waiting.room.scares.hits.map(({ id }) => id), ['adita-post']);
  assert.deepEqual(waiting.used, ['C']);
  assert.equal(waiting.room.recapShown(), undefined, 'no second hit over the recap');
  const none = won(false);
  none.room.scaredAfter();
  assert.deepEqual(none.used, [], 'an ending that was not drawn is not used up');
  assert.ok(won(true).room.recapShown(), 'skipped before the scare: the recap has it as before');
});
