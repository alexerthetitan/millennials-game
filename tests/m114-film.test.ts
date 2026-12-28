// M-114: the films at the end of a round are on every screen, by one clock.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFilmClock, FILM_LATE_MS, FILM_SECONDS, FILM_WAIT_MS } from '../shared/film.ts';
import { FILMED, sceneSeconds } from '../host/win/timeline.ts';
import { Room } from '../server/room.ts';

test('the TV says where its film is, and everybody goes by that', () => {
  let now = 1000;
  const film = createFilmClock('won', () => now);
  assert.deepEqual(film.view(), { film: { id: 0, take: 0 } }, 'not begun');
  now += 400;
  assert.ok(film.step('tv', { at: 0 }));
  now += 2000;
  assert.deepEqual(film.view(), { film: { id: 0, take: 1, at: 2000 } });
  assert.ok(film.step('tv', { at: 26.4 }), 'a skip');
  assert.equal(film.view().film!.take, 2);
  assert.equal(film.view().film!.at, 26400);
  assert.equal(film.step('another', { at: 3 }), false, 'the first TV has it');
  assert.ok(film.step('tv', 'over'));
  assert.deepEqual(film.view(), {});
  assert.equal(film.step('tv', { at: 1 }), false);
});

test('with no TV to be seen the pages begin by themselves, and a late TV sends nobody back', () => {
  let now = 0;
  const film = createFilmClock('lost', () => now);
  now = FILM_WAIT_MS + 1000;
  assert.equal(film.view().film!.at, 1000);
  now = FILM_LATE_MS + 1;
  assert.equal(film.step('tv', { at: 0 }), false);
  assert.equal(film.step('tv', 'over'), false, 'nor does it end theirs');
  now = FILM_WAIT_MS + FILM_SECONDS.lost * 1000;
  assert.deepEqual(film.view(), {}, 'over by itself');
});

test('a TV page loaded again takes the film over', () => {
  let now = 0;
  const film = createFilmClock('won', () => now);
  film.step('a', { at: 0 });
  now = 20_000;
  assert.equal(film.step('b', { at: 26.4 }), false);
  film.gone('a');
  assert.equal(film.view().film!.at, 20_000, 'it goes on meanwhile');
  assert.ok(film.step('b', { at: 26.4 }));
  assert.ok(film.step('b', 'over'));
});

test('without a TV the opening begins by itself', () => {
  let now = 0;
  const room = new Room('OPEN', () => now) as any;
  room.opening = undefined;
  room.cast = () => ['alex'];
  room.curtainUp();
  assert.equal(room.snapshot().opening.at, undefined);
  now = 10_000;
  assert.ok(room.curtain());
  assert.equal(room.snapshot().opening.at, 0);
});

test('the time is said again a few times, and with a TV here nobody begins the opening for it', () => {
  let now = 0;
  const room = new Room('AGAIN', () => now) as any;
  room.phase = 'won';
  room.lastWord();
  room.filmed('tv', { at: 0 });
  let said = 0;
  for (; now < 60_000; now += 50) if (room.sweep()) said++;
  assert.equal(said, 5);
  room.cast = () => ['alex'];
  room.screens = 1;
  room.curtainUp();
  now += 10_000;
  assert.equal(room.curtain(), false);
});

test('what a page makes up is not taken', () => {
  const film = createFilmClock('lost', () => 0);
  for (const step of [undefined, null, 'x', {}, { at: '1' }, { at: -1 }, { at: 1e9 }, { at: NaN }]) assert.equal(film.step('tv', step), false);
  assert.ok(film.step('tv', { at: 0, visit: 'nonsense' }));
  assert.equal(film.view().film!.visit, undefined);
  assert.ok(film.step('tv', { at: 1, visit: 'low' }));
  assert.equal(film.view().film!.visit, 'low');
});

test('the win film is the whole scene, Adiță included', () => {
  assert.ok(Math.abs(FILM_SECONDS.won - sceneSeconds(true) - FILMED) < .01);
});

test('the room has a film only on the result screen', () => {
  const room = new Room('FILM') as any;
  assert.equal(room.filmed('tv', { at: 0 }), false);
  room.phase = 'won';
  room.lastWord();
  assert.ok(room.filmed('tv', { at: 0 }));
  assert.ok(room.snapshot().film);
  room.setPhase('lobby');
  assert.equal(room.snapshot().film, undefined);
});
