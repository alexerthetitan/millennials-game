// M-130: the bill's filmed bodies (shared/players/billing.ts) and the blanket (shared/act1/bill.ts): from the real files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { crooked, FLIGHT, LETS_GO, PATS, SEAT, seatAt, UPRIGHT } from '../shared/act1/bill.ts';
import { radiatorAt } from '../shared/act1/blanket.ts';
import { ACT1_CHASES } from '../shared/chases-act1.ts';
import { CHARACTERS } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { BILL_HIS, BILL_THEIRS, createBilling } from '../shared/players/billing.ts';
import { MORE, readClips, type SlapClips } from '../shared/players/slaps.ts';
import type { SlapPose } from '../shared/players/slapping.ts';

const load = async (file: string) => { const b = readFileSync(new URL('../' + file, import.meta.url)); return readClips((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')).animations); };
const clips = new Map<string, SlapClips>([['sebi', new Map([...await load('shared/sebi/moves.glb'), ...await load('shared/sebi/catch.glb')])]]);
for (const who of CHARACTERS) clips.set(who, await load(`shared/players/moves/${who}.glb`));
const lasts = (part: string, way: string) => { const it = parts[part] as { ticks: number; after?: Record<string, number> }; return it.after?.[way] ?? it.ticks; };
const parts = ACT1_CHASES.bill.parts, you = { x: 2.5, z: 6.8, yaw: 0, moving: false }, he = { x: 3.6, z: 6.4, yaw: 1, moving: false };

test('every clip is there, for him and for all four', () => {
  for (const name of BILL_HIS) assert.ok(clips.get('sebi')!.has(name), name);
  for (const who of CHARACTERS) for (const name of BILL_THEIRS) assert.ok(clips.get(who)!.has(name), `${who} ${name}`);
  // And the page lets them through.
  for (const name of [...BILL_HIS, ...BILL_THEIRS]) assert.match(name, MORE);
});

/** Where the film has a body's hips, all of it on top of each other (metres of its own; without a film: standing). */
function hips(pose: SlapPose): number[] {
  let out = [0, .92, .1];
  for (let it: SlapPose | undefined = pose; it; it = it.over) if (it.whole) { const film = it.clip.find(({ bone, what }) => bone === 'Hips' && what === 'position')?.at(it.t), by = it.weight; if (film) out = out.map((v, k) => v + (film[k] - v) * by); }
  return out;
}

test('nobody jumps from one picture to the next, whatever goes wrong and whenever', () => {
  const hot = radiatorAt('andrei', you), seat = seatAt(hot, SEAT.feet);
  // Ticks into the choice at which something goes wrong; lost two seconds after the first, or at the third.
  const sits = [[], [40], [14, 34], [20, 44], [20, 41, 45], [20, 41, 49], [20, 41, 53], [30, 38, 46], [30, 54, 58]];
  for (const who of CHARACTERS) for (const way of ['cover', 'sit']) for (const wrong of way === 'sit' ? sits : [[], [50], [50, 80]]) for (const end of way === 'cover' ? ['sniffs', 'caught'] : wrong.length > 2 ? ['caught'] : ['sniffs']) {
    const billing = createBilling((body, name) => clips.get(body)?.get(name)), label = `${who} ${way} ${wrong} ${end}`;
    let begun = 0, last: { sebi: SlapPose; caught?: SlapPose } | undefined, stood = you;
    for (const part of ['comes', 'pick', way, end]) {
      const ticks = end === 'caught' && part === way && wrong.length > 2 ? wrong[2] : lasts(part, way), chose = part === way || part === end;
      for (let t = 0; t < ticks; t += 2 / 3) {
        const closer = !chose ? 0 : part === end ? wrong.length : wrong.filter((at) => at <= t).length, on = way === 'sit' && chose ? part === end ? 1 : Math.min(1, t / 12) : 0;
        const at = { ...you, x: you.x + (seat.x - you.x) * on, z: you.z + (seat.z - you.z) * on };
        const now = billing({ phase: 'playing', tick: begun + t, sebi: he, moment: { kind: 'chase', id: 'bill', who, part, at: begun, since: 0, closer, stand: { room: 'andrei', ...you, ...(chose ? { chose: way } : {}) }, ...(part === 'cover' ? { marks: [{ at: begun + 48 }, { at: begun + 78 }] } : {}) } } as unknown as Snapshot, () => at, begun + t);
        assert.ok(now, `${label}: nothing played`);
        if (last) for (const body of ['sebi', 'caught'] as const) {
          const a: SlapPose = last[body]!, b: SlapPose = now[body]!, by = body === 'caught' ? [at.x - stood.x, at.z - stood.z] : [0, 0];
          assert.ok(Math.hypot(b.x - a.x + by[0], b.z - a.z + by[1]) < .12 && Math.abs(a.turn - b.turn) < .6, `${label} ${part} ${t.toFixed(1)} ${body}: ${Math.hypot(b.x - a.x + by[0], b.z - a.z + by[1])} ${a.turn - b.turn}`);
          const [ha, hb] = [hips(a), hips(b)], off = Math.hypot(...ha.map((v, k) => v - hb[k]));
          assert.ok(off < .055, `${label} ${part} ${t.toFixed(1)} ${body}: hips ${off}`);
        }
        last = now as typeof last; stood = at;
      }
      begun += ticks;
    }
  }
});

test('the blanket: up before the first mark, never quite straight from the throw, worse after a miss, right once patted; no jump', () => {
  const { marks, ticks } = parts.cover as unknown as { marks: number[][]; ticks: number };
  for (const [first, second] of marks) {
    assert.ok(first >= UPRIGHT && first + LETS_GO + FLIGHT < second - 8 && second + PATS + 8 <= ticks);
    const late = (t: number) => crooked({ part: 'cover', at: 0, marks: [{ at: first, hit: true, said: first }, { at: second, ...(t >= second + 14 ? { hit: true, said: second + 14 } : {}) }] }, t);
    for (let t = second; t < ticks; t++) assert.ok(Math.abs(late(t) - late(t - 1)) < .2, `late ${t}`);
    for (const hits of [[true, true], [true, false], [false, true], [false, false]]) {
      const at = (t: number) => crooked({ part: 'cover', at: 0, marks: [first, second].map((m, i) => ({ at: m, ...(t >= m + 14 || hits[i] && t >= m ? { hit: hits[i], said: hits[i] ? m : m + 14 } : {}) })) }, t);
      for (let t = first + LETS_GO; t < ticks; t++) assert.ok(Math.abs(at(t) - at(t - 1)) < .2, `${hits} ${t}`);
      assert.ok(hits[1] ? at(ticks) < .01 : at(ticks) > .6);
      assert.ok(at(first + 30) > .3);
    }
  }
});
