// M-168: chase 10, the trip on the stairs: every way through it, where it stands, and its cameras.
import { Rhythm } from '../server/rhythm.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { CHASES, DANGER, type ChaseView } from '../shared/chases.ts';
import { ACTS, HZ, SNATCH } from '../shared/constants.ts';
import { FRONT_OPEN, LANDING, RED, stairHeight, WELL } from '../shared/level/apartment.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';
import { chaseWords } from '../shared/strings.ro.ts';
import { RAIL_SOUNDS, railSounds } from '../shared/rail/sounds.ts';
import { PLACES, railEye } from '../shared/rail/stage.ts';

type Session = { character: string; pose: { x: number; z: number; yaw: number }; ghost?: boolean; carrying?: string };
type Inside = { sessions: Map<string, Session>; round: { temperature: number }; red: { thermostat: string }; snatch(s: Session): void; arrive(floor: number): void };

/** Home from 23, the thermostat in Alex's hand, and he is on the flight below. (The ending waits: it begins with the thermostat on its wall.) */
function setup() {
  const room = new Room('RAIL', Date.now, { ejects: false }), inside = room as unknown as Inside;
  for (const [i, c] of (['alex', 'rada'] as const).entries()) { room.join('p' + i, 'RAIL'); room.pick('p' + i, c); }
  assert.ok(room.start().ok);
  const alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!, run = (n: number) => { while (n--) room.tick(); };
  inside.round.temperature = ACTS.horror; run(1);
  const carry = () => { alex.carrying = 'thermostat'; inside.red.thermostat = 'carried'; };
  carry(); inside.snatch(alex); run(SNATCH.stillTicks + 1);
  for (let f = 1; f <= HOME; f++) inside.arrive(f);
  carry();
  assert.ok(room.rail(alex as never));
  return { room, alex };
}
function play(hits: readonly boolean[]) {
  const { room, alex } = setup(), parts: string[] = [], left = [...hits];
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  assert.deepEqual([alex.pose.x, alex.pose.z, Math.abs(stairHeight(alex.pose)), Math.abs(stairHeight(room.snapshot().sebi!))], [PLACES.you.x, PLACES.you.z, 0, 0]);
  let seq = 0, n = 0, last: ChaseView | undefined;
  for (; view() && n < 40 * HZ; n++) {
    const it = last = view()!, now = room.snapshot().tick;
    if (parts.at(-1) !== it.part) parts.push(it.part);
    if (it.marks?.some((mark) => mark.hit === undefined && mark.at === now) && left.shift()) room.chaseAct('p0', { part: it.part, at: now });
    room.input('p0', { x: 0, z: 0, yaw: alex.pose.yaw, seq: ++seq }); room.input('p1', { x: 0, z: 0, yaw: 0, seq });
    room.tick();
  }
  assert.ok(n < 40 * HZ, 'it ends');
  return { parts, last: last!, dead: !!alex.ghost, seconds: n / HZ };
}

test('over the railing at the first press, or up and round it after one miss; dead after two', () => {
  const first = play([true]);
  assert.deepEqual([first.parts, first.dead], [['run', 'trip', 'kick', 'vault'], false]);
  const second = play([false, true]);
  assert.deepEqual([second.parts, second.dead], [['run', 'trip', 'fall', 'stomp', 'up'], false]);
  const lost = play([false, false]);
  assert.deepEqual([lost.parts, lost.dead], [['run', 'trip', 'fall', 'taken'], true]);
  assert.ok(first.seconds < 9 && lost.seconds < 13, `${first.seconds} s, ${lost.seconds} s`);
});

