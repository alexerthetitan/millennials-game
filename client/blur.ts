// M-035: the HUD's frosted glass costs the phone some GPU time every frame. Frames are averaged two seconds at a time, and
// the blur goes for good (until the page is loaded again) once the phone runs under 50 fps with it:
// the tint stays.
const SLOW_MS = 20;
const FRAMES = 120;
let off = false;

export function blurGuard(root: HTMLElement) {
  let last = 0, sum = 0, n = 0;
  root.classList.toggle('no-blur', off);
  return (now: number) => {
    if (off) return;
    const ms = now - last;
    last = now;
    // Act 3 has no glass; a long gap is a sleeping tab or a loading hitch, not the glass.
    if (ms > 250 || root.classList.contains('horror')) { sum = n = 0; return; }
    sum += ms;
    if (++n < FRAMES) return;
    if (sum / n > SLOW_MS) root.classList.toggle('no-blur', off = true);
    sum = n = 0;
  };
}
