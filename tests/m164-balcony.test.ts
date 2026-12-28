// M-164: the balcony's chase: when it begins, both ways through it, and what a mistake costs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ACT3 } from '../shared/balcony/chase.ts';
import { BALCONY_EYES, BALCONY_SCENE } from '../shared/balcony/stage.ts';
import { CHASES, type ChaseView } from '../shared/chases.ts';
import { ACTS, HZ, type Character } from '../shared/constants.ts';
import { roomAt } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { chaseWords } from '../shared/strings.ro.ts';
import { Act2, type Flat } from '../server/act2.ts';
import { Chase } from '../server/chase.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
type Any = any;

test('every part has its place and its camera, every word is there', () => {
  const { parts } = CHASES.balcony, names = Object.keys(parts).sort();
  assert.deepEqual(Object.keys(BALCONY_SCENE.parts).sort(), names);
  assert.deepEqual(Object.keys(BALCONY_EYES).sort(), names);
  for (const part of Object.values(parts)) for (const word of part.do === 'choose' ? part.ways.map((w) => w.word) : 'word' in part ? [part.word] : []) assert.match(chaseWords[word], /^[A-Z ]+$/);
});

const flat = (more: Partial<Flat> = {}): Flat => ({ now: 0, act: 3, temperature: ACTS.horror, idle: true, sebi: { x: 9, z: 6 }, dark: [], barred: [], full: () => false, sealed: true,
  living: [{ character: 'klax', pose: { x: 3, z: 3.4, yaw: 0 }, connected: true, busy: false }], ...more });
test('it begins on his second visit after 16 °C, for whoever is in his room, once, and not once the red room is open', () => {
  const it = new Act2();
  assert.equal(it.wanted(flat()), undefined);
  for (let n = 1; n < ACT3.visits; n++) { it.visited(n * 1000); it.visited(n * 1000); assert.equal(it.wanted(flat()), undefined, `visit ${n}`); }
  it.visited(ACT3.visits * 1000);
  assert.deepEqual(it.wanted(flat()), { id: 'balcony', who: 'klax' });
  assert.equal(it.wanted(flat({ sealed: false })), undefined);
  assert.equal(it.wanted(flat({ idle: false })), undefined);
  assert.equal(it.wanted(flat({ barred: ['sebi'] })), undefined);
  assert.notEqual(it.wanted(flat({ act: 2 }))?.id, 'balcony');
  assert.equal(it.wanted(flat({ living: [{ character: 'klax', pose: { x: 9, z: 3, yaw: 0 }, connected: true, busy: false }] })), undefined);
  it.begun('balcony', 'klax');
  assert.equal(it.wanted(flat()), undefined);
  it.undone('balcony');
  assert.equal(it.wanted(flat())?.id, 'balcony');
});

/** `lets`: ticks into the hold at which they let go, and for how many. */
function play(way: 0 | 1, { press = true, lets, returns = 0 }: { press?: boolean; lets?: [string, number, number]; returns?: number } = {}, who: Character = 'marica') {
  const room = new Room('BALC') as Any;
  room.join('a', 'BALC'); room.pick('a', who); room.join('b', 'BALC'); room.pick('b', who === 'rada' ? 'klax' : 'rada'); room.start();
  const me = [...room.sessions.values()].find((s: Any) => s.character === who), parts: string[] = [], seen: (string | undefined)[] = [];
  let seq = 0;
  const tick = (n = 1) => { while (n--) { for (const id of ['a', 'b']) room.input(id, { x: 0, z: 0, yaw: 0, seq: ++seq }); room.tick(); } };
  tick(40); room.mercy = false; room.round.temperature = ACTS.horror + .2; tick(140);
  room.moment = undefined; room.returns = returns;
  assert.ok(room.chase('balcony', me, undefined, 'dark'));
  room.act2.begun('balcony', who); me.pose = { ...BALCONY_SCENE.you }; room.sebi.stand(BALCONY_SCENE.him, BALCONY_SCENE.you);
  let last: ChaseView | undefined;
  for (let n = 0; room.moment && n < 60 * HZ; n++) {
    const it = last = room.moment.view() as ChaseView, now = room.round.elapsed, part = CHASES.balcony.parts[it.part], t = now - it.at;
    if (parts.at(-1) !== it.part) parts.push(it.part);
    // Everybody sees the same scene, and only the chased one may act.
    if (part.do === 'choose' && it.picked === undefined) { room.chaseAct('b', { part: it.part, at: now, pick: 1 - way }); if (t >= 10) room.chaseAct('a', { part: it.part, at: now, pick: way }); }
    if (part.do === 'hold') { const off = !!lets && lets[0] === it.part && t >= lets[1] && t < lets[1] + lets[2]; if (!!it.held === off) room.chaseAct('a', { part: it.part, at: now, hold: !off }); }
    if (press) for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct('a', { part: it.part, at: now });
    tick();
    seen.push(room.snapshot().moment?.id);
  }
  assert.ok(!room.moment, 'it ends');
  return { parts, last: last!, me, room };
}

