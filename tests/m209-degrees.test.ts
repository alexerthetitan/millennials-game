// M-209: from 16 °C on the degrees come from finished floors, at once; nothing cools, nothing counts twice after a death.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, SNATCH, type Character } from '../shared/constants.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';

type Session = { character: Character | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; carrying?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; windows: string[]; red: { thermostat: string }; rhythm: { skip(id: string): void };
  climb?: { floor: number; done?: number; hello?: number; odd: string[] }; arrive(floor: number): void; searched(): void; slamTop(): void; breaks(s: Session, id: string): void;
  snatch(who: string): void; lose(s: Session): void; deaths: { reach(mark: unknown): void } };

function setup(characters: Character[]) {
  const room = new Room('GRAD', () => 0, { ejects: false }), inside = room as unknown as Inside;
  characters.forEach((c, i) => { room.join('p' + i, 'GRAD'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!, first = session(characters[0]);
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); }, degrees = () => room.snapshot().temperature;
  inside.rhythm.skip('bookcase');
  inside.round.temperature = ACTS.horror;
  run(1);
  first.carrying = 'thermostat';
  inside.red.thermostat = 'carried';
  inside.snatch(characters[0]);
  run(SNATCH.stillTicks + 1);
  const finds = () => { inside.slamTop(); for (const id of [...inside.climb!.odd]) { assert.equal(degrees(), 19); inside.breaks(first, id); } };
  return { room, inside, session, first, run, degrees, finds };
}

for (const who of [['alex'], ['alex', 'rada', 'marica', 'klax']] as Character[][]) test(`${who.length} player(s): 17, 18, 19 and 20 °C with the floors, in the very tick; however long it takes`, () => {
  const t = setup(who);
  t.inside.windows = ['kitchen'];
  assert.equal(t.degrees(), 16);
  for (const floor of [1, 2, 3]) {
    t.inside.arrive(floor);
    t.run(45 * HZ);
    assert.equal(t.degrees(), 15 + floor, 'not for being there');
    t.inside.searched();
    assert.equal(t.degrees(), 16 + floor);
    t.inside.searched();
    t.run(45 * HZ);
    assert.equal(t.degrees(), 16 + floor, 'once, and it stays');
  }
  t.inside.arrive(TOP);
  assert.equal(t.degrees(), 19);
  t.finds();
  assert.equal(t.degrees(), 20);
  t.inside.arrive(HOME);
  t.run(1);
  assert.equal(t.degrees(), 20);
});

test('after a death: the degree of a finished floor is kept, and the floor played again gives no second one', () => {
  const t = setup(['alex']);
  t.inside.arrive(1);
  t.inside.searched();
  t.inside.arrive(2);
  t.inside.lose(t.first);
  t.run(1);
  assert.equal(t.room.snapshot().phase, 'lost');
  assert.ok(t.room.again(0).ok);
  t.run(1);
  assert.equal(t.inside.climb!.floor, 2);
  assert.equal(t.degrees(), 17);
  t.inside.searched();
  assert.equal(t.degrees(), 18);
  // Died on it once it was finished: its door is shut again, its degree is there.
  t.inside.lose(t.first);
  t.run(1);
  assert.ok(t.room.again(0).ok);
  t.run(1);
  assert.equal(t.inside.climb!.done, undefined);
  assert.equal(t.degrees(), 18);
  t.inside.searched();
  assert.equal(t.degrees(), 18);
});
