// M-051, floor 1: the rainbow floor's colours with their symbols (for people who do not tell colours apart).
import { rainbow as text } from './strings.ro.ts';

/** `path`: the symbol, in a box of 100 x 100. */
export const COLOURS = [
  { id: 'red', css: '#ff3f55', path: 'M50 88C20 64 9 47 9 32a21 21 0 0 1 41-7 21 21 0 0 1 41 7c0 15-11 32-41 56z' },
  { id: 'yellow', css: '#ffd21f', path: 'M50 6l13 27 29 4-21 21 5 29-26-14-26 14 5-29L8 37l29-4z' },
  { id: 'green', css: '#2fd06b', path: 'M22 12h17c-6 14-8 27-6 39 2 14 8 21 17 21s15-7 17-21c2-12 0-25-6-39h17c8 16 11 33 8 47-4 20-18 31-36 31S18 79 14 59C11 45 14 28 22 12z' },
  { id: 'blue', css: '#3f8cff', path: 'M27 78a21 21 0 0 1-3-41.8A27 27 0 0 1 76 32a23 23 0 0 1 1 46z' },
  { id: 'purple', css: '#b05cff', path: 'M60 8A42 42 0 1 0 91 63 35 35 0 0 1 60 8z' },
] as const;
export type Colour = typeof COLOURS[number]['id'];
export const colourName = (i: number) => text.colours[COLOURS[i].id];
