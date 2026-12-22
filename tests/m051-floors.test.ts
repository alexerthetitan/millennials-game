// M-051: no secrets on the floors, a ghost's one help per floor, the rainbow floor, the cockroaches over the code.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import type { Puzzle } from '../server/puzzles.ts';
import { ACTS, GHOST, STAIRS } from '../shared/constants.ts';
import { redPoints } from '../shared/level/red.ts';
import type { Point } from '../shared/level/apartment.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; since: number; puzzle?: Puzzle; hurried: number }; arrive(floor: number): void;
  closed: string[]; red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: { state: string; coming: number } };

/** A group on `floor`; Sebi on the stairs, far away. */
function setup(floor: number, characters = ['alex', 'rada', 'marica']) {
  const room = new Room('FLOO');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'FLOO'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).carrying = 'thermostat';
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session(characters[0]), false);
  for (let f = 1; f <= floor; f++) inside.arrive(f);
  inside.sebi.coming = 1e6;
  const socket = (c: string) => 'p' + characters.indexOf(c);
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); };
  return { room, inside, tokens, session, socket, run, view: () => room.snapshot().stairs!, me: (c: string) => room.snapshot().players.find((p) => p.character === c)! };
}

test('a ghost at Bunica\'s: one knock on this floor makes Sebi 5 s later, not once he is on the last flight', () => {
  const t = setup(2);
  t.room.ghost('p1', { kind: 'help' });
  assert.equal(t.inside.sebi.coming, 1e6, 'the living have no such button');
  t.session('rada').ghost = t.session('marica').ghost = true;
  t.room.ghost('p1', { kind: 'help' });
  t.room.ghost('p1', { kind: 'help' });
  assert.equal(t.inside.sebi.coming, 1e6 + GHOST.delayTicks, 'once');
  assert.equal(t.me('rada').helped, true);
  t.inside.sebi.coming = STAIRS.stepsTicks;
  t.room.ghost('p2', { kind: 'help' });
  assert.equal(t.inside.sebi.coming, STAIRS.stepsTicks);
  assert.equal(t.me('marica').helped, undefined, 'and not spent on nothing');
  t.run(1);
  t.inside.arrive(3);
  assert.equal(t.me('rada').helped, undefined, 'a new floor, a new help');
});
