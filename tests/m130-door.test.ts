// M-130: the bathroom's leaf is the scene's behind LIGHTS OFF, then the ordinary door's: it is shut once, on every page.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ENTERS, leafAt, SHUTS } from '../shared/act1/bath.ts';
import { ACT1_CHASES } from '../shared/chases-act1.ts';
import { HZ } from '../shared/constants.ts';
import { createDoors } from '../shared/doors.ts';
import { hinges } from '../shared/level/swing.ts';

const dark = (ACT1_CHASES.bath.parts.dark as { ticks: number }).ticks, h = hinges.get('bath')!;
/** The door as a page draws it, so many pictures a second, `from` a tick on (somebody who joins late): [tick, radians]. */
function run(fps: number, from = 0, fist?: number) {
  const parent = new THREE.Group(), leaf = new THREE.Mesh(new THREE.BoxGeometry(h.length, 2, .04));
  leaf.position.set(h.x + h.along.x * h.length / 2, 1, h.z);
  parent.add(leaf);
  const swings = createDoors(new Map([['bath', leaf]]), parent), out: [number, number][] = [];
  for (let tick = from; tick < dark + 60; tick += HZ / fps) {
    const it = tick < dark ? { part: 'dark', at: 0 } : { part: 'goes', at: dark }, closed = tick < ENTERS || tick >= SHUTS + 9 ? ['bath'] : [];
    // (He is in its way as it shuts.)
    const sebi = { x: h.x + h.along.x * .4, z: h.z + h.out.z * .1, yaw: 0 };
    swings.lean('bath', leafAt(it, tick));
    if (fist !== undefined && tick >= fist && tick < fist + 1) swings.knock('bath', tick / HZ * 1000);
    swings.update({ closed, players: [], sebi, moment: { kind: 'chase', id: 'bath', stand: { room: 'bath' } } } as never, tick / HZ * 1000);
    out.push([tick, Math.abs(parent.children.at(-1)!.rotation.y)]);
  }
  return out;
}

test('once he has shut it, it stays shut, also as the scene lets go of it; at any speed, and for who joins late', () => {
  for (const fps of [60, 30, 12]) for (const from of [0, SHUTS + 4, SHUTS + 9]) {
    const film = run(fps, from), after = film.filter(([tick]) => tick >= SHUTS + 10);
    if (!from) assert.ok(film.some(([tick, angle]) => tick > ENTERS + 20 && tick < SHUTS && angle > 1), 'it was open');
    assert.ok(after.length);
    for (const [tick, angle] of after) assert.ok(angle < 1e-6, `${fps} a second from ${from}: ${angle.toFixed(2)} at ${tick.toFixed(1)}`);
  }
});

test('no jump of the leaf from one picture to the next, from the first to the last', () => {
  const film = run(30);
  for (let i = 1; i < film.length; i++) assert.ok(Math.abs(film[i][1] - film[i - 1][1]) < .3, `${film[i]}`);
});

test('before he opens it, it still trembles under his fist', () => {
  assert.ok(run(60, 0, 10).some(([tick, angle]) => tick < 20 && angle > .001));
});
