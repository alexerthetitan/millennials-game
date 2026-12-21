// M-030 step 11: the TV's game-mode screen (before any room exists) and the loading screen after START.
import { avatar } from '../shared/lobby.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { MODES, type Mode } from '../shared/modes.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { loading, modes, ro } from '../shared/strings.ro.ts';
import { controlsFor, howTo } from '../shared/howto.ts';

const heatLogo = new URL('../shared/brand/logo-da-caldura-transparent.webp', import.meta.url).href;
const art: Record<Mode['id'], string> = { heat: heatLogo };

/** One card per mode; `pick` makes the room with it. */
export function modeScreen(pick: (id: Mode['id']) => void) {
  const section = document.createElement('section');
  section.className = 'levels modes';
  section.innerHTML = `<h1>${modes.title}</h1><div class="cards">${MODES.map((mode) => `
    <button class="mode-${mode.id}" data-mode="${mode.id}">
      <img src="${art[mode.id]}" alt="">
      <strong>${modes[mode.id].title}</strong>
      <span>${modes[mode.id].line}</span>
      <small>${modes.players(mode.best[0], mode.best[1])}${mode.min < mode.best[0] ? ' · ' + modes.solo : ''} · ${modes.minutes(mode.minutes)}</small>
    </button>`).join('')}</div><p class="message" role="status"></p>`;
  for (const button of section.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
    button.onclick = () => pick(button.dataset.mode as Mode['id']);
  }
  return section;
}

/** How to play this mode while the phones load (the pages turn by themselves), and who is ready. `update` redraws
 *  only the roster. `back`: to the lobby (a phone that never finishes must not hold the room). */
export function loadingScreen(back: () => void) {
  const section = document.createElement('section');
  section.className = 'loading-tv';
  const pager = howTo('tv', controlsFor('both'), { auto: 14000 });
  section.innerHTML = `<h1>${loading.title}</h1><div class="slot"></div>
    <div class="ready-roster"></div><p class="message" role="status">${loading.waiting}</p>
    <button type="button" class="back">${loading.back}</button>`;
  section.querySelector('.slot')!.replaceWith(pager.element);
  section.querySelector<HTMLButtonElement>('.back')!.onclick = back;
  const roster = section.querySelector('.ready-roster')!;
  let drawn = '';
  function update(state: Snapshot) {
    const seats = CHARACTERS.flatMap((key) => {
      const player = state.players.find((p) => p.character === key);
      if (!player) return [];
      const status = !player.connected ? loading.state.away : player.ready ? loading.state.ready : loading.state.loading;
      const look = !player.connected ? 'away' : player.ready ? 'ready' : 'loading';
      return [`<div class="seat ${look}">${avatar(key)}<b>${ro.characters[key]}</b><span>${status}</span></div>`];
    }).join('');
    if (seats !== drawn) roster.innerHTML = drawn = seats;
  }
  return { section, update, dispose: () => pager.dispose() };
}
