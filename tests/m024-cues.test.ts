// M-024 step 10, sound placeholders: cues(before, now, me?) turns two consecutive snapshots into placeholder sounds.
// One cue per event and none without one; personal sounds (steps, teeth, heartbeat) only on a phone (`me`); no burst
// after a gap or on the first snapshot / a rematch; every name it returns exists in SOUNDS.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARIA } from '../shared/act1/bath.ts';
import { cues, CLOSING } from '../shared/cues.ts';
import { SOUNDS } from '../shared/sound.ts';
import { HZ, REDROOM } from '../shared/constants.ts';
import { doors, RED } from '../shared/level/apartment.ts';
import type { Player, SebiSnapshot, Snapshot } from '../shared/protocol.ts';

const centre = (id: string) => {
  const box = doors.find((d) => d.id === id)!.box;
  return { x: box.x + box.w / 2, z: box.z + box.d / 2 };
};
const alexAt = { x: 5.9, z: 7.0 };
function player(extra: Partial<Player> = {}): Player {
  return { character: 'alex', connected: true, yaw: 0, ...alexAt, ...extra };
}
function sebi(extra: Partial<SebiSnapshot> = {}): SebiSnapshot {
  return { x: 1.5, z: 3.5, yaw: 0, state: 'Routine', activity: 'anime', variant: 0, alerts: 0, nextAlert: null, visits: 0,
    ejections: 0, lectures: 0, target: null, speed: 1, moving: false, seen: [], ...extra } as SebiSnapshot;
}
/** A quiet playing snapshot at `tick` (never a multiple of HZ / 2, so no periodic cue fires by accident). */
function snap(tick = 101, extra: Partial<Snapshot> = {}): Snapshot {
  return { phase: 'playing', temperature: 5, heating: false, act: 1, holdTicks: 0, cleared: false, tick,
    players: [player()], sebi: sebi(), closed: [], dark: [], windows: [], clothes: [], water: [], ...extra };
}
const names = (list: { name: string }[]) => list.map((c) => c.name);
const pair = (now: Partial<Snapshot>, before: Partial<Snapshot> = {}, me?: 'alex') =>
  names(cues(snap(100, before), snap(101, now), me));

test('nothing happens, nothing plays (phone and TV)', () => {
  assert.deepEqual(pair({}), []);
  assert.deepEqual(pair({}, {}, 'alex'), []);
});

test('one cue per event: knock, doors, window, water, clothes', () => {
  assert.deepEqual(pair({ knock: { room: 'kitchen', tick: 101 } }), ['radiatorKnock']);
  assert.deepEqual(pair({ knock: { room: 'kitchen', tick: 90 } }, { knock: { room: 'kitchen', tick: 90 } }), [], 'same knock twice: once');
  assert.deepEqual(pair({ closed: ['kitchen'] }), ['doorClose'], 'a door closes');
  assert.deepEqual(pair({ closed: [] }, { closed: ['kitchen'] }), ['doorOpen'], 'a door opens');
  assert.deepEqual(pair({ closed: ['kitchen', 'bath'] }, { closed: ['kitchen'] }), ['doorClose'], 'only the changed one');
  assert.deepEqual(pair({ windows: ['kitchen'] }), ['windowOpen']);
  assert.deepEqual(pair({ windows: [] }, { windows: ['kitchen'] }), ['cupboardClose'], 'closing a window (M-094)');
  assert.deepEqual(pair({ water: ['sink'] }), ['waterRun']);
  assert.deepEqual(pair({ clothes: [{ id: 1, x: 5, z: 7 }] }, {}, 'alex'), ['clothesDrop']);
});

test('door volume falls with distance on a phone, even on the TV', () => {
  const near = cues(snap(100), snap(101, { closed: ['kitchen'], players: [player(centre('kitchen'))] }), 'alex')[0];
  const far = cues(snap(100), snap(101, { closed: ['bath2'], players: [player(centre('living'))] }), 'alex');
  assert.equal(near.volume, 1);
  assert.ok(far.length === 0 || far[0].volume < .5, 'far door quiet or silent');
  assert.equal(cues(snap(100), snap(101, { closed: ['bath2'] }))[0].volume, .5, 'TV');
});

