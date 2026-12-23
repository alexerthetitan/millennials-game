const achievement = 'millennials.level1.cleared';
/** M-028: the best stars on level 1 (1–3), shown on the level select. */
const best = 'millennials.level1.stars';
/** M-009: this computer plays without full-screen static. */
const quiet = 'millennials.calm';
/** M-033 B: this computer plays without the jumpscares. */
const spared = 'millennials.noScares';

// A browser may disable storage even on a working LAN connection.
export function progress(storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage) {
  let saved = false;
  let stars = 0;
  let calm = false;
  let scares = true;
  try {
    saved = storage().getItem(achievement) === '1';
    stars = Math.max(0, Math.min(3, Number(storage().getItem(best)) || 0));
    calm = storage().getItem(quiet) === '1';
    scares = storage().getItem(spared) !== '1';
  } catch { /* Room-only storage. */ }
  return {
    restore: () => saved,
    observe(cleared: boolean) {
      if (!cleared || saved) return;
      saved = true;
      try { storage().setItem(achievement, '1'); } catch { /* Keep it in memory. */ }
    },
    calm: () => calm,
    setCalm(on: boolean) {
      calm = on;
      try { storage().setItem(quiet, on ? '1' : '0'); } catch { /* Keep it in memory. */ }
    },
    scares: () => scares,
    setScares(on: boolean) {
      scares = on;
      try { storage().setItem(spared, on ? '0' : '1'); } catch { /* Keep it in memory. */ }
    },
    /** The best stars so far. */
    stars: () => stars,
    /** A won round's stars: kept when better than the best. */
    record(earned: number | undefined) {
      if (!earned || earned <= stars) return;
      stars = Math.min(3, earned);
      try { storage().setItem(best, String(stars)); } catch { /* Keep it in memory. */ }
    },
  };
}
