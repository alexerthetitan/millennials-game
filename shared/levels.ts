import heatLogo from './brand/logo-da-caldura.webp';
import type { Snapshot } from './protocol.ts';
import { monitor, ro } from './strings.ro.ts';

const lock = `<svg viewBox="0 0 32 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3">
  <rect x="3" y="15" width="26" height="18" rx="4"/><path d="M8 15V10a8 8 0 0 1 16 0v5M16 21v6"/></svg>`;

export function levelScreen(state: Snapshot, navigate?: (target: 1 | 'lobby') => void) {
  const section = document.createElement('section');
  section.className = 'levels';
  const enough = state.players.filter((p) => p.connected).length >= 2;
  const waiting = state.leader ? ro.leader + ' · ' + ro.characters[state.leader] : ro.waiting;
  section.innerHTML = `<h1>${ro.levels}</h1>
    <p>${!enough ? ro.errors.needTwo : navigate ? ro.apartment : waiting}</p>
    <div class="cards">
      <button class="heat" ${navigate && enough ? '' : 'disabled'}>
        <img src="${heatLogo}" alt="${ro.title}"><strong>${ro.level} · ${ro.title}</strong>
      </button>
      ${[2, 3].map((id) => `<button disabled>${id === 2 && state.cleared
        ? `<strong>${ro.soon}</strong>`
        : `${lock}<strong>${ro.unknown}</strong><small>${ro.lock}</small>`}</button>`).join('')}
    </div>`;
  if (navigate) {
    section.querySelector('button')!.onclick = () => navigate(1);
    const back = document.createElement('button');
    back.textContent = ro.back;
    back.onclick = () => navigate('lobby');
    section.append(back);
  }
  return section;
}

export function resultScreen(state: Snapshot, back?: () => void) {
  const section = document.createElement('section');
  section.className = 'levels result';
  section.innerHTML = `<img src="${heatLogo}" alt="${ro.title}">
    <h1>${state.phase === 'won' ? ro.win : ro.lose}</h1>
    <h2>${monitor.degrees(state.temperature)}</h2>`;
  if (back) {
    const button = document.createElement('button');
    button.className = 'primary';
    button.textContent = ro.returnLevels;
    button.onclick = back;
    section.append(button);
  } else {
    const message = document.createElement('p');
    message.textContent = ro.waiting;
    section.append(message);
  }
  return section;
}
