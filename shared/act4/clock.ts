// M-166: where chase 8 is on its filmed scenes' clocks: a press comes when it comes, and the part after it goes on from there.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';

/** The clips, and where on their scene's clock they begin and end (tools/moves/stairs/bake.ts). */
export const CLIPS = { StairsUp: [-.3, 2.6], StairsOver: [-1.25, 2.3], StairsDown: [-1.25, 3.5], StairsDark: [-.3, 9], StairsFound: [-.3, 6.4], StairsFlee: [-1.25, 3.4] } as const;
export type ClipName = keyof typeof CLIPS;
/** Each part: its clip, and where on the clock it begins. `on`: from wherever the part before had got to. */
export const PARTS: Record<string, { clip: ClipName; from: number; on?: true }> = {
  run: { clip: 'StairsUp', from: -.3 }, choose: { clip: 'StairsUp', from: .1, on: true },
  dark: { clip: 'StairsDark', from: 1, on: true }, still: { clip: 'StairsDark', from: 2.7, on: true }, past: { clip: 'StairsDark', from: 6.2, on: true }, found: { clip: 'StairsFound', from: 4.5 },
  // They trip and fall in either case; a press in time takes them out of it.
  flight: { clip: 'StairsDown', from: -1.25 }, trip: { clip: 'StairsDown', from: -.1, on: true }, over: { clip: 'StairsOver', from: .5, on: true },
  down: { clip: 'StairsDown', from: .68, on: true }, flee: { clip: 'StairsFlee', from: 1.5, on: true }, taken: { clip: 'StairsDown', from: 1.55, on: true },
};
/** One for each who asks: it remembers where the part before had got to. */
export function createClock() {
  let on: { part: string; at: number; from: number } | undefined;
  return (it: Pick<ChaseView, 'part' | 'at'>) => {
    const piece = PARTS[it.part];
    if (!piece) return undefined;
    if (on?.part !== it.part || Math.abs(on.at - it.at) > HZ) {
      // (Only from the part just before it: a page that comes in later has the usual beginning.)
      const near = on && it.at >= on.at && it.at - on.at < 8 * HZ;
      on = { part: it.part, at: it.at, from: piece.on && near ? on!.from + (it.at - on!.at) / HZ : piece.from };
    }
    return { clip: piece.clip, from: on.from };
  };
}
