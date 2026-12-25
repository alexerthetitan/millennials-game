// M-115b: is the phone held still? While he listens at the door a phone that moves is heard as a touch is. The motion sensor only
// exists over https, and an iPhone asks for leave (from a tap: the lobby's button); without either, touching alone counts. A laptop: its
// mouse. The numbers: STILL in shared/door.ts.
import { STILL } from '../shared/door.ts';

/** Jolts within a moment: one is a knock on the table or a trembling hand, several are a phone that moves. */
export function createJolts() {
  let rest: { x: number; y: number; z: number } | undefined, at: number[] = [];
  return {
    reset() { rest = undefined; at = []; },
    /** `push`: metres a second squared, gravity in it or not; `spin`: degrees a second. True: it moves. */
    feel(push: { x: number; y: number; z: number } | undefined, spin: number, now: number) {
      let off = 0;
      if (push) {
        // What it reads at rest, whichever way it is held, is followed slowly.
        rest ??= { ...push };
        off = Math.hypot(push.x - rest.x, push.y - rest.y, push.z - rest.z);
        for (const k of ['x', 'y', 'z'] as const) rest[k] += (push[k] - rest[k]) * .05;
      }
      at = at.filter((t) => now - t < STILL.within);
      if ((off > STILL.push || spin > STILL.spin) && now - (at.at(-1) ?? -Infinity) >= STILL.apart) at.push(now);
      if (at.length < STILL.jolts) return false;
      at = [];
      return true;
    },
  };
}

type Asking = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };
/** In a tap: an iPhone only lets a page ask then, and remembers the answer. */
export function askMotion() {
  const sensor = typeof DeviceMotionEvent === 'undefined' ? undefined : DeviceMotionEvent as Asking;
  if (sensor?.requestPermission && isSecureContext) sensor.requestPermission().catch(() => { /* Then touching alone counts. */ });
}

/** `listening`: he does; `moved`: it was heard. */
export function watchStill(listening: () => boolean, moved: () => void, signal: AbortSignal, mouse: boolean) {
  const jolts = createJolts();
  let way = 0, since = 0;
  // A page that was loaded again has never been through the lobby.
  window.addEventListener('touchend', askMotion, { once: true, signal });
  window.addEventListener('devicemotion', (e) => {
    if (!listening()) { jolts.reset(); return; }
    const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity, r = e.rotationRate;
    if (jolts.feel(a?.x != null ? { x: a.x, y: a.y ?? 0, z: a.z ?? 0 } : undefined, Math.hypot(r?.alpha ?? 0, r?.beta ?? 0, r?.gamma ?? 0), performance.now())) moved();
  }, { signal });
  if (mouse) document.addEventListener('mousemove', (e) => {
    const now = performance.now(), far = Math.hypot(e.movementX, e.movementY);
    if (!listening() || now - since > STILL.within) { way = 0; since = now; }
    // One huge jump is the browser's, not a hand's.
    if (!listening() || far > 250) return;
    way += far;
    if (way > STILL.mouse) { way = 0; moved(); }
  }, { signal });
}
