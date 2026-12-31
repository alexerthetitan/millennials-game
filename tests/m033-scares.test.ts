import assert from 'node:assert/strict';
import test from 'node:test';
import { bloodAt } from '../client/blood.ts';
import { HIT, reflected, through } from '../client/omens.ts';
import { planOf, shotAt, veil } from '../host/omens.ts';
import { FALSES, HITS, KINDS, PLACES, Scares, type Phone, type ScareStage } from '../server/scares.ts';
import { HZ, SCARES, type Character } from '../shared/constants.ts';
import { landmarks, roomAt, type RoomId } from '../shared/level/apartment.ts';
import { facing, MIRRORS } from '../shared/level/mirrors.ts';
import { blocked, hideSpots, spotRoom, standSpot as standing } from '../shared/level/motion.ts';
import type { Omen, Scare } from '../shared/protocol.ts';

// M-033 B: the scare director. The same numbers every run.
function dice(seed: number) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
}
const P = landmarks.patrol, HOME: RoomId[] = ['living', 'kitchen', 'bath', 'sebi', 'gaming', 'bath2', 'hall'];
const SPOTS = hideSpots.filter((s) => !s.id.startsWith('red') && spotRoom.get(s.id) !== 'andrei').map((s) => s.id);
const stands = new Map(hideSpots.map((s) => [s.id, standing(s.id, P[spotRoom.get(s.id)! as keyof typeof P] ?? P.hall)]));
const standSpot = (id: string, _from?: unknown) => stands.get(id)!;
const glass = (room: RoomId) => { const m = MIRRORS.find((g) => g.room === room)!; return { x: m.x + m.way.x * 1.2, z: m.z + m.way.z * 1.2, yaw: Math.atan2(m.way.x, m.way.z) }; };

interface Told { to?: Character; omen: Omen; tick: number; stage: ScareStage }
/** A round's act 3 with players who wander, look into mirrors, hide and get caught, and a Sebi who is calm, hunts and stares. */
function round(scares: Scares, random: () => number, minutes = 7) {
  scares.hid = 1;
  const flip = 5000, told: Told[] = [], span = (lo: number, hi: number) => Math.round((lo + random() * (hi - lo)) * HZ);
  const who: Character[] = ['alex', 'rada', 'marica', 'klax'];
  const people = who.map((name): Phone & { until: number; front: number; turns: boolean } => ({ who: name, ...P.living, yaw: 0, busy: false, until: 0, front: 0, turns: false }));
  let sebi = { ...P.hall }, cycle = 'calm', until = flip + span(30, 60), moves = 0, held: { who: Character; until: number } | undefined, check: { spot: string; until: number } | undefined, staring = 0;
  const closed: string[] = [];
  for (let now = flip; now < flip + minutes * 60 * HZ; now++) {
    for (const p of people) {
      p.held = held?.who === p.who;
      if (p.held) { p.busy = true; continue; }
      // Half of those at a mirror look over their shoulder every few seconds.
      if (p.turns) p.yaw = p.front + (now % 80 >= 60 ? 2.5 : 0);
      if (now < p.until) continue;
      p.hidden = undefined;
      p.busy = random() < .2;
      p.until = now + span(3, 14);
      const room = HOME[Math.floor(random() * HOME.length)];
      Object.assign(p, P[room], { yaw: random() * 6.28, turns: false });
      if (random() < .35 && MIRRORS.some((m) => m.room === room)) Object.assign(p, glass(room), { busy: false, front: glass(room).yaw, turns: random() < .5 });
      if (cycle === 'hunt' && random() < .5) { const spot = SPOTS[Math.floor(random() * SPOTS.length)]; Object.assign(p, standSpot(spot, p), { hidden: spot, busy: false, turns: false }); }
    }
    if (now >= moves && !held && !check) { sebi = { ...P[HOME[Math.floor(random() * HOME.length)]] }; moves = now + span(5, 20); }
    if (now >= until) { cycle = { calm: 'signs', signs: 'hunt', hunt: 'release', release: 'calm' }[cycle]!; until = now + ({ calm: span(35, 60), signs: span(4, 6), hunt: span(20, 35), release: span(5, 10) })[cycle]!; if (cycle === 'hunt' && random() < .3) staring = now + 50; }
    if (held && now >= held.until) held = undefined;
    const stage = (): ScareStage => ({ now, act: 3, flipTick: flip, calm: (cycle === 'calm' || cycle === 'release') && !held && !check, late: false, sebi, off: people.every((p) => !p.hidden || Math.hypot(p.x - sebi.x, p.z - sebi.z) >= SCARES.gone), bound: sebi, stays: held || check ? 0 : Math.max(0, moves - now), staring: now < staring, check: check?.spot,
      phones: people.map((p) => ({ ...p })), away: [], closed, open: () => true });
    if (cycle === 'hunt' && !held && !check) {
      const spot = people.find((p) => p.hidden && random() < .002)?.hidden, out = people.find((p) => !p.hidden && random() < .0006);
      if (spot) { check = { spot, until: now + 70 }; for (const p of people) if (p.hidden === spot) p.until = Math.max(p.until, now + span(8, 25)); sebi = { ...standSpot(spot, sebi) }; }
      else if (out) { held = { who: out.who, until: now + span(4, 12) }; out.held = out.busy = true; scares.caught(out.who, random() < .2, stage()); }
    }
    if (check && now >= check.until) {
      const { spot } = check; check = undefined;
      scares.passed(people.filter((p) => p.hidden === spot).map((p) => p.who), spot, stage());
      moves = now + 40;
    }
    scares.tick(stage());
    for (const { to, omen } of scares.take()) told.push({ to, omen, tick: now, stage: stage() });
  }
  return { flip, told };
}

