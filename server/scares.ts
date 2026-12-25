// M-033 B: the scare director. Every scare of the round asks here before it hits, so only one thing happens at a time and all
// screens agree. A build-up is a false alarm until its last moment: only then it is decided whether it hits. It never changes the
// game, and only the screen it is for is told (`take()`).
// Adiță (M-039/M-052, his scene in the lift before floor 23, the same every round): he has one of the round's 3 places for himself
// from the start and may always hit; from the group's arrival on that landing until the door of 23 opens nothing else may
// (`held`, set by the room); his hit restarts the gap.
import { HZ, SCARES, type Character } from '../shared/constants.ts';
import { roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { facing, MIRRORS } from '../shared/level/mirrors.ts';
import type { FalseVariant, Omen, OmenCue, Scare, ScareVariant } from '../shared/protocol.ts';
import { watched } from './horror.ts';

/** `adita-post`: the scene after the credits (M-045). The round is over by then: it takes none of the 3 places.
 *  `pc`: M-125, Marică's PC comes on by itself: none of the 3 places, the gap and the rest as after any.
 *  `rats`: they answer a wrong code on floor 3 (M-051): none of the 3 places, but the gap to the next scare counts from them. */
export type ScareId = Scare | 'adita' | 'adita-post' | 'rats' | 'pc';
/** How many scares a round has room for, his included. */
export const PLACES = 3;

export const KINDS: readonly Scare[] = ['mirror', 'caught', 'hiding', 'tv'];
export const HITS: Record<Scare, readonly ScareVariant[]> = {
  mirror: ['behind', 'doorway', 'second'], caught: ['grab', 'walk', 'ghost'], hiding: ['face', 'eye', 'hand'], tv: ['tile', 'full', 'cut'],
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
  /** Sebi is calm or lets go, nobody hunted, held or locked in, and they are at home. */
  calm: boolean;
  /** On the climb: the director hits nobody from the end of floor 2 on, so nothing comes in the 90 s before Adiță. */
  late: boolean;
  sebi: Point;
  /** M-108: he is out of the flat: no camera shows him. */
  out?: boolean;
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
  /** The kinds of this round, in the order it would like them. */
  drawn: Scare[] = [];
  /** The kinds that hit in the last two rounds, and each kind's last variant. */
  readonly past: readonly (readonly Scare[])[];
  private readonly last: Partial<Record<Scare, ScareVariant>>;
  private readonly random: () => number;
  private quota = 0;
  private gapTicks = 0;
  private restUntil = -Infinity;
  private nextAt = 0;
  private ended = -Infinity;
  private wasReady = false;
  private begun = false;
  private staring = false;
  private catches = 0;
  private looks = new Map<Character, number>();
  private build?: Build;
  private n = 0;
  private out: { to?: Character; omen: Omen }[] = [];

  /** `before`: the round before this one, in the same room. */
  constructor(before?: Scares, random: () => number = before?.random ?? Math.random) {
    this.random = random;
    this.past = before ? before.begun ? [before.kinds, ...before.past.slice(0, 1)] : before.past : [];
    this.last = { ...before?.last };
    this.force = before?.force;
    if (before) { this.on = before.on; this.n = before.n; }
  }

  private get kinds() { return KINDS.filter((kind) => this.hits.some((hit) => hit.id === kind)); }
  private span([lo, hi]: readonly [number, number]) { return Math.round(lo + this.random() * (hi - lo)); }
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
    if (id !== 'rats') this.restUntil = tick + this.span(SCARES.rest);
  }
  private mark(by: Scares['clock'][number]['by'], tick: number) {
    this.clock.push({ by, tick });
    // Rather 90 s than 180: with the catches of a normal round there would hardly ever be a free moment.
    const [lo, hi] = SCARES.gap;
    this.gapTicks = Math.round(lo + this.random() ** 2 * (hi - lo));
  }

  /** M-125: the one place that knows when anything last happened to them: the flip, a stare, a catch, a scare, or a moment of
   *  another kind (a silhouette, an event of the house), which tells it here with every tick it is on. It moves no scare's gap. */
  moment(now: number) { this.other = now; }
  private other = -Infinity;
  get lastMoment() { return Math.max(this.other, this.clock.at(-1)?.tick ?? -Infinity); }

  /** The 30 to 45 s after a real scare. */
  resting(now: number) { return now < this.restUntil; }
  /** Something is on, or was a moment ago: nothing else of the director's (a change of the flat, a silhouette). */
  quiet(now: number) { return !!this.build || this.resting(now); }
  /** M-085: one is building up: nobody talks into it. */
  get brewing() { return !!this.build; }
  /** May a real scare come at `now`, by the clocks alone? */
  ready(now: number) {
    const before = this.clock.at(-1);
    return !!before && now - before.tick >= this.gapTicks && !this.resting(now);
  }
  /** By the clocks and what is left of the round, the mirror or the TV may hit now: the two that need nobody caught or hidden. */
  due(now: number) {
    return this.on && this.begun && this.ready(now) && !this.build && (['mirror', 'tv'] as const).some((kind) => this.drawn.includes(kind) && !this.kinds.includes(kind) && this.mayHit(kind));
  }
  /** M-033 B, the silhouette: sometimes a real scare follows it. The next build-up begins then. */
  follow(at: number) { this.nextAt = at; this.sureUntil = at + SCARES.follow; }
  /** Until then it hits if it may, and one that had to be dropped is tried again at once. */
  private sureUntil = -Infinity;

  private draw() {
    const left = [...KINDS], count = this.random() < .5 ? 2 : 3;
    while (this.drawn.length < count) {
      const weight = (kind: Scare) => this.past[0]?.includes(kind) ? .5 : 1;
      let at = this.random() * left.reduce((sum, kind) => sum + weight(kind), 0), i = 0;
      while (i < left.length - 1 && (at -= weight(left[i])) >= 0) i++;
      this.drawn.push(...left.splice(i, 1));
    }
  }

  /** May this kind hit now? */
  private may(scare: Scare, stage: ScareStage, who?: Character) {
    if (this.force) return this.on && this.force.scare === scare && !FALSES[scare].includes(this.force.variant as FalseVariant);
    return this.on && this.drawn.includes(scare) && !this.kinds.includes(scare) && this.mayHit(scare) && this.ready(stage.now) && !stage.late
      && !this.early(stage) && (!who || this.hits.filter((hit) => hit.who === who).length < SCARES.phone);
  }
  private early({ now, flipTick }: ScareStage) { return now < (flipTick ?? now) + SCARES.flipTicks; }
  /** One more false alarm? */
  private mayFade(scare: Scare, stage: ScareStage) {
    if (this.force) return true;
    // The last one is for a mirror or the TV: hunts would use them all up.
    return this.falses.length < this.quota - (scare === 'hiding' || scare === 'caught' ? 1 : 0) && !this.resting(stage.now) && !this.early(stage) && !this.held && !stage.late
      && (scare !== 'tv' && scare !== 'caught' || this.falses.filter(({ id }) => id === scare).length < (scare === 'tv' ? SCARES.tvFalses : SCARES.caughtFalses));
  }
  /** Any of these but the one it was last time (undefined: only that one is left). */
  private variant(scare: Scare, from: readonly ScareVariant[] = HITS[scare]) {
    if (this.force?.variant) return from.find((v) => v === this.force!.variant);
    const list = from.filter((v) => v !== this.last[scare]);
    return list.length ? this.pick(list) : undefined;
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
    this.last[build.scare] = variant;
    this.sureUntil = -Infinity;
    this.record(build.scare, now, build.who, variant);
    this.finish(now);
  }
  private fade(build: Build, now: number, variant: FalseVariant, told = false) {
    if (!told) this.tell(build, 'fade', { variant });
    this.falses.push({ id: build.scare, tick: now, variant });
    this.sureUntil = -Infinity;
    this.finish(now);
  }
  private drop(now: number) {
    if (!this.build) return;
    const { may, scare } = this.build;
    this.tell(this.build, 'drop');
    this.finish(now);
    // He went on: the next room will do.
    if (scare === 'tv' && may) this.nextAt = Math.min(this.nextAt, now + this.span(SCARES.soon));
  }
  /** M-095: something bigger has the screens: what was building up is over. */
  cease(now: number) { this.drop(now); }
  private finish(now: number) {
    this.build = undefined;
    this.ended = now;
    this.nextAt = now + (this.force ? 60 : now < this.sureUntil ? HZ : this.span(SCARES.pause));
  }

  /** Every tick of the round. */
  tick(stage: ScareStage) {
    const { now } = stage;
    if (stage.act !== 3 || stage.flipTick === undefined) return;
    if (!this.begun) {
      this.begun = true;
      this.draw();
      this.quota = SCARES.falses[0] + Math.floor(this.random() * (SCARES.falses[1] - SCARES.falses[0] + 1));
      this.mark('flip', stage.flipTick);
      this.nextAt = stage.flipTick + SCARES.flipTicks + this.span(SCARES.pause);
      if (this.force) this.nextAt = now;
    }
    if (stage.staring && !this.staring) this.mark('stare', now);
    this.staring = stage.staring;
    for (const phone of stage.phones) this.looks.set(phone.who, this.mirror(stage, phone) ? (this.looks.get(phone.who) ?? 0) + 1 : 0);
    if (this.build) { this.go(this.build, stage); return; }
    const ready = this.ready(now);
    if (ready && !this.wasReady) this.nextAt = Math.min(this.nextAt, now + this.span(SCARES.soon));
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
    if (!may && !this.mayFade(scare, stage)) return false;
    if (!may && !this.force && now >= this.sureUntil && this.random() >= SCARES.early) { this.nextAt = now + this.span(SCARES.pause); return true; }
    const room = tv ?? roomAt(stage.phones.find((p) => p.who === who)!);
    const ticks = this.force ? 60 : this.span(this.random() < SCARES.short ? SCARES.brief : scare === 'mirror' ? SCARES.mirror : SCARES.build);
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
    if (Math.hypot(stage.sebi.x - phone.x, stage.sebi.z - phone.z) < SCARES.gone) {
      // Still there, or back again: the silence begins once he has gone.
      build.end = Infinity;
      if (now >= build.until!) this.drop(now);
    } else if (build.end === Infinity) build.end = now + this.span(SCARES.silence);
    else if (now >= build.end) this.decide(build, stage);
  }

  /** The last moment of a build-up. */
  private decide(build: Build, stage: ScareStage) {
    const { now } = stage, { scare } = build;
    // A wardrobe has a gap and a door, a bed the floor before it.
    const list = scare === 'hiding' ? HITS.hiding.filter((v) => (v === 'face') === /bed/i.test(build.spot!))
      // Nobody looks twice: a false alarm, so there has to be room for one.
      : HITS[scare].filter((v) => (v !== 'second' || this.force || this.falses.length < this.quota) && (scare !== 'tv' || stage.stays >= SCARES.shots[v as 'tile']));
    const odds = this.force || now < this.sureUntil ? 1 : scare === 'hiding' ? SCARES.hiding : SCARES.odds;
    const variant = build.may && this.may(scare, stage, build.who) && this.random() < odds ? this.variant(scare, list) : undefined;
    if (!variant) {
      const all = FALSES[scare], forced = all.find((v) => v === this.force?.variant);
      let false_ = forced ?? this.pick(all);
      if (false_ === 'door' && !stage.open(build.room!)) false_ = 'normal';
      if (this.mayFade(scare, stage)) this.fade(build, now, false_); else this.drop(now);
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
    const first = this.catches++ === 0;
    if (!stage.phones.some((p) => p.who === who)) { this.mark('catch', now); return false; }
    const variant = this.may('caught', stage, who) && (this.force || this.random() < (first ? SCARES.first : SCARES.later))
      ? this.variant('caught', doomed ? ['ghost'] : ['grab', 'walk']) : undefined;
    const silent = !variant && this.mayFade('caught', stage) && !(this.force && this.force.scare !== 'caught');
    this.mark('catch', now);
    if (!variant && !silent) return false;
    this.start({ scare: 'caught', who, may: !!variant, end: now + this.span(SCARES.walk) }, now);
    // On the walk it comes later; the silence begins now either way.
    if (variant && variant !== 'walk') this.hit(this.build!, variant, now);
    else if (silent) this.fade(this.build!, now, 'silent');
    return !!variant;
  }

  /** These held their breath while he checked `spot`, and he is done with it. */
  passed(who: readonly Character[], spot: string, stage: ScareStage) {
    const one = stage.phones.filter((p) => who.includes(p.who)), phone = one.length ? this.pick(one) : undefined;
    if (!this.begun || this.build || !phone || this.force && this.force.scare !== 'hiding') return;
    const may = this.may('hiding', stage, phone.who);
    if (!may && !this.mayFade('hiding', stage)) return;
    this.start({ scare: 'hiding', who: phone.who, spot, may, end: Infinity, until: stage.now + SCARES.leave }, stage.now);
  }
}
