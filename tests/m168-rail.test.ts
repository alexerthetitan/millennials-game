// M-168: chase 10, the hand through the banister: every way through it, where it stands, and its cameras.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { CHASES, DANGER, type ChaseView } from '../shared/chases.ts';
import { ACTS, HZ, SNATCH } from '../shared/constants.ts';
import { LANDING, RED, stairHeight, WELL } from '../shared/level/apartment.ts';
import { HOME } from '../shared/level/stairs.ts';
import { chaseWords } from '../shared/strings.ro.ts';
import { RAIL_SOUNDS, railSounds } from '../shared/act4/sounds.ts';
import { PLACES, railEye } from '../shared/act4/stage.ts';

type Session = { character: string; pose: { x: number; z: number; yaw: number }; ghost?: boolean; carrying?: string };
type Inside = { sessions: Map<string, Session>; round: { temperature: number }; red: { thermostat: string }; snatch(s: Session): void; arrive(floor: number): void };

/** Home from 23, the thermostat in Alex's hand, and the hand comes out of the banister. */
function setup() {
  const room = new Room('RAIL', Date.now, { ejects: false }), inside = room as unknown as Inside;
  for (const [i, c] of (['alex', 'rada'] as const).entries()) { room.join('p' + i, 'RAIL'); room.pick('p' + i, c); }
  assert.ok(room.start().ok);
  const alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!, run = (n: number) => { while (n--) room.tick(); };
  inside.round.temperature = ACTS.horror; run(1);
  const carry = () => { alex.carrying = 'thermostat'; inside.red.thermostat = 'carried'; };
  carry(); inside.snatch(alex); run(SNATCH.stillTicks + 1);
  for (let f = 1; f <= HOME; f++) inside.arrive(f);
  carry();
  assert.ok(room.rail(alex as never));
  return { room, alex };
}
function play(way: 0 | 1 | undefined, hits: readonly boolean[]) {
  const { room, alex } = setup(), parts: string[] = [], left = [...hits];
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  assert.deepEqual([alex.pose.x, alex.pose.z, Math.abs(stairHeight(alex.pose)), Math.abs(stairHeight(room.snapshot().sebi!))], [PLACES.you.x, PLACES.you.z, 0, 0]);
  let seq = 0, n = 0, last: ChaseView | undefined;
  for (; view() && n < 40 * HZ; n++) {
    const it = last = view()!, now = room.snapshot().tick;
    if (parts.at(-1) !== it.part) parts.push(it.part);
    assert.ok(!room.snapshot().sebi!.away, 'he is seen');
    if (it.part === 'held' && way !== undefined && it.picked === undefined && now >= it.at + 20) room.chaseAct('p0', { part: it.part, at: now, pick: way });
    if (it.marks?.some((mark) => mark.hit === undefined && mark.at === now) && left.shift()) room.chaseAct('p0', { part: it.part, at: now });
    room.input('p0', { x: 0, z: 0, yaw: alex.pose.yaw, seq: ++seq }); room.input('p1', { x: 0, z: 0, yaw: 0, seq });
    room.tick();
  }
  assert.ok(n < 40 * HZ, 'it ends');
  return { parts, last: last!, dead: !!alex.ghost, seconds: n / HZ };
}

test('loose at the first press, loose on the steps after one miss, dead after two; no answer pulls and costs nothing', () => {
  const first = play(0, [true]);
  assert.deepEqual([first.parts, first.dead], [['run', 'held', 'jump', 'leap'], false]);
  const second = play(1, [false, true]);
  assert.deepEqual([second.parts, second.dead], [['run', 'held', 'pull', 'down', 'leap'], false]);
  const lost = play(1, [false, false]);
  assert.deepEqual([lost.parts, lost.dead], [['run', 'held', 'pull', 'down', 'taken'], true]);
  assert.deepEqual(play(undefined, [true]).parts, ['run', 'held', 'pull', 'leap']);
  assert.ok(first.seconds < 15 && lost.seconds < 18, `${first.seconds} s, ${lost.seconds} s`);
});

test('its words and numbers; the cameras stand on the landing or the half-landing, and see the stairwell', () => {
  assert.deepEqual([DANGER.rail.kills, DANGER.rail.steps, DANGER.rail.miss], [true, 2, 1]);
  for (const [name, part] of Object.entries(CHASES.rail.parts)) {
    for (const word of part.do === 'choose' ? part.ways.map((w) => w.word) : 'word' in part ? [part.word] : []) assert.match(chaseWords[word], /^[A-Z]+$/);
    for (let t = 0; t <= 80; t += 4) {
      const eye = railEye({ kind: 'chase', id: 'rail', who: 'alex', since: 0, part: name, at: 0, closer: 0 }, t);
      assert.equal(eye.feed, RED.door);
      assert.ok(eye.z > LANDING.z + .15 && eye.z < (eye.x > WELL.x + WELL.run ? LANDING.z + LANDING.d - .15 : WELL.middle) && eye.x > LANDING.x + .15 && eye.x < WELL.x + WELL.run + WELL.half - .15, `${name} ${t}: ${eye.x}, ${eye.z}`);
      const step = Math.max(0, eye.x - WELL.x) * WELL.rise / WELL.run;
      assert.ok(eye.y > Math.min(WELL.rise, step) + .15, `${name} ${t}: over the steps`);
    }
  }
});

test('every sound of it is heard once, in its own part, and none but their steps before his hand is on the leg', () => {
  for (const [way, hits] of [[0, [true]], [1, [false, false]]] as const) {
    const { room, alex } = setup(), left: boolean[] = [...hits], heard: string[] = [], due: string[] = [], parts = new Set<string>(); let seq = 0, before = room.snapshot(), hand = false;
    for (let n = 0; n < 40 * HZ && before.moment?.kind === 'chase'; n++) {
      const it = before.moment, now = before.tick;
      if (!parts.has(it.part)) { parts.add(it.part); if (it.part !== 'held') due.push(...RAIL_SOUNDS[it.part].map(([at, name]) => `${it.part} ${at} ${name}`)); }
      if (it.part === 'held' && it.picked === undefined && now >= it.at + 20) room.chaseAct('p0', { part: it.part, at: now, pick: way });
      if (it.marks?.some((mark) => mark.hit === undefined && mark.at === now) && left.shift()) room.chaseAct('p0', { part: it.part, at: now });
      room.input('p0', { x: 0, z: 0, yaw: alex.pose.yaw, seq: ++seq }); room.input('p1', { x: 0, z: 0, yaw: 0, seq });
      room.tick(); const next = room.snapshot(), part = next.moment?.kind === 'chase' ? next.moment.part : '';
      for (const [at, name] of railSounds(before, next)) { if (part !== 'held') heard.push(`${part} ${at} ${name}`); if (!hand && name !== 'stairStep') { hand = true; assert.ok(part === 'run' && at >= 2.6, `${name} at ${at}`); } }
      before = next;
    }
    assert.deepEqual(heard, due);
  }
});
