// M-033 B: the scare director. Every scare of the round asks here before it hits, so only one thing happens at a time and all
// screens agree. It never changes the game, and only the screen it is for is told (`take()`).
// M-112: the game is a story, played once: no dice. Each of the four comes once, at its own moment, the same one of its kind in every
// round: the TV's (his whole face) once the house's eyes were seen, the mirror after that, his hand at the first catch, and a hand or a
// face at a hiding place once he has gone. (M-201: that one is no picture only: he tears them out of it, server/flung.ts. It does not wait
// for the minute between two moments, comes on floors 1 and 2 too, and not at the first hiding of the story.) A moment that never comes is left out; false alarms, and the other ways of each, are for the dev switch only.
// Adiță (M-039/M-052, his scene in the lift before floor 23, the same every round): he has one of the round's places for himself
// from the start and may always hit; from the group's arrival on that landing until the door of 23 opens nothing else may
// (`held`, set by the room); his hit restarts the gap.
import { SCARES, type Character } from '../shared/constants.ts';
import { roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { facing, MIRRORS } from '../shared/level/mirrors.ts';
import type { FalseVariant, Omen, OmenCue, Scare, ScareVariant } from '../shared/protocol.ts';
import { watched } from './horror.ts';

/** `adita-post`: the scene after the credits (M-045). The round is over by then: it takes none of the places.
 *  `pc`: M-125, Marică's PC comes on by itself: none of the places, the gap and the rest as after any.
 *  `rats`: they answer a wrong code on floor 3 (M-051): none of the places, but the gap to the next scare counts from them. */
export type ScareId = Scare | 'adita' | 'adita-post' | 'rats' | 'pc';
/** How many scares a round has room for, his included. */
export const PLACES = 5;

export const KINDS: readonly Scare[] = ['mirror', 'caught', 'hiding', 'tv'];
/** The first that fits is the one that comes. */
export const HITS: Record<Scare, readonly ScareVariant[]> = {
  mirror: ['behind', 'doorway', 'second'], caught: ['grab', 'walk', 'ghost'], hiding: ['face', 'eye', 'hand'], tv: ['full', 'cut', 'tile'],
};
export const FALSES: Record<Scare, readonly FalseVariant[]> = { mirror: ['nobody'], caught: ['silent'], hiding: ['back'], tv: ['normal', 'frozen', 'door'] };
const FEEDS: readonly RoomId[] = ['living', 'kitchen', 'bath', 'sebi', 'gaming', 'bath2', 'hall'];
const CUES: readonly OmenCue[] = ['quiet', 'dim', 'creak', 'breath', 'door'];

export interface Phone extends Point {
  who: Character;
  yaw: number;
  /** Holds USE or the breath circle, is held by Sebi, locked in, or in a lecture. */
  busy: boolean;
  hidden?: string;
  held?: boolean;
}
export interface ScareStage {
  now: number;
  act: number;
  flipTick?: number;
  /** M-112: where the story is: the house's eyes were seen (at this tick), somebody has been through the red door. Left out: both, from the flip on. */
  story?: { eyes?: number; red: boolean };
  /** M-112: nothing of the others' was on for a minute (server/moments.ts). */
  spaced?: boolean;
  /** Sebi is calm or lets go, nobody hunted, held or locked in, and they are at home. */
  calm: boolean;
  /** On the climb: the director hits nobody from the end of floor 2 on, so nothing comes in the 90 s before Adiță. */
  late: boolean;
  sebi: Point;
  /** M-108: he is out of the flat: no camera shows him. */
  out?: boolean;
  /** M-201: floor 3 is on: the last chance for the one of the hiding place, too late for the others. */
  last?: boolean;
  /** M-201: out of here for good, the way he went: nobody could see him. */
  off?: boolean;
  /** M-201: he can tear them out of there, and nobody else would see him come. */
  clear?(who: Character, spot: string): boolean;
  /** Ticks he will stand still for: the TV shows him only where he is, for as long as it takes. */
  stays: number;
  /** Where his way ends. */
  bound: Point;
  /** He stares from a ceiling. */
  staring: boolean;
  /** The spot he is checking. */
  check?: string;
  /** Everybody alive with a phone that answers; `away`: alive without one. */
  phones: readonly Phone[];
  away: readonly Point[];
  closed: readonly string[];
  /** Opens a shut door of `room` nobody sees. False: there is none. */
  open(room: RoomId): boolean;
}
interface Build { n: number; scare: Scare; who?: Character; room?: RoomId; spot?: string; from: number; end: number; until?: number; may: boolean; turned?: boolean; hit?: ScareVariant }

/** Dev only (server/index.ts, SCARE=mirror/behind): this one, again and again, without the clocks. A false alarm by its own name. */
export interface Force { scare: Scare; variant?: ScareVariant | FalseVariant }

export class Scares {
  /** This round's hits, by the tick they landed on. */
  readonly hits: { id: ScareId; tick: number; who?: Character; variant?: ScareVariant }[] = [];
  readonly falses: { id: Scare; tick: number; variant: FalseVariant }[] = [];
  /** Everything that was a scare for the gap: the flip, a stare, a catch, and the hits. */
  readonly clock: { by: ScareId | 'flip' | 'stare' | 'catch'; tick: number }[] = [];
  /** The last landing is his. */
  held = false;
  /** The lobby's switch: the build-ups stay, nothing hits. */
  on = true;
  force?: Force;
  private readonly random: () => number;
  private restUntil = -Infinity;
  private nextAt = 0;
  private ended = -Infinity;
  private wasReady = false;
  private begun = false;
  private staring = false;
  private looks = new Map<Character, number>();
  private build?: Build;
  private n = 0;
  /** M-201: how often somebody came out of a hiding place by themselves. */
  hid = 0;
  private out: { to?: Character; omen: Omen }[] = [];

  /** `before`: the round before this one, in the same room. */
  constructor(before?: Scares, random: () => number = before?.random ?? Math.random) {
    this.random = random;
    this.force = before?.force;
    if (before) { this.on = before.on; this.n = before.n; }
  }
  /** M-123: on from a death in the same story: what `before` has shown is not shown again. */
  after(before: Scares) { this.hits.push(...before.hits); this.hid = before.hid; return this; }

  private get kinds() { return KINDS.filter((kind) => this.hits.some((hit) => hit.id === kind)); }
  private span([lo, hi]: readonly [number, number]) { return Math.round((lo + hi) / 2); }
  private pick<T>(list: readonly T[]) { return list[Math.min(list.length - 1, Math.floor(this.random() * list.length))]; }

  /** One of the director's four has a place left, and the last landing is not on. */
  mayHit(id: ScareId): boolean {
    if (!(KINDS as readonly string[]).includes(id)) return true;
    return !this.held && this.hits.filter((hit) => (KINDS as readonly string[]).includes(hit.id)).length < PLACES - 1;
  }
  record(id: ScareId, tick: number, who?: Character, variant?: ScareVariant) {
    this.hits.push({ id, tick, ...(who ? { who } : {}), ...(variant ? { variant } : {}) });
    if (id === 'adita-post') return;
    this.mark(id, tick);
    // The rats are a mistake's answer, not one of the round's scares: the gap, no rest.
    if (id !== 'rats') this.restUntil = tick + SCARES.rest;
  }
  private mark(by: Scares['clock'][number]['by'], tick: number) {
    this.clock.push({ by, tick });
  }

  /** Shortly after a real scare. */
  resting(now: number) { return now < this.restUntil; }
  /** Something is on, or was a moment ago: nothing else of the director's (a change of the flat, a silhouette). */
  quiet(now: number) { return !!this.build || this.resting(now); }
  /** One is building up: the house waits with its own (M-112). The friends talk on (M-141). */
  get brewing() { return !!this.build; }
  /** May a real scare come at `now`, by the clocks alone? */
  ready(now: number) {
    const before = this.clock.at(-1);
    return !!before && now - before.tick >= SCARES.gap && !this.resting(now);
  }
  /** May this kind hit now? */
  private may(scare: Scare, stage: ScareStage, who?: Character) {
    if (this.force) return this.on && this.force.scare === scare && !FALSES[scare].includes(this.force.variant as FalseVariant);
    if (scare === 'hiding') return this.on && !this.kinds.includes(scare) && this.mayHit(scare) && (!stage.late || !!stage.last) && !this.early(stage) && this.hid > 0 && stage.now - (this.clock.at(-1)?.tick ?? -Infinity) >= SCARES.apart;
    return this.on && !this.kinds.includes(scare) && this.mayHit(scare) && this.ready(stage.now) && !stage.late && stage.spaced !== false
      && !this.early(stage) && this.told(scare, stage) && (!who || this.hits.filter((hit) => hit.who === who).length < SCARES.phone);
  }
  /** M-112: the story has got to it. */
  private told(scare: Scare, { now, flipTick, story }: ScareStage) {
    if (scare === 'caught' || scare === 'hiding') return true;
    const eyes = story ? story.eyes ?? flipTick! + SCARES.noEyes : flipTick!;
    return now >= eyes && (scare === 'tv' || this.kinds.includes('tv') || now >= eyes + SCARES.noTv);
  }
  private early({ now, flipTick }: ScareStage) { return now < (flipTick ?? now) + SCARES.flipTicks; }
  /** The first that fits. */
  private variant(scare: Scare, from: readonly ScareVariant[] = HITS[scare]) {
    return this.force?.variant ? from.find((v) => v === this.force!.variant) : from[0];
  }

  private tell(build: Build, step: Omen['step'], more: Partial<Omen> = {}) {
    this.out.push({ to: build.who, omen: { n: build.n, scare: build.scare, step, ...(build.room ? { room: build.room } : {}), ...(build.spot ? { spot: build.spot } : {}), ...more } });
  }
  /** What there is to tell since the last call; no `to`: the TV. */
  take() { const list = this.out; this.out = []; return list; }

  private start(build: Omit<Build, 'n' | 'from'>, now: number, more: Partial<Omen> = {}) {
    this.build = { ...build, from: now, n: ++this.n };
    this.tell(this.build, 'build', more);
  }
  private hit(build: Build, variant: ScareVariant, now: number) {
    this.tell(build, 'hit', { variant });
    this.record(build.scare, now, build.who, variant);
    this.finish(now);
  }
  private fade(build: Build, now: number, variant: FalseVariant, told = false) {
    if (!told) this.tell(build, 'fade', { variant });
    this.falses.push({ id: build.scare, tick: now, variant });
    this.finish(now);
  }
  private drop(now: number) {
    if (!this.build) return;
    const { may, scare } = this.build;
    this.tell(this.build, 'drop');
    this.finish(now);
    // He went on: the next room will do.
    if (scare === 'tv' && may) this.nextAt = Math.min(this.nextAt, now + SCARES.soon);
  }
  /** M-206: the page it was building up on is gone (its phone dropped, or it was loaded anew). */
  gone(who: Character, now: number) { if (this.build?.who === who) this.drop(now); }
  /** M-095: something bigger has the screens: what was building up is over. */
  cease(now: number) { this.drop(now); }
  private finish(now: number) {
    this.build = undefined;
    this.ended = now;
    this.nextAt = now + (this.force ? 60 : SCARES.soon);
  }

  /** Every tick of the round. */
  tick(stage: ScareStage) {
    const { now } = stage;
    if (stage.act !== 3 || stage.flipTick === undefined) return;
    if (!this.begun) {
      this.begun = true;
      this.mark('flip', stage.flipTick);
      this.nextAt = stage.flipTick + SCARES.flipTicks;
      if (this.force) this.nextAt = now;
    }
    if (stage.staring && !this.staring) this.mark('stare', now);
    this.staring = stage.staring;
    for (const phone of stage.phones) this.looks.set(phone.who, this.mirror(stage, phone) ? (this.looks.get(phone.who) ?? 0) + 1 : 0);
    if (this.build) { this.go(this.build, stage); return; }
    const ready = this.ready(now);
    if (ready && !this.wasReady) this.nextAt = Math.min(this.nextAt, now + SCARES.soon);
    this.wasReady = ready;
    if (!stage.calm || !this.force && (this.resting(now) || this.held || this.early(stage))) return;
    const before = stage.phones.filter((p) => this.looks.get(p.who)! >= SCARES.look), mirror = before.length ? this.pick(before) : undefined;
    if (now < this.nextAt && !(mirror && now >= this.ended + SCARES.glance && this.may('mirror', stage, mirror.who))) return;
    if (mirror && this.opens('mirror', stage, mirror.who)) return;
    const room = this.lens(stage);
    if (!room) return;
    // Where it could be a real one, only a room he stops in: what he walks through he leaves too soon.
    if (this.may('tv', stage) && (roomAt(stage.bound) !== room || stage.stays && stage.stays < SCARES.shots.tile + SCARES.brief[1])) return;
    this.opens('tv', stage, undefined, room);
  }

  /** Begins a build-up of the mirror or the TV, if one may come. */
  private opens(scare: 'mirror' | 'tv', stage: ScareStage, who?: Character, tv?: RoomId) {
    if (this.force && this.force.scare !== scare) return false;
    const { now } = stage, may = this.may(scare, stage, who);
    if (!may && !this.force) return false;
    const room = tv ?? roomAt(stage.phones.find((p) => p.who === who)!);
    const ticks = this.force ? 60 : this.span(scare === 'mirror' ? SCARES.mirror : SCARES.build);
    const cues = [...CUES].sort(() => this.random() - .5).slice(0, this.random() < .5 ? 1 : 2);
    // One or two other feeds, half the time.
    const others = FEEDS.filter((id) => id !== room).sort(() => this.random() - .5).slice(0, this.random() < .5 ? 0 : this.random() < .5 ? 1 : 2);
    this.start({ scare, who, room, end: now + ticks, may }, now, scare === 'tv' ? { others } : { cues });
    return true;
  }

  /** In front of a mirror, alone in its room, and Sebi far off. */
  private mirror(stage: ScareStage, phone: Phone) {
    const glass = MIRRORS.find((m) => m.room === roomAt(phone));
    return !!glass && this.alone(stage, phone) && facing(phone, glass, SCARES.reach, SCARES.cone);
  }
  private alone(stage: ScareStage, phone: Phone) {
    const room = roomAt(phone);
    return !phone.busy && !phone.hidden && roomAt(stage.sebi) !== room && Math.hypot(stage.sebi.x - phone.x, stage.sebi.z - phone.z) >= SCARES.away
      && ![...stage.phones, ...stage.away].some((p) => p !== phone && roomAt(p) === room);
  }
  /** The room Sebi is alone in and nobody looks into: its feed. */
  private lens(stage: ScareStage) {
    if (stage.out) return;
    const room = roomAt(stage.sebi);
    if ([...stage.phones, ...stage.away].some((p) => roomAt(p) === room)) return;
    return watched(room, stage.phones.filter((p) => !p.hidden), stage.closed) ? undefined : room;
  }

  private go(build: Build, stage: ScareStage) {
    const { now } = stage, phone = stage.phones.find((p) => p.who === build.who);
    if (build.scare === 'tv') {
      if (!stage.calm || this.lens(stage) !== build.room) this.drop(now);
      // He has to stand there to the end of it: just before he walks on, or as soon as he stops.
      else if (build.may && this.may('tv', stage)) {
        const { stays } = stage, need = SCARES.shots.tile;
        if (stays >= need && (now >= build.end || stays <= need + 2 && now >= build.from + SCARES.brief[0])) this.decide(build, stage);
        else if (now >= build.end + SCARES.wait) { build.may = false; this.decide(build, stage); }
      } else if (now >= build.end) this.decide(build, stage);
      return;
    }
    if (!phone) { this.drop(now); return; }
    if (build.scare === 'mirror') {
      if (!stage.calm || !this.alone(stage, phone) || roomAt(phone) !== build.room) {
        // The cues have faded and nobody was there: that one is over.
        if (build.hit) this.fade(build, now, 'nobody', true); else this.drop(now);
        return;
      }
      const looks = this.looks.get(phone.who)! > 0;
      if (build.hit) {
        if (!looks) build.turned = true;
        else if (build.turned) { this.hit(build, build.hit, now); return; }
        if (now >= build.until!) this.fade(build, now, 'nobody', true);
      } else if (now >= build.end && looks) this.decide(build, stage);
      else if (now >= build.end + SCARES.wait) this.drop(now);
      return;
    }
    if (build.scare === 'caught') {
      if (!phone.held) this.drop(now);
      else if (now >= build.end) this.hit(build, 'walk', now);
      return;
    }
    if (phone.hidden !== build.spot || stage.check === build.spot) { this.drop(now); return; }
    if (this.force ? Math.hypot(stage.sebi.x - phone.x, stage.sebi.z - phone.z) < SCARES.gone : !stage.off) {
      // Still there, or back again: the silence begins once he has gone.
      build.end = Infinity;
      if (now >= build.until!) this.drop(now);
    } else if (build.end === Infinity) { build.end = now + this.span(SCARES.silence); this.tell(build, 'hush'); }
    // (M-201: somebody stands in the way, or he is with a friend in the red room: he waits for it, as long as they stay in there.)
    else if (now >= build.end && (now >= build.end + SCARES.leave || this.force || !stage.clear || stage.clear(build.who!, build.spot!))) this.decide(build, stage);
  }

  /** M-201: he could not tear them out after all (a friend walked in, the phone dropped): it is still to come. */
  takeBack() { const at = this.hits.findLastIndex((hit) => hit.id === 'hiding'); if (at >= 0) this.hits.splice(at, 1); }
  /** M-201: `who` comes out of `spot`: true when that is the moment, and they do not get out by themselves. */
  leaves(who: Character, stage: ScareStage) {
    const { build } = this, { now } = stage;
    if (build?.scare !== 'hiding' || build.who !== who || !build.may || build.end === Infinity || now < build.end - this.span(SCARES.silence) + SCARES.hush || !this.may('hiding', stage, who) || !stage.clear?.(who, build.spot!)) return false;
    build.end = now;
    return true;
  }

  /** The last moment of a build-up. */
  private decide(build: Build, stage: ScareStage) {
    const { now } = stage, { scare } = build;
    // A wardrobe has a gap and a door, a bed the floor before it.
    const list = scare === 'hiding' ? HITS.hiding.filter((v) => (v === 'face') === /bed/i.test(build.spot!))
      : HITS[scare].filter((v) => (scare !== 'tv' || stage.stays >= SCARES.shots[v as 'tile']));
    const variant = build.may && this.may(scare, stage, build.who) && (scare !== 'hiding' || !!this.force || !stage.clear || stage.clear(build.who!, build.spot!)) ? this.variant(scare, list) : undefined;
    if (!variant) {
      const all = FALSES[scare], forced = all.find((v) => v === this.force?.variant);
      let false_ = forced ?? this.pick(all);
      if (false_ === 'door' && !stage.open(build.room!)) false_ = 'normal';
      if (this.force) this.fade(build, now, false_); else this.drop(now);
    } else if (variant === 'second') {
      this.tell(build, 'fade', { variant: 'nobody' });
      Object.assign(build, { hit: variant, until: now + SCARES.second, turned: false });
    } else this.hit(build, variant, now);
  }

  /** Sebi has just caught `who` (act 3): true when a scare comes with it (M-067: then his attack is not drawn). `doomed`: it makes a
   *  ghost of them at once. The catch itself counts for the gap, after this. */
  caught(who: Character, doomed: boolean, stage: ScareStage): boolean {
    const { now } = stage;
    if (!this.begun) return false;
    this.drop(now);
    if (!stage.phones.some((p) => p.who === who)) { this.mark('catch', now); return false; }
    const variant = this.may('caught', stage, who)
      ? this.variant('caught', doomed ? ['ghost'] : ['grab', 'walk']) : undefined;
    const silent = !variant && this.force?.scare === 'caught';
    this.mark('catch', now);
    if (!variant && !silent) return false;
    this.start({ scare: 'caught', who, may: !!variant, end: now + this.span(SCARES.walk) }, now);
    // On the walk it comes later; the silence begins now either way.
    if (variant && variant !== 'walk') this.hit(this.build!, variant, now);
    else if (silent) this.fade(this.build!, now, 'silent');
    return !!variant;
  }

  /** He has caught somebody for good, and the struggle comes (M-128): no scare of its own, but it counts as a catch. */
  taken(now: number) { if (!this.begun) return; this.drop(now); this.mark('catch', now); }

  /** He goes, and these are still in `spot`. */
  passed(who: readonly Character[], spot: string, stage: ScareStage) {
    const one = stage.phones.filter((p) => who.includes(p.who)), phone = one.length ? this.pick(one) : undefined;
    if (!this.begun || this.build || !phone || this.force && this.force.scare !== 'hiding') return;
    const may = this.may('hiding', stage, phone.who);
    if (!may && !this.force) return;
    this.start({ scare: 'hiding', who: phone.who, spot, may, end: Infinity, until: stage.now + SCARES.leave }, stage.now);
  }
}