test('ear grab, ghost turn: once, on the change only', () => {
  assert.deepEqual(pair({ players: [player({ held: 'ear' })] }), ['earGrab']);
  assert.deepEqual(pair({ players: [player({ held: 'ear' })] }, { players: [player({ held: 'ear' })] }), []);
  assert.deepEqual(pair({ players: [player({ held: 'lecture' })] }, { players: [player({ held: 'ear' })] }), [], 'ear → lecture');
  const turned = cues(snap(100), snap(101, { players: [player({ ghost: true })] }), 'alex');
  assert.deepEqual(names(turned), ['ghostTurn']);
  assert.deepEqual([turned[0].volume, turned[0].wait], [1, undefined], 'your own turn is loud, and comes after his face');
  assert.equal(cues(snap(100), snap(101, { players: [player({ ghost: true })] }))[0].wait, CLOSING, 'M-141: on the TV with the face, not before it');
  assert.deepEqual(pair({ players: [player({ ghost: true })] }, { players: [player({ ghost: true })] }), []);
});

const inside = { x: 33, z: 7 };
const red = (extra = {}) => ({ red: { thermostat: 'ice' as const, hits: 0, knocks: 0, searched: [], opened: true, ...extra } });

test('red door creak: a living player forcing it out (ice not broken), not a ghost, not after the ice broke', () => {
  const act3 = { act: 3 as const };
  const out = (who: Partial<Player>, hits = 0) => pair({ ...act3, ...red({ hits }), players: [player({ ...alexAt, ...who })] },
    { ...act3, ...red({ hits }), players: [player({ ...inside, ...who })] });
  assert.deepEqual(out({}), ['redDoorCreak']);
  assert.deepEqual(out({ ghost: true }), [], 'a ghost walks out silently');
  assert.deepEqual(out({}, REDROOM.blows), [], 'the door is open once the ice broke');
  assert.deepEqual(out({ held: 'ear' }), [], 'walked out by the ear');
});

test('M-117: a blow and a crack in the ice, the last one breaks it; louder inside', () => {
  const step = (from: number, to: number, at = inside) => cues(
    snap(100, { act: 3, ...red({ hits: from }), players: [player(at)] }),
    snap(101, { act: 3, ...red({ hits: to }), players: [player(at)] }), 'alex');
  assert.deepEqual(names(step(0, 1)), ['hammerBlow', 'iceCrack']);
  assert.deepEqual(names(step(1, 2)), ['hammerBlow', 'iceCrack']);
  assert.deepEqual(names(step(3, 4)), ['hammerBlow', 'iceBreak']);
  assert.deepEqual(names(step(2, 2)), []);
  assert.ok(step(0, 1)[1].volume > step(0, 1, alexAt).filter((c) => c.name === 'iceCrack')[0].volume);
});

test('thermostat: rip, hang, drop each once; ghost ping once per ping', () => {
  const t = (from: string | undefined, to: string) => pair({ act: 3, ...red({ thermostat: to }) },
    from ? { act: 3, ...red({ thermostat: from }) } : { act: 3 });
  assert.deepEqual(t('wall', 'sebi'), ['thermostatRip']);
  assert.deepEqual(t(undefined, 'sebi'), ['thermostatRip'], 'the flip snapshot itself');
  assert.deepEqual(t('carried', 'hung'), ['thermostatHang']);
  assert.deepEqual(t('carried', 'floor'), ['dropThud']);
  assert.deepEqual(t('sebi', 'ice'), []);
  assert.deepEqual(t('ice', 'carried'), []);
  assert.deepEqual(pair({ act: 3, ...red({ glint: 'plant' }) }, { act: 3, ...red() }), ['ghostPing']);
  assert.deepEqual(pair({ act: 3, ...red({ glint: 'plant' }) }, { act: 3, ...red({ glint: 'plant' }) }), []);
});