test('its words and numbers; the cameras stand on the landing at home or a half-landing above or below it, inside the walls', () => {
  assert.deepEqual([DANGER.rail.kills, DANGER.rail.steps, DANGER.rail.miss], [true, 2, 1]);
  for (const [name, part] of Object.entries(CHASES.rail.parts)) {
    for (const word of part.do === 'choose' ? part.ways.map((w) => w.word) : 'word' in part ? [part.word] : []) assert.match(chaseWords[word], /^[A-Z]+$/);
    for (let t = 0; t <= 80; t += 4) {
      const eye = railEye({ kind: 'chase', id: 'rail', who: 'alex', since: 0, part: name, at: 0, closer: 0 }, t);
      assert.equal(eye.feed, RED.door);
      assert.ok(eye.z > LANDING.z + .15 && eye.z < LANDING.z + LANDING.d - .15 && eye.x > LANDING.x + .15 && eye.x < WELL.x + WELL.run + WELL.half - .15, `${name} ${t}: ${eye.x}, ${eye.z}`);
      const step = Math.max(0, eye.x - WELL.x) * WELL.rise / WELL.run;
      const floor = eye.y < 0 ? -Math.min(WELL.rise, step) : Math.min(WELL.rise, step);
      assert.ok(eye.y > floor + .15, `${name} ${t}: over the steps`);
    }
  }
});

test('every sound of it is heard once, in its own part, and none but their steps before the shin is on his arm', () => {
  for (const hits of [[true], [false, true], [false, false]]) {
    const { room, alex } = setup(), left: boolean[] = [...hits], heard: string[] = [], due: string[] = [], parts = new Set<string>(); let seq = 0, before = room.snapshot(), hand = false;
    for (let n = 0; n < 40 * HZ && before.moment?.kind === 'chase'; n++) {
      const it = before.moment, now = before.tick;
      if (!parts.has(it.part)) { parts.add(it.part); due.push(...RAIL_SOUNDS[it.part].map(([at, name]) => `${it.part} ${at} ${name}`)); }
      if (it.marks?.some((mark) => mark.hit === undefined && mark.at === now) && left.shift()) room.chaseAct('p0', { part: it.part, at: now });
      room.input('p0', { x: 0, z: 0, yaw: alex.pose.yaw, seq: ++seq }); room.input('p1', { x: 0, z: 0, yaw: 0, seq });
      room.tick(); const next = room.snapshot(), part = next.moment?.kind === 'chase' ? next.moment.part : '';
      for (const [at, name] of railSounds(before, next)) { heard.push(`${part} ${at} ${name}`); if (!hand && name !== 'stairStep') { hand = true; assert.ok(part === 'trip' && at >= .2, `${name} at ${at}`); } }
      before = next;
    }
    assert.deepEqual(heard, due);
  }
});

test('the baked left arm crosses the gap, the shin stops, the hips go on, and the kick recoils', async () => {
  const { load } = await import('./model-file.ts');
  const { RAIL_FILES, readClips } = await import('../shared/players/slaps.ts');
  const { Vector3 } = await import('three');
  const actor = async (who: 'alex' | 'sebi') => {
    const path = who === 'alex' ? '../shared/players/phone/alex.glb' : '../shared/sebi/phone/sebi.glb';
    const { scene } = await load(new URL(path, import.meta.url).href);
    const clips = readClips((await load(RAIL_FILES[who])).animations);
    return (name: string, t: number, bone: string) => {
      for (const track of clips.get(name)!) {
        const node = scene.getObjectByName(track.bone)!;
        if (track.what === 'position') node.position.fromArray(track.at(t));
        else node.quaternion.fromArray(track.at(t)).normalize();
      }
      return scene.getObjectByName(bone)!.getWorldPosition(new Vector3());
    };
  };
  const alex = await actor('alex'), sebi = await actor('sebi');
  const hand = sebi('RailTrip', .29, 'LeftHand');
  assert.ok(hand.x < -.14 && hand.z > .47 && hand.z < .73);
  assert.ok(sebi('RailTrip', .29, 'RightHand').x > .1);
  assert.ok(alex('RailTrip', .58, 'Hips').z - alex('RailTrip', .19, 'Hips').z > .12);
  assert.ok(Math.abs(alex('RailTrip', .58, 'LeftFoot').z - alex('RailTrip', .25, 'LeftFoot').z) < .085);
  assert.ok(alex('RailKick', .36, 'LeftToes').x > 0);
  assert.ok(alex('RailKick', .63, 'LeftFoot').x < -.18);
  assert.ok(sebi('RailKick', .57, 'Head').x - sebi('RailKick', .36, 'Head').x > .31);
  assert.ok(alex('RailVault', .59, 'Hips').y > 1.7);
  assert.ok(alex('RailVault', 1.54, 'Hips').y < -.25);
  assert.ok(alex('RailFall', 1.55, 'RightFoot').y < alex('RailFall', 1.55, 'LeftFoot').y - .07);
});

