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
  { id: 'living', slot: 0, x: 4.38, z: .17, tx: 2.19, tz: 2.35 },
  { id: 'hall', slot: 1, x: 9.69, z: 7.72, tx: 6.72, tz: 5.61 },
  { id: 'kitchen', slot: 2, x: 5.48, z: .18, tx: 8.33, tz: 1.94 },
  { id: 'sebiBath', slot: 3, x: .18, z: 4.58, tx: 2.42, tz: 6.68 },
  { id: 'maricaBath', slot: 5, x: 10.08, z: 4.48, tx: 11.4, tz: 6.26 },
  { id: 'sebi', slot: 6, x: 5.32, z: 8.43, tx: 2.65, tz: 10.12 },
  { id: 'andrei', slot: 7, x: 5.71, z: 8.34, tx: 7.3, tz: 9.98 },
  { id: 'marica', slot: 8, x: 12.18, z: 11.48, tx: 10.55, tz: 9.57 },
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