test('200 rounds (M-112): each of the four once, always the same way, a minute apart, never in a forbidden moment, no false alarms', () => {
  const random = dice(33), count: Record<string, number> = {}, variants: Record<string, number> = {};
  let before: Scares | undefined, hits = 0;
  for (let n = 0; n < 200; n++) {
    const scares: Scares = new Scares(before, random), { flip, told } = round(scares, random, 5 + random() * 5);
    before = scares;
    hits += scares.hits.length;
    assert.ok(scares.hits.length <= PLACES - 1 && !scares.falses.length);
    assert.equal(new Set(scares.hits.map((h) => h.id)).size, scares.hits.length, 'one of each');
    for (const hit of scares.hits) {
      const kind = hit.id as Scare;
      count[kind] = (count[kind] ?? 0) + 1; variants[kind + '/' + hit.variant] = (variants[kind + '/' + hit.variant] ?? 0) + 1;
      assert.ok(hit.tick >= flip + SCARES.flipTicks);
      const own = scares.clock.findIndex((c) => c.by === hit.id && c.tick === hit.tick);
      // His own catch is what scare 2 belongs to.
      const earlier = scares.clock.slice(0, own).filter((c) => !(kind === 'caught' && c.by === 'catch' && hit.tick - c.tick <= SCARES.walk[1])).at(-1)!;
      assert.ok(hit.tick - earlier.tick >= (kind === 'hiding' ? SCARES.apart : SCARES.gap), `${kind} ${(hit.tick - earlier.tick) / HZ} s after ${earlier.by}`);
    }
    const builds = new Map(told.filter((t) => t.omen.step === 'build').map((t) => [t.omen.n, t]));
    let open: number | undefined;
    for (const { to, omen, stage } of told) {
      // One at a time: a build-up ends before the next begins, and always for the same screen.
      if (omen.step === 'build') { assert.equal(open, undefined); open = omen.n; } else if (omen.step !== 'hush') open = undefined;
      assert.equal(!to, omen.scare === 'tv');
      assert.equal(builds.get(omen.n)?.to, to);
      if (omen.step === 'fade') assert.ok((FALSES[omen.scare] as readonly string[]).includes(omen.variant!));
      if (omen.step !== 'hit') continue;
      assert.ok((HITS[omen.scare] as readonly string[]).includes(omen.variant!));
      const me = stage.phones.find((p) => p.who === to);
      if (omen.scare === 'mirror' || omen.scare === 'tv') assert.ok(stage.calm, 'only while he is calm');
      if (omen.scare === 'tv') assert.ok(roomAt(stage.sebi) === omen.room && !stage.phones.some((p) => roomAt(p) === omen.room), 'the TV never lies');
      if (omen.scare === 'tv') assert.ok(stage.stays >= (planOf(omen.variant!).at(-1)!.from + .05) * HZ, 'he is there to the end of it');
      if (omen.scare === 'mirror') {
        assert.ok(!me!.busy && !me!.hidden && Math.hypot(me!.x - stage.sebi.x, me!.z - stage.sebi.z) >= SCARES.away);
        assert.ok(facing(me!, MIRRORS.find((m) => m.room === omen.room)!, SCARES.reach, SCARES.cone) && !stage.phones.some((p) => p !== me && roomAt(p) === roomAt(me!)));
      }
      if (omen.scare === 'hiding') assert.ok(me!.hidden === omen.spot && Math.hypot(me!.x - stage.sebi.x, me!.z - stage.sebi.z) >= SCARES.gone);
      if (omen.scare === 'caught') assert.ok(me!.held);
    }
  }
  console.log(`# 200 rounds: ${hits} hits (${JSON.stringify(count)}); ${JSON.stringify(variants)}`);
  for (const kind of KINDS) assert.ok(count[kind] >= 50, kind + ' appears');
  assert.ok(variants['caught/grab'] && variants['mirror/behind'] === count.mirror && variants['tv/full'] >= .8 * count.tv, 'the same one of its kind');
});

