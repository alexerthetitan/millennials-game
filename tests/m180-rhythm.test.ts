// M-180: the story sets the chases off: which step, for whom, and what lies between two of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { allTargets } from '../shared/level/items.ts';
import { readLayout } from '../server/layout.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { CHASES, type ChaseId } from '../shared/chases.ts';
import { FINALE } from '../shared/finale.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { landmarks, RED, roomAt } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { freeNear } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { questStep } from '../shared/quest.ts';
import { SCENES } from '../shared/act2/stage.ts';
import { KEY_LIES, RED_KEY, RHYTHM } from '../shared/rhythm.ts';
import { quest } from '../shared/strings.ro.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
type Any = any;

test('each of them once, and a minute of quiet after it', () => {
  const it = new Rhythm(['redDoor', 'bookcase', 'balcony']);
  it.began('redDoor', 'alex', 0); it.over('redDoor', 100, false);
  assert.deepEqual([it.waits('redDoor'), it.quiet(100 + RHYTHM.quietTicks - 1), it.quiet(100 + RHYTHM.quietTicks)], [false, false, true]);
});

test('back from before a death in one it waits again; one that was got through does not', () => {
  const it = new Rhythm(['redDoor', 'bookcase']);
  it.began('redDoor', 'alex', 0); it.over('redDoor', 1, false);
  it.began('bookcase', 'rada', 0); it.over('bookcase', 2, true);
  it.back(1);
  assert.equal(it.waits('bookcase'), false, 'that death stays');
  it.back(0);
  assert.deepEqual([it.waits('bookcase'), it.waits('redDoor')], [true, false]);
});

test('before 16 °C no warmer than the step whose scene is still to come', () => {
  const it = new Rhythm(['redDoor']);
  assert.equal(it.most(), RHYTHM.heat.redDoor!.most);
  it.began('redDoor', 'alex', 0);
  assert.equal(it.most(), undefined);
});

/** Act 3, the thermostat in the ice, both in the kitchen. */
function late(names = ['alex', 'rada']) {
  const room = new Room('RHYT') as Any;
  room.story = ['balcony', 'fridge'];
  names.forEach((c, i) => { room.join('p' + i, 'RHYT'); room.pick('p' + i, c); });
  room.start();
  const who = (c: string) => [...room.sessions.values()].find((s: Any) => s.character === c) as Any;
  let seq = 0;
  const tick = (n = 1) => { while (n--) { names.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: who(c).pose.yaw, seq: ++seq })); room.tick(); } };
  const put = (c: string, at: { x: number; z: number }) => { who(c).pose = { ...freeNear(at, room.closed), yaw: 0 }; };
  room.round.temperature = ACTS.horror; tick(5 * HZ);
  room.red.thermostat = 'ice';
  // He has put it there, and from now on he only comes by.
  room.sebi.beginHaunt({ round: room.round });
  names.forEach((c) => put(c, landmarks.patrol.kitchen));
  const chase = () => room.snapshot().moment?.kind === 'chase' ? room.snapshot().moment : undefined;
  /** Got through, whatever they do. */
  const through = () => { const { who: c, id } = chase()!; for (let n = 0; chase()?.id === id && n < 90 * HZ; n++) { const it = room.moment, now = room.round.elapsed, v = it.view(); names.forEach((_, i) => { if (names[i] !== c) return;
    const part = CHASES[id as ChaseId].parts[v.part];
    if (part.do === 'choose' && v.picked === undefined && now >= v.at + 10) room.chaseAct('p' + i, { part: v.part, at: now, pick: id === 'bookcase' ? v.part === 'where' ? 0 : 1 : 1 });
    if (part.do === 'hold' && !v.held) room.chaseAct('p' + i, { part: v.part, at: now, hold: true });
    for (const m of v.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct('p' + i, { part: v.part, at: now }); }); tick(); } };
  const door = (c: string) => { put(c, redPoints.hall); const s = who(c), yaw = Math.atan2(-(5.26 - s.pose.x), -(6.19 - s.pose.z)); s.pose.yaw = yaw; tick(); s.pose.yaw = yaw; room.use('p' + names.indexOf(c), { kind: 'red', yaw, id: RED.door }); };
  /** He may be busy for a moment. */
  const until = (id: string) => { for (let n = 0; n < 25 * HZ && chase()?.id !== id; n++) tick(); };
  return { room, until, who, tick, put, chase, through, door };
}

