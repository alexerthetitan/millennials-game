// M-056, floor 1: four plush animals. At first they sit on the living room's sofa like toys. Once somebody has been in Sebi's
// room they turn up beside doorways: they walk while no living player has them in view, stand still in the tick one has, and come
// closer each time. The rabbit first, then the others. They touch nothing and nobody; the TV does not count as looking.
import { EYE_HEIGHT, HZ, PLUSH, type Character } from '../shared/constants.ts';
import { doors, landmarks, onStairs, RED, roomAt, stairPoints, type Point, type RoomId } from '../shared/level/apartment.ts';
import { feeds, onCamera } from '../shared/level/cameras.ts';
import { onLayout } from '../shared/level/layout.ts';
import { distanceTo, hideSpots, standSpot } from '../shared/level/motion.ts';
import { clearLine, FAREWELL, HALL_END, headOf, inPicture, mayStand, offItems, offSquares, places, PLUSH_KINDS, PLUSH_SIZE, seatOf, SEBI_HALL, SEBI_ROOM,
  type Place, type PlushKind, type PlushPose } from '../shared/level/plush.ts';
import type { PlushView } from '../shared/protocol.ts';
import { route } from './navigation.ts';

/** Who is in the round and no ghost. `looks`: connected and not hiding: what they have in view stands still. */
export interface Eye extends Point { character: Character; yaw: number; /** How far up or down their phone looks. */ pitch?: number; looks: boolean; /** In a bed or a wardrobe: the place they crawled in from is empty. */ hidden?: boolean }
/** What they need to know of a tick, given by the Room. */
export interface Nursery {
  now: number;
  players: readonly Eye[];
  closed: readonly string[];
  /** Doors still on their way: they hide nothing yet. */
  swinging: readonly string[];
  /** The colours: played until the bathroom opens; a round is shown or run right now. */
  game: boolean;
  round: boolean;
  /** The tick the bathroom opened. */
  done?: number;
  /** Sebi: on the stairs or on the floor; only on his way up yet. */
  hunted: boolean;
  warned: boolean;
  /** All the living are on the landing and may go up. */
  leaving: boolean;
  solo: boolean;
  /** What lies loose on the floor. */
  things: readonly Point[];
}

interface Animal extends Place {
  kind: PlushKind;
  pose: PlushPose;
  /** Where the head looks: to the body's left (radians, as `yaw`), and up. */
  turn: number;
  nod: number;
  /** Metres it has walked: its legs follow from it. */
  step: number;
  /** Which of PLUSH.near its next place keeps to. */
  level: number;
  /** The last tick somebody had it in view, and whether that has been answered. */
  seen: number;
  met: boolean;
  /** Not before this tick does it think of another place. */
  rest: number;
  goal?: Place;
  path: Point[];
  stuck: number;
  /** On its way out of Sebi's. */
  aside?: boolean;
  /** Whom it follows. */
  after?: Character;
}
interface Hop { list: { animal: Animal; to: Place }[]; at: number; scene?: boolean; /** Out of the front doorway, Sebi or not. */ away?: boolean }

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const mm = (v: number) => Math.round(v * 1000) / 1000;
const STEP = PLUSH.speed / HZ, LEAST = PLUSH.near.at(-1)!, NECK = 1.2;

/** The ways Sebi takes: from the front door to each room's middle and each hiding place. */
let ways: Point[] | undefined;
onLayout(() => { ways = undefined; });
export function onHisWay(at: Point) {
  ways ??= [...Object.values(landmarks.patrol), ...hideSpots.map((s) => s.box.x > RED.dx - 1 ? landmarks.patrol.hall : standSpot(s.id, landmarks.patrol.hall))]
    .flatMap((to) => route(stairPoints.arrive[0], to)).filter((p) => !onStairs(p));
  return ways.some((p) => apart(p, at) < .35);
}
/** The doorway this is beside, if any. */
const doorwayOf = (at: Point) => doors.find((d) => distanceTo(at, d.box) < .9)?.id;

