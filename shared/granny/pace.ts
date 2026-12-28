// M-171, M-172: how a long sound keeps up with the round's clock without a jump. That clock runs up to 2 % slower than a page's sound under load
// (its ticks are timers), and every page counts by it. So the sound keeps up as a player with a slow hand would, a little slower or faster.

/** `most`: how much, about half a semitone. `slew`: how quickly it may change, a second: under 3 cents, which no ear follows. `lost`: seconds;
 *  only this far off (the page slept) is there nothing for it but to start again. */
const PACE = { most: .03, slew: .0015, pull: .06, learn: .0009, smooth: 1, lost: 2 } as const;
/** `behind`: seconds the sound is behind the clock. Gives how fast to play it. */
export function createPace() {
  let rate = 1, steady = 0, mean: number | undefined;
  return (behind: number, dt: number) => {
    mean = mean === undefined ? behind : mean + (behind - mean) * (1 - Math.exp(-dt / PACE.smooth));
    const bound = (v: number, by: number) => Math.max(-by, Math.min(by, v));
    steady = bound(steady + mean * PACE.learn * dt, PACE.most);
    return rate += bound(1 + bound(steady + mean * PACE.pull, PACE.most) - rate, PACE.slew * dt);
  };
}

/** A loop of `long` seconds that began `at` seconds in, at the sound card's time `when`. The function it gives, with every snapshot: `right`:
 *  where it should be at `now`. False: it is lost, start it again. */
export function keepUp(source: AudioBufferSourceNode, long: number, at: number, when: number) {
  const pace = createPace();
  return (right: number, now: number): boolean => {
    const dt = now - when;
    at = (at + dt * source.playbackRate.value) % long;
    when = now;
    // The short way round the loop.
    const behind = ((right - at) % long + long * 1.5) % long - long / 2;
    if (Math.abs(behind) >= PACE.lost) return false;
    if (dt > 0) source.playbackRate.value = pace(behind, Math.min(dt, .5));
    return true;
  };
}
