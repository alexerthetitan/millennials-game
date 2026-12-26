// M-130: the bill's filmed bodies (shared/players/billing.ts) and the blanket (shared/act1/bill.ts): from the real files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { crooked, FLIGHT, LETS_GO, PATS, UPRIGHT } from '../shared/act1/bill.ts';
import { ACT1_CHASES } from '../shared/chases-act1.ts';
import { CHARACTERS } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { BILL_HIS, BILL_THEIRS, createBilling } from '../shared/players/billing.ts';
import { MORE, readClips, type SlapClips } from '../shared/players/slaps.ts';
import type { SlapPose } from '../shared/players/slapping.ts';

const load = async (file: string) => { const b = readFileSync(new URL('../' + file, import.meta.url)); return readClips((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')).animations); };
const clips = new Map<string, SlapClips>([['sebi', await load('shared/sebi/moves.glb')]]);
for (const who of CHARACTERS) clips.set(who, await load(`shared/players/moves/${who}.glb`));
const parts = ACT1_CHASES.bill.parts, you = { x: 2.5, z: 6.8, yaw: 0, moving: false }, he = { x: 3.6, z: 6.4, yaw: 1, moving: false };

test('every clip is there, for him and for all four', () => {
  for (const name of BILL_HIS) assert.ok(clips.get('sebi')!.has(name), name);
  for (const who of CHARACTERS) for (const name of BILL_THEIRS) assert.ok(clips.get(who)!.has(name), `${who} ${name}`);
  // And the page lets them through.
  for (const name of [...BILL_HIS, ...BILL_THEIRS]) assert.match(name, MORE);
});

test('nobody jumps from one picture to the next, whatever goes wrong', () => {
  for (const who of CHARACTERS) for (const way of [['comes', 'pick', 'cover', 'sniffs'], ['comes', 'pick', 'cover', 'caught'], ['comes', 'pick', 'sit', 'sniffs'], ['comes', 'pick', 'sit', 'caught']]) {
    const billing = createBilling((body, name) => clips.get(body)?.get(name));
    let begun = 0, last: { sebi: SlapPose; caught?: SlapPose } | undefined;
    for (const part of way) {
      for (let t = 0; t < parts[part].ticks; t += 2 / 3) {
        const closer = part === 'comes' || part === 'pick' || t < 50 ? 0 : 1;
        const now = billing({ phase: 'playing', tick: begun + t, sebi: he, moment: { kind: 'chase', id: 'bill', who, part, at: begun, since: 0, closer, stand: { room: 'andrei', ...you, chose: way[2] }, ...(part === 'cover' ? { marks: [{ at: begun + 48 }, { at: begun + 78 }] } : {}) } } as unknown as Snapshot, () => you);
        if (now && last) for (const body of ['sebi', 'caught'] as const) {
          const a: SlapPose = last[body]!, b: SlapPose = now[body]!;
          assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < .09 && Math.abs(a.turn - b.turn) < .6, `${who} ${part} ${t.toFixed(1)} ${body}: ${Math.hypot(a.x - b.x, a.z - b.z)} ${a.turn - b.turn}`);
        }
        last = now;
      }
      begun += parts[part].ticks;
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
