import { HZ, ROUND, type Character } from '../shared/constants.ts';
import { roomAt, type RoomId } from '../shared/level/apartment.ts';
import type { Snapshot } from '../shared/protocol.ts';

export interface Feed {
  id: RoomId;
  slot: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
}

// Same rough order as the plan, leaving slot 4 for the shared instrument panel.
export const feeds: Feed[] = [
  // Plan v3: one ceiling corner per room, aimed across it. The hall camera looks down the corridor from its top end,
  // so it sees the eject drop, Sebi's clothes and mirror stops and the corridor doors.
  { id: 'living', slot: 0, x: 11.3, z: 4.3, tx: 9.2, tz: 1.77 }, // in front of the SE pilaster
  { id: 'hall', slot: 1, x: 6.59, z: 4.77, tx: 5.98, tz: 9.5 },
  { id: 'kitchen', slot: 2, x: 8.05, z: 7.05, tx: 11.0, tz: 5.3 }, // SW corner: the NW one sat on the fridge
  { id: 'bath', slot: 3, x: 4.95, z: 3.58, tx: 6.0, tz: 1.92 },
  { id: 'bath2', slot: 5, x: 5.32, z: 10.38, tx: 6.17, tz: 11.62 },
  { id: 'sebi', slot: 6, x: 4.71, z: 4.8, tx: 2.23, tz: 2.23 },
  { id: 'andrei', slot: 7, x: 5.11, z: 8.53, tx: 3.14, tz: 6.47 },
  { id: 'gaming', slot: 8, x: 5.11, z: 8.73, tx: 3.14, tz: 10.86 },
];

export function roomOccupants(state: Snapshot, id: RoomId): Character[] {
  return state.players.filter((p) => p.connected && roomAt(p) === id).map((p) => p.character);
}

export function two(n: number) {
  return String(n).padStart(2, '0');
}

export function timer(tick: number): string {
  const seconds = Math.max(0, Math.ceil((ROUND.durationTicks - tick) / HZ));
  return two(Math.floor(seconds / 60)) + ':' + two(seconds % 60);
}
