// Phone or laptop? (M-023) Decided by how the player actually uses the page, not by the user agent: the kind of
// pointer the browser reports to start with, then the first real input (a touch = phone, a mouse press or a key =
// laptop). The join screen has a switch that forces either one; it is remembered on this device.
export type Device = 'phone' | 'desktop';

const FORCED = 'device';
// M-190: a browser that lets a page store nothing throws at every touch of it.
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Not remembered. */ } };
let mine: Device | undefined;
export const settings = {
  /** Mouse look speed, 1 = default. */
  get sensitivity() { return Math.min(3, Math.max(.2, Number(read('mouse-sensitivity')) || 1)); },
  set sensitivity(value: number) { write('mouse-sensitivity', String(value)); },
  get invertY() { return read('mouse-invert') === '1'; },
  set invertY(on: boolean) { write('mouse-invert', on ? '1' : '0'); },
};

export function forced(): Device | undefined {
  const value = read(FORCED);
  return value === 'phone' || value === 'desktop' ? value : mine;
}
export function force(device: Device | undefined) {
  mine = device;
  if (device) write(FORCED, device);
  else try { localStorage.removeItem(FORCED); } catch { /* It was never there. */ }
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
