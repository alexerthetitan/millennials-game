// M-164: where the two are on the balcony, the window they go out of, and the cameras. Metres on the plan. A sketch.
import type { ChaseView } from '../chases.ts';
import { HZ } from '../constants.ts';
import type { Eye, Scene } from '../act2/stage.ts';

/** The top of the window's lower frame, where the hands are; how far the pane goes aside (its handle side stands at `edge` when shut). */
export const RAIL = { x: .045, y: .967 } as const, PANE = { edge: .705, slides: .9, from: .12, over: .42 } as const;
/** The middle of the opening. */
export const GAP = 1.17;
/** Where he stands to look out. */
const LOOKS = { x: .56, z: 1.37 };

/** Where he looks over the boxes from, and where they crouch behind them. */
const PEERS = 1.98;
export const NOOK = { x: .52, z: 3.98 } as const;
/** The stack of boxes stands the other way round here, the low ones to the door, and off the end wall, with room behind it for somebody. Turned
 *  half round, a place of the flat at x, z is at `x` less x, `z` less z. */
export const STACK = { x: 1, z: 7.19 } as const;

export const BALCONY_SCENE: Scene = { room: 'sebi', you: { x: 5.6, z: 4.6, yaw: Math.PI / 2 }, him: { x: 5.75, z: 6.6, yaw: 0 }, parts: {
  runs: { you: { legs: [[.17, 4.9, 4.33], [.34, 4.2, 4.1], [.66, 3, 3.4], [1.02, 1.8, 2.4], [1.27, 1, 1.95]] }, him: { legs: [[.75, 4.9, 4.36], [1.3, 3.9, 3.95]] } },
  where: { you: { legs: [[.18, .52, 1.8]], look: { x: .5, z: .5 } }, him: { legs: [[.8, 3.1, 3.4]] } },
  // (Where they get up from is the pose's: a body that turned under it would swing it round.)
  boxes: {},
  down: { you: { legs: [[.04, NOOK.x, NOOK.z]], look: { x: NOOK.x, z: .5 } } },
  low: { him: { legs: [[.7, 2, 2.75], [1.25, 1.2, 2.03], [1.65, .62, 1.9], [1.95, .52, PEERS]], look: { x: .5, z: 4.4 } } },
  lowLeaves: { him: { legs: [[.4, .52, PEERS], [.8, .62, 1.8], [1.3, 1.25, 2], [2.4, 2.7, 3.1]], look: { x: 7, z: 5 } } },
  found: { him: { legs: [[.35, .5, 2.12]], look: { x: .5, z: 4.4 } } },
  climb: { you: { legs: [[.22, .5, 1.25]], look: { x: -3, z: 1.25 } }, him: { legs: [[2.1, 2.6, 3.1]] } },
  over: { him: { legs: [[1.1, 1.9, 2.5]] } },
  hang: { him: { legs: [[.35, 1.35, 1.98], [.62, .95, 1.92], [1.1, LOOKS.x, 1.65], [1.35, LOOKS.x, LOOKS.z]], look: { x: -4, z: 1.1 } } },
  slip: { him: { look: { x: -4, z: 1.1 } } },
  leaves: { him: { legs: [[.35, LOOKS.x, LOOKS.z], [.8, .6, 1.75], [1.25, 1.1, 1.95], [2.4, 2.6, 3.1]], look: { x: 7, z: 5 } } },
  drops: { him: { look: { x: -4, z: 1.1 } } },
} };

/** The picture is from outside: the wall of the house and the drop are to be there. */
export const outsideOf = (it?: { kind?: string; id?: string }) => it?.kind === 'chase' && it.id === 'balcony';
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
/** Metres the pane stands aside, `t` seconds into the part. */
export const paneAt = (part: string, t: number) => /^(runs|where|boxes|down|low|lowLeaves|found)$/.test(part) ? 0 : part === 'climb' ? PANE.slides * smooth((t - PANE.from) / PANE.over) : PANE.slides;

const OUT: Eye = { feed: 'sebi', at: [-1.2, 1.62, -.4], to: [-.12, .72, 1.25], fov: 56 };
const LOW: Eye = { feed: 'sebi', at: [.24, 1.34, 4.84], to: [.54, .98, 3.4], fov: 64 };
const NEAR: Eye = { feed: 'sebi', at: [-1.02, 1.5, -.12], to: [.08, .98, 1.2], fov: 52 };
export const BALCONY_EYES: Record<string, () => Eye> = {
  // They come at it, he behind them in the door.
  runs: () => ({ feed: 'sebi', at: [.3, 1.5, 1.4], to: [4.4, 1.15, 4.05], fov: 60 }),
  // The boxes behind them, the window beside them.
  where: () => ({ feed: 'sebi', at: [.72, 1.72, .6], to: [.42, 1.1, 2.6], fov: 62 }),
  // From behind the boxes: they come up over them.
  boxes: () => ({ feed: 'sebi', at: [.25, 1.72, 4.5], to: [.5, 1.1, 2.3], fov: 54 }),
  // Down there with them, and he over the edge.
  down: () => LOW, low: () => LOW, lowLeaves: () => LOW,
  found: () => ({ ...LOW, end: { after: .1, over: .9, to: [.54, .8, 3.4], fov: 64 } }),
  // Along the window: the sill is the lower edge of the picture.
  climb: () => ({ feed: 'sebi', at: [.66, 1.5, 2.95], to: [.22, 1.42, 1.15], fov: 50, end: { after: .7, over: 1.1, to: [.18, 1.73, 1.15], fov: 62 } }),
  // From the other side of him, so that he goes on the same way as inside.
  over: () => ({ feed: 'sebi', at: [-1.1, 1.55, 2.55], to: [-.14, 1.08, 1.16], fov: 48, end: { after: .5, over: .7, to: [-.14, .88, 1.16] } }),
  hang: () => OUT,
  // Nearer: the hand that goes.
  slip: () => NEAR,
  leaves: () => OUT,
  drops: () => ({ ...NEAR, end: { after: .35, over: 1, to: [.1, 1.1, 1.2] } }),
};
export const seconds = (it: ChaseView, tick: number) => (tick - it.at) / HZ;
