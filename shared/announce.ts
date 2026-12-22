// M-051: what every screen of the climb says big, for a few seconds: worked out from the snapshot alone, so the TV and all
// phones agree and a page that comes back shows only what is still going on. The box takes no taps.
import { COLOURS, colourName } from './rainbow.ts';
import type { Snapshot } from './protocol.ts';

export interface Announcement { key: string; big: string; small?: string; /** A symbol before the big line, and the colour of both. */ path?: string; css?: string }

export function announce(state: Snapshot): Announcement | undefined {
  const stairs = state.stairs;
  if (state.phase !== 'playing' || !stairs) return;
  const puzzle = stairs.puzzle;
  if (puzzle?.kind === 'rainbow' && puzzle.phase === 'call') {
    const { css, path } = COLOURS[puzzle.call!];
    return { key: 'call' + puzzle.since, big: colourName(puzzle.call!), css, path };
  }
  return undefined;
}

/** `busy`: something that comes first is up (a vote, the keypad, the lecture, a scare). */
export function createAnnouncer(host: HTMLElement) {
  const box = document.createElement('div');
  box.className = 'announce';
  box.hidden = true;
  box.setAttribute('role', 'status');
  host.append(box);
  let shown = '';
  return {
    update(state: Snapshot, busy = false) {
      const say = busy ? undefined : announce(state), key = say ? say.key + say.big : '';
      if (key === shown) return;
      shown = key;
      box.hidden = !say;
      if (!say) return;
      const big = document.createElement('strong');
      if (say.path) big.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${say.path}"/></svg>`;
      big.append(say.big);
      box.style.setProperty('--say', say.css ?? '');
      box.classList.toggle('coloured', !!say.css);
      box.replaceChildren(big);
      if (say.small) { const small = document.createElement('span'); small.textContent = say.small; box.append(small); }
    },
    dispose() { box.remove(); },
  };
}
