// M-162: Sebi's line over his shoulder in act 1, once a game.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Sebi, type World } from '../server/sebi.ts';
import { HZ, PARTING } from '../shared/constants.ts';
import { roomAt } from '../shared/level/apartment.ts';
import type { Player } from '../shared/protocol.ts';
import { LINE_SECONDS } from '../shared/voice-lines.ts';

/** Five minutes at `temperature`, a player always a step beside him or far off. Every time he says it, and where from. */
function evening({ temperature = 5, act = 1, near = true, chat = false, told = false } = {}) {
  const sebi = new Sebi(0, { ejects: false }), said: { id: string; moving: boolean; state: string }[] = [], player = { character: 'rada', connected: true, x: 0, z: 0, yaw: 0 } as unknown as Player;
  sebi.hinted = told;
  const round = { phase: 'playing', act, temperature, elapsed: 0 };
  const world = { round, closed: [], dark: [], windows: [], burned: [], noises: [], lures: [], players: [player], fix() {}, found: () => [], hiding: () => undefined, red: { thermostat: 'wall', rip() {}, place() {} },
    ...(chat ? { chat: ['alex'] } : {}) } as unknown as World;
  let n = -1;
  for (let i = 1; i < 300 * HZ; i++) {
    round.elapsed = i;
    const { x, z } = sebi.snapshot();
    // (Behind him: he must not see them and stop for it.)
    Object.assign(player, near ? { x: x + .6, z } : { x: -50, z: -50 });
    sebi.tick(world);
    const now = sebi.snapshot();
    if (now.say && now.say.n !== n) { n = now.say.n; if (now.say.id === PARTING.line) said.push({ id: roomAt(now), moving: now.moving, state: now.state }); }
  }
  return said;
}

test('M-162: once, setting off to another room, with somebody near', () => {
  const said = evening();
  assert.equal(said.length, 1);
  assert.ok(said[0].moving && said[0].state === 'Routine');
});

test('M-162: never from 10 °C on, alone, over a player, or a second time after a checkpoint', () => {
  for (const [why, how] of Object.entries({ act2: { act: 2, temperature: 11 }, alone: { near: false }, over: { chat: true }, again: { told: true } })) assert.equal(evening(how).length, 0, why);
});

test('M-162: his mouth has cues for it', () => {
  const { d, c } = JSON.parse(readFileSync('shared/sebi/lipsync-normal.json', 'utf8'))[PARTING.line] as { d: number; c: [number, string][] };
  assert.ok(Math.abs(d - LINE_SECONDS[PARTING.line]) < .1 && c.length > 10);
});
