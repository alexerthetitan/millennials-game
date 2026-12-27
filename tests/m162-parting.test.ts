// M-162: Sebi's line over his shoulder in act 1, once a game.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Sebi, type World } from '../server/sebi.ts';
import { HZ, PARTING } from '../shared/constants.ts';
import { roomAt } from '../shared/level/apartment.ts';
import type { Player } from '../shared/protocol.ts';
import { LINE_SECONDS } from '../shared/voice-lines.ts';

/** Five minutes at `temperature`, a player always a step beside him or far off. Every time he says it: when, where, and how he stood to them at
 *  the end of it. */
function evening({ temperature = 5, act = 1, near = true, chat = false, told = false, tense = false } = {}) {
  const sebi = new Sebi(0, { ejects: false }), said: { at: number; room: string; stood: boolean; off: number }[] = [], player = { character: 'rada', connected: true, x: 0, z: 0, yaw: 0 } as unknown as Player;
  sebi.hinted = told;
  const round = { phase: 'playing', act, temperature, elapsed: 0 };
  const world = { round, closed: [], dark: [], windows: [], burned: [], noises: [], lures: [], players: [player], fix() {}, found: () => [], hiding: () => undefined, red: { thermostat: 'wall', rip() {}, place() {} },
    tense, ...(chat ? { chat: ['alex'] } : {}) } as unknown as World;
  let n = -1, from = { x: 0, z: 0 }, moved = 0;
  for (let i = 1; i < 300 * HZ; i++) {
    round.elapsed = i;
    const { x, z } = sebi.snapshot();
    Object.assign(player, near ? { x: x + .6, z } : { x: -50, z: -50 });
    sebi.tick(world);
    const now = sebi.snapshot();
    if (now.say && now.say.n !== n) { n = now.say.n; if (now.say.id === PARTING.line) { from = { x: now.x, z: now.z }; said.push({ at: i, room: roomAt(now), stood: true, off: Infinity }); } }
    const it = said.at(-1);
    if (it) moved = Math.max(moved, Math.hypot(now.x - from.x, now.z - from.z));
    if (it && i < it.at + LINE_SECONDS[PARTING.line] * HZ) {
      const off = Math.atan2(-(player.x - now.x), -(player.z - now.z)) - now.yaw;
      it.stood &&= now.x === from.x && now.z === from.z && !now.moving;
      it.off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    }
  }
  return { said, moved };
}

test('M-162: once, after the first minute, to somebody near: he stops, turns to them, and goes on', () => {
  const { said, moved } = evening();
  assert.equal(said.length, 1);
  assert.ok(said[0].at >= PARTING.fromTicks && said[0].at < PARTING.fromTicks + 60 * HZ && said[0].room !== 'sebi', JSON.stringify(said));
  assert.ok(said[0].stood && said[0].off < .1, JSON.stringify(said));
  assert.ok(moved > .5);
});

test('M-162: never from 10 °C on, alone, over a player, by a scare, or a second time after a checkpoint', () => {
  for (const [why, how] of Object.entries({ act2: { act: 2, temperature: 11 }, alone: { near: false }, over: { chat: true }, scare: { tense: true }, again: { told: true } })) assert.equal(evening(how).said.length, 0, why);
});

test('M-162: his mouth has cues for it', () => {
  const { d, c } = JSON.parse(readFileSync('shared/sebi/lipsync-normal.json', 'utf8'))[PARTING.line] as { d: number; c: [number, string][] };
  assert.ok(Math.abs(d - LINE_SECONDS[PARTING.line]) < .1 && c.length > 10);
});
