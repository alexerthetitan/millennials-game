// M-193: the KICK sends him down the flight he came up: filmed up to the sole in his belly (`kicked` in plans.ts), from there the ragdoll of tools/snatch
// (Jolt; its muscles follow the filmed slip and let go as he lands), ten steps, the wall behind the half-landing, and he lies there.
// JOLT=<the folder of jolt-physics>. The same every time: single-threaded, fixed steps.
import { S, V, clamp, sm, read, put, RUN, RISE, STEPS, type P } from './scene.ts';
import { KICK } from './plans.ts';
import { createPhysics } from '../../snatch/physics/engine.ts';
import { createFall, type Clip } from '../../snatch/physics/tumble.ts';

const FPS = 60, HIT = KICK + 1 / 60, LONG = 4.2, e = process.env;
/** Metres a second at his head, and how hard the muscles hold until he lands; `turn`: rolled over by it. */
export const PUSH = { back: 4.74, lift: .78, aside: .43, hard: .57, limp: .02, turn: -2.26 };
/** The well about the upper shot, metres (stage.ts): the outer wall, the railing between the flights, the far wall, the other flight's wall. */
const WELL = { outer: .71, rail: -.78, bend: -RUN * STEPS, far: -RUN * STEPS - 1.2, north: -2.27, low: -RISE * STEPS };
export async function falling(up: (g: number) => void, { back, lift, aside, hard, limp, turn } = PUSH) {
  const jolt = (await import(`${e.JOLT ?? `${e.GLTF}/../../logs/m143/npm/node_modules/jolt-physics`}/dist/jolt-physics.wasm-compat.js`)).default;
  const p = await createPhysics(jolt, '');
  const box = (x: number, X: number, y: number, Y: number, z: number, Z: number) => p.fixed({ x, y, z, w: X - x, h: Y - y, d: Z - z });
  for (let i = 1; i <= STEPS; i++) box(WELL.rail, WELL.outer, WELL.low - .5, -RISE * i, -RUN * i, -RUN * (i - 1));
  box(WELL.rail, WELL.outer, WELL.low - .5, 0, 0, 3); box(WELL.north, WELL.outer, WELL.low - .5, WELL.low, WELL.far, WELL.bend);
  box(WELL.outer, WELL.outer + .3, -3, 3, WELL.far, 3); box(WELL.north, WELL.outer, -3, 3, WELL.far - .3, WELL.far); box(WELL.north - .3, WELL.north, -3, 3, WELL.far, WELL.bend);
  // The railing, as a wall: nothing of him hangs through its bars.
  box(WELL.rail - .06, WELL.rail, -3, .95, WELL.bend, 0);
  p.system.OptimizeBroadPhase();
  const clip = (name: string): Clip => { const c = S.clips.get(name)!; return { length: c.len, tracks: c.tr.map((t: any) => ({ bone: t.b, place: t.w === 'position', read: (at: number) => t.f.evaluate(at) })) }; };
  const fall = createFall(p, S.model, { slip: clip('SlipFallBack'), back: clip('GetUpBack'), belly: clip('GetUpBelly') }, { room: () => 9, outside: () => ({ x: 0, z: 0 }) });
  up(HIT - 1 / FPS); const was = fall.where();
  up(HIT); S.root.updateMatrixWorld(true);
  const feet = Math.min(...['LeftFoot', 'RightFoot'].map((b) => S.bones[b].getWorldPosition(V()).y)), mid = S.bones.Hips.getWorldPosition(V());
  // The belly goes first; the shoes stay behind and he goes over backwards.
  fall.launch(was, 1 / FPS, (bone, at) => { const h = clamp((at.y - feet) / 1.45); return V(aside * h + turn * (at.z - mid.z), lift * (.3 + .7 * h), -back * (.25 + .95 * h) * (bone === 'Hips' || bone === 'Spine' ? 1.08 : 1) - turn * (at.x - mid.x)); });
  const frames: P[] = [read(S)];
  for (let i = 1; i <= LONG * FPS; i++) {
    const u = i / FPS; fall.drive(.25 + u * .8, limp + (hard - limp) * (1 - sm((u - .45) / .7)));
    p.update(1 / FPS); fall.read(false); frames.push(read(S));
  }
  fall.clear();
  return (g: number) => { if (g < HIT) return up(g); const f = clamp((g - HIT) * FPS, 0, frames.length - 1), i = Math.floor(f), a = frames[i], b = frames[Math.min(i + 1, frames.length - 1)], k = f - i;
    put(S, { q: Object.fromEntries(Object.keys(a.q).map((n) => [n, a.q[n].clone().slerp(b.q[n], k)])), h: a.h.clone().lerp(b.h, k) }); };
}
