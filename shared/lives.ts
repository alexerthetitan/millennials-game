// M-104: how many times Sebi may still catch somebody from 16 °C on, the last time included: hearts on a player's
// own screen, a face that turns grey on the TV.
import type { Player } from './protocol.ts';

/** In a box of 24. */
export const HEART = 'M12 21.2C5.2 15.7 2 12.3 2 8.3 2 5.2 4.4 3 7.2 3c2 0 3.8 1.1 4.8 2.9C13 4.1 14.8 3 16.8 3 19.6 3 22 5.2 22 8.3c0 4-3.2 7.4-10 12.9Z';
/** `risk`: there, but gone with the rest if he has them now (locked in, or not free of him yet). */
export type Heart = 'full' | 'risk' | 'lost';

/** The last life first. None before 16 °C, and none for a ghost. */
export function heartsOf({ lives }: Pick<Player, 'lives'>): Heart[] {
  return lives ? Array.from({ length: lives.of }, (_, i) => i < lives.now ? 'full' : i < lives.left ? 'risk' : 'lost') : [];
}

/** How much of them is gone, 0 to 1: a third for each life, all of it for a ghost. */
export const livesGone = ({ lives, ghost }: Pick<Player, 'lives' | 'ghost'>) => ghost ? 1 : lives ? 1 - lives.left / lives.of : 0;
