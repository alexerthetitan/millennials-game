import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Scares, type Phone, type ScareStage } from '../server/scares.ts';
import { apart, Shades } from '../server/shades.ts';
import { HZ, SCARES, SHADES, type Character } from '../shared/constants.ts';
import { heaters, landmarks, onStairs, roomAt, type RoomId } from '../shared/level/apartment.ts';
import { onCamera } from '../shared/level/cameras.ts';
import { containers, frontPoint } from '../shared/level/items.ts';
import { useLayout } from '../shared/level/layout.ts';
import { facing, MIRRORS } from '../shared/level/mirrors.ts';
import { blocked, distanceTo, hideSpots } from '../shared/level/motion.ts';
import { clearLine } from '../shared/level/plush.ts';
import { offMiddle, SHADE_SPOTS, shadeAim, shadeAt, shadeSpot } from '../shared/level/shades.ts';

// M-033 B: the black silhouette, on Xer's layout, where its spots were placed.
useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
function dice(seed: number) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
}
const P = landmarks.patrol, HOME: RoomId[] = ['living', 'kitchen', 'bath', 'sebi', 'gaming', 'bath2', 'hall'];
const floor: { x: number; z: number }[] = [];
for (let x = .4; x < 12.6; x += .2) for (let z = .4; z < 12.2; z += .2) {
  const at = { x, z };
  if (!blocked(at, []) && !onStairs(at) && Object.values(P).some((p) => Math.hypot(p.x - x, p.z - z) < 5 && (clearLine(p, at, [])))) floor.push(at);
}

test('the spots: two or more in every room and four in the hall, on free floor, never before an item, a radiator or a hiding place', () => {
  assert.equal(new Set(SHADE_SPOTS.map((s) => s.id)).size, SHADE_SPOTS.length);
  for (const room of HOME) assert.ok(SHADE_SPOTS.filter((s) => s.room === room).length >= (room === 'hall' ? 4 : 2), room);
  for (const spot of SHADE_SPOTS) {
    if (spot.mirror || spot.window) continue;
    // What slides past is hidden at both ends, and is not there long enough to be before anything.
    if (spot.to) continue;
    assert.equal(roomAt(spot), spot.room, spot.id);
    assert.ok(!blocked(spot, []) || spot.door, spot.id + ' is free');
    assert.ok(Math.min(...heaters.map((h) => distanceTo(spot, h.box))) > .55, spot.id + ' radiator');
    // M-080's curtains hang beside two of them: it is gone before anybody gets there (SHADES.near).
    assert.ok(Math.min(...hideSpots.filter((h) => h.kind !== 'curtain').map((h) => distanceTo(spot, h.box))) > .6, spot.id + ' hiding place');
    assert.ok(Math.min(...containers.map((c) => { const at = frontPoint(c); return Math.hypot(at.x - spot.x, at.z - spot.z); })) > .55, spot.id + ' item');
    if (spot.tv) assert.ok(onCamera(spot.room, spot, 1.6, 1) && onCamera(spot.room, spot, .9, 1), spot.id + ' in the picture');
  }
  // Every one of them can be seen from somewhere, four metres away.
  for (const spot of SHADE_SPOTS) if (!spot.mirror && !spot.tv) assert.ok(floor.some((eye) => {
    const closed = spot.door ? [spot.door] : [], aim = shadeAim(spot, eye, closed);
    return aim && Math.hypot(aim.x - eye.x, aim.z - eye.z) > SHADES.near + .4 && clearLine(eye, aim, closed) && (!spot.to || !clearLine(eye, spot, closed) && !clearLine(eye, spot.to, closed));
  }), spot.id + ' can be seen');
});