export class Plushes {
  private readonly random: () => number;
  readonly animals: Animal[];
  /** Since when they may begin; the rabbit's first place is chosen from `why`. */
  private begun?: number;
  private why?: 'room' | 'late';
  /** The tick the rabbit was there, when the others may come (undefined: not yet), how many are off the sofa. */
  private rabbit?: number;
  private next?: number;
  private out = 0;
  private hop?: Hop;
  private lastHop = -Infinity;
  /** The next one may not be tried before: a dark picture is not to come twice in a row. */
  private again = 0;
  private cut?: PlushView['cut'];
  private scene = false;
  private wasHunted = false;
  /** The last tick each player saw one. */
  private readonly looked = new Map<Character, number>();

  constructor(random: () => number = Math.random) {
    this.random = random;
    this.animals = PLUSH_KINDS.map((kind, i) => ({ kind, ...seatOf(i), pose: 'sit', turn: 0, nod: 0, step: 0, level: 0, seen: -Infinity, met: false, rest: 0, path: [], stuck: 0 }));
  }

  tick(w: Nursery) {
    const { now } = w, eyes = w.players.filter((p) => p.looks), shut = w.closed.filter((id) => !w.swinging.includes(id));
    const seen = (at: Place) => eyes.some((eye) => inPicture(eye, at, shut));
    for (const animal of this.animals) {
      const by = eyes.filter((eye) => inPicture(eye, animal, shut));
      if (!by.length) continue;
      animal.seen = now;
      // On the sofa they are only toys.
      if (animal.pose === 'sit') continue;
      animal.met = true;
      for (const { character } of by) this.looked.set(character, now);
    }
    this.start(w, eyes);
    if (this.hop) { this.carryOut(w, seen); if (this.hop?.scene) return; }
    if (w.leaving && !w.hunted && !this.scene) { this.gather(w, seen); return; }
    if (w.hunted) {
      // He comes through the front door: they are gone from it as soon as nobody looks.
      if (this.scene) { this.disperse(w, seen); return; }
      // Still from the warning on. Whoever stands in his way goes first, while he is on the stairs.
      if (w.warned) for (const animal of this.animals) if (animal.pose !== 'sit' && this.free(animal, now)) this.stepAside(animal, w, seen);
      return;
    }
    if (this.scene) {
      if (!w.leaving) this.disperse(w, seen);
      return;
    }
    if (this.begun === undefined) return;
    if (this.rabbit === undefined) { this.appear(w, seen); return; }
    const rabbit = this.animals[0];
    if (this.next === undefined) {
      if (!rabbit.met && now < this.rabbit + PLUSH.aloneTicks) return;
      this.next = now;
    }
    if (this.out < this.animals.length && now >= this.next) this.join(w, seen);
    for (const animal of this.animals) if (animal.pose !== 'sit' && !this.hop?.list.some((o) => o.animal === animal)) this.live(animal, w, eyes, seen);
  }

  private free(animal: Animal, now: number) { return now >= animal.seen + PLUSH.calmTicks; }

  // ── How it begins ──────────────────────────────────────────────────────────────────────────────────────────────
  private start(w: Nursery, eyes: readonly Eye[]) {
    const swept = this.wasHunted && !w.hunted;
    this.wasHunted = w.hunted;
    if (this.begun !== undefined) return;
    const door = doors.find((d) => d.id === 'sebi')!.box;
    if (eyes.some((p) => roomAt(p) === 'sebi' && p.x <= door.x - PLUSH.inside)) this.why = 'room';
    else if (swept || w.done !== undefined && w.now >= w.done + PLUSH.lateTicks) this.why = 'late';
    if (this.why) this.begun = w.now;
  }

