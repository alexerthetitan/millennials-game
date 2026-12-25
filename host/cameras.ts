import type { Character } from '../shared/constants.ts';
import { roomAt, type RoomId } from '../shared/level/apartment.ts';
import type { Snapshot } from '../shared/protocol.ts';

export { feeds, type Feed } from '../shared/level/cameras.ts';

/** Everyone in this room, in camera: a phone that dropped mid-round still stands there (M-021). */
export function roomOccupants(state: Snapshot, id: RoomId): Character[] {
  return state.players.filter((p) => (p.connected || state.phase === 'playing') && !p.ghost && roomAt(p) === id)
    .map((p) => p.character);
}

export function two(n: number) {
  return String(n).padStart(2, '0');
}
