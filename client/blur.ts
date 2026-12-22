// M-035: the HUD's frosted glass costs the phone some GPU time every frame. Frames are averaged two seconds at a time, and
// the blur goes for good (until the page is loaded again) after two such windows in a row under 50 fps: the tint stays.
// A round's first seconds do not count (shaders, textures).
const SLOW_MS = 20;
const FRAMES = 120;
const SETTLE_MS = 5000;
let off = false;

export function blurGuard(root: HTMLElement) {
  let last = 0, sum = 0, n = 0, start = 0, slow = 0;
  root.classList.toggle('no-blur', off);
  return (now: number) => {
    if (off) return;
    start ||= now;
    const ms = now - last;
    last = now;
    // A long gap is a sleeping tab or a loading hitch, not the glass.
    if (ms > 250 || now - start < SETTLE_MS) { sum = n = 0; return; }
    sum += ms;
    if (++n < FRAMES) return;
    slow = sum / n > SLOW_MS ? slow + 1 : 0;
    if (slow === 2) root.classList.toggle('no-blur', off = true);
    sum = n = 0;
  };
}
