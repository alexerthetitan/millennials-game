// M-053: Sebi searches floors 1 to 3: quiet, the warning, two or three rooms, out again, quiet; and what stands still for him.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { Sebi } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import type { Adverts } from '../server/granny.ts';
import type { Lock, Rainbow } from '../server/puzzles.ts';
import { cues } from '../shared/cues.ts';
import { ACTS, CHECK, HZ, PUZZLE, SWEEP } from '../shared/constants.ts';
import { redPoints } from '../shared/level/red.ts';
import { containerById, frontPoint } from '../shared/level/items.ts';
import { GRANNY, HOME, PADLOCK, TOP } from '../shared/level/stairs.ts';
import { landmarks, onStairs, roomAt, stairHeight, stairPoints, type Point, type RoomId } from '../shared/level/apartment.ts';
import { hideSpots, spotRoom, standSpot } from '../shared/level/motion.ts';
import type { Snapshot } from '../shared/protocol.ts';

type Session = { socket: string | null; character: string; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; input?: unknown; lastInput?: number };
type Him = Omit<Sebi, 'pose'> & { state: string; coming: number; path: Point[]; sweep?: { rooms: RoomId[]; left: number; checks: number; over: boolean }; pose: Point & { yaw: number }; lectured: Map<string, number> };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; puzzle?: unknown; done?: number }; arrive(floor: number): void; closed: string[];
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: Him; shutOut(): boolean };

function setup(floor: number, characters = ['alex', 'rada']) {
  const room = new Room('SWEE');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'SWEE'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  room.start();
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  (session(characters[0]) as { carrying?: string }).carrying = 'thermostat';
  inside.leave(session(characters[0]), false);
  for (let f = 1; f <= floor; f++) inside.arrive(f);
  const at = () => room.snapshot();
  const place = (c: string, p: Point) => { session(c).pose = { ...p, yaw: 0 }; };
  let seq = 0;
  /** One tick; everybody listed keeps holding their breath. */
  const tick = (breath: string[] = characters) => {
    characters.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq, breath: breath.includes(c) }); });
    room.tick();
  };
  const until = (done: () => boolean, most: number, breath?: string[]) => { let n = 0; while (!done() && n < most) { tick(breath); n++; } assert.ok(done(), 'not within ' + most / HZ + ' s'); return n; };
  /** Into a hiding place, at once. */
  const hide = (c: string, spot: string) => { place(c, standSpot(spot, landmarks.patrol[spotRoom.get(spot)!])); room.hide('p' + characters.indexOf(c), spot); assert.equal(session(c).hidden, spot); };
  const sweep = () => at().sebi!.sweep;
  return { room, inside, tokens, session, at, place, tick, until, hide, sweep, characters };
}
const minutes = 60 * HZ;

