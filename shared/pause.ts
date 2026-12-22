// M-046: the page's round clock. The server stops its tick while the round is paused; what a page times by itself (Sebi's
// mouth, Adiță's scare, how late a snapshot is) goes by this clock, which stands still with it and carries on after it.
let since: number | undefined;
let lost = 0;

/** A performance.now() (or animation frame) time on the round's clock. */
export const roundTime = (now: number) => Math.min(now, since ?? Infinity) - lost;
export const roundNow = () => roundTime(performance.now());
export const frozen = () => since !== undefined;

interface Timer { run: () => void; due: number; id?: ReturnType<typeof setTimeout> }
const timers = new Set<Timer>();
function arm(timer: Timer) {
  timer.id = setTimeout(() => { timers.delete(timer); timer.run(); }, Math.max(0, timer.due - roundNow()));
}
/** setTimeout on the round's clock. Returns its cancel. */
export function roundTimeout(run: () => void, ms: number) {
  const timer: Timer = { run, due: roundNow() + ms };
  timers.add(timer);
  if (!frozen()) arm(timer);
  return () => { clearTimeout(timer.id); timers.delete(timer); };
}

/** With every snapshot. True when that changed something. */
export function freeze(on: boolean, now = performance.now()) {
  if (on === frozen()) return false;
  if (on) {
    since = now;
    for (const timer of timers) clearTimeout(timer.id);
  } else {
    lost += now - since!;
    since = undefined;
    for (const timer of timers) arm(timer);
  }
  return true;
}
