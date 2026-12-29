// M-200: the friends nobody plays (shared/friends.ts): where they are, tick by tick. Two never move. The one at Marică's PC gives the chair to
// whoever wants it: up, a few steps aside, and back once the room has been empty for a while.
import { HZ, type Character } from '../shared/constants.ts';
import { bedSpot, placesFor, SOFA_SEAT, type Friend, type FriendPlace } from '../shared/friends.ts';
import type { Point } from '../shared/level/apartment.ts';
import { PC_SEAT, seatById, standUp } from '../shared/level/seats.ts';
import type { Intent } from '../shared/protocol.ts';
import { route } from './navigation.ts';

/** Beside the bed, a look over the player's shoulder. */
const ASIDE = { x: 3.72, z: 10.88 }, SCREEN = { x: 4.94, z: 11.5 };
/** Ticks getting up takes; metres a second; radians a second; the chair is free with them so far from it; the room is empty so long; they
 *  walk into nobody nearer than `apart`; whoever waits for the chair waits no longer than `wait`, and within `stays` of where they asked. */
const PACE = { up: HZ, walk: 1.2, turn: 5, clear: .6, back: 10 * HZ, apart: .5, wait: 3 * HZ, stays: .2 } as const;
const toward = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

export class Friends {
  private readonly all: { who: Character; place: FriendPlace }[];
  /** The one at the PC, once they have got up. */
  private up?: { pose: Intent; way: Point[]; at: number; since: number; back: boolean };
  /** Who waits for the chair, and where they stood when they said so. */
  private asked?: { who: Character } & Point;
  private last = 0;
  private empty = 0;
  constructor(played: readonly Character[] = []) { this.all = placesFor(played).map(([who, place]) => ({ who, place })); }

  is(who: Character) { return this.all.some((it) => it.who === who); }
  /** The finale: always there. */
  get finale() { return this.all[0]?.who; }
  private times = 0;
  /** M-200, step 2: one of them comes to help in a chase, each in turn; never twice running: the time after it he has whoever he is after. */
  help(): Character | undefined { return this.all.length && this.times++ % 2 === 0 ? this.all[(this.times >> 1) % this.all.length].who : undefined; }

  has(place: FriendPlace) { return this.all.some((it) => it.place === place); }
  get seats() { return [...this.has('sofa') ? [{ seat: SOFA_SEAT }] : []]; }
  /** Where one stands on the floor: nobody else gets up into them. */
  get standing(): Point[] { return this.up ? [this.up.pose] : []; }

  /** Somebody wants this seat. True: they wait until it is free (`tick` says so). */
  yields(seat: string, to: { who: Character } & Point, closed: string[], bodies: Point[]) {
    if (seat !== PC_SEAT || !this.has('pc') || this.clear) return false;
    this.asked ??= to;
    this.leave(closed, bodies);
    return true;
  }
  /** They do something else. */
  forget(who: Character) { if (this.asked?.who === who) this.asked = undefined; }
  private get clear() {
    const seat = seatById(PC_SEAT);
    return !seat || !!this.up && this.up.since >= PACE.up && (this.up.since > PACE.wait || Math.hypot(this.up.pose.x - seat.x, this.up.pose.z - seat.z) >= PACE.clear);
  }
  private leave(closed: string[], bodies: Point[]) {
    const seat = seatById(PC_SEAT);
    if (this.up) { this.up.back = false; return; }
    if (!seat) return;
    const out = standUp(seat, seat, bodies, closed);
    this.up = { pose: { ...out, yaw: seat.yaw }, way: [out, ...route(out, ASIDE), ASIDE], at: 0, since: 0, back: false };
  }

  /** `busy`: a player is in the room; `taken`: on the chair; `dead`: the PC is broken. Who may sit down now. */
  tick({ busy, taken, dead, closed, bodies, now, at }: { now: number; at: (who: Character) => Point | undefined; busy: boolean; taken: boolean; dead: boolean; closed: string[]; bodies: Point[] }): Character | undefined {
    if (!this.has('pc')) return undefined;
    // Whoever walks off, or was in a scene meanwhile, no longer wants it.
    const { asked } = this, there = asked && at(asked.who);
    if (asked && (!there || now - this.last > 1 || Math.hypot(there.x - asked.x, there.z - asked.z) > PACE.stays)) this.asked = undefined;
    this.last = now;
    if (dead) this.leave(closed, bodies);
    this.empty = busy || taken || dead ? 0 : this.empty + 1;
    const { up } = this;
    if (!up) return undefined;
    up.since++;
    up.back = this.empty > PACE.back;
    if (up.since >= PACE.up) this.walk(up, bodies);
    if (!this.asked || !this.clear) return undefined;
    const { who } = this.asked;
    this.asked = undefined;
    return who;
  }
  private walk(up: NonNullable<Friends['up']>, bodies: Point[]) {
    const step = PACE.walk / HZ, goal = up.way[up.back ? up.at : Math.min(up.at + 1, up.way.length - 1)];
    const dx = goal.x - up.pose.x, dz = goal.z - up.pose.z, far = Math.hypot(dx, dz);
    const want = far > .02 ? toward(up.pose, goal) : up.back ? seatById(PC_SEAT)?.yaw ?? 0 : toward(up.pose, SCREEN);
    const off = Math.atan2(Math.sin(want - up.pose.yaw), Math.cos(want - up.pose.yaw)), turn = PACE.turn / HZ;
    const yaw = up.pose.yaw + Math.max(-turn, Math.min(turn, off));
    up.pose.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    // Round first, then off.
    const blocked = bodies.some((it) => { const near = Math.hypot(it.x - up.pose.x, it.z - up.pose.z); return near < PACE.apart && (it.x - up.pose.x) * dx + (it.z - up.pose.z) * dz > 0; });
    if (far > .02 && blocked) return;
    if (far > .02 && Math.abs(off) < 1) { const k = Math.min(1, step / far); up.pose.x += dx * k; up.pose.z += dz * k; }
    if (far > step) return;
    if (!up.back) up.at = Math.min(up.at + 1, up.way.length - 1);
    else if (up.at > 0) up.at--;
    else if (Math.abs(off) < .2) this.up = undefined;
  }

  view(): Friend[] {
    return this.all.flatMap(({ who, place }): Friend[] => {
      if (place === 'bed') return [{ character: who, ...bedSpot(), lies: true }];
      if (place === 'pc' && this.up) return [{ character: who, ...this.up.pose }];
      const id = place === 'pc' ? PC_SEAT : SOFA_SEAT, seat = seatById(id);
      return seat ? [{ character: who, x: seat.x, z: seat.z, yaw: seat.yaw, seat: id }] : [];
    });
  }
}
