// Phone or laptop? (M-023) Decided by how the player actually uses the page, not by the user agent: the kind of
// pointer the browser reports to start with, then the first real input (a touch = phone, a mouse press or a key =
// laptop). The join screen has a switch that forces either one; it is remembered on this device.
export type Device = 'phone' | 'desktop';

const FORCED = 'device';
export const settings = {
  /** Mouse look speed, 1 = default. */
  get sensitivity() { return Math.min(3, Math.max(.2, Number(localStorage.getItem('mouse-sensitivity')) || 1)); },
  set sensitivity(value: number) { localStorage.setItem('mouse-sensitivity', String(value)); },
  get invertY() { return localStorage.getItem('mouse-invert') === '1'; },
  set invertY(on: boolean) { localStorage.setItem('mouse-invert', on ? '1' : '0'); },
};

export function forced(): Device | undefined {
  const value = localStorage.getItem(FORCED);
  return value === 'phone' || value === 'desktop' ? value : undefined;
}
export function force(device: Device | undefined) {
  if (device) localStorage.setItem(FORCED, device);
  else localStorage.removeItem(FORCED);
}

let seen: Device = matchMedia('(pointer: fine) and (hover: hover)').matches ? 'desktop' : 'phone';
export function device(): Device {
  return forced() ?? seen;
}

/** Follow the first real inputs until the round starts; `changed` runs when they contradict the guess. */
export function watchInput(changed: (device: Device) => void) {
  const controller = new AbortController();
  const set = (next: Device) => {
    if (next === seen) return;
    seen = next;
    if (!forced()) changed(next);
  };
  addEventListener('pointerdown', (e) => set(e.pointerType === 'mouse' ? 'desktop' : 'phone'), { signal: controller.signal, passive: true });
  // Not the on-screen keyboard of a phone typing the room code (a text field, or composing).
  addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229 || e.target instanceof HTMLInputElement) return;
    if (e.code.startsWith('Key') || e.code.startsWith('Arrow')) set('desktop');
  },
    { signal: controller.signal });
  return () => controller.abort();
}