  /** The rabbit's first place: Sebi's door; or, when nobody went in there, the door of a room somebody is in, or the hall's end. */
  private firstPlace(w: Nursery, seen: (at: Place) => boolean): Place | undefined {
    if (this.why === 'room') return w.game ? SEBI_ROOM : SEBI_HALL;
    const near = w.players.filter((p) => !onStairs(p)).map(roomAt);
    const spots = places(w.closed).spots.filter((p) => !w.game || offSquares(p)), good = (p: Place) => !seen(p) && this.clearOf(p, w);
    return spots.find((p) => p.door && near.includes(p.door as RoomId) && good(p)) ?? (!w.game && good(HALL_END) ? HALL_END : spots.find((p) => p.door && good(p)));
  }

  private appear(w: Nursery, seen: (at: Place) => boolean) {
    // Never into a round of colours that is shown or run.
    if (w.round) return;
    const rabbit = this.animals[0], to = this.firstPlace(w, seen);
    if (!to || seen(to) || !this.clearOf(to, w) || !this.free(rabbit, w.now)) return;
    this.leap([{ animal: rabbit, to }], w.now);
  }

  /** The bear, the cat, the lamb: each at a doorway where none is yet. */
  private join(w: Nursery, seen: (at: Place) => boolean) {
    const animal = this.animals[this.out];
    if (!this.free(animal, w.now)) return;
    const taken = this.animals.filter((a) => a.pose !== 'sit').map((a) => doorwayOf(a.goal ?? a));
    const spots = places(w.closed).spots.filter((p) => this.fits(p, animal, w) && !seen(p));
    const to = this.pick(spots.filter((p) => p.door && !taken.includes(p.door))) ?? this.pick(spots.filter((p) => !taken.includes(doorwayOf(p))));
    if (to) this.leap([{ animal, to }], w.now);
  }
  private pick<T>(list: readonly T[]): T | undefined { return list[Math.floor(this.random() * list.length)]; }

  // ── There at once: from the sofa, between two rooms while the colours are played, into the front doorway ────────
  private leap(list: Hop['list'], now: number, scene = false, away = false) {
    if (this.hop || now < this.again) return false;
    this.again = now + 2 * HZ;
    this.hop = { list, at: now + PLUSH.cutTicks, scene, away };
    // Nobody sees one vanish on the TV: the pictures that have the old or the new place go dark first.
    const all = list.flatMap(({ animal, to }) => [animal, to]);
    const rooms = feeds.map((feed) => feed.id).filter((id) => all.some((at) => id === RED.door ? scene || distanceTo(at, { x: 7.4, z: 9.2, w: .9, d: 1.1 }) < .2
      : roomAt(at) === id || [.15, .8].some((y) => onCamera(id, at, y, 1.1))));
    this.cut = { tick: now, rooms };
    return true;
  }

  private carryOut(w: Nursery, seen: (at: Place) => boolean) {
    const { list, at, scene, away } = this.hop!;
    const off = list.some(({ animal, to }) => !this.free(animal, w.now) || seen(to) || !scene && !this.clearOf(to, w))
      || w.hunted && !away || (scene ? !w.leaving : list.some(({ animal, to }) => w.round && animal === this.animals[0] && animal.pose === 'sit' || w.game && !offSquares(to)));
    if (off) { this.hop = undefined; return; }
    if (w.now < at) return;
    this.hop = undefined;
    this.lastHop = w.now;
    for (const { animal, to } of list) {
      if (animal.pose === 'sit') {
        if (animal === this.animals[0] && !scene) { this.rabbit = w.now; }
        else this.next = w.now + PLUSH.gapTicks;
        this.out = Math.max(this.out, this.animals.indexOf(animal) + 1);
      }
      this.settle(animal, to, w);
    }
    if (scene) this.scene = true;
  }