test('the locked red door only says so; the key lies in his room at once and he stays away; the balcony on the way out with it, and then it opens', () => {
  const t = late();
  assert.equal(t.room.snapshot().red.locked, true);
  t.put('alex', landmarks.patrol.sebi); t.tick(2);
  assert.equal(t.room.snapshot().red.key, undefined, 'not under their eyes');
  t.put('alex', landmarks.patrol.kitchen); t.tick(2);
  assert.deepEqual(t.room.snapshot().red.key, { ...KEY_LIES });
  assert.equal(questStep(t.room.snapshot(), false).text, quest.key);
  t.door('alex'); t.tick(2);
  assert.ok(!t.chase() && !t.room.red.opened);
  // Out by the front door, and as long as they look for it he stays there.
  t.tick(15 * HZ);
  for (let n = 0; n < 150 * HZ; n++) { t.tick(); assert.ok(t.room.sebi.offstage && !t.chase()); }
  t.put('rada', KEY_LIES);
  const { pose } = t.who('rada'), yaw = Math.atan2(-(KEY_LIES.x - pose.x), -(KEY_LIES.z - pose.z));
  assert.ok(allTargets(pose, yaw, t.room.scene(t.who('rada'))).some((it) => it.id === RED_KEY));
  t.room.use('p1', { kind: 'take', yaw, id: RED_KEY });
  assert.equal(t.room.red.key.by, 'rada');
  // He waits in the hall already, and no camera shows him.
  t.tick(8 * HZ);
  const him = t.room.snapshot().sebi, { him: mark } = SCENES.balcony;
  assert.ok(Math.hypot(him.x - mark.x, him.z - mark.z) < .7 && him.lurks, 'at his place');
  assert.ok(!t.chase());
  t.put('rada', { x: 5.6, z: 5 }); t.until('balcony');
  assert.equal(t.chase()?.id, 'balcony'); assert.equal(t.chase()?.who, 'rada');
  t.through();
  assert.ok(!t.who('rada').ghost);
  // M-182: he lies in the bed behind it: it opens once he is out of the flat, never while he is still seen in the hall.
  let n = 0;
  for (; n < 20 * HZ && !t.room.red.opened; n++) { t.door('rada'); assert.equal(t.room.red.opened, t.room.sebi.offstage); t.tick(); }
  console.log('red door after', n / HZ);
  assert.ok(n < 12 * HZ, `${n / HZ} s`);
  assert.equal(t.room.snapshot().red.locked, undefined); assert.equal(t.room.snapshot().red.bed.who, 'sebi');
});

test('whoever has the key and is gone leaves it on free floor', () => {
  const t = late();
  t.tick(2);
  t.put('rada', landmarks.patrol.sebi); t.room.red.key = { by: 'rada' };
  t.room.disconnect('p1'); t.room.spill(t.who('rada'));
  assert.equal(t.room.red.key.by, undefined);
  assert.equal(roomAt(t.room.red.key), 'sebi');
});

test('in the ending it burns at 21 °C and gets no warmer until the fridge is open, also with it in their hands', () => {
  for (const names of [['alex', 'rada'], ['alex']]) {
    const t = late(names), { room } = t;
    room.red.thermostat = 'hung'; room.beginEnding();
    for (let n = 0; n < 60 * HZ && !(room.finale.phase === 'chase' && room.sebi.afoot); n++) t.tick();
    const hold = () => { t.who('alex').carrying = 'thermostat'; room.red.thermostat = 'carried'; room.sebi.robbed(room.round.elapsed, 1e6); };
    t.put('alex', landmarks.patrol.living); hold(); room.round.temperature = 21; t.tick(FINALE.burnTicks - 5);
    assert.equal(room.round.temperature, 21);
    assert.equal(questStep(room.snapshot(), false).text, quest.cold);
    t.put('alex', { x: 8.85, z: 6.08 }); hold();
    const can = [0, 1, 2, 3, 4, 5, 6, 7].some((n) => allTargets(t.who('alex').pose, n * Math.PI / 4, room.scene(t.who('alex'))).some((it) => it.id === 'fridge'));
    assert.ok(can, 'the fridge, with full hands');
    room.sebi.robbed(room.round.elapsed - FINALE.graceTicks - 5);
    // (M-182: the door is held open, and he is there by then.)
    for (let n = 0; n < 25 * HZ && !t.chase(); n++) { room.items.open.add('fridge'); if (room.cue) room.cue.done = true; t.tick(); }
    assert.equal(t.chase()?.id, 'fridge');
  }
});