type Deep = Inside & { round: { elapsed: number }; climb?: { floor: number; hello?: number; odd: string[]; walk?: { way: string; turned: boolean; under: Set<unknown> } }; moments: { note(now: number, by: string): void }; again(n: number): { ok: boolean }; phase: string; gate: boolean };
/** Floor 23 is done, they stand at the stairs, `who` has the thermostat. */
function down(who: string, characters: string[]) {
  const room = new Room('DOWN', Date.now, { ejects: false }), inside = room as unknown as Deep;
  characters.forEach((c, i) => { room.join('p' + i, 'DOWN'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  (inside as unknown as { rhythm: Rhythm }).rhythm = new Rhythm(['rail']);
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!; let seq = 0;
  const run = (n: number) => { while (n--) { characters.forEach((_, i) => room.input('p' + i, { x: 0, z: 0, yaw: 0, seq: ++seq })); room.tick(); } };
  inside.round.temperature = ACTS.horror; run(1);
  session(who).carrying = 'thermostat'; inside.red.thermostat = 'carried'; inside.snatch(session(who)); run(SNATCH.stillTicks + 1);
  for (let f = 1; f <= TOP; f++) inside.arrive(f);
  const ready = () => { inside.climb!.odd = []; inside.climb!.hello ??= inside.round.elapsed; (inside as unknown as { closed: string[] }).closed.push(FRONT_OPEN); session(who).carrying = 'thermostat'; inside.red.thermostat = 'carried'; };
  const place = () => characters.forEach((c, i) => { Object.assign(session(c).pose, { x: 9 + i * .6, z: 12.2 }); });
  const step = (c: string, by: number) => { Object.assign(session(c).pose, { x: WELL.x + by, z: WELL.middle + .6 }); run(1); };
  const play = (...hits: boolean[]) => { const parts: string[] = []; for (let n = 0; n < 40 * HZ; n++) { const it = room.snapshot().moment, now = room.snapshot().tick; if (it?.kind !== 'chase') break; if (parts.at(-1) !== it.part) parts.push(it.part); if (it.marks?.some((m) => m.hit === undefined && m.at === now) && hits.shift()) room.chaseAct('p' + characters.indexOf(it.who), { part: it.part, at: now }); run(1); } return parts; };
  ready(); place(); run(61 * HZ); ready(); place(); run(1);
  return { room, inside, session, run, step, play };
}

test('it begins by itself on the way down from floor 23, for whoever carries the thermostat, once', () => {
  const t = down('rada', ['alex', 'rada']);
  t.step('alex', 1);
  assert.equal(t.inside.climb!.walk?.way, 'down', 'they are on their way');
  assert.equal(t.room.snapshot().moment, undefined, 'not for somebody without it');
  t.step('rada', 1);
  const it = t.room.snapshot().moment;
  assert.ok(it?.kind === 'chase' && it.id === 'rail' && it.who === 'rada');
  t.play(true, true);
  assert.equal(t.inside.climb!.floor, HOME);
  assert.ok(!t.session('rada').ghost && t.session('rada').carrying === 'thermostat');
  assert.ok(t.session('rada').pose.x < WELL.x, 'she stands on the landing at home');
  t.run(5);
  assert.equal(t.room.snapshot().moment, undefined, 'once');
});
test('missed twice: dead, and the way back is to floor 23 with everything found and the thermostat in hand', () => {
  const t = down('alex', ['alex']);
  t.step('alex', 1);
  t.play();
  assert.ok(t.session('alex').ghost);
  assert.equal((t.room as unknown as { lastDeath: Record<string, string> }).lastDeath.alex, 'rail', 'the leg, at the party');
  for (let i = 0; i < 60 * HZ && t.inside.phase !== 'lost'; i++) t.run(1);
  assert.equal(t.inside.phase, 'lost');
  assert.ok(t.inside.again(0).ok);
  assert.equal(t.inside.climb!.floor, TOP);
  assert.equal(t.session('alex').carrying, 'thermostat');
  t.run(61 * HZ);
  Object.assign(t.session('alex').pose, { x: 9, z: 12.2 }); t.run(1);
  assert.ok(t.inside.gate, 'the way down is free');
});
