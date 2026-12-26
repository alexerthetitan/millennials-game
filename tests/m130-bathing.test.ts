// M-130: the bathroom's filmed bodies (shared/players/bathing.ts) and his fists on the door (shared/act1/bath.ts): from the real files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ARIA, fists, LIGHT, OPENS, sung, vowel } from '../shared/act1/bath.ts';
import { ACT1_CHASES } from '../shared/chases-act1.ts';
import { CHARACTERS, HZ } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { createBathing, HIS_CLIPS, THEIR_CLIPS } from '../shared/players/bathing.ts';
import { readClips, type SlapClips } from '../shared/players/slaps.ts';
import type { SlapPose } from '../shared/players/slapping.ts';

const load = async (file: string) => { const b = readFileSync(new URL('../' + file, import.meta.url)); return readClips((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '')).animations); };
const clips = new Map<string, SlapClips>([['sebi', await load('shared/sebi/moves.glb')]]);
for (const who of CHARACTERS) clips.set(who, await load(`shared/players/moves/${who}.glb`));
const parts = ACT1_CHASES.bath.parts, you = { x: 5.2, z: 2.2, yaw: 0, moving: false }, he = { x: 5.9, z: 4.2, yaw: 0, moving: false };
const at = (part: string, begun: number, tick: number, more = {}) => ({ phase: 'playing', tick, sebi: he, moment: { kind: 'chase', id: 'bath', who: 'alex', part, at: begun, closer: 0, stand: { room: 'bath', ...you }, ...more } }) as unknown as Snapshot;

test('every clip is there, for him and for all four', () => {
  for (const name of HIS_CLIPS) assert.ok(clips.get('sebi')!.has(name), name);
  for (const who of CHARACTERS) for (const name of THEIR_CLIPS) assert.ok(clips.get(who)!.has(name), `${who} ${name}`);
});

test('nobody jumps from one picture to the next, through both ways and into the open door', () => {
  const marks = ARIA.marks.map((m) => ({ at: 124 + m, hit: m !== 43 }));
  for (const who of CHARACTERS) for (const way of [['handle', 'pick', 'song', 'goes'], ['handle', 'pick', 'dark', 'caught'], ['handle', 'pick', 'dark', 'goes']]) {
    const bathing = createBathing((body, name) => clips.get(body)?.get(name));
    let begun = 0, last: { sebi: SlapPose; caught?: SlapPose } | undefined;
    for (const part of way) {
      for (let t = 0; t < parts[part].ticks; t += 2 / 3) {
        const state = at(part, begun, begun + t, { ...(part === 'song' ? { marks } : {}), stand: { room: 'bath', ...you, chose: way[2] } });
        (state.moment as { who: string }).who = who;
        const now = bathing(state, () => you);
        if (now && last) for (const body of ['sebi', 'caught'] as const) {
          const a: SlapPose = last[body]!, b: SlapPose = now[body]!;
          assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < .09 && Math.abs(a.turn - b.turn) < .3, `${who} ${part} ${t.toFixed(1)} ${body}: ${Math.hypot(a.x - b.x, a.z - b.z)} ${a.turn - b.turn}`);
        }
        last = now;
      }
      begun += parts[part].ticks;
    }
  }
});

test('he knocks while they choose, bangs again after a miss, and is done once the door is open', () => {
  assert.ok(fists({ part: 'handle', at: 0 }, parts.handle.ticks).length >= 1);
  assert.ok(fists({ part: 'pick', at: 0 }, parts.pick.ticks).length >= 4);
  const song = { part: 'song', at: 0, marks: [{ at: 20, hit: true }, { at: 44, hit: false }] } as never;
  assert.ok(fists(song, 86).length >= 2 && fists(song, 86).every((n) => n > 44 && n < 44 + 1.5 * HZ));
  // Only those that have landed: a page asks every tick what is new since the last one.
  const heard = Array.from({ length: 87 }, (_, n) => fists({ part: 'song', at: 0, marks: [{ at: 20, hit: false, said: 33 }] } as never, n).filter((f) => f > n - 1)).flat();
  assert.deepEqual(heard, fists({ part: 'song', at: 0, marks: [{ at: 20, hit: false, said: 33 }] } as never, 86));
  assert.equal(heard.length, 3);
  assert.ok(fists({ part: 'caught', at: 0 }, 50).every((n) => n < OPENS));
  assert.deepEqual(fists({ part: 'goes', at: 0 }, 38), []);
  const dark = fists({ part: 'dark', at: 0 }, parts.dark.ticks);
  assert.ok(dark.length >= 2 && dark.every((n) => n < LIGHT), 'the light goes out and he listens');
});

test('the aria: heard from its start, silent after a wrong note until the next right one, and its last line in any case; the mouth goes with it', () => {
  const [a, b, c] = ARIA.marks, song = (...hits: (boolean | undefined)[]) => ({ part: 'song', at: 0, marks: ARIA.marks.map((at, i) => ({ at, hit: hits[i], said: at })) }) as never;
  assert.equal(sung(song(), ARIA.from - 1), undefined);
  assert.equal(sung(song(), ARIA.from), 0);
  assert.equal(sung(song(false), a + 1), undefined);
  assert.equal(sung(song(false, true), b), (b - ARIA.from) / HZ);
  assert.equal(sung(song(true, false, false), ARIA.ticks), undefined);
  assert.ok(Math.abs(sung({ part: 'goes', at: 0 } as never, 0)! - sung(song(true, true, true), ARIA.ticks)!) < 1e-9, 'one breath into the last line');
  assert.ok(c < ARIA.ticks);
  assert.equal(vowel(undefined), 'A');
  assert.equal(vowel(1.3), 'D');
  assert.equal(vowel(99), 'A');
});