test('out of the window: hold, grab, and he is gone; a missed grab is death at once, and for good', () => {
  const good = play(1);
  assert.deepEqual(good.parts, ['runs', 'where', 'climb', 'over', 'hang', 'slip', 'leaves']);
  assert.ok(!good.me.ghost);
  const bad = play(1, { press: false });
  assert.deepEqual(bad.parts.slice(-2), ['slip', 'drops']);
  assert.equal(bad.last.end?.won, false);
  assert.ok(bad.me.ghost && bad.room.ghosts.includes('marica'));
});

test('behind the boxes: he looks over them and leaves; one sound is forgiven, the second is not', () => {
  const good = play(0);
  assert.deepEqual(good.parts, ['runs', 'where', 'boxes', 'down', 'low', 'lowLeaves']);
  assert.ok(!good.me.ghost);
  // The boxes stand in their own place again: nobody is left in them.
  assert.ok(good.me.pose.z < 3.6 && roomAt(good.me.pose) === 'sebi');
  const once = play(0, { lets: ['low', 50, 9] });
  assert.equal(once.last.closer, 1);
  assert.ok(!once.me.ghost && once.parts.at(-1) === 'lowLeaves');
  const twice = play(0, { lets: ['low', 50, 40] });
  assert.equal(twice.parts.at(-1), 'found');
  assert.ok(twice.me.ghost);
});

test('a hand let go under the sill once is not the fall yet', () => {
  const it = play(1, { lets: ['hang', 36, 9] });
  assert.equal(it.last.closer, 1);
  assert.ok(!it.me.ghost);
});

test('back from a death one miss more is forgiven, but never the grab', () => {
  const it = play(1, { press: false, returns: 1 });
  assert.deepEqual(it.parts.slice(-2), ['slip', 'drops']);
  assert.ok(it.me.ghost);
  assert.ok(!play(0, { lets: ['low', 50, 17], returns: 1 }).me.ghost);
});

test('a phone gone in the middle of a hold: the scene waits, and there is time to find the button again', () => {
  const chase = new Chase('balcony', 'marica', 0);
  let now = 0;
  const to = (part: string) => { for (; chase.view().part !== part; now++) { const v = chase.view(); if (CHASES.balcony.parts[v.part].do === 'choose' && v.picked === undefined && now > v.at + 5) chase.act({ part: v.part, at: now, pick: 0 }, now); chase.tick(now, true); assert.ok(now < 2000); } };
  to('low');
  chase.act({ part: 'low', at: now, hold: true }, now);
  for (let i = 0; i < 40; i++) chase.tick(now++, true);
  for (let i = 0; i < 30; i++) chase.tick(now++, false);
  for (let i = 0; i < HZ; i++) chase.tick(now++, true);
  assert.equal(chase.view().closer, 0);
  // Never held again: found, as before.
  for (let i = 0; i < 2 * HZ; i++) chase.tick(now++, true);
  assert.equal(chase.view().part, 'found');
});

test('somebody who leaves in the middle ends it alive', () => {
  for (const part of ['low', 'hang', 'slip']) {
    const chase = new Chase('balcony', 'marica', 0);
    let now = 0, over = false;
    for (; !over; now++) {
      const v = chase.view(), left = v.part === part || v.part === 'lowLeaves' || v.part === 'leaves' || part === 'hang' && v.part === 'slip';
      if (CHASES.balcony.parts[v.part].do === 'choose' && v.picked === undefined && now > v.at + 5) chase.act({ part: v.part, at: now, pick: part === 'low' ? 0 : 1 }, now);
      if (CHASES.balcony.parts[v.part].do === 'hold' && !left) chase.act({ part: v.part, at: now, hold: true }, now);
      over = !!chase.tick(now, !left);
      assert.ok(now < 4000, part);
    }
    assert.ok(!chase.dead, part);
  }
});

test('on from a checkpoint his visits count from the start again', () => {
  const it = new Act2();
  for (let n = 1; n <= ACT3.visits; n++) it.visited(n * 1000);
  it.again();
  assert.equal(it.wanted(flat()), undefined);
  it.visited(9000);
  assert.equal(it.wanted(flat()), undefined);
  it.visited(10000);
  assert.equal(it.wanted(flat())?.id, 'balcony');
});
