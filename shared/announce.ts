// M-051: what every screen of the climb says big, for a few seconds: worked out from the snapshot alone, so the TV and all
// phones agree and a page that comes back shows only what is still going on. The box takes no taps.
import { HZ, LAST, PUZZLE, SEARCH, SNATCH } from './constants.ts';
import { floorOf, TOP } from './level/stairs.ts';
import { COLOURS, colourName } from './rainbow.ts';
import { ro, roomNames, stairwell } from './strings.ro.ts';
import type { Snapshot } from './protocol.ts';

export interface Announcement { key: string; big: string; small?: string; /** A symbol before the big line, and the colour of both. */ path?: string; css?: string }

/** The floor's mini game is going on: from the first of them walking in (on 23 from the slam) until it is done. */
export const playing = (stairs: Snapshot['stairs']) => !!stairs && stairs.hello !== undefined && (stairs.floor === TOP ? !!stairs.odd?.length : !!floorOf(stairs.floor) && stairs.done === undefined);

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
  // What waits on this floor, once, as they walk in, on its own: the goal is in the corner. A lecture comes first.
  const hello = stairs.floor === TOP ? stairwell.hello.top : theme && stairwell.hello[theme];
  if (hello && playing(stairs) && now < stairs.hello! + PUZZLE.helloTicks && !state.players.some((p) => p.held === 'lecture')) return { key: 'hello' + stairs.hello, big: hello };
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
  let shown = '', missed: number | undefined, first = true;
  return {
    update(state: Snapshot, busy = false) {
      // A page that comes back in the middle of the opening message does without it: it has the small line.
      const hello = state.stairs?.hello;
      if (first && hello !== undefined && state.tick - hello > HZ / 2) missed = hello;
      first = false;
      const now = busy ? undefined : announce(state), say = now?.key === 'hello' + missed ? undefined : now, key = say ? say.key + say.big : '';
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
    get open() { return !box.hidden; },
    dispose() { box.remove(); },
  };
}