test('quiet, 10 s of warning, a sweep of 40 s at most, out, 60 s of quiet: again and again, with everybody hidden', () => {
  const lists: string[] = [], lengths: number[] = [], lost: boolean[] = [];
  for (let k = 0; k < 6; k++) {
    const t = setup(3);
    t.hide('alex', 'sebiBed');
    t.hide('rada', 'gamingWardrobe');
    let said = t.at().sebi!.say?.n;
    for (let n = 0; n < 4; n++) {
      const quiet = t.until(() => t.sweep() === 'warn', 3 * minutes);
      if (n) assert.ok(quiet >= SWEEP.quietTicks - 1, `quiet for ${quiet / HZ} s`);
      else assert.ok(Math.abs(quiet - (SWEEP.firstTicks[2] - SWEEP.warnTicks)) <= 2);
      const say = t.at().sebi!.say!;
      assert.ok(say.n !== said && /^(H[1-4]|M1)$/.test(say.id), 'one line at its start: ' + say.id);
      assert.equal(t.at().sebi!.away, undefined);
      // The first time from above, then from below.
      assert.equal(Math.sign(stairHeight(t.at().sebi!)), n ? -1 : 1);
      const warned = t.until(() => t.sweep() !== 'warn', minutes);
      assert.ok(Math.abs(warned - SWEEP.warnTicks) <= 1, `warned for ${warned / HZ} s`);
      const rooms = [...t.inside.sebi.sweep!.rooms, t.at().sebi!.heading!];
      assert.ok(rooms.length === 2 || rooms.length === 3);
      assert.ok(rooms.some((r) => r === 'sebi' || r === 'gaming' || r === 'hall'), rooms.join());
      assert.notEqual(rooms.sort().join(), lists.at(-1), 'never the same list twice running');
      lists.push(rooms.join());
      const inside = t.until(() => t.sweep() === 'leave' && t.at().sebi!.state === 'Stairs', 2 * minutes);
      lengths.push(inside / HZ);
      assert.ok(inside <= 40 * HZ, `inside for ${inside / HZ} s: ${rooms}`);
      assert.ok(t.inside.sebi.sweep!.checks <= SWEEP.spots);
      assert.equal(t.at().sebi!.lectures, 0, 'nobody was caught');
      said = t.at().sebi!.say!.n;
      lost.push(/^P/.test(t.at().sebi!.say!.id));
      if (n && lost.at(-1)) assert.ok(!lost.at(-2), 'the line as he leaves: every second time at most');
      t.until(() => !!t.at().sebi!.away, 5 * HZ);
      assert.equal(t.sweep(), undefined);
    }
    lists.push('');
  }
  // M-080: a check in the bathroom too, and a few steps more to stand before the gap: 1.5 s more a sweep (mean of 12 runs: 30.7, was 29.2).
  const mean = lengths.reduce((a, b) => a + b) / lengths.length;
  if (process.env.SHOW) console.log(lengths.map((l) => l.toFixed(0)).join(' '), 'mean', mean.toFixed(1), lists.join(' | '));
  assert.ok(mean > 18 && mean < 34, `mean sweep ${mean.toFixed(1)} s`);
});

test('alone: later the first time, and 80 s of quiet', () => {
  const t = setup(3, ['alex']);
  t.hide('alex', 'livingWardrobe');
  assert.ok(Math.abs(t.until(() => t.sweep() === 'warn', 3 * minutes) - (SWEEP.firstSoloTicks[2] - SWEEP.warnTicks)) <= 2);
  t.until(() => !!t.at().sebi!.away, 2 * minutes);
  assert.ok(Math.abs(t.until(() => t.sweep() === 'warn', 3 * minutes) - SWEEP.quietSoloTicks) <= 2);
});

test('a mistake brings the warning 5 s closer, three times a floor, and never shortens it; while he is about it is only noise', () => {
  const t = setup(3), box = containerById(PADLOCK)!, lock = t.inside.climb!.puzzle as Lock;
  t.place('alex', { x: frontPoint(box).x + .5, z: frontPoint(box).z });
  t.place('rada', landmarks.patrol.gaming);
  const wrong = () => { t.room.unlock('p0', lock.code === '000' ? '111' : '000'); return t.at().stairs!.mistake!; };
  t.tick();
  t.inside.sebi.coming = SWEEP.warnTicks + 2 * HZ;
  assert.equal(wrong().hurry, true);
  assert.equal(t.inside.sebi.coming, SWEEP.warnTicks);
  t.until(() => t.sweep() === 'warn', 2);
  t.tick();
  // The keypad rests 3 s after a wrong code.
  for (let i = 0; i < PUZZLE.lockTicks; i++) t.tick();
  const left = t.inside.sebi.coming, second = wrong();
  assert.equal(second.hurry, undefined);
  assert.equal(second.alone, true, 'no rats now');
  assert.equal(t.inside.sebi.coming, left);
  t.inside.arrive(3);
  t.place('rada', landmarks.patrol.gaming);
  t.inside.sebi.coming = 60 * HZ;
  for (let i = 0; i < 4; i++) {
    t.place('alex', { x: frontPoint(box).x + .5, z: frontPoint(box).z });
    const before = t.inside.sebi.coming, code = (t.inside.climb!.puzzle as Lock).code;
    t.room.unlock('p0', code === '000' ? '111' : '000');
    assert.equal(before - t.inside.sebi.coming, i < PUZZLE.hurries ? PUZZLE.hurryTicks : 0, 'mistake ' + (i + 1));
    for (let k = 0; k <= PUZZLE.lockTicks; k++) t.tick();
  }
});

