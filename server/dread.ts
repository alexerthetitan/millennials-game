// M-118: Sebi in act 2 knows what the warmth wakes. He hurries to an open radiator, keeps stopping to look towards the red door,
// and some of his jokes break off halfway, with a look at it. Nobody says why.
import { DREAD } from '../shared/constants.ts';
import { BROKEN } from '../shared/voice-lines.ts';
import { doors, RED, roomAt, type Point } from '../shared/level/apartment.ts';

export class Dread {
  private from = -Infinity;
  private until = -Infinity;
  private next = 0;
  private back?: number;

  /** Where he looks. */
  private get door() { const { box } = doors.find((d) => d.id === RED.door)!; return { x: box.x + box.w / 2, z: box.z + box.d / 2 }; }

  /** A line begins at `now`: how many seconds of it are said before he breaks off, if he does. He looks there when he falls silent. */
  breaks(id: string, act: number, now: number): number | undefined {
    const cut = act === 2 ? BROKEN[id] : undefined;
    if (cut !== undefined) this.look(now + Math.round(cut * DREAD.hz), DREAD.brokenTicks);
    return cut;
  }
  look(from: number, ticks: number) { this.from = from; this.until = from + ticks; }

  /** A look is about to come, or is on. */
  due(now: number) { return now < this.until; }

  /** Every tick, with `free`: nothing else has him; `passing`: he may also stop on his own. True while he stands and looks; it turns him. */
  tick(pose: Point & { yaw: number }, free: boolean, now: number, passing = free): boolean {
    const { door } = this;
    // Past the door in the hall, now and then.
    if (passing && now >= this.next && now >= this.until && this.from <= now && roomAt(pose) === 'hall' && Math.hypot(door.x - pose.x, door.z - pose.z) < DREAD.near) this.look(now, DREAD.lookTicks);
    if (now < this.from) return false;
    if (!free || now >= this.until) {
      // As he stood before; whatever took him away has turned him itself.
      if (this.back !== undefined && free) pose.yaw = this.back;
      this.back = undefined;
      return false;
    }
    this.back ??= pose.yaw;
    this.next = now + DREAD.restTicks;
    const turn = Math.atan2(-(door.x - pose.x), -(door.z - pose.z)) - pose.yaw;
    pose.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * .25;
    return true;
  }
}
