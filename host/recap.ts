import type { Snapshot } from '../shared/protocol.ts';
import { avatar } from '../shared/lobby.ts';
import { notebook, playerVoice, poll, recap as text, ro } from '../shared/strings.ro.ts';
import { PLAYER_LINES } from '../shared/player-lines.ts';
import { starRow } from '../shared/levels.ts';
import type { Moment } from './recorder.ts';

/** How long the recap stays up without a skip. */
export const RECAP_SECONDS = 14;

/** The recap screen on the TV: the stars, the moments with captions and the titles. Skippable (click, Enter);
 *  returns a cancel. `onEnd` runs once, when it ends or is skipped. Nothing to show: `onEnd` at once, no cancel. */
export function showRecap(root: HTMLElement, state: Snapshot, moments: Moment[], onEnd: () => void): (() => void) | undefined {
  const view = state.recap, pages = state.pages;
  if (!view || (!moments.length && !view.titles.length && !pages?.found)) { onEnd(); return undefined; }
  const section = document.createElement('section');
  section.className = 'recap';
  section.innerHTML = `<header><h1>${text.title}</h1>
      ${view.stars ? starRow(view.stars, 'stars earned') : ''}<b class="time">${text.time(view.seconds)}</b></header>
    <div class="moments"></div>
    <ul class="titles">${view.titles.map((t) => `<li>${avatar(t.character)}<div><small>${text.titles[t.key]}</small>
      <strong>${ro.characters[t.character]}</strong><span>${t.key === 'survivor' ? text.detail.survivor() : text.detail[t.key](t.n ?? 0)}</span></div></li>`).join('')}</ul>
    ${pages ? `<p class="pages"><span>${notebook.recap(pages.found, pages.total)}</span>${pages.found >= pages.total ? `<strong>${notebook.right}</strong>` : ''}</p>` : ''}
    ${view.outro && playerVoice[view.outro] ? `<p class="outro">${ro.characters[PLAYER_LINES[view.outro].who]}: ${playerVoice[view.outro]}</p>` : ''}`;
  const row = section.querySelector('.moments')!;
  for (const moment of moments) {
    const card = document.createElement('figure');
    card.className = 'moment ' + moment.kind;
    card.append(moment.image);
    const caption = document.createElement('figcaption');
    const name = ro.characters[moment.character];
    caption.textContent = moment.kind === 'vote' ? text.moments.vote(name, poll.votes(moment.votes ?? 0)) : text.moments[moment.kind](name);
    if (moment.kind === 'vote' && moment.guilty !== undefined) {
      const truth = document.createElement('em');
      truth.textContent = moment.guilty ? text.guilty : text.innocent;
      caption.append(document.createElement('br'), truth);
    }
    card.append(caption);
    row.append(card);
  }
  // Nothing caught and nothing taken: say so (stills can be missing for other reasons: then just none).
  if (!moments.length && !view.titles.some((t) => t.key === 'caught')) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = text.empty;
    row.append(empty);
  }
  const skip = document.createElement('button');
  skip.className = 'skip';
  skip.textContent = text.skip;
  section.append(skip);
  root.replaceChildren(section);
  skip.focus();
  let active = true;
  const timer = setTimeout(finish, RECAP_SECONDS * 1000);
  function dispose() {
    active = false;
    clearTimeout(timer);
    window.removeEventListener('keydown', key);
  }
  function finish() {
    if (!active) return;
    dispose();
    onEnd();
  }
  function key(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.repeat) return;
    event.preventDefault();
    finish();
  }
  skip.onclick = finish;
  window.addEventListener('keydown', key);
  return dispose;
}
