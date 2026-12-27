// M-175: the round's clock counts ticks of a fixed length, so the ticks have to come on time. `setInterval` counts each wait from the one before and
// a millisecond more: 51 to 52 ms for a tick of 50, a round 2 to 3 % slow, and everything on a page that has a clock of its own (sounds, films) apart from it.

/** Milliseconds. As late as this, the ticks missed are made up for (at most four, one after another); later than this (the machine slept, the process
 *  hung) the time is lost, and it goes on from now. */
export const LOST = 200;

/** Runs `tick` every `step` ms of real time: each waits for the moment it is due, not for `step` after the one before. */
export function keepTicking(tick: () => void, step: number, { now = () => performance.now(), wait = (go: () => void, ms: number): void => { setTimeout(go, ms); } } = {}) {
  let due = now() + step;
  const go = () => {
    if (now() - due > LOST) due = now();
    due += step;
    // (A tick that throws does not end the round: as with setInterval, the next one comes.)
    try { tick(); } finally { wait(go, Math.max(0, due - now())); }
  };
  wait(go, step);
}
