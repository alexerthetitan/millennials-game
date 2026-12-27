// M-105 (Xer): the cockroaches over this player's own face, and the rat that looks round the corner of their eye. The game is a story
// that is played once, so each comes once, at its own moment of floor 3 (nothing at random), and every player gets both:
// - the cockroaches a digit was under run over whoever drove them off it, once the digit has burnt in; over whoever drove off none,
//   when the padlock opens;
// - the rat comes to everybody a little after the second digit is bare, or after the padlock if they were that quick.
// All of it is this screen's own (the pictures: shared/crawlers.ts).
import type { PerspectiveCamera } from 'three';
import type { Crawlers } from '../shared/crawlers.ts';
import { lights } from '../shared/level/digits.ts';
import type { Intent, PuzzleView } from '../shared/protocol.ts';

/** Seconds. `burnt`: after the digit is bare; `open`: after the padlock is; `rat`: after the second digit. `apart`: between the two. `seen`: what is cut off sooner comes again. */
/** M-129: one flies off with this much of the bar (three taps). */
const EACH = .16;
export const CRAWL = { burnt: 1.7, open: 1.2, rat: 6, apart: 5, seen: 1.5 } as const;

export interface CrawlNow { /** M-129: this player brushes them off: they have climbed up (`on`), and how many are left, 1 to 0. */ brush?: { on: boolean; left: number }; /** M-167: the tall one of them is there: after him none of this comes any more. */ tall?: boolean; /** Floor 3's puzzle, while this player plays it with scares on. */ puzzle?: PuzzleView; eye: Pick<Intent, 'yaw'> & { x: number; z: number }; /** Nothing else has this player or their screen. */ free: boolean }
export function createCrawl(crawlers: () => Crawlers | undefined, sound: (name: 'faceRoach' | 'faceRat') => void) {
  /** When each is due: undefined: not yet known, Infinity: it was. */
  let roach: number | undefined, rat: number | undefined, rest = 0, since = 0, last: 'roach' | 'rat' | undefined, bare: Set<string> | undefined, brushed = false, thrown = 0, over = false;
  return {
    frame(camera: PerspectiveCamera, now: number, { puzzle, eye, free, brush, tall }: CrawlNow) {
      const it = crawlers();
      if (!it) return;
      // M-129: the ones of the kitchen drawer: over the picture as long as some are left to brush off.
      if (brush) { 
        if (!brushed) { brushed = true; thrown = 0; over = false; }
        if (brush.on) {
          it.keep(brush.left > .66 ? 3 : brush.left > .33 ? 2 : 1, now, camera.aspect);
          // None in the picture yet: the next one that comes.
          if (Math.floor((1 - brush.left) / EACH) > thrown && it.fling(false, now, camera.aspect)) thrown++;
        } else if (it.on && !over) { over = true; it.fling(true, now, camera.aspect); }
      }
      else if (brushed) { brushed = false; it.stop(); }
      else if (puzzle?.kind !== 'lock') { roach = rat = bare = undefined; it.stop(); }
      else {
        const read = puzzle.digits.filter((d) => d.digit !== undefined), first = !bare;
        bare ??= new Set(puzzle.open ? ['open'] : read.map((d) => d.room));
        // Back into a round where it is over already: not for them any more.
        if (first && puzzle.open) roach = rat = Infinity;
        for (const d of read) if (!bare.has(d.room)) { bare.add(d.room); if (lights(eye, d)) roach ??= now + CRAWL.burnt; }
        if (puzzle.open && !bare.has('open')) { bare.add('open'); roach ??= now + CRAWL.open; rat ??= now + CRAWL.open + CRAWL.apart; }
        if (bare.size > 1) rat ??= now + CRAWL.rat;
        if (tall) { roach = rat = Infinity; it.stop(); }
        if (!free) {
          // Cut off before they had seen it: again, later.
          if (!tall && it.on && now - since < CRAWL.seen) { if (last === 'rat') rat = now; else roach = now; }
          it.stop();
        }
        else if (it.on) rest = now + CRAWL.apart;
        else if (now >= rest) {
          if (roach !== undefined && now >= roach) { it.roaches(3, now, camera.aspect); roach = Infinity; since = now; last = 'roach'; sound('faceRoach'); }
          else if (rat !== undefined && now >= rat) { it.rat(Math.random() < .5 ? -1 : 1, now); rat = Infinity; since = now; last = 'rat'; sound('faceRat'); }
        }
      }
      it.frame(camera, now);
    },
  };
}
