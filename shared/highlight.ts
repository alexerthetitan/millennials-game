import { doors, furniture, rooms } from './level/apartment.ts';
import type { Snapshot, UseKind } from './protocol.ts';

/** Outline colours for the selected USE target. Items and hiding spots (M-006, M-007) use `neutral`. */
export const OUTLINE = { on: '#2fe37a', off: '#ff3348', neutral: '#ffd21f' } as const;
export type OutlineState = keyof typeof OUTLINE;

/** On/off objects show their state; everything without one (doors, items, hiding spots) is neutral. */
export function outlineState(kind: UseKind | 'item' | 'hide', id: string, state: Pick<Snapshot, 'heating' | 'dark'>): OutlineState {
  if (kind === 'thermostat') return state.heating ? 'on' : 'off';
  if (kind === 'light') return state.dark.includes(id as never) ? 'off' : 'on';
  return 'neutral';
}

export interface Bounds { x: number; y: number; z: number; w: number; h: number; d: number }

const thermostat = furniture.find((piece) => piece.kind === 'thermostat')!.box;
// Switches are 9 cm wide: outline a larger proxy so the frame still reads from across the room.
const SWITCH = { w: .26, h: .3, y: 1.07 };

const cache = new Map<string, Bounds | undefined>();
/** World-space box (metres, y up) that the outline wraps for a USE target. Same object per target. */
export function targetBounds(kind: UseKind, id: string): Bounds | undefined {
  const key = kind + ':' + id;
  if (!cache.has(key)) cache.set(key, measure(kind, id));
  return cache.get(key);
}

function measure(kind: UseKind, id: string): Bounds | undefined {
  if (kind === 'thermostat') return { x: thermostat.x, z: thermostat.z, w: thermostat.w, d: thermostat.d, y: 1.31, h: .28 };
  if (kind === 'light') {
    const point = rooms.find((room) => room.id === id)?.switch;
    return point && { x: point.x - SWITCH.w / 2, z: point.z - SWITCH.w / 2, w: SWITCH.w, d: SWITCH.w, y: SWITCH.y, h: SWITCH.h };
  }
  if (kind === 'hide') {
    const spot = furniture.find((piece) => piece.id === id);
    return spot && { x: spot.box.x, z: spot.box.z, w: spot.box.w, d: spot.box.d, y: 0, h: spot.height };
  }
  const box = doors.find((door) => door.id === id)?.box;
  return box && { x: box.x, z: box.z, w: box.w, d: box.d, y: 0, h: 2.08 };
}