  // ── Afterwards ─────────────────────────────────────────────────────────────────────────────────────────────────
  private live(animal: Animal, w: Nursery, eyes: readonly Eye[], seen: (at: Place) => boolean) {
    const { now } = w;
    if (!this.free(animal, now)) return;
    if (animal.met) {
      // Seen and left alone again: a little closer. After the closest, far away.
      animal.met = false;
      animal.goal = undefined;
      animal.path = [];
      animal.level++;
      animal.rest = now + Math.floor(this.random() * 10);
      this.aim(animal, w);
    }
    if (animal.path.length) { this.walk(animal, w, seen); return; }
    // Somebody has walked up to it, or through it.
    if (w.players.some((p) => !p.hidden && apart(p, animal) < LEAST - .2)) animal.rest = Math.min(animal.rest, now);
    if (now < animal.rest) { this.aim(animal, w); return; }
    // Whoever has looked away longest. Nobody to follow: all hide, or are out on the landing.
    const last = (p: Eye) => this.looked.get(p.character) ?? -Infinity;
    const after = eyes.filter((p) => !onStairs(p)).sort((a, b) => last(a) - last(b))[0];
    if (after) { animal.after = after.character; if (this.go(animal, after, w, seen)) return; }
    this.aim(animal, w);
    animal.rest = now + PLUSH.calmTicks * 2;
  }

  /** The next place, and the way there. */
  private go(animal: Animal, after: Eye, w: Nursery, seen: (at: Place) => boolean) {
    const far = animal.level >= PLUSH.near.length;
    // One of them right behind a player, not two.
    const alone = !this.animals.some((o) => o !== animal && Math.min(apart(o, after), o.goal ? apart(o.goal, after) : Infinity) < PLUSH.crowd);
    const level = far ? 0 : animal.level >= 2 && !alone ? 1 : animal.level, want = PLUSH.near[level];
    const { spots, floor } = places(w.closed), shut = [...w.closed];
    const score = (p: Place) => {
      const d = apart(p, after);
      return (far ? -d : Math.abs(d - want)) + (p.lean ? -.8 : 0) + (clearLine(after, p, shut) ? 0 : 1.2) + this.random() * .6;
    };
    const list = (from: readonly (Place | Point)[], least: number) => from.map((p): Place => 'yaw' in p ? p : { ...p, yaw: 0 })
      .filter((p) => apart(p, after) >= least && ('door' in p || apart(p, after) < want + 2.5 || far || level < 2) && apart(p, animal) > .4 && this.fits(p, animal, w) && !seen(p));
    let choice = list(level < 2 ? spots : [...spots, ...floor], want);
    if (!choice.length && level < 2) choice = list(spots, PLUSH.near[level + 1]);
    for (const to of choice.map((p) => [score(p), p] as const).sort((a, b) => a[0] - b[0]).slice(0, 6).map(([, p]) => p)) {
      const path = this.way(animal, to, w);
      if (path) {
        if (far) animal.level = 0;
        Object.assign(animal, { goal: to, path, stuck: 0, pose: 'walk', lean: undefined });
        return true;
      }
      if (w.game && roomAt(to) !== roomAt(animal) && !w.round && w.now >= this.lastHop + PLUSH.roomTicks) {
        if (!this.leap([{ animal, to }], w.now)) return false;
        if (far) animal.level = 0;
        return true;
      }
    }
    return false;
  }

  /** A walk there: through no shut door, over no square while the colours are played, past nobody within a step. */
  private way(from: Point, to: Point, w: Nursery): Point[] | undefined {
    const path = [...route(from, to), { x: to.x, z: to.z }];
    if (path.length < 2 || apart(path[0], from) > .3) return;
    if (w.game && path.some((p) => !offSquares(p))) return;
    if (path.some((p) => doors.some((d) => w.closed.includes(d.id) && distanceTo(p, d.box) < .1))) return;
    if (path.some((p) => w.players.some((o) => apart(p, o) < LEAST + .05 && apart(p, o) < apart(from, o)))) return;
    return path;
  }

