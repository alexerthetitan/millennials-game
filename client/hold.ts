// M-047: a control that one finger holds (the stick, the look area, USE, the breath circle) and that always lets go.
// A browser can lose the pointer event that ends a touch, so every touch event also checks which fingers are really
// down: a control with none on it is let go. A new finger always takes over from the old one.

interface Moves {
  down(e: PointerEvent): void;
  move?(e: PointerEvent): void;
  /** `cancelled`: the browser took the finger away, nobody lifted it. */
  up(cancelled: boolean): void;
}

/** How long the ending pointer event may still come after the touch event before it counts as lost. */
export const LATE_MS = 300;

/** `signal` removes the touch listeners; `lost` hears of every hold whose end no pointer event reported. */
export function createHolds(signal: AbortSignal, lost?: () => void) {
  const all: { drop(): void; check(touches: TouchList, cancelled: boolean): void }[] = [];

  /** Returns "let go", for a control that ends its hold itself (the breath circle, when the thumb slides). */
  function hold(el: HTMLElement, { down, move, up }: Moves) {
    let finger: number | undefined;
    let touch = false;
    /** Fingers that only the touch check let go: their pointer event is still awaited. */
    const awaited = new Set<number>();
    const letGo = (cancelled = false) => {
      if (finger === undefined) return;
      finger = undefined;
      up(cancelled);
    };
    el.onpointerdown = (e) => {
      awaited.delete(e.pointerId);
      finger = e.pointerId;
      touch = e.pointerType !== 'mouse';
      // It may throw (the pointer is already gone, the mouse is locked): the control works without it.
      try { el.setPointerCapture(finger); } catch { /* A touch stays with its element anyway. */ }
      down(e);
    };
    if (move) el.onpointermove = (e) => { if (e.pointerId === finger) move(e); };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = (e) => {
      awaited.delete(e.pointerId);
      if (e.pointerId === finger) letGo(e.type !== 'pointerup');
    };
    all.push({
      drop() { finger = undefined; },
      check(touches, cancelled) {
        // A mouse makes no touches: only its own events end its hold.
        if (finger === undefined || !touch || Array.from(touches).some((t) => el.contains(t.target as Node))) return;
        const id = finger;
        awaited.add(id);
        letGo(cancelled);
        setTimeout(() => { if (awaited.delete(id)) lost?.(); }, LATE_MS);
      },
    });
    return () => letGo();
  }

  const check = (e: TouchEvent) => { for (const one of all) one.check(e.touches, e.type === 'touchcancel'); };
  for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) {
    window.addEventListener(type, check, { capture: true, passive: true, signal });
  }
  return { hold, /** Forgets every finger without a word: the caller resets its own state. */ drop() { for (const one of all) one.drop(); } };
}
