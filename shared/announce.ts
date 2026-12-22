// M-051: what every screen of the climb says big, for a few seconds: worked out from the snapshot alone, so the TV and all
// phones agree and a page that comes back shows only what is still going on. The box takes no taps.
import { LAST, SEARCH, SNATCH } from './constants.ts';
import { floorOf } from './level/stairs.ts';
import { COLOURS, colourName } from './rainbow.ts';
import { ro, roomNames, stairwell } from './strings.ro.ts';
import type { Snapshot } from './protocol.ts';

export interface Announcement { key: string; big: string; small?: string; /** A symbol before the big line, and the colour of both. */ path?: string; css?: string }

export function announce(state: Snapshot): Announcement | undefined {
  const stairs = state.stairs;
  if (state.phase !== 'playing' || !stairs) return;
  const { puzzle, taken, find, hint, done } = stairs, now = state.tick;
  if (taken && now >= taken.tick + SNATCH.sayTicks && now < taken.tick + SNATCH.sayTicks + SNATCH.bannerTicks) return { key: 'taken', big: stairwell.taken, small: stairwell.everywhere };
  // Floor 23: who found something; then a room, when nobody has found anything for a while.
  if (find && now < find.tick + LAST.sayTicks) return { key: 'find' + find.tick, big: stairwell.foundOdd(ro.characters[find.by]), small: stairwell.more(find.n) };
  if (hint && now < hint.tick + LAST.sayTicks) return { key: 'hint' + hint.tick, big: stairwell.hint(roomNames[hint.room]) };
  // Sebi's note in the hiding place, then where to go.
  const theme = floorOf(stairs.floor)?.id;
  if (theme && done !== undefined && now < done + SEARCH.noteTicks + SEARCH.goOnTicks) {
    return now < done + SEARCH.noteTicks ? { key: 'note' + done, big: '„' + stairwell.notes[theme] + '”', small: '— ' + stairwell.noteBy }
      : { key: 'on' + done, big: stairwell.notHere, small: stairwell.goOn };
  }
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
