import type { Snapshot } from '../shared/protocol.ts';
import { avatar } from '../shared/lobby.ts';
import { COLORS } from '../shared/constants.ts';
import { poll as text, ro, roomNames } from '../shared/strings.ro.ts';

/** M-028: the TV's side of the votes, over the middle tile of the camera wall (the HUD's place): "Cine a fost?" with
 *  the faces and the count, then who is called. */
export function createBanner(host: HTMLElement) {
  const banner = document.createElement('section');
  banner.className = 'tv-poll';
  banner.hidden = true;
  banner.setAttribute('aria-live', 'polite');
  host.append(banner);
  let key = '';

  function update(state: Snapshot) {
    const vote = state.phase === 'playing' ? state.vote : undefined;
    const next = vote ? JSON.stringify([vote.id, vote.counts, vote.left, vote.result]) : '';
    if (next === key) return;
    key = next;
    banner.hidden = !next;
    banner.dataset.kind = vote ? 'vote' : '';
    if (vote) {
      const where = vote.reason === 'tv' ? text.whereTv : text.where(roomNames[vote.room as keyof typeof roomNames] ?? vote.room ?? '');
      banner.innerHTML = `<header><h2>${vote.reason === 'tv' ? text.tv : text.radiator}</h2>${vote.result ? '' : `<b class="timer">${text.seconds(vote.left)}</b>`}</header>
        <p class="where">${where}</p>
        <div class="faces">${vote.candidates.map((c) => `<figure class="${vote.result === c ? 'called' : ''}" style="--tint:${COLORS[c]}">
          ${avatar(c)}<figcaption>${ro.characters[c]}</figcaption>${vote.counts[c] ? `<i>${text.votes(vote.counts[c]!)}</i>` : ''}</figure>`).join('')}</div>
        ${vote.result ? `<p class="result">${(state.act === 3 ? text.calledHorror : text.called)(ro.characters[vote.result])}${vote.unanimous ? ' ' + text.unanimous : ''}</p>` : ''}`;
    } else banner.replaceChildren();
  }

  return { update, dispose() { banner.remove(); } };
}
