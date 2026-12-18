export const HZ = 20;
export const TICK_MS = 1000 / HZ;
export const PORT = 3000;
export const CHARACTERS = ['alex', 'rada', 'marica', 'klax'] as const;
export type Character = (typeof CHARACTERS)[number];
export const COLORS = { alex: '#ff855b', rada: '#65e6c1', marica: '#c3a0ff', klax: '#ffd658' };
export const WALK_SPEED = 2;
export const EYE_HEIGHT = 1.53;
/** Lobby and level select keep a dropped player's character this long. */
export const RESERVE_MS = 15_000;

export const ROUND = {
  start: 0, target: 23, degreesPerStep: 1,
  riseTicks: 3 * HZ, fallTicks: 10 * HZ, holdTicks: 15 * HZ, durationTicks: 8 * 60 * HZ,
  reach: 1,
} as const;

export const SEBI = {
  grid: .1, walk: 1.4, response: 2.6, speedFactor: 1.1,
  alerts: [5, 10, 13, 16, 19, 22, ROUND.target],
  sight: 5, darkSight: 1.2, halfCone: Math.PI / 4, investigateTicks: 3 * HZ,
} as const;

/** Caught in Sebi's room: he chases, grabs the ear and walks the player to the hallway. */
export const EJECT = {
  chase: 2.4, grab: .7, lostTicks: 2 * HZ, rerouteTicks: HZ / 2,
  drop: { x: 5.1, z: 7.2 }, trail: .6,
} as const;

/** Hiding under beds and in wardrobes: reach from the furniture edge. Sebi never sees a hidden player. */
export const HIDE = { reach: .7 } as const;

/** Caught pranking: Sebi walks over and lectures the frozen player on three of his hot takes. */
export const LECTURE = {
  topics: 3, reach: 1.1,
  pickTicks: 15 * HZ, rightTicks: 1.5 * HZ, fullTicks: 8 * HZ, verdictTicks: 10 * HZ, grumbleTicks: 5 * HZ,
  /** Sebi gives up after a minute: he is busy (no alerts) for the whole lecture. */
  maxTicks: 60 * HZ,
} as const;
