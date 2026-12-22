// M-058, the picture of a slap: where both are drawn, when, and for how long. Nobody really moves.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createNudge, NUDGE } from '../client/hits.ts';
import { CHARACTERS, SLAP, type Character } from '../shared/constants.ts';
import { furniture } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import { slapSide } from '../shared/level/slap.ts';
import { SLAP_CLIP } from '../shared/players/slap/table.ts';
import { createSlapping, lean, lineUp } from '../shared/players/slapping.ts';
import type { SlapClip } from '../shared/players/slaps.ts';
import type { Intent, SlapView, Snapshot } from '../shared/protocol.ts';

const FREE = (() => {
  for (let x = 7.2; x < 11; x += .1) for (let z = 1; z < 5; z += .1) {
    if ([0, 1, 2, 3, 4, 5, 6, 7].every((i) => !blocked({ x: x + Math.cos(i * Math.PI / 4) * 1.1, z: z + Math.sin(i * Math.PI / 4) * 1.1 }, []))) return { x, z };
  }
  throw new Error('no free floor');
})();
/** `by` at `far` metres, `angle` off the middle of the side they are on; they look at `to`. */
function pair(side: 'face' | 'back', far: number, angle = 0): [Intent, Intent] {
  const to = { ...FREE, yaw: .4 }, dir = to.yaw + angle + (side === 'back' ? Math.PI : 0);
  return [{ x: to.x - Math.sin(dir) * far, z: to.z - Math.cos(dir) * far, yaw: dir + Math.PI }, to];
}

test('M-058: all 24 pairs are drawn at their distance, facing, from wherever they pressed', () => {
  for (const side of ['face', 'back'] as const) for (const by of CHARACTERS) for (const to of CHARACTERS) if (by !== to) for (const far of [.4, .6, .8, 1]) for (const angle of [0, .5, -.7]) {
    const [a, b] = pair(side, far, angle), line = lineUp({ by, to, side }, a, b, []), text = `${side} ${by} ${to} ${far} ${angle}`;
    assert.equal(slapSide(a, b), side, text);
    const d = Math.hypot(a.x + line.x - b.x, a.z + line.z - b.z);
    assert.ok(Math.abs(d - SLAP_CLIP.distance[side][by][to]!) < .02, `${text}: ${d}`);
    assert.ok(Math.hypot(line.x, line.z) <= SLAP.slide + 1e-9 && Math.abs(line.turned) <= SLAP.turn + 1e-9);
  }
  // From the side it does not line up, and stays within its limits.
  const [a, b] = pair('face', 1, 1.5), line = lineUp({ by: 'marica', to: 'klax', side: 'face' }, a, b, []);
  assert.ok(Math.hypot(line.x, line.z) <= SLAP.slide + 1e-9);
  assert.equal(line.turned, SLAP.turn);
});

test('M-058: either of them may turn right round in the middle of it: nothing jumps, nobody is drawn through the other', () => {
  for (const side of ['face', 'back'] as const) for (const who of [0, 1]) {
    let last: ReturnType<typeof lineUp> | undefined;
    for (let yaw = 0; yaw < 2 * Math.PI + .1; yaw += .02) {
      const both = pair(side, .9);
      both[who] = { ...both[who], yaw: both[who].yaw + yaw };
      const line = lineUp({ by: 'alex', to: 'rada', side }, both[0], both[1], []);
      assert.ok(Math.hypot(both[0].x + line.x - both[1].x, both[0].z + line.z - both[1].z) > .35, `${side} ${who} ${yaw}`);
      if (last) assert.ok(Math.hypot(line.x - last.x, line.z - last.z) < .05 && Math.abs(line.turn - last.turn) < .12 && Math.abs(line.turned - last.turned) < .12, `${side} ${who} ${yaw.toFixed(2)}`);
      last = line;
    }
  }
});

