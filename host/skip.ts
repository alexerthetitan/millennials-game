// M-123: skipping a scene on the TV (Xer): only one that was seen to its end on this computer before, and only by holding a key for three
// seconds, so that nobody skips by mistake. Every scene has a name of its own; a new scene needs one more name and holdToSkip().
import { skipping as text } from '../shared/strings.ro.ts';

export type SceneName = 'opening' | 'win' | 'loss' | 'santas';
export const HOLD_MS = 3000;
const KEY = 'millennials.seen';
/** Keys that are the browser's or the computer's. */
const NOT_A_KEY = /^(F\d+|Shift|Control|Alt|Meta|CapsLock|Tab|Audio.*|Media.*|Brightness.*)$/;

/** Which scenes this computer has shown to their end. */
export function createSeen(storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage) {
  const mine = new Set<string>();
  function all() {
    try {
      const kept: unknown = JSON.parse(storage().getItem(KEY) ?? '[]');
      if (Array.isArray(kept)) for (const name of kept) if (typeof name === 'string') mine.add(name);
    } catch { /* Only this page's own memory. */ }
    return mine;
  }
  return {
    has: (scene: SceneName) => all().has(scene),
    add(scene: SceneName) {
      if (all().has(scene)) return;
      mine.add(scene);
      try { storage().setItem(KEY, JSON.stringify([...mine])); } catch { /* Kept in memory. */ }
    },
  };
}
export const seen = createSeen();

/** While `scene` plays its keys are nobody else's. If it was seen before, a key held for HOLD_MS calls `onSkip`, once per press; if not,
 *  nothing says that there is a skip. Returns what ends it. */
export function holdToSkip(scene: SceneName, onSkip: () => void): () => void {
  const may = seen.has(scene);
  let held: string | undefined, timer: ReturnType<typeof setTimeout> | undefined, over = false;
  const sign = may ? document.createElement('p') : undefined;
  if (sign) {
    sign.className = 'hold-skip';
    sign.style.setProperty('--hold', HOLD_MS + 'ms');
    sign.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle class="full" cx="12" cy="12" r="9" pathLength="1"/></svg><span>${text.hold}</span>`;
    document.body.append(sign);
  }
  function letGo() {
    held = undefined;
    clearTimeout(timer);
    sign?.classList.remove('held');
    if (over) forget();
  }
  function down(event: KeyboardEvent) {
    // The flashing-light warning (host/warning.ts) may still cover it: that key is the warning's.
    if (document.querySelector('dialog.safety[open]')) return;
    // M-127: a film of 50 seconds can be paused (Esc), and the pause's own keys are the pause's.
    if (scene === 'santas' && (event.key === 'Escape' || document.querySelector('.pause'))) return;
    if (NOT_A_KEY.test(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    // Over: only the key that is still down is kept from what came after the scene.
    if (over && !event.repeat) { letGo(); return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (over || !may || event.repeat || held !== undefined) return;
    held = event.code;
    sign!.classList.add('held');
    timer = setTimeout(() => { sign!.classList.remove('held'); onSkip(); }, HOLD_MS);
  }
  const up = (event: KeyboardEvent) => { if (event.code === held) letGo(); };
  function forget() {
    window.removeEventListener('keydown', down, true);
    window.removeEventListener('keyup', up, true);
    window.removeEventListener('blur', letGo);
  }
  window.addEventListener('keydown', down, true);
  window.addEventListener('keyup', up, true);
  // No key-up comes from another window.
  window.addEventListener('blur', letGo);
  return () => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    sign?.remove();
    if (held === undefined) forget();
  };
}
