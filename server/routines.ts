import { landmarks, type RoomId } from '../shared/level/apartment.ts';

/** One stop of Sebi's evening. `window`: he opens that room's window when he gets there ("să se aerisească").
 *  `lightsOff`: he turns that room's light off when he leaves ("Nu suntem la Hidroelectrica!"). */
export interface Stop {
  activity: 'anime' | 'cooking' | 'clothes' | 'mirror' | 'letters' | 'bill' | 'air';
  x: number;
  z: number;
  yaw: number;
  seconds: number;
  window?: RoomId;
  lightsOff?: RoomId;
}

// Plan v3 stops: anime at the foot of his bed, cooking at the counter, clothes at the built-in wardrobe, the mirror
// on the north end of the hall's dividing wall. Gameplay v2 adds his habits: straightening the LIVE LAUGH LOVE
// letters, reading the gas bill at the kitchen table (10 s safe window, announced on the TV), airing a room out.
const anime: Stop = { activity: 'anime', ...landmarks.anime, seconds: 24, lightsOff: 'sebi' };
const cooking: Stop = { activity: 'cooking', ...landmarks.cooking, seconds: 28 };
const clothes: Stop = { activity: 'clothes', ...landmarks.clothes, seconds: 22 };
const mirror: Stop = { activity: 'mirror', ...landmarks.mirror, seconds: 20, lightsOff: 'hall' };
const letters: Stop = { activity: 'letters', ...landmarks.letters, seconds: 6 };
const bill: Stop = { activity: 'bill', ...landmarks.bill, seconds: 10 };
const airKitchen: Stop = { activity: 'air', ...landmarks.airKitchen, seconds: 4, window: 'kitchen', lightsOff: 'kitchen' };
const airLiving: Stop = { activity: 'air', ...landmarks.airLiving, seconds: 4, window: 'living', lightsOff: 'living' };

export const routines: readonly (readonly Stop[])[] = [
  [anime, letters, cooking, bill, airKitchen, clothes, mirror],
  [anime, mirror, cooking, bill, letters, clothes, airLiving],
];