  private walk(animal: Animal, w: Nursery, seen: (at: Place) => boolean) {
    let left = STEP;
    const at = { x: animal.x, z: animal.z }, path = [...animal.path];
    while (left > 1e-6 && path.length) {
      const [next] = path, d = apart(at, next);
      if (d <= left) { Object.assign(at, { x: next.x, z: next.z }); left -= d; path.shift(); continue; }
      at.x += (next.x - at.x) / d * left;
      at.z += (next.z - at.z) / d * left;
      left = 0;
    }
    // To the millimetre, like the snapshot: what is hidden here is hidden on the phones.
    Object.assign(at, { x: mm(at.x), z: mm(at.z) });
    const others = this.animals.filter((o) => o !== animal && o.pose !== 'sit'), crowd = w.solo ? PLUSH.crowdSolo : PLUSH.crowd;
    const closer = (o: Point) => apart(at, o) < apart(animal, o);
    const heading = Math.atan2(at.x - animal.x, at.z - animal.z), yaw = apart(at, animal) > 1e-4 ? animal.yaw + Math.max(-.35, Math.min(.35, wrap(heading - animal.yaw))) : animal.yaw;
    // It never steps into somebody's view, never closer than the least, never as the third around one player.
    const no = seen({ ...at, yaw }) || !path.length && seen(animal.goal!) || w.players.some((p) => closer(p) && apart(at, p) < LEAST + .01)
      || w.players.some((p) => closer(p) && apart(at, p) < crowd && others.filter((o) => apart(o, p) < crowd).length >= 2)
      || !animal.aside && others.some((o) => closer(o) && apart(at, o) < PLUSH_SIZE.half)
      || w.closed.some((id) => doors.some((d) => d.id === id && distanceTo(at, d.box) < .1));
    if (no) {
      // The step stays unwalked; after a while it thinks of another way.
      if (++animal.stuck > PLUSH.calmTicks) this.giveUp(animal, w);
      return;
    }
    animal.path = path;
    animal.step += apart(at, animal);
    animal.stuck = 0;
    Object.assign(animal, at, { yaw });
    this.look(animal, w);
    if (animal.path.length) return;
    this.settle(animal, animal.goal!, w);
  }

  /** It stands where the walk ended. When it may not stay there, it soon tries another place. */
  private giveUp(animal: Animal, w: Nursery) {
    // In a doorway or before a cupboard it stays in the middle of its step, for as long as it takes.
    if (animal.pose === 'walk' && mayStand(animal, w.closed)) animal.pose = 'stand';
    this.aim(animal, w);
    animal.aside = false;
    animal.path = [];
    animal.goal = undefined;
    animal.stuck = 0;
    animal.rest = w.now + (animal.pose === 'walk' ? 0 : 5 + Math.floor(this.random() * 15));
  }

  private settle(animal: Animal, to: Place, w: Nursery) {
    Object.assign(animal, { x: mm(to.x), z: mm(to.z), yaw: to.yaw, lean: to.lean, door: to.door, pose: to.lean ? 'peek' : 'stand', goal: undefined, path: [], stuck: 0, met: false, aside: false });
    animal.rest = w.now + Math.round((PLUSH.rest[0] + this.random() * (PLUSH.rest[1] - PLUSH.rest[0])) * HZ);
    this.aim(animal, w);
  }

  /** It faces whom it follows: the head, and all of it when it stands in the open. Only while nobody has it in view. */
  private aim(animal: Animal, w: Nursery) {
    const who = this.followed(animal, w);
    if (who && animal.pose === 'stand' && !this.scene) animal.yaw = Math.atan2(who.x - animal.x, who.z - animal.z);
    this.look(animal, w);
  }
  private followed(animal: Animal, w: Nursery) {
    const near = w.players.filter((p) => p.looks).sort((a, b) => apart(a, animal) - apart(b, animal));
    return near.find((p) => p.character === animal.after) ?? near[0];
  }
  private look(animal: Animal, w: Nursery) {
    const who = this.followed(animal, w);
    if (!who) return;
    const head = headOf(animal);
    animal.turn = Math.max(-NECK, Math.min(NECK, wrap(Math.atan2(who.x - head.x, who.z - head.z) - animal.yaw)));
    animal.nod = Math.min(.75, Math.atan2(EYE_HEIGHT - PLUSH_SIZE.head, Math.max(.3, apart(who, head))));
  }

