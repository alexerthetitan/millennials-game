// M-067: what a hand does with things, seen on the body: the server says what somebody has just done and when (Player.act), every
// screen plays the clip for it. Nothing waits for a clip: walking off, or Sebi, ends it.
import { HZ, ITEMS, SNATCH } from '../constants.ts';

/** M-126: made by tools/sax/play.ts. */
export const SAX_CLIP = 'PlaySax';
export type ActKind = 'pick' | 'floor' | 'put' | 'pour' | 'throw' | 'open' | 'use' | 'hammer' | 'smash' | 'lie' | 'rise' | 'sax' | 'saxFail';
/** `rate`: how fast it plays; `from`: the second it begins at (the thing itself is taken or gone at the press); `seconds`: how long that
 *  takes. The same clip lengths for all four. M-066, `grip`: the clip's seconds in which the right hand has hold of something (these
 *  clips leave the fingers alone; PickUp, Throw and Interact, whose finger presses, move their own). */
export const ACTS: Record<ActKind, { clip: string; from: number; rate: number; seconds: number; grip?: readonly [number, number] }> = {
  pick: { clip: 'PickUp', from: 0, rate: 1, seconds: .83 },
  floor: { clip: 'PickFromFloor', from: 0, rate: 1.5, seconds: 2.5 / 1.5, grip: [.8, 2.1] },
  put: { clip: 'PutDown', from: 0, rate: 1.5, seconds: 2.767 / 1.5, grip: [0, 1.4] },
  pour: { clip: 'Pour', from: 0, rate: 1.5, seconds: 3.8 / 1.5, grip: [.3, 3.4] },
  throw: { clip: 'Throw', from: 0, rate: 1.5, seconds: 1.333 / 1.5 },
  open: { clip: 'OpenChest', from: 0, rate: 1, seconds: 1.367 },
  use: { clip: 'Interact', from: 0, rate: 1.5, seconds: 2 / 1.5 },
  hammer: { clip: 'Hammer', from: 0, rate: 1, seconds: 3.5 },
  // M-117: one blow of it, at the ice.
  smash: { clip: 'Hammer', from: .77, rate: 1, seconds: .75 },
  // M-095: on their back after the snatch, and up again.
  lie: { clip: 'GetUpBack', from: 0, rate: 0, seconds: SNATCH.stillTicks / HZ },
  rise: { clip: 'GetUpBack', from: 0, rate: 1, seconds: 2.66 },
  // M-126: the saxophone; once it is used up, only the beginning of it.
  sax: { clip: SAX_CLIP, from: 0, rate: 1, seconds: (ITEMS.saxLead + ITEMS.saxTicks) / HZ },
  saxFail: { clip: SAX_CLIP, from: 0, rate: 1, seconds: (ITEMS.saxLead + ITEMS.squawkTicks) / HZ },
};
/** M-072: when the hammer meets the nail, seconds into its clip, and how hard. */
export const BLOWS: readonly (readonly [seconds: number, force: number])[] = [[0, .45], [.53, .45], [1.07, 1], [1.77, 1], [2.47, 1], [3.2, .4]];
/** A dance for their own success, after the hands are done. */
export const HAPPY = 2.5;
/** At a radiator: on their knees from the first moment, never as far as getting up again (the valve takes 2.5 s). */
export const KNEEL = { clip: 'FixKneeling', rate: 1.5 } as const;
/** How long a screen may need to know of it. */
export const actTicks = (kind: ActKind, won?: boolean) => Math.ceil((ACTS[kind].seconds + (won ? HAPPY : 0)) * HZ);
