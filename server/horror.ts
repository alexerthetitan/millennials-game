// M-029 step 1: the flat changes when nobody looks (act 3, fun pass §2 D). A director picks one change every
// 40–60 s, in a room no player is looking at (the TV wall may catch it): a door that was shut stands open, his
// clothes are back in the hall, the living-room TV switches itself on (the horror clip). No window: an open window
// cools the flat (sim-run: wins 17/20 → 10/20). Never during a hunt, and nothing it does can block a path (it only
// opens a door, drops a flat pile or switches the TV on).
import { HORROR, HZ } from '../shared/constants.ts';
import { BALCONY, DOOR_ROOMS, doors, landmarks, RED, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { sees } from './navigation.ts';

export type ChangeKind = 'door' | 'clothes' | 'tv';
export interface Change { kind: ChangeKind; room: RoomId; id?: string; tick: number }

/** What the director may touch, given by the Room each tick. */
export interface Stage {
  now: number;
  act: number;
  /** A hunt or a chase of a player is on, or he is on a ceiling (the TV is zoomed on one room). */
  hunting: boolean;
  /** The room Sebi stands in: nothing changes by itself next to him. */
  sebiRoom?: RoomId;
  /** Living players who can look (connected, not hidden): position and heading. */
  eyes: { x: number; z: number; yaw: number }[];
  closed: readonly string[];
  /** Doors no one may open (the barricade holding, the red door). */
  stuck: readonly string[];
  tvOn: boolean;
  clothesInHall: boolean;
  /** Where the clothes would land, and where the TV is watched from. */
  pile: Point;
  tvAt: Point;
  open(door: string): void;
  clothes(): void;
  tv(): void;
}

/** Is any player looking into this room right now? Standing in it counts (they may turn); from another room, a line
 *  of sight within the phone's wide view and 12 m to the room's middle or to the thing that would change (`at`). */
export function watched(room: RoomId, eyes: Stage['eyes'], closed: readonly string[], at?: Point, door?: string) {
  // A door is looked at through its own leaf: leave it out of the occluders (review M-029).
  if (door) closed = closed.filter((id) => id !== door);
  const middle = landmarks.patrol[room as keyof typeof landmarks.patrol] ?? landmarks.patrol.hall;
  const targets = at ? [middle, at] : [middle];
  return eyes.some((eye) => roomAt(eye) === room
    || targets.some((target) => sees(eye, target, [...closed], [], HORROR.lookRange, HORROR.lookHalfCone)));
}

const centre = (box: { x: number; z: number; w: number; d: number }) => ({ x: box.x + box.w / 2, z: box.z + box.d / 2 });

export class Director {
  private nextAt = 0;
  /** Act 1–2 seen since the last change: the clock starts again when act 3 does. */
  private waiting = false;
  readonly log: Change[] = [];
  private readonly random: () => number;
  constructor(random: () => number = Math.random) { this.random = random; }

  reset(now: number) {
    this.waiting = false;
    this.nextAt = now + this.gap();
    this.log.length = 0;
  }

  private gap() {
    const [lo, hi] = HORROR.changeTicks;
    return lo + Math.floor(this.random() * (hi - lo + 1));
  }

  /** Every tick. A change that finds nothing it may do waits a second and tries again. */
  tick(stage: Stage): Change | undefined {
    // Before act 3 the clock waits; the first change comes 40–60 s after act 3 starts.
    if (stage.act !== 3) { this.waiting = true; return; }
    if (this.waiting) { this.waiting = false; this.nextAt = Math.max(this.nextAt, stage.now + this.gap()); }
    // Never during a hunt or a chase, nor in the first 10 s after one (players come out of hiding then).
    if (stage.hunting) { this.nextAt = Math.max(this.nextAt, stage.now + 10 * HZ); return; }
    if (stage.now < this.nextAt) return;
    const options = this.options(stage);
    if (!options.length) { this.nextAt = stage.now + HZ; return; }
    const pick = options[Math.floor(this.random() * options.length)];
    pick.apply();
    const change: Change = { kind: pick.kind, room: pick.room, ...(pick.id ? { id: pick.id } : {}), tick: stage.now };
    this.log.push(change);
    this.nextAt = stage.now + this.gap();
    return change;
  }

  private options(stage: Stage) {
    const unseen = (room: RoomId, at?: Point, door?: string) => room !== RED.door && room !== stage.sebiRoom && !watched(room, stage.eyes, stage.closed, at, door);
    const list: { kind: ChangeKind; room: RoomId; id?: string; apply(): void }[] = [];
    for (const door of stage.closed) {
      if (stage.stuck.includes(door) || door === RED.door) continue;
      const sides = DOOR_ROOMS.get(door) ?? [];
      const leaf = doors.find((d) => d.id === door);
      const at = leaf && centre(leaf.box);
      if (sides.length && sides.every((room) => unseen(room, at, door))) list.push({ kind: 'door', room: door === BALCONY ? 'sebi' : door as RoomId, id: door, apply: () => stage.open(door) });
    }
    if (!stage.clothesInHall && unseen('hall', stage.pile)) list.push({ kind: 'clothes', room: 'hall', apply: () => stage.clothes() });
    if (!stage.tvOn && unseen('living', stage.tvAt)) list.push({ kind: 'tv', room: 'living', apply: () => stage.tv() });
    return list;
  }
}