test('the countdown stands still while all the living are on the landing, and while Bunica is up; a warning goes on', () => {
  const t = setup(2);
  const coming = t.inside.sebi.coming;
  for (let i = 0; i < 20 * HZ; i++) t.tick();
  assert.equal(t.inside.sebi.coming, coming, 'on the landing');
  t.place('alex', landmarks.patrol.hall);
  for (let i = 0; i < 40; i++) t.tick();
  assert.equal(t.inside.sebi.coming, coming - 40);
  const granny = (t.inside.climb!.puzzle as unknown as { granny: { act: string; since: number } }).granny;
  granny.act = 'back'; granny.since = 1e9;
  (t.inside.climb!.puzzle as unknown as { patience: number }).patience = 1e9;
  Object.assign(granny, { x: 12, z: 1.5 });
  const then = t.inside.sebi.coming;
  t.tick();
  assert.equal(t.inside.sebi.coming, then, 'she is up');
  t.inside.sebi.coming = SWEEP.warnTicks;
  granny.act = 'sit';
  t.until(() => t.sweep() === 'warn', 3);
  t.place('alex', stairPoints.arrive[0]);
  t.place('rada', stairPoints.arrive[1]);
  t.until(() => t.sweep() === 'here', SWEEP.warnTicks + 2);
});

test('floor 1: the warning calls the round off without a mistake; the next one starts once he has left', () => {
  const t = setup(1), p = t.inside.climb!.puzzle as Rainbow;
  t.place('alex', landmarks.patrol.hall);
  t.place('rada', { x: 7.9, z: 7 });
  t.until(() => p.phase === 'call', 60 * HZ);
  const rounds = p.rounds;
  t.inside.sebi.coming = SWEEP.warnTicks;
  t.until(() => t.sweep() === 'warn', 3);
  t.tick();
  assert.equal(p.phase, 'idle');
  assert.equal((t.at().stairs!.puzzle as { colours?: unknown }).colours, undefined, 'dark');
  t.hide('alex', 'builtInWardrobe');
  t.hide('rada', 'gamingBed');
  t.until(() => !!t.at().sebi!.away, 2 * minutes);
  assert.equal(p.phase, 'idle');
  assert.equal(p.rounds, rounds);
  assert.equal(t.at().stairs!.mistake, undefined);
  t.until(() => p.phase === 'show', 4 * HZ);
  // A round that is over when the warning comes still counts.
  const last = setup(1), q = last.inside.climb!.puzzle as Rainbow;
  last.place('alex', landmarks.patrol.hall);
  Object.assign(q, { phase: 'check', good: 3, rounds: 3, since: last.at().tick, entered: 1 });
  last.inside.sebi.coming = SWEEP.warnTicks;
  last.until(() => last.sweep() === 'warn', 3);
  last.tick();
  assert.ok(q.open);
});

test('floor 1: the bathroom he cannot open is on no list, and he is never left behind a locked door', () => {
  const t = setup(1);
  t.hide('alex', 'livingWardrobe');
  t.hide('rada', 'sebiBed');
  for (let n = 0; n < 12; n++) {
    t.inside.sebi.coming = SWEEP.warnTicks;
    t.until(() => t.sweep() === 'here', 12 * HZ);
    assert.ok(![...t.inside.sebi.sweep!.rooms, t.at().sebi!.heading].includes('bath'));
    t.until(() => { assert.notEqual(roomAt(t.at().sebi!), 'bath'); return !!t.at().sebi!.away; }, minutes);
  }
});