test('footsteps, teeth, heartbeat, red door hum: phones only, never on the TV', () => {
  const walking = (tick: number, act: 1 | 3 = 1) => [snap(tick - 1, { act, sebi: sebi({ x: 5, z: 7 }) }),
    snap(tick, { act, sebi: sebi({ x: 5.1, z: 7 }) })] as const;
  // M-116: his steps come from the way he walks (client/tread.ts), his teeth now and then.
  const teeth: number[] = [];
  for (let s = 1; s <= 120; s++) {
    const [a, b] = walking(s * HZ, 3);
    if (cues(a, b, 'alex').some((c) => c.name === 'teethGrind')) teeth.push(s);
    assert.deepEqual(names(cues(a, b)), [], 'TV');
    assert.deepEqual(names(cues(...walking(s * HZ), 'alex')), [], 'not before 16 °C');
  }
  assert.ok(teeth.length > 15 && teeth.length < 45 && new Set(teeth.slice(1).map((s, i) => s - teeth[i])).size > 4, teeth.join(' '));
  // M-141: he stands at their hiding place: no heartbeat and no breath tell of what may come.
  const hidden = { players: [player({ hidden: 'builtInWardrobe' })], sebi: sebi({ check: { spot: 'builtInWardrobe', phase: 'hold' } }) };
  assert.deepEqual(names(cues(snap(HZ - 1, hidden), snap(HZ, hidden), 'alex')), []);
  assert.deepEqual(names(cues(snap(HZ - 1, hidden), snap(HZ, hidden))), [], 'TV');
  const came = { ...hidden, sebi: sebi({ check: { spot: 'builtInWardrobe', phase: 'warn' } }) };
  assert.deepEqual(names(cues(snap(HZ, came), snap(HZ + 1, hidden), 'alex')), [], 'not as he stops there either');
  const other = { ...hidden, sebi: sebi({ check: { spot: 'bed', phase: 'hold' } }) };
  assert.deepEqual(names(cues(snap(HZ - 1, other), snap(HZ, other), 'alex')), [], 'another spot');
  const warn = { ...hidden, sebi: sebi({ check: { spot: 'builtInWardrobe', phase: 'warn' } }) };
  assert.deepEqual(names(cues(snap(HZ - 1, warn), snap(HZ, warn), 'alex')), [], 'only while he holds the check');
  // Red door hum: near the door in the hall, every 2 s.
  const door = centre(RED.door);
  const hum = { act: 3 as const, ...red(), players: [player({ x: door.x - .5, z: door.z })] };
  assert.deepEqual(names(cues(snap(2 * HZ - 1, hum), snap(2 * HZ, hum), 'alex')), ['redDoorHum']);
  assert.deepEqual(names(cues(snap(2 * HZ - 1, hum), snap(2 * HZ, hum))), [], 'TV');
  const ghost = { ...hum, players: [player({ x: door.x - .5, z: door.z, ghost: true })] };
  assert.deepEqual(names(cues(snap(2 * HZ - 1, ghost), snap(2 * HZ, ghost), 'alex')), [], 'a ghost has no ears in the hall');
});

test('no cues after a gap of more than 3 ticks, outside play, or on the first snapshot / a rematch', () => {
  const busy: Partial<Snapshot> = { knock: { room: 'kitchen', tick: 104 }, closed: ['kitchen', 'bath'], windows: ['kitchen'],
    water: ['sink'], clothes: [{ id: 1, x: 5, z: 7 }], players: [player({ held: 'ear' })] };
  assert.equal(cues(snap(100), snap(103, busy), 'alex').length, 7, 'a 3-tick gap still plays');
  assert.deepEqual(cues(snap(100), snap(104, busy), 'alex'), [], 'a page that was away');
  assert.deepEqual(cues(snap(100, { phase: 'lobby' }), snap(101, busy), 'alex'), [], 'the first playing snapshot');
  assert.deepEqual(cues(snap(100), snap(101, { ...busy, phase: 'won' }), 'alex'), [], 'the result');
  // The phone builds a new page with first = the new round's snapshot: cues(first, first) is empty.
  const first = snap(1, busy);
  assert.deepEqual(cues(first, first, 'alex'), []);
  assert.deepEqual(cues(first, first), []);
});

