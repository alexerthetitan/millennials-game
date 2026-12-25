// M-105 (Xer): when a cockroach runs over this player's face, and when a rat looks round the corner of their eye. Floor 3 only, all of
// it this screen's own (the pictures: shared/crawlers.ts): it hides nothing that matters for long, and nobody else sees it.
import type { PerspectiveCamera } from 'three';
import type { Crawlers } from '../shared/crawlers.ts';

/** Seconds on floor 3, free to look about: to the first, then between two. `near`: how much faster among the cockroaches. `apart`: the
 *  least between the two kinds. `after`: a rat, so long after the torches are back from a wrong code. */
export const CRAWL = { roach: { first: [7, 14], then: [22, 45] }, rat: { first: [25, 45], then: [55, 100] }, near: 1.8, apart: 7, after: 1.2 } as const;
const between = ([a, b]: readonly [number, number], random: () => number) => a + (b - a) * random();

export interface CrawlNow { /** On floor 3, with scares on. */ here: boolean; /** Nothing else has this player or their screen. */ free: boolean; /** Cockroaches live in this room. */ near: boolean; /** The last wrong code: its tick, and for how many seconds the torches have been back (less than 0: not yet). */ slip?: { id: number; ago: number } }
export function createCrawl(crawlers: () => Crawlers | undefined, sound: (name: 'faceRoach' | 'faceRat') => void, random = Math.random) {
  let last = 0, roach = 0, rat = 0, rest = 0, was = false, answered: number | undefined;
  return {
    frame(camera: PerspectiveCamera, now: number, { here, free, near, slip }: CrawlNow) {
      const it = crawlers(), dt = Math.min(.25, Math.max(0, now - last));
      last = now;
      if (!it) return;
      if (here && !was) { roach = between(CRAWL.roach.first, random); rat = between(CRAWL.rat.first, random); rest = 0; answered = slip?.id; }
      was = here;
      if (!here || !free) { if (it.on) it.stop(); }
      else if (!it.on) {
        rest -= dt;
        roach -= dt * (near ? CRAWL.near : 1);
        rat -= dt;
        if (slip && slip.id !== answered && slip.ago >= CRAWL.after) { answered = slip.id; if (slip.ago < 6) rat = rest = 0; }
        if (rest <= 0 && rat <= 0) { it.rat(random() < .5 ? -1 : 1, now); rat = between(CRAWL.rat.then, random); rest = CRAWL.apart; sound('faceRat'); }
        else if (rest <= 0 && roach <= 0) {
          const dice = random();
          it.roaches(dice < .55 ? 1 : dice < .85 ? 2 : 3, now, camera.aspect, random);
          roach = between(CRAWL.roach.then, random); rest = CRAWL.apart; sound('faceRoach');
        }
      }
      it.frame(camera, now);
    },
  };
}