test('floor 2: no advert starts while he is about, he stays out of her room while she is up, and nobody hidden is put before him', () => {
  const t = setup(2), g = t.inside.climb!.puzzle as Adverts, any = g as unknown as { angle: number; best: number; signal: number; weak: number; granny: { act: string; since: number; x: number; z: number }; patience: number };
  t.hide('alex', 'livingWardrobe');
  t.hide('rada', 'builtInWardrobe');
  t.tick();
  // M-119: her picture is gone: four seconds more, and the adverts come.
  Object.assign(any, { angle: -.9, best: .9, signal: 0, weak: 0 });
  t.inside.sebi.coming = SWEEP.warnTicks;
  t.until(() => t.sweep() === 'warn', 3);
  t.until(() => { assert.equal(g.tv, 'show'); return !!t.at().sebi!.away; }, 2 * minutes);
  for (let i = 0; i < 3 * HZ; i++) { t.tick(); assert.equal(g.tv, 'show', 'nor right after'); }
  t.until(() => g.tv === 'warn', 3 * HZ);
  // An advert that is on goes on.
  t.inside.sebi.coming = SWEEP.warnTicks;
  t.until(() => t.sweep() === 'warn', 3);
  assert.equal(g.tv, 'warn');
  t.until(() => g.tv === 'adverts', 2 * HZ);
  t.until(() => g.tv === 'show', 7 * HZ);
  // She is up when he arrives: not one step into the living room.
  Object.assign(any.granny, { act: 'back', since: 1e9, x: 12, z: 1.5 });
  any.patience = 1e9;
  const freeze = () => { Object.assign(any.granny, { x: 12, z: 1.5 }); };
  assert.equal(t.inside.shutOut(), false, 'she cannot shut her door on somebody in hiding now');
  assert.equal(roomAt(t.session('alex').pose), 'living');
  t.until(() => { freeze(); assert.notEqual(roomAt(t.at().sebi!), 'living'); return !!t.at().sebi!.away; }, 2 * minutes);
  assert.equal(t.session('alex').hidden, 'livingWardrobe');
  assert.ok(GRANNY.id);
});

test('he sees somebody: Baia 2 (M-055), then straight out and the full quiet; up close only on his way out', () => {
  const t = setup(3);
  t.place('alex', landmarks.patrol.hall);
  t.hide('rada', 'gamingBed');
  t.inside.sebi.coming = SWEEP.warnTicks;
  t.until(() => t.sweep() === 'here', 12 * HZ);
  t.inside.sebi.sweep!.rooms = ['hall', 'hall', 'hall'];
  t.until(() => t.at().sebi!.state === 'LockUp', minutes);
  assert.equal(t.at().sebi!.target, 'alex');
  t.until(() => t.at().sebi!.state === 'Leave', 2 * minutes);
  t.until(() => !!t.at().sebi!.away, 20 * HZ);
  assert.ok(t.inside.sebi.coming >= SWEEP.quietTicks + SWEEP.warnTicks - 1);
  // On his way out: two metres away he walks on, an arm's length away he does not.
  for (const [x, caught] of [[2.1, false], [.8, true]] as const) {
    const s = setup(3), him = s.inside.sebi;
    s.hide('rada', 'gamingBed');
    s.hide('alex', 'livingWardrobe');
    him.coming = SWEEP.warnTicks;
    s.until(() => s.sweep() === 'leave' && onStairs(s.at().sebi!), 2 * minutes);
    s.session('alex').hidden = undefined;
    him.pose = { x: 7.7, z: 12.55, yaw: -Math.PI / 2 };
    him.path = [stairPoints.top];
    s.place('alex', { x: 7.7 + x, z: 12.55 });
    s.tick();
    assert.equal(s.at().sebi!.state === 'EjectPlayer', caught, x + ' m');
  }
});

test('a breath let go in hiding is found; he checks two places at most', () => {
  const t = setup(3);
  t.hide('alex', 'sebiBed');
  t.hide('rada', 'gamingBed');
  t.inside.sebi.coming = SWEEP.warnTicks;
  t.until(() => t.sweep() === 'here', 12 * HZ);
  Object.assign(t.inside.sebi.sweep!, { rooms: ['sebi', 'gaming'] });
  // Both rooms have two places since M-080: the burned ones come first, and the first one is drawn.
  Object.assign(t.inside, { burned: ['sebiBed', 'gamingBed'] }); Object.assign(t.inside.sebi, { random: () => 0 });
  t.until(() => t.at().sebi!.target === 'alex', 45 * HZ, ['rada']);
  assert.equal(t.session('rada').hidden, 'gamingBed');
  assert.equal(CHECK.holdTicks, 3 * HZ);
});