test('switched off: nothing hits; the next round keeps the switch', () => {
  const random = dice(5);
  let scares = new Scares(undefined, random);
  scares.on = false;
  for (let n = 0; n < 20; n++) {
    round(scares, random);
    assert.equal(scares.hits.length, 0);
    scares = new Scares(scares, random);
    assert.equal(scares.on, false);
  }
});

test('M-112: the TV waits for the eyes, the mirror for the TV; a minute from what others showed', () => {
  const at = (story: ScareStage['story'], spaced = true) => {
    const scares = new Scares(undefined, dice(1)), first: Record<string, number> = {};
    for (let now = 0; now < 500 * HZ; now++) {
      // Half the time alone at a mirror, half the time in the kitchen; Sebi stands in the gaming room.
      const phone: Phone = { who: 'alex', ...(now % (40 * HZ) < 20 * HZ ? glass('bath') : { ...P.kitchen, yaw: 0 }), busy: false };
      scares.tick({ now, act: 3, flipTick: 0, calm: true, late: false, stays: 999, bound: P.gaming, sebi: P.gaming, staring: false, phones: [phone], away: [], closed: [], open: () => false, story, spaced });
    }
    for (const hit of scares.hits) first[hit.id] = hit.tick;
    return first;
  };
  const eyes = 100 * HZ, seen = at({ eyes, red: false });
  assert.ok(seen.tv > eyes && seen.mirror >= seen.tv + SCARES.gap, JSON.stringify(seen));
  assert.ok(at({ red: false }).tv >= SCARES.noEyes, 'nobody ever saw them');
  assert.deepEqual(at({ eyes, red: false }, false), {});
});

test('nothing on the last landing, and nothing from the end of floor 2 on', () => {
  const random = dice(9), scares = new Scares(undefined, random);
  const spot = 'sebiBed', at = standSpot(spot, P.sebi), flip = 100;
  const stage = (now: number, more: Partial<ScareStage> = {}): ScareStage => ({ now, act: 3, flipTick: flip, calm: true, late: false, sebi: { ...P.living }, bound: { ...P.living }, stays: 999, staring: false,
    phones: [{ who: 'alex', ...at, yaw: 0, busy: false, hidden: spot }], away: [], closed: [], open: () => false, ...more });
  scares.tick(stage(flip));
  scares.held = true;
  for (let now = flip; now < flip + 400 * HZ; now++) {
    if (now % 600 === 0) { scares.passed(['alex'], spot, stage(now)); scares.caught('alex', false, stage(now, { phones: [{ who: 'alex', ...at, yaw: 0, busy: true, held: true }] })); }
    scares.tick(stage(now));
  }
  scares.held = false;
  for (let now = flip + 400 * HZ; now < flip + 800 * HZ; now++) {
    if (now % 600 === 0) scares.passed(['alex'], spot, stage(now, { late: true, calm: false }));
    scares.tick(stage(now, { late: true, calm: false }));
  }
  assert.ok(!scares.hits.length && !scares.falses.length && !scares.take().length);
});

