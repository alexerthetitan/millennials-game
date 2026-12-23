// M-062: which picture this player's page draws. A laptop or PC gets the TV's (its files, its lit materials); a phone or a
// tablet the light one. Decided once, when the loading screen starts (or a round is joined), so nothing loads twice. A laptop
// that could not hold it remembers that, and so does a tab whose detailed files or graphics context failed.
import { device } from './device.ts';
import { cpuProbe, pickBackend } from '../shared/quality.ts';
import type { Eyes } from '../shared/gpu/eyes.ts';

export type Graphics = 'full' | 'light';
const SLOW = 'graphics-slow', FAILED = 'graphics-failed';
/** A slow laptop tries the full picture again after this long: it may have been a busy evening or a flat battery. */
export const FORGET_MS = 7 * 24 * 3600 * 1000;

const read = (store: () => Storage, key: string) => { try { return store().getItem(key); } catch { return null; } };
const write = (store: () => Storage, key: string, value: string) => { try { store().setItem(key, value); } catch { /* private mode */ } };

/** The machine, not the controls: a tablet or a phone with a keyboard or a mouse plays like a laptop (device.ts) but keeps the
 *  light picture. An iPad says it is a Mac; it has a touch screen. */
const computer = () => matchMedia('(pointer: fine) and (hover: hover)').matches && !/Android|iPhone|iPad|Mobile/.test(navigator.userAgent)
  && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

let chosen: Graphics | undefined;
/** `?graphics=full` or `light` forces one (tests, and a player who wants to). */
export function graphics(now = Date.now()): Graphics {
  if (chosen) return chosen;
  const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('graphics');
  if (asked === 'light' || read(() => sessionStorage, FAILED)) return chosen = 'light';
  if (asked === 'full') return chosen = 'full';
  const slow = Number(read(() => localStorage, SLOW) ?? 0);
  return chosen = device() !== 'desktop' || !computer() || slow && now - slow < FORGET_MS ? 'light' : 'full';
}
/** A new loading decides again. True: another picture than before, so what was loaded ahead is of no use. */
export function decideAgain() {
  const before = chosen;
  chosen = undefined;
  return !!before && graphics() !== before;
}
/** From the next round on, on this device. */
export function tooSlow(now = Date.now()) { write(() => localStorage, SLOW, String(now)); }
/** From now on, in this tab. */
export function failed() { write(() => sessionStorage, FAILED, '1'); chosen = undefined; }

const NO_GPU = 'graphics-no-gpu';
/** Its WebGPU device was lost: this tab draws the detailed picture with WebGL from now on. */
export function noGpu() { write(() => sessionStorage, NO_GPU, '1'); }
type Opened = Eyes | undefined | 'closed';
let opening: Promise<Opened> | undefined, open: Eyes | undefined, answered = false;
/** A download or a graphics driver that never answers must not hold the whole room on the loading screen. */
const WAIT_MS = 10000;
/** A laptop with WebGPU draws with the TV's effects (shared/gpu/eyes.ts): opened once, before the flat is loaded, because the
 *  flat's materials are made for it. Undefined: WebGL; 'closed': closeGpu() came first, and nothing may be loaded for it.
 *  A phone never gets as far as the download. */
export function openGpu(): Promise<Opened> {
  if (opening) return opening;
  const mine: Promise<Opened> = start().then((eyes) => {
    if (opening !== mine) { eyes?.close(); return 'closed'; }
    answered = true;
    eyes?.use();
    return open = eyes;
  });
  return opening = mine;
}
async function start() {
  if (graphics() !== 'full' || read(() => sessionStorage, NO_GPU) || pickBackend(location.search, 'gpu' in navigator, cpuProbe) !== 'webgpu') return undefined;
  const eyes = import('../shared/gpu/eyes.ts').then((it) => it.openEyes()).catch((error: unknown) => {
    console.warn('graphics: WebGPU unavailable, using WebGL', error);
    return undefined;
  });
  let late = false, timer: ReturnType<typeof setTimeout> | undefined;
  void eyes.then((it) => { if (late) it?.close(); });
  const none = new Promise<undefined>((done) => { timer = setTimeout(() => { late = true; done(undefined); }, WAIT_MS); });
  return Promise.race([eyes, none]).finally(() => clearTimeout(timer));
}
/** The open one, for the round. */
export const gpu = () => open;
/** The round may start: its renderer is known. */
export const gpuKnown = () => graphics() !== 'full' || answered;
/** The round is over, or what was loaded for it is let go. */
export function closeGpu() {
  open?.close();
  opening = open = undefined;
  answered = false;
}
