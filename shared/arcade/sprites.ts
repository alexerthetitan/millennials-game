// M-125: the little people of the retro game, 12 pixels wide, drawn as letters. The same four as in the real one.
import type { Character } from '../constants.ts';

export type Who = Character | 'sebi';
export type Way = 'down' | 'up' | 'left' | 'right';
/** h hair or hat, H its second tone, s skin, b beard, e eyes, t top, T its second tone (sleeves, stripes), r a stripe, l legs, f shoes. */
const HEAD = {
  down: ['...hhhhhh...', '..hhhhhhhh..', '..hhssssHh..', '..hsesseSh..', '...ssssss...', '...bbbbbb...'],
  up: ['...hhhhhh...', '..hhhhhhhh..', '..hhhhhhHh..', '..hhhhhhHh..', '...hhhhHh...', '....ssss....'],
  right: ['...hhhhh....', '..hhhhhhh...', '..hhHssss...', '..hhHsses...', '...hsssss...', '....bbbb....'],
};
const HAT = {
  down: ['...hhhhhh...', '..hhhHhhhh..', '..hHhhhhHh..', '.HHHHHHHHHH.', '...sessse...', '...bbbbbb...'],
  up: ['...hhhhhh...', '..hhhHhhhh..', '..hHhhhhHh..', '.HHHHHHHHHH.', '...ssssss...', '....ssss....'],
  right: ['...hhhhhh...', '..hhhHhhhh..', '..hHhhhhHh..', '.HHHHHHHHHH.', '...ssssse...', '....bbbb....'],
};
const BODY = {
  down: ['..tttttttt..', '.TttttttttT.', '.rtttTTtttr.', '.sttttttttS.', '...tttttt...'],
  up: ['..tttttttt..', '.TttttttttT.', '.rttttttttr.', '.sttttttttS.', '...tttttt...'],
  right: ['...tttttt...', '...tTTttt...', '...trrttt...', '...tssttt...', '...tttttt...'],
};
const LEGS = {
  down: [['...ll..ll...', '...ll..ll...', '...ff..ff...'], ['...ll..ll...', '...ff..ll...', '.......ff...'], ['...ll..ll...', '...ll..ff...', '...ff.......']],
  right: [['....llll....', '....llll....', '....ffff....'], ['...lllll....', '..ll..ll....', '..ff...ff...'], ['....llll....', '....llll....', '....ffff....']],
};
/** On a chair, from the side: the knees forward, the hands on the desk. */
const SITS = ['...tttttt...', '...tTTTTTss.', '...trrttt...', '...llllllll.', '...llllllll.', '........ll..', '........ff..'];

const LOOK: Record<Who, Record<string, string>> = {
  marica: { h: '#2b1d18', H: '#443029', s: '#e6ae86', S: '#e6ae86', b: '#5d4032', e: '#1b1420', t: '#33333d', T: '#f1ede6', r: '#d8404a', l: '#23283c', f: '#f2efe6' },
  alex: { h: '#3a2519', H: '#56382a', s: '#eab78f', S: '#eab78f', b: '#eab78f', e: '#1b1420', t: '#8d5bc9', T: '#7446ab', r: '#7446ab', l: '#6f93bd', f: '#f2efe6' },
  rada: { h: '#e4f0f3', H: '#86bfd2', s: '#ecbd97', S: '#ecbd97', b: '#8a6248', e: '#1b1420', t: '#3d4450', T: '#535d6d', r: '#ecbd97', l: '#22242e', f: '#7b4a2c' },
  klax: { h: '#1c1715', H: '#352c28', s: '#dda37b', S: '#dda37b', b: '#3b2a22', e: '#1b1420', t: '#2b2b34', T: '#3a3a45', r: '#dda37b', l: '#a9c3dc', f: '#4a3222' },
  sebi: { h: '#4d3323', H: '#6d4b35', s: '#efbe98', S: '#efbe98', b: '#6d4b35', e: '#1b1420', t: '#8fc4ea', T: '#6ea8d4', r: '#6ea8d4', l: '#d9c596', f: '#17171c' },
};
export const SKIN = LOOK;

/** `at`: between the feet. `step`: 0 stands, 1 and 2 walk. */
export function person(ctx: CanvasRenderingContext2D, who: Who, x: number, y: number, way: Way, step = 0, sits = false) {
  const side = way === 'left' ? 'right' : way, head = (who === 'rada' ? HAT : HEAD)[side];
  const rows = sits ? [...head, ...SITS] : [...head, ...BODY[side], ...LEGS[side === 'right' ? 'right' : 'down'][step]];
  const look = LOOK[who], top = y - rows.length + (step ? 1 : 0);
  const cells: [number, number, string][] = [];
  rows.forEach((row, r) => [...row].forEach((c, i) => { if (c !== '.') cells.push([way === 'left' ? 11 - i : i, r, look[c]]); }));
  // One dark line round them: they stand out from every floor.
  ctx.fillStyle = '#120f1a';
  for (const [i, r] of cells) { ctx.fillRect(x - 6 + i - 1, top + r, 3, 1); ctx.fillRect(x - 6 + i, top + r - 1, 1, 3); }
  for (const [i, r, colour] of cells) { ctx.fillStyle = colour; ctx.fillRect(x - 6 + i, top + r, 1, 1); }
}

/** The one more: too tall, too thin, arms to the knees, nothing in its face, and it never moves. */
const TALL = ['....####....', '...######...', '...######...', '...######...', '....####....', '.....##.....', '..########..', '.##########.', '.##.####.##.', '.##.####.##.', '.##.####.##.', '.##.####.##.',
  '.##.####.##.', '.##.####.##.', '.##.####.##.', '.##.#..#.##.', '.#..#..#..#.', '.#..#..#..#.', '....#..#....', '....#..#....', '....#..#....', '....#..#....', '....#..#....', '...##..##...'];
export function stranger(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#040308';
  TALL.forEach((row, r) => [...row].forEach((c, i) => { if (c === '#') ctx.fillRect(x - 6 + i, y - TALL.length + r, 1, 1); }));
}