test('M-058: never slid into a wall or furniture', () => {
  let tried = 0, held = 0;
  for (const piece of furniture.filter((f) => f.solid && !f.hidden)) for (const [x, z] of [[piece.box.x - .2, piece.box.z + piece.box.d / 2], [piece.box.x + piece.box.w / 2, piece.box.z + piece.box.d + .2]]) {
    if (blocked({ x, z }, [])) continue;
    for (let i = 0; i < 8; i++) {
      const by = { x, z, yaw: 0 }, to = { x: x + Math.sin(i * Math.PI / 4) * .3, z: z + Math.cos(i * Math.PI / 4) * .3, yaw: i * Math.PI / 4 };
      const line = lineUp({ by: 'marica', to: 'alex', side: 'back' }, by, to, []);
      tried++;
      held += Number(Math.hypot(line.x, line.z) < .2);
      assert.ok(!blocked({ x: x + line.x, z: z + line.z }, []), `${piece.id} ${i}`);
    }
  }
  assert.ok(tried > 50 && held > 5, `${tried}, ${held} held back`);
});

const clip: SlapClip = [], find = (_who: Character, _name: string) => clip;
const state = (tick: number, slaps?: SlapView[]) => ({ tick, closed: [], slaps }) as unknown as Snapshot;

test('M-058: in within 0.12 s, there at the hit, home at the end; broken off it is gone in 0.1 s', () => {
  const [a, b] = pair('face', .95), at = (who: Character) => who === 'alex' ? a : b, slap: SlapView = { by: 'alex', to: 'rada', side: 'face', tick: 100 };
  const run = createSlapping(find), pose = (tick: number, ms: number, s: SlapView[] | undefined = [slap]) => run.update(state(tick, s), ms, at);
  const press = 5000;
  assert.equal(pose(100, press).get('alex')!.weight, 0);
  assert.equal(pose(103, press + 150).get('alex')!.weight, 1);
  const hit = pose(116, press + 833);
  assert.ok(Math.abs(hit.get('alex')!.t - SLAP_CLIP.hit) < .001);
  assert.equal(lean(SLAP_CLIP.hit), 1);
  assert.ok(Math.hypot(hit.get('alex')!.x, hit.get('alex')!.z) > .3);
  const end = pose(147, press + 2360);
  assert.ok(end.get('alex')!.weight < .05 && Math.hypot(end.get('alex')!.x, end.get('alex')!.z) < .01);
  assert.equal(pose(148, press + 2400, undefined).size, 0);
  // Broken off (held, hidden...): the snapshot has it no more.
  pose(200, 10_000, [{ ...slap, tick: 200 }]);
  pose(210, 10_500, [{ ...slap, tick: 200 }]);
  assert.equal(pose(211, 10_550, undefined).get('alex')!.weight, 1);
  assert.ok(Math.abs(pose(212, 10_600, undefined).get('alex')!.weight - .5) < .01);
  assert.equal(pose(213, 10_651, undefined).size, 0);
});

test('M-058: a miss: the arm swings on, the head stays', () => {
  const [a, b] = pair('face', .95), run = createSlapping(find), slap: SlapView = { by: 'alex', to: 'rada', side: 'face', tick: 0, hit: false };
  run.update(state(0, [{ ...slap, hit: undefined }]), 0, (who) => who === 'alex' ? a : b);
  run.update(state(17, [slap]), 850, (who) => who === 'alex' ? a : b);
  const after = run.update(state(19, [slap]), 960, (who) => who === 'alex' ? a : b);
  assert.equal(after.get('alex')!.weight, 1);
  assert.equal(after.get('rada')!.weight, 0);
});

test('M-058: the nudge stays under 3 degrees and is over after 0.25 s', () => {
  for (const mine of [true, false]) for (const side of ['face', 'back'] as const) {
    const nudge = createNudge();
    assert.deepEqual(nudge.at(0), { pitch: 0, yaw: 0, roll: 0 });
    nudge.hit(mine, side, 1000);
    let most = 0;
    for (let t = 1000; t < 1000 + NUDGE.ms; t += 5) { const { pitch, yaw, roll } = nudge.at(t); most = Math.max(most, Math.hypot(pitch, yaw, roll) * 180 / Math.PI); }
    assert.ok(most > .9 && most <= 3, `${most}`);
    assert.deepEqual(nudge.at(1000 + NUDGE.ms), { pitch: 0, yaw: 0, roll: 0 });
  }
});