  /** Where the hop under way takes it. */
  private bound(animal: Animal) { return this.hop?.list.find((o) => o.animal === animal)?.to; }
  /** Nobody within the least distance. */
  private clearOf(at: Point, w: Nursery) { return w.players.every((p) => p.hidden || apart(p, at) >= LEAST + .05); }

  /** One more of them may be at `p`: the rules of places, doorways and crowds. */
  private fits(p: Place, animal: Animal, w: Nursery) {
    if (!this.clearOf(p, w) || !offItems(p, w.things) || w.game && !offSquares(p) || w.warned && onHisWay(p)) return false;
    const others = this.animals.filter((o) => o !== animal && (o.pose !== 'sit' || this.bound(o))).map((o) => this.bound(o) ?? o.goal ?? o);
    if (others.some((o) => apart(o, p) < .45)) return false;
    const door = doorwayOf(p), crowd = w.solo ? PLUSH.crowdSolo : PLUSH.crowd;
    if (door && others.filter((o) => doorwayOf(o) === door).length >= 2) return false;
    return w.players.every((who) => apart(who, p) >= crowd || others.filter((o) => apart(o, who) < crowd).length < 2);
  }

  // ── Out of Sebi's way, and the end ─────────────────────────────────────────────────────────────────────────────
  private stepAside(animal: Animal, w: Nursery, seen: (at: Place) => boolean) {
    if (animal.aside && animal.path.length) { this.walk(animal, w, seen); return; }
    if (!onHisWay(animal) || w.now < animal.rest && animal.stuck) return;
    const { spots, floor } = places(w.closed);
    const list = [...spots, ...floor.map((p): Place => ({ ...p, yaw: animal.yaw }))].filter((p) => apart(p, animal) < 6 && this.fits(p, animal, w) && !seen(p)).sort((a, b) => apart(a, animal) - apart(b, animal));
    for (const to of list.slice(0, 8)) {
      const path = this.way(animal, to, w);
      if (path) { Object.assign(animal, { goal: to, path, stuck: 0, pose: 'walk', lean: undefined, aside: true }); return; }
    }
    // Nothing now: again in a second. He walks through it if need be.
    animal.stuck = 1;
    animal.rest = w.now + PLUSH.calmTicks;
  }

  /** All the living are out and may go up, and nobody looks at the front door: all four stand in it. */
  private gather(w: Nursery, seen: (at: Place) => boolean) {
    if (FAREWELL.some(seen) || !this.animals.every((animal) => this.free(animal, w.now))) return;
    this.leap(this.animals.map((animal, i) => ({ animal, to: FAREWELL[i] })), w.now, true);
  }

  /** Somebody went back in: they are gone as soon as nobody looks, and follow again. */
  private disperse(w: Nursery, seen: (at: Place) => boolean) {
    const there = this.animals.filter((a) => FAREWELL.some((f) => apart(f, a) < .01));
    if (!there.length) {
      this.scene = false;
      this.begun ??= w.now;
      this.rabbit ??= w.now;
      this.next ??= w.now;
      return;
    }
    if (!there.every((a) => this.free(a, w.now))) return;
    const list: Hop['list'] = [];
    for (const animal of there) {
      const to = this.pick(places(w.closed).spots.filter((p) => this.fits(p, animal, w) && !seen(p) && list.every((o) => apart(o.to, p) > .5 && doorwayOf(o.to) !== doorwayOf(p))));
      if (to) list.push({ animal, to });
    }
    if (list.length) this.leap(list, w.now, false, true);
  }

  view(now: number): PlushView {
    return { animals: this.animals.map((a) => ({ x: mm(a.x), z: mm(a.z), yaw: mm(a.yaw), pose: a.pose, turn: mm(a.turn), nod: mm(a.nod), step: mm(a.step), ...(a.lean ? { lean: a.lean } : {}) })),
      ...(this.cut && now < this.cut.tick + PLUSH.darkTicks ? { cut: this.cut } : {}) };
  }
}