test('the floor changes, and phones drop and return, in every phase', () => {
  for (const phase of ['quiet', 'warn', 'here', 'check', 'chase', 'leave', 'gone'] as const) for (const what of ['floor', 'home', 'drop'] as const) {
    const t = setup(1);
    t.hide('rada', 'gamingBed');
    if (phase === 'chase') t.place('alex', landmarks.patrol.hall); else t.hide('alex', 'livingWardrobe');
    if (phase !== 'quiet') t.inside.sebi.coming = SWEEP.warnTicks;
    const there: Record<typeof phase, () => boolean> = { quiet: () => !!t.at().sebi!.away, warn: () => t.sweep() === 'warn', here: () => t.sweep() === 'here', check: () => t.at().sebi!.state === 'Check',
      chase: () => t.at().sebi!.state === 'EjectPlayer', leave: () => t.sweep() === 'leave', gone: () => t.sweep() === 'leave' && t.at().sebi!.state === 'Stairs' };
    for (let k = 0; k < 9 && !there[phase](); k++) for (let i = 0; i < 100 * HZ && !there[phase](); i++) { if (phase === 'check' && t.sweep() === undefined) t.inside.sebi.coming = Math.min(t.inside.sebi.coming, SWEEP.warnTicks); t.tick(); }
    assert.ok(there[phase](), phase);
    if (what === 'drop') {
      t.room.disconnect('p1');
      for (let i = 0; i < 3 * HZ; i++) t.tick();
      assert.ok(t.room.join('p1', 'SWEE', t.tokens[1]).ok);
      t.until(() => !!t.at().sebi?.away || t.at().phase !== 'playing', 5 * minutes);
      if (t.at().phase === 'playing') t.until(() => t.sweep() === 'warn' || t.at().phase !== 'playing', 3 * minutes);
      continue;
    }
    const next = what === 'floor' ? 2 : HOME;
    t.inside.arrive(next);
    t.tick();
    const s = t.at().sebi!;
    assert.equal(s.away, true, phase + ' → ' + next);
    assert.equal(s.sweep, undefined);
    assert.equal(s.target, null);
    if (next === HOME) { t.place('alex', landmarks.patrol.gaming); t.until(() => t.at().sebi!.state !== 'Stairs', 41 * HZ); assert.equal(t.at().sebi!.cycle!.phase, 'hunt', 'the ground floor: as before'); }
  }
});

test('the last living player, alone in there with a dropped phone or everybody out, never stops him from leaving; not on 23', () => {
  const t = setup(3);
  t.session('rada').ghost = true;
  t.hide('alex', 'livingWardrobe');
  t.inside.sebi.coming = SWEEP.warnTicks;
  t.until(() => t.sweep() === 'here', 12 * HZ);
  t.room.disconnect('p0');
  t.until(() => !!t.at().sebi?.away || t.at().phase !== 'playing', 3 * minutes);
  const top = setup(TOP);
  assert.equal(top.inside.sebi.due, Infinity);
});

test('review: hers is hers, even seen through the door; no "where are you" after a tea; a phone that dropped in hiding is left alone', () => {
  // Somebody in Bunica's room while she is up: he neither chases them nor cuts his visit short.
  const t = setup(2), any = t.inside.climb!.puzzle as unknown as { granny: object; patience: number }, him = t.inside.sebi;
  t.hide('rada', 'gamingBed');
  t.hide('alex', 'sebiBed');
  him.coming = SWEEP.warnTicks;
  t.until(() => t.sweep() === 'here', 12 * HZ);
  any.patience = 1e9;
  const up = () => { Object.assign(any.granny, { act: 'back', since: 1e9, x: 12, z: 1.5 }); };
  up(); t.tick();
  const alex = t.session('alex'), door = { x: 9.9, z: 2.5 };
  alex.hidden = undefined;
  t.place('alex', landmarks.patrol.living);
  him.pose = { ...door, yaw: Math.atan2(-(alex.pose.x - door.x), -(alex.pose.z - door.z)) };
  him.path = [];
  him.state = 'Hunt';
  up(); t.tick();
  const saw = (him as unknown as { seen: string[] }).seen;
  assert.ok(saw.includes('alex'), 'he does see them');
  assert.notEqual(t.at().sebi!.state, 'EjectPlayer');
  assert.equal(him.prank({ character: 'alex', ...alex.pose } as never), false);
  assert.equal(t.sweep(), 'here', 'and he goes on searching');

  const tea = setup(3);
  tea.hide('alex', 'sebiBed'); tea.hide('rada', 'gamingBed');
  tea.inside.sebi.coming = SWEEP.warnTicks;
  tea.until(() => tea.sweep() === 'here', 12 * HZ);
  assert.ok(tea.inside.sebi.offerTea(tea.at().tick));
  tea.until(() => tea.sweep() === 'leave', minutes);
  assert.equal((tea.inside.sebi.sweep as unknown as { said: boolean }).said, false);

  const drop = setup(3);
  drop.hide('alex', 'sebiBed'); drop.hide('rada', 'gamingBed');
  drop.inside.sebi.coming = SWEEP.warnTicks;
  drop.until(() => drop.sweep() === 'here', 12 * HZ);
  drop.room.disconnect('p0');
  Object.assign(drop.inside.sebi.sweep!, { rooms: ['sebi'] });
  // His room has two places since M-080: the burned one comes first, and the first one is drawn.
  Object.assign(drop.inside, { burned: ['sebiBed'] }); Object.assign(drop.inside.sebi, { random: () => 0 });
  let checked = false;
  drop.until(() => { checked ||= drop.at().sebi!.check?.spot === 'sebiBed'; assert.notEqual(drop.at().sebi!.target, 'alex'); return !!drop.at().sebi!.away; }, 2 * minutes);
  assert.ok(checked, 'he did look there');
});