test('every name cues() can return exists in SOUNDS; the unused ones are listed', () => {
  const code = readFileSync('shared/cues.ts', 'utf8');
  const used = new Set([...code.matchAll(/add\('(\w+)'/g), ...code.matchAll(/'(\w+)' : '(\w+)'/g), ...code.matchAll(/name: '(\w+)'/g)].flatMap((m) => m.slice(1)));
  for (const name of used) assert.ok(name in SOUNDS, name);
  assert.equal(Object.keys(SOUNDS).length, 114, 'the drawn hints and what answers at Proprietara\'s (M-195: four, M-208: the dial), the song behind the red door (M-161), the cry of whoever sat on the hot radiator (M-130: one each), a fist on the bathroom door, the song in it and its switch (M-130: four), the stairs (M-166: two), the thermostat and a body along the floor, the heel (M-165: three), the gasp of a missed HUSH (M-131), the saxophone (M-126: three), the small animals, the laundry and the scare (M-129: six), the ending (M-115a: nine), Proprietara\'s key and her TV (M-119), the two over a player\'s own face (M-105b), the first knock (M-118), the lamp of floor 1 (M-109), what the items do (M-110: eight, and the clank gone), the hammer (M-072), the carton (M-075), 21 of M-024, doors split in two, drawers, cupboards and the valve (M-032b), the climb\'s puzzles (M-042, M-051), his steps on the stairs (M-053), Baia 2 (M-055: five), the plush animals\' feet (M-056), the slap (M-058), the blood and the scares (M-033: five)');
  const unused = Object.keys(SOUNDS).filter((name) => !used.has(name));
  // The four burnt-… are made with the name of who sat on it; runStair and palmDown by the list of the stairs (shared/act4/stairsounds.ts);
  // runStair and palmDown by the list of the stairs (shared/act4/stairsounds.ts);
  // floorDrag and floorSlide by chase 12's own list (act5/sounds.ts).
  // The saxophone's three are shared/saxsound.ts's; laundry, ratLeap, ratSting by the list of the washing machine's film (WASHER_SOUNDS); faceRoach, faceRat by the screen they run over (client/crawl.ts); bloodHit by the phone he caught (client/play.ts); the omens by the screen a scare is for (client/omens.ts); wrongTouch lost its trigger with the differences (M-117); plushSteps by the phone whose back they are behind (shared/plush/steps.ts); staticBurst/powerCut are played by the flip sting, radiatorTurn by the phone whose thumb is on the valve; keySlip and tvOff by her own sound (shared/granny/sound.ts); wrongTouch (a wrong USE in the red room) has no trigger yet.
  assert.deepEqual(unused.sort(), ['aerialSlips', 'bloodHit', 'burnt-alex', 'burnt-klax', 'burnt-marica', 'burnt-rada', 'catchHit', 'chairCreak', 'dialNotch', 'faceRat', 'faceRoach', 'floorDrag', 'floorSlide', 'keySlip', 'laundry', 'lensHit', 'mirrorHit', 'palmDown', 'paper', 'pictureHolds', 'plushSteps', 'radiatorTurn', 'ratLeap', 'ratSting', 'runStair', 'saxSquawk', 'saxTune1', 'saxTune2', 'scareHit', 'staticBurst', 'tvOff', 'wrongTouch']);
});

test('M-098: the same tick twice (somebody joins or drops out between two ticks) says what is periodic once, and still tells the news', () => {
  const at = 6 * HZ, state = { act: 3 as const, sebi: sebi({ state: 'Stairs' }) };
  assert.deepEqual(names(cues(snap(at - 1, state), snap(at, state), 'alex')), ['footstep']);
  assert.deepEqual(names(cues(snap(at, state), snap(at, state), 'alex')), []);
  assert.deepEqual(names(cues(snap(at, state), snap(at, { ...state, water: ['bathSink'] }), 'alex')), ['waterRun']);
});

test('M-130: what they sing waits while their phone is gone, goes on where the scene does, and ends with it', () => {
  const aria = (from: number, before: object | undefined, to: number, now: object | undefined) => {
    const moment = (more?: object) => (more && { kind: 'chase', id: 'bath', who: 'alex', part: 'song', at: 100, closer: 0, marks: ARIA.marks.map((at) => ({ at: 100 + at })), ...more }) as never;
    return cues(snap(from, { moment: moment(before) }), snap(to, { moment: moment(now) })).filter((c) => c.name === 'aria').map((c) => c.from);
  };
  assert.deepEqual(aria(100 + ARIA.from - 1, {}, 100 + ARIA.from, {}), [0]);
  assert.deepEqual(aria(118, {}, 119, {}), []);
  assert.deepEqual(aria(120, {}, 121, { waits: true, at: 101 }), [Infinity]);
  assert.deepEqual(aria(140, { waits: true, at: 120 }, 141, { at: 120 }), [(21 - ARIA.from) / HZ]);
  assert.deepEqual(aria(220, {}, 221, undefined), [Infinity]);
  assert.deepEqual(aria(230, { part: 'dark', marks: [] }, 231, { part: 'goes', marks: [], at: 231 }), []);
});

test('M-141: the one in the red room\'s bed gets up without a sound, however far its film was', () => {
  const bed = (t: number, up?: true) => ({ act: 3 as const, red: { thermostat: 'ice' as const, opened: true, hits: 0, knocks: 0, searched: [], inside: 'alex' as const, bed: { who: 'klax' as const, t, ...(up ? { up } : {}) } } }) as unknown as Partial<Snapshot>;
  assert.deepEqual(names(cues(snap(100, bed(4.5)), snap(101, bed(4.7)))), ['omenBreath'], 'long before: it stirs');
  for (const t of [4.5, 10.1, 15]) assert.deepEqual(names(cues(snap(100, bed(t)), snap(101, bed(t + .2, true)))), [], String(t));
});
