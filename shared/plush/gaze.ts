// M-056: what a phone shows of the plush animals. The server lets them walk only while nobody has them in view, but this phone's
// player may have turned round a quarter of a second ago and the server not know it yet. So whatever this phone has in its picture
// stays as it was shown last; the news comes once it is out of the picture. The TV and the ghosts see everything as it is.
import { inPicture } from '../level/plush.ts';
import { SWING_MS } from '../level/swing.ts';
import type { Intent, PlushAnimal } from '../protocol.ts';

export function createGaze() {
  let shown: PlushAnimal[] | undefined;
  /** Since when each door is shut: until its leaf is home one sees past it. */
  const shutAt = new Map<string, number>();
  return {
    /** `eye`: where this phone's player stands and looks now; undefined: nobody's eye. `now`: ms. */
    look(next: readonly PlushAnimal[] | undefined, eye: (Intent & { pitch?: number }) | undefined, closed: readonly string[], now: number): readonly PlushAnimal[] | undefined {
      for (const id of shutAt.keys()) if (!closed.includes(id)) shutAt.delete(id);
      for (const id of closed) if (!shutAt.has(id)) shutAt.set(id, shown ? now : -Infinity);
      if (!next) { shown = undefined; return undefined; }
      // An open front door is in the list too (FRONT_OPEN): at once, one sees through it as soon as it moves.
      const shut = closed.filter((id) => id.includes(':') || now - shutAt.get(id)! > SWING_MS);
      const was = shown;
      return shown = next.map((animal, i) => was?.[i] && eye && (inPicture(eye, was[i], shut) || inPicture(eye, animal, shut)) ? was[i] : animal);
    },
  };
}
