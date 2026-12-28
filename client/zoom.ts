// The phone's page never zooms (Xer's playtest, 28 Dec: a double tap zoomed in, and nothing zoomed out again, because the game takes every
// touch). touch-action in style.css stops it in most browsers; Safari on the iPhone ignores the viewport's `user-scalable`, and
// has gestures of its own, so they are stopped here too. No press is lost: buttons keep their taps, however fast.
const DOUBLE_MS = 350, NEAR = 40;

export function noZoom(page: Document = document) {
  const view = window.visualViewport, zoomed = () => !!view && view.scale > 1.01;
  // While it is zoomed in all the same, the fingers may zoom it out.
  const stop = (e: Event) => { if (e.cancelable && !zoomed()) e.preventDefault(); };
  for (const type of ['gesturestart', 'gesturechange', 'dblclick']) page.addEventListener(type, stop, { passive: false });
  page.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e); }, { passive: false });
  let last = { at: -Infinity, x: 0, y: 0 };
  page.addEventListener('touchend', (e) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    const again = e.timeStamp - last.at < DOUBLE_MS && Math.hypot(touch.clientX - last.x, touch.clientY - last.y) < NEAR;
    last = { at: e.timeStamp, x: touch.clientX, y: touch.clientY };
    // What is tapped by a click would lose it.
    if (again && !(e.target as Element | null)?.closest?.('button, a, input, select, textarea, label, summary, [role="button"]')) stop(e);
  }, { passive: false });
  // Zoomed in by something else (the system, a field): a new viewport puts it back.
  const meta = page.querySelector<HTMLMetaElement>('meta[name="viewport"]'), rule = meta?.content ?? '';
  let timer = 0;
  view?.addEventListener('resize', () => {
    if (!meta || !zoomed()) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!zoomed()) return;
      meta.content = rule + ', minimum-scale=1';
      requestAnimationFrame(() => { meta.content = rule; });
    }, 250);
  });
}
