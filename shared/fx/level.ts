import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';

export const TUB = 'bathtub';
const clamp = (value: number, most: number) => Math.max(0, Math.min(most, value));

/** Metres of water above the enamel, from the round's clock alone: a page that stalled, reloaded or came late shows the same. */
export function tubLevel({ tick, tub, water }: Pick<Snapshot, 'tick' | 'tub' | 'water'>) {
  return tub ? clamp(tub.level + Math.max(0, tick - tub.at) / HZ * (water.includes(TUB) ? .025 : -.016), .25) : 0;
}

/** M-176: how wet the shower's tray and wall are, 0..1: wet in 3 s, dry again in 25 s. */
export function wetness() {
  let last: number | undefined, wet = 0;
  return (tick: number, on: boolean) => {
    if (last === undefined || tick < last) wet = 0;
    else wet = clamp(wet + (tick - last) / HZ * (on ? 1 / 3 : -1 / 25), 1);
    last = tick;
    return wet;
  };
}