test('200 rounds: 2 to 4 sightings, far apart, only in his calm phase, never near him, never two at once, some of them before a scare', () => {
  const random = dice(77), count: Record<string, number> = {}, sizes = [0, 0, 0, 0, 0];
  let before: Shades | undefined, earlier: Scares | undefined, tv = 0, all = 0, hits = 0, marked = 0, omens = 0, repeated = 0, late = 0;
  for (let n = 0; n < 200; n++) {
    const shades: Shades = new Shades(before, random), scares: Scares = new Scares(earlier, random), old = before?.seen.map((s) => s.spot) ?? [];
    before = shades; earlier = scares;
    const flip = 5000, span = (lo: number, hi: number) => Math.round((lo + random() * (hi - lo)) * HZ), ids: Character[] = ['alex', 'rada', 'marica', 'klax'];
    const people = ids.map((who): Phone & { until: number } => ({ who, ...P.living, yaw: 0, busy: false, until: 0 }));
    let sebi = { ...P.hall }, cycle = 'calm', until = flip + span(30, 60), moves = 0, open: { n: number; to?: Character } | undefined, closed: string[] = [];
    for (let now = flip; now < flip + 420 * HZ; now++) {
      for (const p of people) {
        p.yaw += Math.sin(now / 37 + p.x) * .04;
        if (now < p.until) continue;
        p.busy = random() < .2; p.hidden = cycle === 'hunt' && random() < .4 ? 'sebiBed' : undefined; p.until = now + span(3, 12);
        Object.assign(p, floor[Math.floor(random() * floor.length)], { yaw: random() * 6.28 });
      }
      if (now >= moves) { sebi = { ...P[HOME[Math.floor(random() * HOME.length)]] }; moves = now + span(8, 25); closed = ['bath', 'kitchen', 'sebi', 'living'].filter(() => random() < .25); }
      if (now >= until) { cycle = cycle === 'calm' ? 'hunt' : 'calm'; until = now + (cycle === 'calm' ? span(35, 60) : span(20, 35)); }
      const stage: ScareStage = { now, act: 3, flipTick: flip, calm: cycle === 'calm', late: false, sebi, bound: sebi, stays: moves - now, staring: false, phones: people, away: [], closed, open: () => true };
      shades.tick(stage, scares);
      for (const { to, shade } of shades.take()) {
        if (shade.spot === undefined) { assert.equal(open?.n, shade.n); assert.equal(open?.to, to); open = undefined; continue; }
        assert.equal(open, undefined, 'beside another one');
        open = { n: shade.n, to };
        const spot = shadeSpot(shade.spot)!, me = people.find((p) => p.who === to);
        assert.ok(cycle === 'calm' && !scares.quiet(now) && now >= flip + SHADES.gap[0]);
        assert.ok(apart(sebi, spot.room, shadeAt(spot)) && roomAt(sebi) !== spot.room);
        if (!to) { tv++; assert.ok(shade.ticks! >= SHADES.shown[0] && shade.ticks! <= SHADES.shown[1] && spot.tv && !people.some((p) => roomAt(p) === spot.room)); }
        else {
          assert.ok(me && !me.busy && !me.hidden && !clearLine(me, sebi, closed), 'they do not see him');
          if (spot.mirror) assert.ok(facing(me, MIRRORS.find((m) => m.room === spot.room)!, SCARES.reach, SCARES.cone));
          else {
            const aim = shadeAim(spot, me, closed)!, off = offMiddle(me, aim);
            assert.ok(Math.hypot(aim.x - me.x, aim.z - me.z) >= SHADES.near && (spot.to ? off <= SHADES.sight : off >= SHADES.aside), 'not before their eyes');
          }
        }
        count[spot.id] = (count[spot.id] ?? 0) + 1; all++;
        if (old.includes(spot.id)) repeated++;
      }
      if (open) { assert.equal(cycle, 'calm', 'a hunt ends it at once'); assert.notEqual(roomAt(sebi), shadeSpot(shades.seen.at(-1)!.spot)!.room); }
      scares.tick(shades.on ? { ...stage, calm: false } : stage);
      scares.take();
    }
    const { seen } = shades;
    sizes[seen.length]++; hits += scares.hits.length; marked += seen.filter((s) => s.omen).length;
    assert.equal(new Set(seen.map((s) => s.spot)).size, seen.length, 'no spot twice');
    for (const [i, one] of seen.entries()) {
      assert.ok(one.until - one.from <= SHADES.stay + 1);
      if (i) assert.ok(one.from - seen[i - 1].until >= SHADES.gap[0]);
      if (scares.hits.some((hit) => hit.tick - one.until <= 20 * HZ && hit.tick > one.until)) omens++;
    }
    if (!seen.length || seen[0].from > flip + 120 * HZ) late++;
  }
  console.log(`# 200 rounds: ${all} sightings (rounds with 0-4: ${sizes.join(' ')}), ${tv} on the TV, ${omens} within 20 s before one of the ${hits} scares (${marked} meant to be), ${repeated} where one was the round before, ${late} rounds with none in the first 2 minutes; ${JSON.stringify(count)}`);
  assert.ok(sizes.every((_, i) => i <= SHADES.round[1]) && sizes[2] + sizes[3] + sizes[4] > 180);
  assert.ok(tv / all > .25 && tv / all < .42, `${tv} of ${all} on the TV`);
  // The card's one in five would need more scares than a round has: it is a third of the scares or more instead.
  assert.ok(omens / all < .28 && omens / hits > .3, `${omens} of ${all} before one of ${hits} scares`);
  assert.ok(late > 0 && Object.keys(count).length >= 18);
});

test('a hunt ends it, and so does taking hold of something; switched-off scares keep it', () => {
  const shades = new Shades(undefined, dice(3)), scares = new Scares(undefined, dice(4));
  scares.on = false;
  shades.force = 'hall-east';
  const alex: Phone = { who: 'alex', x: 8.2, z: 5.2, yaw: Math.PI + .5, busy: false };
  const stage = (now: number, more: Partial<ScareStage> = {}): ScareStage => ({ now, act: 3, flipTick: 0, calm: true, late: false, sebi: { ...P.living }, bound: { ...P.living }, stays: 999, staring: false, phones: [alex], away: [], closed: [], open: () => false, ...more });
  let now = 0;
  const appear = () => { for (let i = 0; i < 4000 && !shades.on; i++) shades.tick(stage(++now), scares); assert.ok(shades.on, 'it comes'); shades.take(); };
  appear();
  shades.tick(stage(++now, { calm: false }), scares);
  assert.ok(!shades.on && shades.take()[0].shade.spot === undefined);
  appear();
  alex.busy = shades.take().length === 0 && !!shades.seen.at(-1)!.who;
  shades.tick(stage(++now), scares);
  if (alex.busy) assert.ok(!shades.on);
});
