import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room } from '../server/room.ts';
import { CHARACTERS, RESERVE_MS, type Character } from '../shared/constants.ts';
import { MODES } from '../shared/modes.ts';
import { BEAT, LEAD, MESSAGE, OPENING_ALONE_MS, openingAt, openingPlan } from '../shared/opening.ts';

function setup(cast: readonly Character[] = ['klax', 'rada']) {
  let now = 0;
  const room = new Room('TEST', () => now, { flow: true, opening: true });
  assert.ok(room.chooseMode(MODES[0].id).ok);
  const tokens = cast.map((who) => {
    const joined = room.join(who, 'TEST');
    assert.ok(joined.ok && room.pick(who, who).ok);
    return joined.ok ? joined.token : '';
  });
  const ready = () => cast.forEach((who) => { room.loaded(who); room.ready(who); });
  assert.ok(room.navigate(1).ok);
  return { room, tokens, ready, pass: (ms: number) => { now += ms; return room.sweep(); } };
}
const all = [1, 2, 4, 8].reduce<Character[][]>((sets, _, i) => sets.flatMap((set) => [set, [...set, CHARACTERS[i]]]), [[]]).filter((set) => set.length);

test('READY from all: the scene, then the round; the clock starts with the round', () => {
  const { room, ready } = setup();
  assert.deepEqual(room.snapshot().opening, { cast: ['klax', 'rada'] });
  ready();
  assert.equal(room.snapshot().phase, 'intro');
  assert.equal(room.playing, false);
  assert.equal(room.snapshot().sebi, undefined);
  assert.ok(room.opened('tv', 'started'));
  assert.equal(room.snapshot().opening?.at, 0);
  assert.ok(room.opened('tv', 'over'));
  assert.equal(room.snapshot().phase, 'playing');
  assert.equal(room.snapshot().tick, 0);
  assert.equal(room.snapshot().opening, undefined);
});

test('once per room: from the lobby again it goes straight to the round', () => {
  const { room, ready } = setup();
  ready();
  room.opened('tv', 'started');
  assert.ok(room.navigate('lobby').ok);
  assert.ok(room.navigate(1).ok);
  assert.equal(room.snapshot().opening, undefined);
  ready();
  assert.equal(room.snapshot().phase, 'playing');
});

test('skip from any TV; a second TV that cannot play it does not end it', () => {
  const { room, ready } = setup();
  ready();
  room.opened('tv', 'started');
  assert.equal(room.opened('other', 'over'), false);
  assert.equal(room.snapshot().phase, 'intro');
  assert.ok(room.opened('other', 'skip'));
  assert.equal(room.snapshot().phase, 'playing');
  assert.equal(room.opened('tv', 'over'), false);
});

test('back to the lobby before anything was shown: the next START has it', () => {
  const { room, ready } = setup();
  ready();
  assert.ok(room.navigate('lobby').ok);
  assert.ok(room.navigate(1).ok);
  assert.ok(room.snapshot().opening);
});

test('a TV whose page reloaded may end it', () => {
  const { room, ready } = setup();
  ready();
  room.opened('tv', 'started');
  room.unopened('tv');
  assert.ok(room.opened('again', 'over'));
});

test('a page loaded again before its old connection dropped: over as soon as that one is gone', () => {
  const { room, ready } = setup();
  ready();
  room.opened('tv', 'started');
  assert.equal(room.opened('again', 'over'), false);
  assert.equal(room.snapshot().phase, 'intro');
  room.unopened('tv');
  assert.equal(room.snapshot().phase, 'playing');
});

test('the server\'s own limit starts the round', () => {
  const { room, ready, pass } = setup();
  ready();
  const { seconds } = openingPlan(['klax', 'rada']);
  assert.equal(pass(OPENING_ALONE_MS - 10), false);
  assert.ok(pass(20), 'M-114: no TV has begun it: the players\' pages do');
  assert.ok(room.snapshot().opening!.at! < 20);
  pass(seconds * 1000 - 20);
  assert.equal(room.snapshot().phase, 'intro');
  assert.ok(pass(40));
  assert.equal(room.snapshot().phase, 'playing');
});

test('a player drops and comes back during it, and one who comes back only in the round', () => {
  const { room, tokens, ready } = setup();
  ready();
  room.opened('tv', 'started');
  room.disconnect('klax');
  assert.equal(room.snapshot().players.find((p) => p.character === 'klax')?.connected, false);
  assert.deepEqual(room.join('klax2', 'TEST', tokens[0]), { ok: true, token: tokens[0], character: 'klax' });
  assert.equal(room.snapshot().phase, 'intro');
  room.disconnect('rada');
  room.opened('tv', 'over');
  assert.equal(room.snapshot().phase, 'playing');
  assert.ok(room.join('rada2', 'TEST', tokens[1]).ok);
  assert.equal(room.join('late', 'TEST').ok, false);
});

test('nobody left: the lobby when they quit; the loading screen, then the lobby when they dropped', () => {
  const quit = setup();
  quit.ready();
  for (const who of ['klax', 'rada']) quit.room.quit(who);
  assert.ok(quit.pass(100));
  assert.equal(quit.room.snapshot().phase, 'lobby');

  const { room, tokens, ready, pass } = setup();
  ready();
  for (const who of ['klax', 'rada']) room.disconnect(who);
  room.opened('tv', 'over');
  assert.equal(room.snapshot().phase, 'loading');
  assert.ok(room.join('klax', 'TEST', tokens[0]).ok);
  room.disconnect('klax');
  pass(RESERVE_MS + 1);
  assert.equal(room.snapshot().phase, 'lobby');
});

test('without the flow nothing changes', () => {
  const room = new Room('TEST', () => 0, { opening: true });
  room.join('a', 'TEST');
  room.pick('a', 'klax');
  assert.ok(room.navigate(1).ok);
  assert.equal(room.snapshot().phase, 'playing');
});

test('the timetable: whole beats for every cast, both lines in full, the whole scene as in the video', () => {
  const whole = openingPlan(CHARACTERS);
  assert.equal(whole.seconds, 30.5);
  assert.deepEqual(whole.lines.map((at) => +at.toFixed(3)), MESSAGE.map(({ at }) => at));
  assert.equal(whole.cuts.length, 13);
  for (const cast of all) {
    const plan = openingPlan(cast), name = cast.join('+');
    plan.cuts.forEach((cut, i) => {
      if (i) assert.equal(cut.from, plan.cuts[i - 1].to, name);
      assert.ok(Math.abs((cut.to - LEAD) / BEAT % 1 - .5) > .499, name);
    });
    for (const id of ['dial', 'zero', 'buzz', 'message', 'smile']) assert.ok(plan.cuts.some((cut) => cut.id === id), name);
    assert.ok(plan.lines[1] - plan.lines[0] >= MESSAGE[0].to - MESSAGE[0].from, name + ': the second line over the first');
    assert.ok(plan.lines[1] + MESSAGE[1].to - MESSAGE[1].from <= plan.logo + .01, name + ': the logo over the second line');
    assert.equal(plan.cold, plan.cuts.find((cut) => cut.id === 'zero')!.to, name);
    assert.equal(openingAt(plan, plan.cuts[1].from).cut, plan.cuts[1]);
  }
});
