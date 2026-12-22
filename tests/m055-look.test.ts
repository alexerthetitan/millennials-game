// M-055 step 3, what the pages make of it: the torch, the sounds and where they come from, the TV's tile.
import assert from 'node:assert/strict';
import test from 'node:test';
import { insetFor } from '../host/inset.ts';
import { HZ, LOCKUP } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { doors } from '../shared/level/apartment.ts';
import { feeds } from '../shared/level/cameras.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { createTorchlight, inView, TORCHLIGHT } from '../shared/torchlight.ts';

const hall = { x: 6, z: 9 }, north = 0;
const player = (more: Partial<Player> = {}): Player => ({ character: 'alex', connected: true, x: 5.98, z: 10.9, yaw: 0, ...more }) as Player;
const snap = (tick: number, more: object = {}, me: Partial<Player> = {}) => ({ tick, phase: 'playing', act: 3, closed: [LOCKUP.room], windows: [], water: [], clothes: [], dark: [],
  players: [player(me)], sebi: { x: 6, z: 9.8, yaw: Math.PI, state: 'Watch', moving: false, lectures: 0 }, ...more }) as unknown as Snapshot;
const names = (list: ReturnType<typeof cues>) => list.map((c) => c.name);

test('the torch flares only for who is charged and has him in view, dies with a flicker, fades with the calm switch, and comes back', () => {
  const him = { x: 6, z: 6.5 }, state = (more = {}) => ({ closed: [], calm: false, sebi: { ...him, state: 'Watch' }, ...more }) as unknown as Snapshot;
  const run = (torch: ReturnType<typeof createTorchlight>, s: Snapshot, me: Partial<Player>, from: number, ms: number, yaw = north) => {
    let out = { beam: 0, glow: 0 };
    const beams: number[] = [];
    for (let t = from; t <= from + ms; t += 20) { out = torch(s, me as Player, { ...hall, yaw }, t); beams.push(out.beam); }
    return { ...out, beams };
  };
  const torch = createTorchlight();
  assert.equal(run(torch, state(), {}, 0, 1000).beam, 1);
  assert.ok(run(torch, state(), { flare: true }, 1020, 1000).beam > TORCHLIGHT.flare - .05);
  assert.ok(run(torch, state(), { flare: true }, 2040, 1000, Math.PI).beam < 1.05, 'behind their back');
  // Dead: dark, but never black.
  const dying = run(torch, state(), { blind: true }, 3060, 1000);
  assert.deepEqual([dying.beam, dying.glow], [0, 1]);
  assert.ok(dying.beams.some((b, i) => i && b > dying.beams[i - 1] + .1), 'it flickers');
  const back = run(torch, state(), {}, 4080, 1000);
  assert.ok(back.beam > .99 && back.glow === 0);
  // Calm: down and up in 0.4 s, never up on the way down.
  const calm = createTorchlight();
  run(calm, state({ calm: true }), {}, 0, 500);
  const faded = run(calm, state({ calm: true }), { blind: true }, 520, 600);
  assert.ok(faded.beams.every((b, i) => !i || b <= faded.beams[i - 1] + 1e-9));
  assert.ok(faded.beams[8] > .4 && faded.beams[21] === 0);
  // Somebody who joins in the dark is in the dark at once.
  const late = createTorchlight();
  assert.deepEqual(late(state(), { blind: true } as Player, { ...hall, yaw: 0 }, 5000), { beam: 0, glow: 1 });
  assert.equal(inView({ x: 6, z: 9.4, yaw: Math.PI }, { x: 5.98, z: 10.9 }, [LOCKUP.room]), false, 'not through the shut door');
  assert.equal(inView({ x: 6, z: 9.4, yaw: Math.PI }, { x: 5.98, z: 10.9 }, []), true);
});