test('his steps on the stairs grow louder for everybody and fade as he goes', () => {
  const t = setup(3), up: number[] = [], down: number[] = [];
  t.hide('alex', 'gamingBed');
  t.hide('rada', 'sebiBed');
  t.inside.sebi.coming = SWEEP.warnTicks;
  let before = t.at();
  const heard = (list: number[], now: Snapshot) => { const tv = cues(before, now).find((c) => c.name === 'stairStep'), phone = cues(before, now, 'alex').find((c) => c.name === 'stairStep'); if (tv && now.sebi!.state === 'Stairs') { assert.equal(phone?.volume, tv.volume); list.push(tv.volume); } before = now; };
  t.until(() => { heard(up, t.at()); return t.sweep() === 'here'; }, 12 * HZ);
  t.until(() => { heard(down, t.at()); return !!t.at().sebi!.away; }, 2 * minutes);
  assert.ok(up.length >= 18 && up[0] < .4 && up.at(-1)! > .9 && up.every((v, i) => !i || v > up[i - 1]), up.join(' '));
  assert.ok(down.length >= 6 && down.every((v, i) => !i || v < down[i - 1]), down.join(' '));
});

test('every room is within the warning of a hiding place, and the seven of them are free', async () => {
  const { route, seatVisitors } = await import('../server/navigation.ts');
  const { blocked, canHide } = await import('../shared/level/motion.ts');
  const { RED, FRONT_OPEN } = await import('../shared/level/apartment.ts');
  const { WALK_SPEED, RUN } = await import('../shared/constants.ts');
  const spots = hideSpots.filter((s) => !s.id.startsWith('red') && spotRoom.get(s.id) !== RED.door);
  assert.deepEqual(spots.map((s) => s.id).sort(), ['bathCurtain', 'builtInWardrobe', 'gamingBed', 'gamingWardrobe', 'livingWardrobe', 'sebiBed', 'sebiCurtain']);
  for (const extra of [[], [GRANNY.id, GRANNY.set.id]]) {
    const closed = [RED.door, FRONT_OPEN, ...extra];
    seatVisitors(closed);
    for (const [room, from] of Object.entries(landmarks.patrol) as [RoomId, Point][]) {
      if (room === RED.door) continue;
      const lengths = spots.map((s) => {
        const at = standSpot(s.id, landmarks.patrol[spotRoom.get(s.id)!]), way = route(from, at);
        assert.ok(!blocked(at, closed) && canHide(at, s.id) && way.length, s.id);
        return way.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) : 0), 0);
      });
      assert.ok(Math.min(...lengths) / (WALK_SPEED * RUN.threshold) < SWEEP.warnTicks / HZ - 2, `${room}: ${Math.min(...lengths).toFixed(1)} m`);
    }
  }
  seatVisitors([]);
});
