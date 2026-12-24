import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Advice, Ballot } from '../server/vote.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { starMinutes } from '../shared/levels.ts';
import { recap } from '../shared/strings.ro.ts';
import { EJECT, HZ, STAIRS, STARS, VOTE, type Character } from '../shared/constants.ts';
import { landmarks } from '../shared/level/apartment.ts';

// M-028: "Cine a dat drumul la căldură?", the group lecture vote, stars and the recap's titles.

test('ballot: most votes win, nobody votes for themselves, ghosts vote, closes early when all voted, shows its result', () => {
  const ballot = new Ballot(() => 0);
  assert.equal(ballot.start(0, 'radiator', ['alex'], ['alex', 'rada']), false, 'one living player: nobody to blame');
  assert.ok(ballot.start(0, 'radiator', ['alex', 'rada', 'marica'], ['alex', 'rada', 'marica', 'klax'], { room: 'living', culprit: 'alex' }));
  assert.equal(ballot.start(0, 'tv', ['alex', 'rada'], ['alex', 'rada']), false, 'one poll at a time');
  assert.equal(ballot.vote('alex', 'alex'), false, 'not for yourself');
  assert.equal(ballot.vote('alex', 'klax'), false, 'only the living are faces');
  assert.ok(ballot.vote('alex', 'rada'));
  assert.ok(ballot.vote('klax', 'alex'), 'a ghost votes');
  assert.ok(ballot.vote('marica', 'alex'));
  assert.equal(ballot.tick(1), undefined, 'still open: rada has not voted');
  assert.ok(ballot.vote('rada', 'alex'));
  const verdict = ballot.tick(2)!;
  assert.deepEqual(verdict, { id: 1, character: 'alex', votes: 3, unanimous: false, guilty: true });
  const view = ballot.view(2)!;
  assert.equal(view.result, 'alex');
  assert.deepEqual(view.counts, { rada: 1, alex: 3 });
  assert.equal(ballot.snitched.size, 0, 'nobody is a snitch until Sebi really comes for the one called');
  ballot.credit();
  assert.equal(ballot.vote('alex', 'rada'), false, 'closed');
  assert.equal(ballot.tick(2 + VOTE.showTicks - 1), undefined);
  assert.ok(ballot.busy);
  ballot.tick(2 + VOTE.showTicks);
  assert.equal(ballot.busy, false, 'the result is shown for VOTE.showTicks');
  assert.deepEqual([...ballot.snitched], [['klax', 1], ['marica', 1], ['rada', 1]]);
  assert.equal(ballot.top?.character, 'alex');
});

test('ballot: a tie (and nobody voting at all) is drawn among the tied; after VOTE.ticks it closes', () => {
  const picks: Character[] = [];
  for (const r of [0, .99]) {
    const ballot = new Ballot(() => r);
    ballot.start(0, 'radiator', ['alex', 'rada', 'marica'], ['alex', 'rada', 'marica']);
    ballot.vote('alex', 'rada');
    ballot.vote('rada', 'marica');
    assert.equal(ballot.tick(VOTE.ticks - 1), undefined);
    picks.push(ballot.tick(VOTE.ticks)!.character);
  }
  assert.deepEqual(picks, ['rada', 'marica'], 'alex had no vote: never drawn');
  const silent = new Ballot(() => .99);
  silent.start(0, 'tv', ['alex', 'rada'], ['alex', 'rada']);
  assert.equal(silent.tick(VOTE.ticks)!.character, 'rada');
  const both = new Ballot();
  both.start(0, 'tv', ['alex', 'rada', 'marica'], ['alex', 'rada', 'marica']);
  both.vote('rada', 'alex');
  both.vote('marica', 'alex');
  both.vote('alex', 'rada');
  assert.equal(both.tick(1)!.unanimous, false);
  const all = new Ballot();
  all.start(0, 'tv', ['alex', 'rada', 'marica'], ['rada', 'marica']);
  all.vote('rada', 'alex');
  all.vote('marica', 'alex');
  assert.equal(all.tick(1)!.unanimous, true, 'every vote for them: V3');
});

test('advice: a new take starts a new count; only 0/1, one vote per player (the last one counts)', () => {
  const advice = new Advice();
  advice.sync('1:0');
  assert.ok(advice.add('1:0', 'rada', 1));
  assert.ok(advice.add('1:0', 'marica', 0));
  assert.ok(advice.add('1:0', 'rada', 0));
  assert.equal(advice.add('1:0', 'klax', 2), false);
  assert.equal(advice.add('1:1', 'klax', 1), false, 'an old take');
  assert.deepEqual(advice.split, [2, 0]);
  advice.sync('1:1');
  assert.deepEqual(advice.split, [0, 0]);
});

