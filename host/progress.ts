const achievement = 'millennials.level1.cleared';

// A browser may disable storage even on a working LAN connection.
export function progress(storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage) {
  let saved = false;
  try { saved = storage().getItem(achievement) === '1'; } catch { /* Room-only storage. */ }
  return {
    restore: () => saved,
    observe(cleared: boolean) {
      if (!cleared || saved) return;
      saved = true;
      try { storage().setItem(achievement, '1'); } catch { /* Keep it in memory. */ }
    },
  };
}
