export const HZ = 20;
export const TICK_MS = 1000 / HZ;
export const PORT = 3000;
export const CHARACTERS = ['alex', 'rada', 'marica', 'klax'] as const;
export type Character = (typeof CHARACTERS)[number];
export const COLORS = { alex: '#ff855b', rada: '#65e6c1', marica: '#c3a0ff', klax: '#ffd658' };
export const WALK_SPEED = 2;
export const EYE_HEIGHT = 1.53;