type Session = { character: string | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; hidden?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; open: string[]; openedAt: Map<string, number>; openedBy: Map<string, string>;
  fix(lure: { kind: string; id: string; x: number; z: number; since: number }): void; ghosts: string[]; lectureLog: { character: string; perfect: boolean }[];
  catches: Map<string, number>; phase: string; sebi: { lecture?: unknown; talk(p: unknown): boolean } };

function start(names: Character[] = ['alex', 'rada', 'marica']) {
  const code = 'VOTE';
  const room = new Room(code, undefined, { ejects: true, freeTalk: true });
  names.forEach((c, i) => { room.join('s' + i, code); room.pick('s' + i, c); });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const socket = (c: Character) => 's' + names.indexOf(c);
  return { room, inside, session, socket };
}

test('Room: Sebi closing a radiator starts the vote on every screen; the one voted is called (he comes for them)', () => {
  const { room, inside, session, socket } = start();
  // Everyone far from him, out of sight: he can only come for them because the vote named them.
  for (const [c, at] of [['alex', landmarks.patrol.gaming], ['rada', landmarks.patrol.bath2], ['marica', landmarks.patrol.living]] as const)
    session(c).pose = { ...at, yaw: 0 };
  inside.open.push('living');
  inside.openedBy.set('living', 'alex');
  inside.fix({ kind: 'radiator', id: 'living', x: 0, z: 0, since: 0 });
  const vote = room.snapshot().vote!;
  assert.deepEqual(vote.candidates, ['alex', 'rada', 'marica']);
  assert.equal(vote.reason, 'radiator');
  assert.equal(vote.room, 'living');
  assert.equal(vote.left, VOTE.ticks / HZ);
  assert.ok(room.vote(socket('alex'), 'rada'));
  assert.ok(room.vote(socket('marica'), 'rada'));
  assert.equal(room.vote(socket('rada'), 'rada'), false);
  room.vote(socket('rada'), 'alex');
  room.tick();
  const shown = room.snapshot();
  assert.equal(shown.vote?.result, 'rada');
  assert.equal(shown.sebi?.state, 'EjectPlayer');
  assert.equal(shown.sebi?.target, 'rada');
  // He finds her though she is out of his sight (bath2, far from him).
  let caught = false;
  for (let i = 0; i < 90 * HZ && !caught; i++) { room.tick(); caught = room.snapshot().players.find((p) => p.character === 'rada')?.held === 'ear'; }
  assert.ok(caught, 'called to the kitchen');
  assert.equal(inside.catches.get('rada'), 1);
  for (let i = 0; i < VOTE.showTicks; i++) room.tick();
  assert.equal(room.snapshot().vote, undefined, 'gone after the result was shown');
});

test('Room: a called chase outlasts a plain one (6 s); a called player who hides mid-chase is not looked for', () => {
  const { room, inside, session, socket } = start();
  session('alex').pose = { ...landmarks.patrol.living, yaw: 0 };
  session('rada').pose = { ...landmarks.patrol.gaming, yaw: 0 };
  inside.fix({ kind: 'radiator', id: 'living', x: 0, z: 0, since: 0 });
  room.vote(socket('alex'), 'rada');
  room.vote(socket('rada'), 'alex');
  room.vote(socket('marica'), 'rada');
  room.tick();
  const target = room.snapshot().vote!.result!;
  assert.equal(room.snapshot().sebi?.target, target);
  (inside.sebi as unknown as { chased: number }).chased = EJECT.maxTicks[1] + 1;
  room.tick();
  assert.equal(room.snapshot().sebi?.state, 'EjectPlayer', 'past 6 s he still comes for them');
  session(target).hidden = 'sebiBed';
  for (let i = 0; i < 3 * HZ; i++) room.tick();
  const after = room.snapshot().sebi!;
  assert.notEqual(after.target, target, 'he does not search the hiding spot of someone he only heard named');
  assert.notEqual(after.state, 'Check');
});

