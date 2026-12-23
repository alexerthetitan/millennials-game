// The stains of one room of act 3's flat as numbers, for tools/blender/horror_reference.py: marks.ts ROOM > marks.json
import { HOME_MARKS } from '../../shared/decor/horror.ts';
import { STAINS } from '../../shared/decor/pictures.ts';
import { frame } from '../../shared/decor/surface.ts';

const marks = HOME_MARKS.filter(({ room }) => room === process.argv[2]).map(({ id, at, normal, size = 1, turn, flip }) => {
  const { atlas, part: [u0, v0, u1, v1], wide, high } = STAINS[id], { right, up } = frame(normal, turn);
  return { atlas, part: flip ? [u1, v0, u0, v1] : [u0, v0, u1, v1], w: wide * size, h: high * size, at, n: normal, right: right.toArray(), up: up.toArray() };
});
console.log(JSON.stringify(marks));