test('the dev switch: the named scare or false alarm, without the clocks', () => {
  for (const scare of KINDS) for (const variant of [...HITS[scare], ...FALSES[scare]]) {
    const random = dice(3), scares = new Scares(undefined, random);
    scares.force = { scare, variant };
    const spot = variant === 'face' ? 'sebiBed' : 'livingWardrobe', far = { ...P.gaming }, seen: Omen[] = [];
    for (let now = 100; now < 700; now++) {
      const phone: Phone = scare === 'mirror' ? { who: 'alex', ...glass('bath'), busy: false } : scare === 'tv' ? { who: 'alex', ...P.living, yaw: 0, busy: false }
        : scare === 'hiding' ? { who: 'alex', ...standSpot(spot, P.living), yaw: 0, busy: false, hidden: spot } : { who: 'alex', ...P.living, yaw: 0, busy: true, held: now >= 200 && now < 400 };
      if (scare === 'mirror' && now % 80 > 60) phone.yaw += 2;
      const stage: ScareStage = { now, act: 3, flipTick: 100, calm: scare === 'mirror' || scare === 'tv', late: false, stays: 999, bound: far, sebi: far, staring: false, phones: [phone], away: [], closed: [], open: () => true };
      scares.tick(stage);
      if (now === 200 && scare === 'caught') scares.caught('alex', variant === 'ghost', stage);
      if (now === 200 && scare === 'hiding') scares.passed(['alex'], spot, stage);
      seen.push(...scares.take().map((t) => t.omen));
    }
    assert.ok(seen.some((o) => o.variant === variant && o.step === ((FALSES[scare] as readonly string[]).includes(variant) ? 'fade' : 'hit')), scare + '/' + variant + ' ' + JSON.stringify(seen.slice(0, 4)));
  }
});

test('the mirrors: before each of them, on every floor there is, he stands where the glass shows him, beside their own reflection', () => {
  let places = 0, doorways = 0;
  for (const mirror of MIRRORS) for (let far = .7; far <= SCARES.reach; far += .1) for (let aside = -.3; aside <= .3; aside += .1) {
    const { way } = mirror, eye = { x: mirror.x + way.x * far - way.z * aside, z: mirror.z + way.z * far + way.x * aside };
    const look = { ...eye, yaw: Math.atan2(-(mirror.x - eye.x), -(mirror.z - eye.z)) };
    if (roomAt(eye) !== mirror.room || blocked(eye, []) || !facing(look, mirror, SCARES.reach, SCARES.cone)) continue;
    for (const variant of ['behind', 'doorway'] as const) {
      const at = reflected(look, mirror, variant, []), cross = through(eye, mirror, at);
      places++;
      if (Math.abs(cross) < mirror.half && Math.abs(cross - through(eye, mirror, eye)) > .07) doorways++;
      assert.ok((at.x - eye.x) * way.x + (at.z - eye.z) * way.z > .05, 'behind them');
    }
  }
  assert.ok(places > 60 && doorways / places > .95, `${doorways} of ${places}`);
  const eye = { ...glass('bath') };
  assert.equal(facing(eye, MIRRORS[0], SCARES.reach, SCARES.cone), true);
  assert.equal(facing({ ...eye, yaw: eye.yaw + 1 }, MIRRORS[0], SCARES.reach, SCARES.cone), false, 'looks away');
  assert.equal(facing({ ...eye, x: 7.6 }, MIRRORS[0], SCARES.reach, SCARES.cone), false, 'from behind the glass');
});

test('the hits are short: under a second each, one cut before him on the TV, a smooth fade with the calm switch', () => {
  assert.ok(Object.values(HIT).every((seconds) => seconds < 1));
  for (const variant of [...HITS.tv, ...FALSES.tv]) {
    const plan = planOf(variant), lens = plan.filter((p) => p.shot === 'lens');
    assert.equal(lens.length, (HITS.tv as readonly string[]).includes(variant) ? 1 : 0, variant);
    for (const part of lens) assert.ok(plan[plan.indexOf(part) + 1].from - part.from < 1 && plan[plan.indexOf(part) - 1]?.shot !== 'snow'); // M-211: no snow says he is coming
    assert.equal(plan.at(-1)!.shot, 'live');
    // Black by the time the picture changes, and never a jump.
    for (let t = 0, last = 0; t < 3; t += .01) {
      const now = veil(plan, t);
      assert.ok(Math.abs(now - last) < .08, `${variant} at ${t.toFixed(2)}`);
      if (shotAt(plan, t).shot !== shotAt(plan, t + .01).shot) assert.ok(now > .9 || shotAt(plan, t).shot !== 'snow');
      last = now;
    }
  }
});

test('the blood before the last face: only the edges, no splash and no flash', () => {
  for (let t = 0; t < 2; t += .05) { const look = bloodAt(t, undefined, false, true); assert.ok(look.splash === 0 && look.flash === 0); }
  assert.ok(bloodAt(HIT.close, undefined, false, true).edge > .95);
});
