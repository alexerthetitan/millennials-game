import type { Connection } from '../shared/connection.ts';
import type { Snapshot, VoteView } from '../shared/protocol.ts';
import { COLORS, type Character } from '../shared/constants.ts';
import { avatar } from '../shared/lobby.ts';
import { poll as text, ro, roomNames } from '../shared/strings.ro.ts';

/** M-028: the vote card on a phone or laptop. "Cine a fost?" (the faces of the living players) when Sebi found
 *  something switched on. The server keeps the count; the card shows it and sends one choice (a new one replaces it
 *  until the poll closes). Digits 1–4 on a laptop. M-090: another player's lecture is no vote any more, only a line. */
export function pollCard(root: HTMLElement, socket: Connection, me: Character) {
  let horror = false;
  const panel = document.createElement('section');
  panel.id = 'poll';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-live', 'polite');
  root.append(panel);
  let key = '', paused = false;
  let timer: HTMLElement | undefined;
  let prompt: HTMLElement | undefined;
  const counts = new Map<string, HTMLElement>();
  const buttons: HTMLButtonElement[] = [];

  function choice(label: string, value: string, index: number, send: () => void, face: Character) {
    const button = document.createElement('button');
    button.dataset.poll = String(index);
    button.dataset.value = value;
    button.className = 'face';
    button.style.setProperty('--tint', COLORS[face]);
    button.innerHTML = avatar(face);
    const name = document.createElement('span');
    name.textContent = label;
    // The laptop's key for this choice (hidden on phones).
    if (index) {
      const key = document.createElement('kbd');
      key.textContent = String(index);
      button.append(key);
    }
    const count = document.createElement('i');
    count.className = 'count';
    button.append(name, count);
    counts.set(value, count);
    button.onclick = () => {
      send();
      for (const b of buttons) b.classList.toggle('mine', b === button);
      if (prompt) prompt.textContent = text.sent;
    };
    buttons.push(button);
    return button;
  }

  function header(title: string, seconds: number | undefined) {
    const head = document.createElement('header');
    const h = document.createElement('h2');
    h.textContent = title;
    head.append(h);
    if (seconds !== undefined) {
      timer = document.createElement('b');
      timer.className = 'timer';
      timer.textContent = text.seconds(seconds);
      head.append(timer);
    }
    return head;
  }

  function buildVote(vote: VoteView) {
    const card = document.createElement('div');
    card.className = 'card vote';
    card.append(header(vote.reason === 'tv' ? text.tv : text.radiator, vote.result ? undefined : vote.left));
    const where = document.createElement('p');
    where.className = 'where';
    where.textContent = vote.reason === 'tv' ? text.whereTv : text.where(roomNames[vote.room as keyof typeof roomNames] ?? vote.room ?? '');
    card.append(where);
    const row = document.createElement('div');
    row.className = 'faces';
    let n = 0;
    for (const c of vote.candidates) {
      const self = c === me;
      const button = choice(self ? ro.characters[c] + ' (' + text.you + ')' : ro.characters[c], c, self ? 0 : ++n,
        () => socket.emit('vote', c), c);
      button.disabled = self || !!vote.result || !vote.voters.includes(me);
      if (vote.result === c) button.classList.add('called');
      row.append(button);
    }
    card.append(row);
    prompt = document.createElement('p');
    prompt.className = 'prompt';
    prompt.textContent = vote.result ? (vote.result === me ? horror ? text.calledMeHorror : text.calledMe : (horror ? text.calledHorror : text.called)(ro.characters[vote.result]))
      + (vote.unanimous ? ' ' + text.unanimous : '') : vote.voted.includes(me) ? text.sent : text.pick;
    if (vote.result) prompt.classList.add('result');
    card.append(prompt);
    return card;
  }

  /** Returns whether the card is up (the laptop's digits then vote). */
  function update(state: Snapshot) {
    horror = state.act === 3;
    const vote = state.phase === 'playing' ? state.vote : undefined;
    const next = vote ? 'v' + vote.id + ':' + (vote.result ?? '') : '';
    // A tap that came just as the round was paused did not count: the card asks again (M-046).
    const lost = paused && !state.paused && !vote?.voted.includes(me);
    paused = !!state.paused;
    if (next !== key || lost) {
      key = next;
      timer = prompt = undefined;
      counts.clear();
      buttons.length = 0;
      panel.replaceChildren(...vote ? [buildVote(vote)] : []);
      panel.hidden = !next;
      panel.dataset.kind = vote ? 'vote' : '';
    }
    if (vote) {
      if (timer) timer.textContent = text.seconds(vote.left);
      for (const [c, el] of counts) {
        const n = vote.counts[c as Character] ?? 0;
        el.textContent = n ? String(n) : '';
      }
    }
    return !!next;
  }

  return { update, dispose() { panel.remove(); } };
}