test('Room: a player hiding when called is not found; a lone player gets no vote; the living TV starts one too', () => {
  const { room, inside, session, socket } = start();
  // A TV nobody switched on (M-029's director) starts no vote; one a player switched on does.
  inside.fix({ kind: 'tv', id: 'living', x: 0, z: 0, since: 0 });
  assert.equal(room.snapshot().vote, undefined);
  (inside as unknown as { tvBy: string }).tvBy = 'alex';
  inside.fix({ kind: 'tv', id: 'living', x: 0, z: 0, since: 0 });
  assert.equal(room.snapshot().vote?.reason, 'tv');
  room.vote(socket('alex'), 'rada');
  session('rada').hidden = 'sebiBed';
  room.vote(socket('rada'), 'alex');
  room.vote(socket('marica'), 'rada');
  // A hidden rada cannot be chased.
  room.tick();
  const { vote, sebi } = room.snapshot();
  if (vote?.result === 'rada') assert.notEqual(sebi?.target, 'rada');
  // M-089: nor two.
  const two = start(['alex', 'rada']);
  two.inside.fix({ kind: 'radiator', id: 'living', x: 0, z: 0, since: 0 });
  assert.equal(two.room.snapshot().vote, undefined);
  const lone = start(['alex']);
  lone.inside.fix({ kind: 'radiator', id: 'living', x: 0, z: 0, since: 0 });
  assert.equal(lone.room.snapshot().vote, undefined);
});

test('Room: the others advise in a lecture; the lectured player sees the split live, the others see the take', () => {
  const { room, inside, session, socket } = start();
  const sebi = room.snapshot().sebi!;
  session('alex').pose = { x: sebi.x + .5, z: sebi.z, yaw: 0 };
  const player = room.snapshot().players.find((p) => p.character === 'alex')!;
  assert.ok(inside.sebi.talk(player));
  let advice;
  for (let i = 0; i < 60 * HZ && !(advice = room.snapshot().advice); i++) room.tick();
  assert.ok(advice, 'the take reaches the others');
  assert.equal(advice!.character, 'alex');
  assert.equal(room.advise(socket('alex'), 0), false, 'not in your own lecture');
  assert.ok(room.advise(socket('rada'), 1));
  assert.ok(room.advise(socket('marica'), 1));
  assert.deepEqual(room.lectureView(socket('alex'))?.advice, [0, 2]);
  assert.deepEqual(room.snapshot().advice?.split, [0, 2]);
  assert.equal(room.lectureView(socket('rada')), null);
  room.answer(socket('alex'), 1);
  room.tick();
  assert.equal(room.snapshot().advice, undefined, 'only while they pick');
});

test('stars: 1 won, 2 + nobody a ghost, 3 + under 11 minutes or every lecture passed; titles of the recap', () => {
  const { room, inside } = start(['alex', 'rada', 'marica']);
  const stars = () => (room as unknown as { stars(): number }).stars();
  inside.round.elapsed = STARS.fastTicks;
  assert.equal(stars(), 3, 'fast');
  inside.round.elapsed = STARS.fastTicks + 1;
  inside.lectureLog.push({ character: 'alex', perfect: true });
  assert.equal(stars(), 3, 'slow but every lecture passed');
  inside.lectureLog.push({ character: 'rada', perfect: false });
  assert.equal(stars(), 2);
  inside.round.elapsed = 5 * 60 * HZ;
  inside.ghosts.push('rada');
  assert.equal(stars(), 1, 'a ghost: one star, however fast');
  inside.catches.set('alex', 3);
  inside.catches.set('rada', 1);
  (inside as unknown as { ballot: Ballot }).ballot.snitched.set('marica', 2);
  const recap = (room as unknown as { recap(): { titles: { key: string; character: string; n?: number }[] } }).recap();
  assert.deepEqual(recap.titles, [
    { key: 'caught', character: 'alex', n: 3 },
    { key: 'snitch', character: 'marica', n: 2 },
    { key: 'favorite', character: 'marica', n: 0 },
  ]);
  inside.ghosts.push('alex');
  const last = (room as unknown as { recap(): { titles: { key: string; character: string }[] } }).recap().titles.at(-1);
  assert.deepEqual(last, { key: 'survivor', character: 'marica' });
});

test('M-036: the third star rule names the limit of this round, the stairwell included', () => {
  assert.equal(starMinutes({}), 11);
  assert.equal(starMinutes({ extra: STAIRS.clockTicks }), 16);
  assert.match(recap.rules(starMinutes({ extra: STAIRS.clockTicks }))[2], /^sub 16 minute/);
});
