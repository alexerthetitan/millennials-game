// M-117: what the screens make of the red room's bed: the baked film, the TV's film camera, the black, the hammer in one's own hand.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { blow } from '../client/hand.ts';
import { CHARACTERS, HZ, REDROOM } from '../shared/constants.ts';
import { blackOut, shotOf } from '../shared/moment.ts';
import { hammerOf } from '../shared/players/moves.ts';
import { FILM, type BedView } from '../shared/possessed.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { readFilm } from '../shared/redbed.ts';

const bytes = readFileSync(new URL('../shared/redbed/film.bin', import.meta.url));
const film = readFilm(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);

test('the film has all four, as long as the marks say, and its blanket ends beside the one who sits', () => {
  assert.deepEqual([...film.who].sort(), [...CHARACTERS].sort());
  assert.ok((film.frames - 1) / film.fps >= FILM.end - 1 / film.fps);
  const points = film.nx * film.nz, y = (frame: number) => {
    let top = 0;
    for (let i = 1; i < points * 3; i += 3) {
      let at = film.mean[i];
      for (let s = 0; s < film.shapes; s++) at += film.weights[frame * film.shapes + s] * film.size[s] / 127 * film.basis[s * points * 3 + i];
      top = Math.max(top, at);
      assert.ok(at > -.05 && at < 1.6, `a point of the blanket at ${at}`);
    }
    return top;
  };
  assert.ok(y(0) < .95, 'it lies');
  assert.ok(y(Math.round(8.5 * film.fps)) > y(0) + .2, 'it sits up under it');
  for (const [k, turns] of film.turns.entries()) for (let i = 0; i < turns.length; i += 4) {
    const length = Math.hypot(turns[i], turns[i + 1], turns[i + 2], turns[i + 3]) / 32767;
    assert.ok(Math.abs(length - 1) < .001, film.who[k]);
  }
  for (const hips of film.hips) for (let i = 3; i < hips.length; i++) assert.ok(Math.abs(hips[i] - hips[i - 3]) < .12, 'no jump, also where the still part was cut out');
});

const at = (bed: BedView | undefined, more: object = {}) => ({ phase: 'playing', red: { thermostat: 'ice', opened: true, hits: 0, knocks: 0, searched: [], ...(bed ? { bed, inside: 'rada' } : {}), ...more } }) as unknown as Snapshot;
test('the TV: the cameras until it sits up, then its film, another picture as it gets up, black when it has them; never on a phone', () => {
  assert.equal(shotOf(at({ who: 'alex', t: FILM.out }), 100, true), undefined);
  assert.equal(shotOf(at({ who: 'alex', t: FILM.sat }), 100, true)?.key, 'red:sits');
  assert.equal(shotOf(at({ who: 'alex', t: 3, up: true }), 100, true)?.key, 'red:up');
  const caught = at(undefined, { caught: { who: 'rada', tick: 100 } });
  assert.equal(shotOf(caught, 101, true)?.key, 'red:black');
  assert.equal(shotOf(caught, 100 + REDROOM.blackTicks, true), undefined);
  assert.equal(blackOut(caught.red, 101), true);
  assert.equal(blackOut(caught.red, 99), false);
  assert.equal(shotOf(at({ who: 'alex', t: FILM.sat }), 100, false), undefined);
});

test('the hammer: in the hand of whoever is in there and has found it, until the ice is gone; its blow lands with the server’s', () => {
  const bed: BedView = { who: 'alex', t: 0 };
  assert.equal(hammerOf(at(bed).red), undefined);
  assert.equal(hammerOf(at(bed, { hammer: true }).red), 'rada');
  assert.equal(hammerOf(at(bed, { hammer: true, thermostat: 'carried' }).red), undefined);
  const times = Array.from({ length: 100 }, (_, i) => i / 100), lowest = times.reduce((a, t) => blow(t) < blow(a) ? t : a, 0);
  assert.ok(Math.abs(lowest - REDROOM.landTicks / HZ) < .03, String(lowest));
  assert.ok(blow(.17) > .5 && blow(0) === 0 && blow(1) === 0);
});
