// M-130: where Sebi's hands and the slipper in them get to in act 1's chases, against doors and walls (shared/level/clearance.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Act1, type Act1World } from '../server/act1.ts';
import { readLayout } from '../server/layout.ts';
import { ACT1, ACT1_CHASES } from '../shared/chases-act1.ts';
import { doors, landmarks } from '../shared/level/apartment.ts';
import { along, within } from '../shared/level/clearance.ts';
import { useLayout } from '../shared/level/layout.ts';
import { createBathing, FISTS, LEAF } from '../shared/players/bathing.ts';
import { readClips } from '../shared/players/slaps.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { clips, pathOf, skeleton } from './clip-path.ts';

const sebi = skeleton('shared/sebi/phone/sebi.glb'), moves = await clips('shared/sebi/moves.glb'), TIPS = [['LeftMiddleDistal', 0], ['RightMiddleDistal', 0]] as const;
const load = async (file: string) => readClips(await clips(file));
/** Metres the slipper stands out of his hand. */
const SLIPPER = .25;

test('the bathroom: his fists and fingertips stay on his side of the shut door', () => {
  const knock = moves.find((clip) => clip.name === 'Knock')!, far = Math.max(...pathOf(sebi, moves, 'Knock', 0, knock.duration, TIPS).map((p) => p.ahead));
  // Half a leaf, and a little air.
  assert.ok(LEAF + FISTS - far > LEAF + .01, `${far}`);
});

test('the slipper: thrown inside the kitchen and from its door, hand and slipper stay out of the walls', () => {
  useLayout(readLayout());
  try {
    const world: Act1World = { now: ACT1.bill, act: 1, temperature: ACT1.slipper, living: 2, open: [], water: [], closed: [], barred: [], used: [], players: [{ who: 'alex', at: landmarks.patrol.kitchen }] };
    const { marks } = new Act1().next(world)!.stage, hand = pathOf(sebi, moves, 'Toss', .3, 1.4, [['RightHand', 0]]);
    // As far again as the slipper is long, away from his shoulder.
    const path = hand.flatMap(({ left, ahead }) => { const far = Math.hypot(left, ahead) || 1; return [[left, ahead], [left * (1 + SLIPPER / far), ahead * (1 + SLIPPER / far)]] as [number, number][]; });
    for (const [from, to] of [['nearer', 'slips'], ['back', 'duck'], ['sill', 'flees']] as const) {
      const a = marks[from], b = marks[to], out = along({ ...a, yaw: Math.atan2(a.x - b.x, a.z - b.z) }, path).filter((p) => !within(p));
      assert.deepEqual(out, [], from);
    }
  } finally { useLayout(undefined); }
});

test('in the dark he never jumps, and stays an arm away from the shut door, all the way to the open one', async () => {
  useLayout(readLayout());
  try {
    const at = { x: 0, z: 0, yaw: 0, moving: false }, door = doors.find((d) => d.id === 'bath')!.box, middle = { x: door.x + door.w / 2, z: door.z + door.d / 2 };
    const his = await load('shared/sebi/moves.glb'), clip = new Map([...his, ...await load('shared/sebi/catch.glb')]), theirs = await load('shared/players/moves/alex.glb');
    for (const side of [1, -1]) {
      const bathing = createBathing((body, name) => (body === 'sebi' ? clip : theirs).get(name)), sebi = { ...at, x: middle.x, z: middle.z + side * .587, yaw: side > 0 ? 0 : Math.PI }, you = { ...at, x: middle.x, z: middle.z - side * 1.5 };
      let begun = 0, last: number | undefined;
      for (const part of ['dark', 'caught']) for (let t = 0; t < (part === 'dark' ? ACT1_CHASES.bath.parts.dark.ticks : 24); t += 1 / 3) {
        if (t === 0 && part === 'caught') begun = ACT1_CHASES.bath.parts.dark.ticks;
        const now = bathing({ phase: 'playing', tick: begun + t, sebi, moment: { kind: 'chase', id: 'bath', who: 'alex', part, at: begun, since: 0, closer: 0, stand: { room: 'bath', ...you, chose: 'dark' } } } as unknown as Snapshot, () => you, begun + t);
        const far = Math.abs(sebi.z + (now?.sebi.z ?? 0) - middle.z);
        if (last !== undefined) assert.ok(Math.abs(far - last) < .03, `${part} ${t.toFixed(1)}: ${last} ${far}`);
        if (part === 'dark') assert.ok(far > LEAF + FISTS - .01, `${part} ${t.toFixed(1)}: ${far}`);
        last = far;
      }
    }
  } finally { useLayout(undefined); }
});
