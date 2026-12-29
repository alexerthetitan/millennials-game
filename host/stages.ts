// M-030 step 11: the TV's game-mode screen (before any room exists) and the loading screen after START.
import { avatar, brandLogo } from '../shared/lobby.ts';
import { heatLogo } from '../shared/levels.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { MODES, type Mode } from '../shared/modes.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { loading, modes, ro } from '../shared/strings.ro.ts';
import { howTo } from '../shared/howto.ts';

const art: Record<Mode['id'], string> = { heat: heatLogo };

const lock = `<svg class="lock" viewBox="0 0 34 38" aria-hidden="true"><path d="M9 17v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#fff6df" stroke-width="4"/>
  <rect x="3" y="16" width="28" height="20" rx="6" fill="#ffd92e"/><path d="M17 23v6" stroke="#0b1224" stroke-width="4" stroke-linecap="round"/></svg>`;
/** The games to come: a drawing each, nothing else is known about them yet. */
const doodles = ['M50 84C8 58 14 22 34 22c10 0 16 10 16 10s6-10 16-10c20 0 26 36-16 62Z', 'm14 76-4-46 22 18 18-30 18 30 22-18-4 46Z',
  'M58 8 22 56h24l-6 36 38-50H54Z',
  'M30 34h40c20 0 24 40 14 44-8 3-12-12-18-12H34c-6 0-10 15-18 12C6 74 10 34 30 34ZM32 44v14M25 51h14M66 48h1M74 55h1'];

/** The game's own tile, one tile per mode and four locked ones; `pick` makes the room with the mode. The locked tiles
 *  are not buttons: neither the mouse nor the TV's arrow keys can land on them. */
export function modeScreen(pick: (id: Mode['id']) => void) {
  const section = document.createElement('section');
  section.className = 'modes';
  section.innerHTML = `<div class="hero glass"><img src="${brandLogo}" alt="${ro.brand}"><h1>${modes.title}</h1><p>${modes.hint}</p></div>
    <div class="tiles">${MODES.map((mode) => `
      <button class="play-tile" data-mode="${mode.id}"><span><strong>${modes[mode.id].line}</strong>
        <small>${modes.players(mode.best[0], mode.best[1])}${mode.min < mode.best[0] ? ' ' + modes.solo : ''}<br>${modes.minutes(...mode.minutes)}</small>
        <b>${modes.play}</b></span><img src="${art[mode.id]}" alt="${modes[mode.id].title}"></button>`).join('')}
      ${doodles.map((path) => `<div class="locked glass" aria-disabled="true">${lock}
        <svg class="doodle" viewBox="0 0 100 100" aria-hidden="true"><path d="${path}"/></svg><strong>${modes.soon}</strong></div>`).join('')}
    </div><p class="message" role="status"></p>`;
  for (const button of section.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
    button.onclick = () => pick(button.dataset.mode as Mode['id']);
  }
  return section;
}

/** How to play this mode while the phones load (the pages turn by themselves), and who is ready. `update` redraws
 *  only the roster. `back`: to the lobby (a phone that never finishes must not hold the room). */
/** M-190: from here on the others may begin without a phone that is not READY, ms. */
export const PATIENCE_MS = 45_000;
export function loadingScreen(back: () => void, calm: boolean, begin: () => void) {
  const section = document.createElement('section');
  section.className = 'loading-tv';
  const pager = howTo('tv', { auto: 14000, calm });
  section.innerHTML = `<h1>${loading.title}</h1>
    <div class="slot"></div><div class="ready-roster"></div><p class="message" role="status">${loading.waiting}</p>
    <button type="button" class="back glass">${loading.back}</button>
    <button type="button" class="without glass" hidden></button>`; // Last: Enter with nothing focused presses the first button.
  section.querySelector('.slot')!.replaceWith(pager.element);
  section.querySelector<HTMLButtonElement>('.back')!.onclick = back;
  const without = section.querySelector<HTMLButtonElement>('.without')!, since = performance.now();
  without.onclick = begin;
  let now: Snapshot | undefined;
  /** Somebody waits, and has waited long enough. */
  function offer() {
    const here = now?.players.filter((p) => p.connected) ?? [], late = here.filter((p) => !p.ready);
    without.hidden = performance.now() - since < PATIENCE_MS || !late.length || late.length === here.length;
    if (!without.hidden) without.textContent = loading.without(late.map((p) => ro.characters[p.character]));
  }
  const timer = setInterval(offer, 1000);
  const roster = section.querySelector('.ready-roster')!;
  let drawn = '';
  function update(state: Snapshot) {
    const seats = CHARACTERS.flatMap((key) => {
      const player = state.players.find((p) => p.character === key);
      if (!player) return [];
      const look = !player.connected ? 'away' : player.ready ? 'ready' : player.loaded ? 'press' : 'loading';
      return [`<div class="seat glass ${look}">${avatar(key)}<p><b>${ro.characters[key]}</b><span>${loading.state[look]}</span></p></div>`];
    }).join('');
    if (seats !== drawn) roster.innerHTML = drawn = seats;
    now = state;
    offer();
  }
  return { section, update, dispose: () => { clearInterval(timer); pager.dispose(); } };
}