test('inside, all that comes from the hall has a place and is dull; the shoulder on the door is their own', () => {
  const lockup = { shut: true, since: 5, force: 0 };
  const before = snap(99, { lockup }, { locked: 'in' });
  const step = snap(100, { lockup, sebi: { ...before.sebi, x: 6.2, state: 'Watch' } }, { locked: 'in' });
  const heard = cues(before, step, 'alex').find((c) => c.name === 'footstep')!;
  assert.deepEqual([heard.spot!.x, heard.spot!.dull], [6.2, true]);
  const banged = cues(before, snap(100, { lockup: { ...lockup, bang: 100 } }, { locked: 'in' }), 'alex').find((c) => c.name === 'doorShove')!;
  assert.deepEqual([banged.volume, banged.spot], [1, undefined]);
  // In the hall: from the door, and clear.
  const outside = cues(snap(99, { lockup }, { ...hall }), snap(100, { lockup: { ...lockup, bang: 100 } }, { ...hall }), 'alex').find((c) => c.name === 'doorShove')!;
  assert.ok(outside.spot && !outside.spot.dull);
  // On the TV everything is as before: no side.
  assert.equal(cues(before, snap(100, { lockup: { ...lockup, bang: 100 } })).find((c) => c.name === 'doorShove')!.spot, undefined);
});

test('he breathes at the door only while he stands there', () => {
  const lockup = { shut: true, since: 5, force: 0 }, breaths = (sebi: object) => {
    let n = 0;
    for (let t = 100; t < 100 + 10 * HZ; t++) n += names(cues(snap(t - 1, { lockup, sebi }, { locked: 'in' }), snap(t, { lockup, sebi }, { locked: 'in' }), 'alex')).filter((x) => x === 'doorBreath').length;
    return n;
  };
  assert.ok(breaths({ x: 6, z: 9.8, yaw: 0, state: 'Watch' }) >= 4);
  assert.equal(breaths({ x: 9, z: 6, yaw: 0, state: 'Watch' }), 0);
});

test('the screech once when he runs, softer with the scares off; the torch dies once, for its owner', () => {
  const lockup = { since: 5, force: 0 }, flee = { x: 6, z: 7, yaw: 0, state: 'Flee' }, out = { locked: 'out' as const, ...hall };
  const loud = cues(snap(99, { lockup }, out), snap(100, { lockup, sebi: flee }, out), 'alex').find((c) => c.name === 'sebiScreech')!;
  const soft = cues(snap(99, { lockup }, out), snap(100, { lockup, sebi: flee, noScares: true }, out), 'alex').find((c) => c.name === 'sebiScreech')!;
  assert.ok(soft.volume < loud.volume / 2 && soft.spot!.dull && !loud.spot!.dull);
  assert.ok(!names(cues(snap(100, { lockup, sebi: flee }, out), snap(101, { lockup, sebi: flee }, out), 'alex')).includes('sebiScreech'));
  const died = [snap(100, { lockup, sebi: flee }, out), snap(101, { lockup, sebi: flee }, { ...out, blind: true })] as const;
  assert.ok(names(cues(...died, 'alex')).includes('torchDies'));
  assert.ok(!names(cues(...died)).includes('torchDies'));
});

test('the TV: Baia 2 when they go in and when they push, the hall with him in between, nothing once the door is open', () => {
  const at = (tick: number, lockup?: object) => { const inset = insetFor(snap(tick, { lockup })); return inset && [feeds[inset.index].id, inset.mode]; };
  assert.deepEqual(at(110, { shut: true, since: 100, force: 0 }), ['bath2', 'locked']);
  assert.deepEqual(at(300, { shut: true, since: 100, force: 0 }), ['hall', 'locked']);
  assert.deepEqual(at(300, { shut: true, since: 100, force: .2, bang: 290 }), ['bath2', 'locked']);
  assert.equal(at(300, { since: 100, force: 0 }), undefined);
  assert.ok(doors.some((door) => door.id === LOCKUP.room));
});
