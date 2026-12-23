// M-033 B: the black silhouette: Sebi's shape, all black, somewhere in the background while the real one is calm and far away. One
// player's phone or one camera of the TV shows it, never both, and nothing says so. It is no scare: no sound, none of the round's
// places, and the gap goes on; but it waits for the scare director's rest and build-ups, and some come shortly before a scare.
// It ends on the phone itself (client/shades.ts: looked at, come near, 6 s); a hunt ends it from here.
import { SCARES, SHADES, type Character } from '../shared/constants.ts';
import { roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { feeds, onCamera } from '../shared/level/cameras.ts';
import { clearLine } from '../shared/level/plush.ts';
import { offMiddle, SHADE_SPOTS, shadeAim, shadeAt, shadeSeen, standsFree, type ShadeSpot } from '../shared/level/shades.ts';
import type { Shade } from '../shared/protocol.ts';
import { watched } from './horror.ts';
import { sees } from './navigation.ts';
import type { Phone, Scares, ScareStage } from './scares.ts';

/** "Two rooms away" from `at` in `room`: all rooms open on the hall, so another one than the hall and this; to the hall, by metres. */
export function apart(sebi: Point, room: RoomId, at: Point) {
  const his = roomAt(sebi);
  return his !== room && his !== 'hall' && (room !== 'hall' || Math.hypot(sebi.x - at.x, sebi.z - at.z) >= SHADES.away);
}

export class Shades {
  /** This round's sightings. */
  readonly seen: { spot: string; who?: Character; from: number; until: number; omen?: true }[] = [];
  /** Dev only (SCARE=shade/hall-west): this spot, again and again, whenever somebody could see it. */
  force?: string;
  private readonly random: () => number;
  /** The spots of the round before. */
  private readonly old: readonly string[];
  private quota = 0;
  private nextAt = 0;
  private begun = false;
  private wasReady = false;
  private ended = -Infinity;
  private wall?: boolean;
  private tryUntil = 0;
  private now?: { n: number; spot: ShadeSpot; who?: Character; until: number };
  private n = 0;
  private out: { to?: Character; shade: Shade }[] = [];

  constructor(before?: Shades, random: () => number = before?.random ?? Math.random) {
    this.random = random;
    this.old = before?.begun ? before.seen.map(({ spot }) => spot) : before?.old ?? [];
    this.force = before?.force;
    this.n = before?.n ?? 0;
  }
  /** It is somewhere right now. */
  get on() { return !!this.now; }
  private span([lo, hi]: readonly [number, number]) { return Math.round(lo + this.random() * (hi - lo)); }
  /** What there is to tell since the last call; no `to`: the TV. */
  take() { const list = this.out; this.out = []; return list; }

  /** Every tick of the round, before the scare director's. */
  tick(stage: ScareStage, scares: Scares) {
    const { now } = stage;
    if (stage.act !== 3 || stage.flipTick === undefined) { this.end(now); return; }
    if (!this.begun) {
      this.begun = true;
      this.quota = SHADES.round[0] + Math.floor(this.random() * (SHADES.round[1] - SHADES.round[0] + 1));
      this.nextAt = this.force ? now : stage.flipTick + this.span(SHADES.gap);
    }
    const ready = scares.due(now);
    // The next scare is due: one of these may go before it.
    if (ready && !this.wasReady && !this.force && now >= this.ended + SHADES.gap[0] && now >= stage.flipTick + SHADES.gap[0] && this.random() < SHADES.omen) this.nextAt = Math.min(this.nextAt, now);
    this.wasReady = ready;
    if (this.now) {
      const { spot, who } = this.now, phone = stage.phones.find((p) => p.who === who);
      if (!this.free(stage) || spot.within && !standsFree(spot, stage.closed) || (who ? !phone || !this.fitsPhone(phone, stage) : !this.fitsWall(spot, stage)) || !this.force && !apart(stage.sebi, spot.room, shadeAt(spot))) this.end(now);
      else if (now >= this.now.until) this.end(now, scares);
      return;
    }
    if (now < this.nextAt || !this.force && this.seen.length >= this.quota || !this.free(stage) || scares.quiet(now) || now % SHADES.every) return;
    // For one screen at a time; if nobody is where they could see one, the other kind has its turn after a while.
    if (this.wall === undefined || now >= this.tryUntil) { this.wall = this.random() < SHADES.wall; this.tryUntil = now + SHADES.patience; }
    const found = this.wall ? this.onWall(stage) : this.onPhone(stage);
    if (!found.length) return;
    const weight = ({ spot }: typeof found[number]) => this.old.includes(spot.id) ? .5 : 1;
    let at = this.random() * found.reduce((sum, one) => sum + weight(one), 0), i = 0;
    while (i < found.length - 1 && (at -= weight(found[i])) >= 0) i++;
    const { spot, who } = found[i], ticks = spot.to ? SHADES.slide : who ? SHADES.stay : this.span(SHADES.shown);
    this.now = { n: ++this.n, spot, who, until: now + ticks };
    this.seen.push({ spot: spot.id, ...(who ? { who } : {}), from: now, until: now + ticks });
    this.out.push({ to: who, shade: { n: this.n, spot: spot.id, ...(who ? {} : { ticks }) } });
    this.wall = undefined;
  }

  /** `scares`: it ran its time, so a scare may follow it. */
  private end(now: number, scares?: Scares) {
    if (!this.now) return;
    this.out.push({ to: this.now.who, shade: { n: this.now.n } });
    const last = this.seen.at(-1)!;
    last.until = now;
    this.now = undefined;
    this.ended = now;
    this.nextAt = now + (this.force ? 60 : this.span(SHADES.gap));
    if (scares?.due(now) && this.random() < SHADES.omen) { last.omen = true; scares.follow(now + this.span(SHADES.follow)); }
  }

  private free(stage: ScareStage) { return stage.calm && !stage.late && !stage.staring && !stage.check; }
  private left(tv = false) { return SHADE_SPOTS.filter((spot) => (!tv || spot.tv) && (this.force ? spot.id === this.force : !this.seen.some((one) => one.spot === spot.id))); }

  /** They play on, and the real one is neither near nor in sight. */
  private fitsPhone(phone: Phone, stage: ScareStage) {
    return !phone.busy && !phone.hidden && !phone.held && (!!this.force || apart(stage.sebi, roomAt(phone), phone) && !clearLine(phone, stage.sebi, stage.closed));
  }
  private onPhone(stage: ScareStage) {
    return stage.phones.filter((phone) => this.fitsPhone(phone, stage)).flatMap((phone) => this.left().filter((spot) => {
      if (!this.force && !apart(stage.sebi, spot.room, shadeAt(spot))) return false;
      if (spot.mirror) return shadeSeen(spot, phone, stage.closed, SCARES.reach, SCARES.cone);
      const aim = shadeAim(spot, phone, stage.closed);
      if (!aim || !shadeSeen(spot, phone, stage.closed, 0, 0)) return false;
      const far = Math.hypot(aim.x - phone.x, aim.z - phone.z), off = offMiddle(phone, aim);
      if (far < SHADES.near + .2 || far > SHADES.far) return false;
      // It is there when they turn to it, never before their eyes; what slides past has to be seen.
      if (spot.to ? off > SHADES.sight || clearLine(phone, spot, stage.closed) || clearLine(phone, spot.to, stage.closed) : off < SHADES.aside || off > SHADES.edge) return false;
      // Nor behind a wardrobe.
      return sees({ x: phone.x, z: phone.z, yaw: Math.atan2(phone.x - aim.x, phone.z - aim.z) }, aim, stage.closed.filter((id) => id !== spot.door), [], SHADES.far, .1);
    }).map((spot) => ({ spot, who: phone.who as Character | undefined })));
  }

  /** Nobody is in that room or looks into it: they would have to see it too. */
  private fitsWall(spot: ShadeSpot, stage: ScareStage) {
    return standsFree(spot, stage.closed) && ![...stage.phones, ...stage.away].some((p) => roomAt(p) === spot.room) && !watched(spot.room, stage.phones.filter((p) => !p.hidden), stage.closed, spot)
      && !onCamera(spot.room, stage.sebi, 1, 1);
  }
  private onWall(stage: ScareStage) {
    return this.left(true).filter((spot) => feeds.some((feed) => feed.id === spot.room) && (this.force || apart(stage.sebi, spot.room, shadeAt(spot))) && this.fitsWall(spot, stage))
      .map((spot) => ({ spot, who: undefined as Character | undefined }));
  }
}
