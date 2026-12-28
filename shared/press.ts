// M-142: what is chosen and pressed in the story moments, in the game's glass, for every scene alike: two words with their time, one
// button (tapped, pressed when its ring closes, or held), and the tube they and Sebi pull at. A scene passes its words and the kind of
// press; the looks are all in press.css. Who may press, when, and what counts as a miss is not in here (momentbar.ts, chasebar.ts).
// How to use it: docs/cards/M-142-presses.md.
import './press.css';

/** `tap`: fast, again and again. `ring`: once, when the ring is closed. `hold`: and do not let go. */
export type PressKind = 'tap' | 'ring' | 'hold';
export interface PressLook {
  kind: PressKind; word: string;
  /** How far the ring still is: 1 wide open, 0 on the button. */
  open?: number;
  /** Lit (for `hold`: held right now), or the glass is cracked. */
  hit?: boolean; miss?: boolean;
  /** The latest one missed (its tick): a new one cracks the glass, and that fades by itself, also while the next ring closes. */
  missed?: number;
  /** That was the end of it: the crack stays; `fades`, 0 to 1: all of it goes out. */
  broken?: boolean; fades?: number;
  /** `hold`: how much of it is done, 0 to 1. */
  done?: number;
}
/** From here on the time of a choice is red. */
const LATE = .3;
/** How long the crack is seen, in ms, the last part of it fading. */
const CRACKED = 500;
const CRACK = '<svg viewBox="0 0 100 100"><path vector-effect="non-scaling-stroke" d="M58 44 40 30 34 2M40 30 4 22M58 44 78 28 84 2M78 28 100 36M58 44 62 70 46 100M62 70 94 90M58 44 30 58 6 86M30 58 0 54"/></svg>';

const text = (at: Element, what: string) => { if (at.textContent !== what) at.textContent = what; };
const add = (host: HTMLElement, name: string, html: string) => {
  const el = document.createElement('div');
  el.className = name;
  el.hidden = true;
  el.innerHTML = html;
  host.append(el);
  return el;
};

/** Two words, left and right. `keys`: a laptop's. */
export function createWays(host: HTMLElement, keys?: readonly [string, string]) {
  const el = add(host, 'g-ways', '<b><i></i><span></span></b><b><i></i><span></span></b>'), sides = [...el.children] as HTMLElement[];
  if (keys) sides.forEach((b, i) => { (b.firstElementChild as HTMLElement).dataset.key = keys[i]; });
  return {
    /** Every frame. `left`: how much of the time, 1 to 0. */
    frame(it: { words: readonly [string, string]; left: number; picked?: 0 | 1 } | undefined) {
      if (el.hidden === !!it) el.hidden = !it;
      if (!it) return;
      sides.forEach((b, i) => {
        text(b.lastElementChild!, it.words[i]);
        b.classList.toggle('on', it.picked === i);
        b.classList.toggle('off', it.picked !== undefined && it.picked !== i);
      });
      el.style.setProperty('--left', String(it.left));
      el.classList.toggle('late', it.left < LATE);
    },
  };
}

/** The button. `key`: a laptop's. */
export function createPress(host: HTMLElement, key?: string) {
  const el = add(host, 'g-press', `<u></u><i></i><i></i><b></b><span></span>${CRACK}`), button = el.querySelector('b')!, word = el.querySelector('span')!, ring = el.querySelector('i')!, crack = el.querySelector('svg')!;
  let cracked: number | undefined;
  if (key) button.dataset.key = key;
  return {
    /** Every frame. */
    frame(it: PressLook | undefined) {
      if (el.hidden === !!it) el.hidden = !it;
      if (!it) return;
      text(word, it.word);
      for (const kind of ['tap', 'hold'] as const) el.classList.toggle(kind, it.kind === kind);
      el.classList.toggle('ring', it.kind !== 'tap');
      el.classList.toggle('hit', !!it.hit);
      el.classList.toggle('miss', !!it.miss && !it.hit);
      el.classList.toggle('broken', !!it.broken);
      el.style.opacity = it.fades ? String(1 - it.fades ** 2) : '';
      if (it.missed !== undefined && it.missed !== cracked) {
        cracked = it.missed;
        crack.animate([{ opacity: .95 }, { opacity: .95, offset: .55 }, { opacity: 0 }], CRACKED);
      }
      ring.style.transform = it.kind === 'tap' ? '' : `scale(${1 + .9 * (it.open ?? 0)})`;
      if (it.kind === 'hold') el.style.setProperty('--done', String(it.done ?? 0));
    },
    /** Pressed: it gives. */
    knock() { button.animate([{ transform: 'scale(.86)' }, { transform: 'scale(1)' }], { duration: 110 }); },
  };
}

/** Who pulls harder. */
export function createTube(host: HTMLElement) {
  const el = add(host, 'g-tube', '<div><i></i></div>');
  el.hidden = false;
  let last = -1;
  return {
    el,
    /** 0 all his, 1 all theirs. */
    fill(full: number) { if (full !== last) el.style.setProperty('--full', String(last = full)); },
    /** He heaves. */
    shake() { el.animate([{ transform: 'translateX(-1.2%)' }, { transform: 'translateX(1%)' }, { transform: 'none' }], { duration: 180 }); },
  };
}
