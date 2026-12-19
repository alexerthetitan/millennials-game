const heatLogo = new URL('./brand/logo-da-caldura-transparent.webp', import.meta.url).href;
import type { Destination, Snapshot } from './protocol.ts';
import { monitor, ro } from './strings.ro.ts';

const lock = `<svg viewBox="0 0 32 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3">
  <rect x="3" y="15" width="26" height="18" rx="4"/><path d="M8 15V10a8 8 0 0 1 16 0v5M16 21v6"/></svg>`;

export function levelScreen(state: Snapshot, navigate: (target: Destination) => void) {
  const section = document.createElement('section');
  section.className = 'levels';
  const enough = state.players.some((p) => p.connected);
  section.innerHTML = `<h1>${ro.levels}</h1>
    <p>${enough ? ro.apartment : ro.errors.needPlayer}</p>
    <div class="cards">
      <button class="heat" ${enough ? '' : 'disabled'}>
        <img src="${heatLogo}" alt="${ro.title}"><strong>${ro.level} · ${ro.title}</strong>
      </button>
      ${[2, 3].map((id) => `<button aria-disabled="true">${id === 2 && state.cleared
        ? `<strong>${ro.soon}</strong>`
        : `${lock}<strong>${ro.unknown}</strong><small>${ro.lock}</small>`}</button>`).join('')}
    </div>`;
  section.querySelector('button')!.onclick = () => navigate(1);
  const back = document.createElement('button');
  back.textContent = ro.back;
  back.onclick = () => navigate('lobby');
  section.append(back);
  return section;
}

export function resultScreen(state: Snapshot, navigate?: (target: Destination) => void) {
  const section = document.createElement('section');
  section.className = 'levels result';
  section.innerHTML = `<img src="${heatLogo}" alt="${ro.title}">
    <h1>${state.phase === 'won' ? ro.win : state.allOut ? ro.loseGhosts : ro.lose}</h1>
    <h2>${monitor.degrees(state.temperature)}</h2>`;
  if (!navigate && state.phase === 'won') {
    section.classList.add('celebration');
    const confetti = document.createElement('div');
    confetti.className = 'confetti';
    confetti.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 48; i++) {
      const strip = document.createElement('i');
      strip.style.left = (i * 37 % 100) + '%';
      strip.style.animationDelay = -(i * .23) + 's';
      strip.style.animationDuration = (2.1 + (i % 7) * .26) + 's';
      confetti.append(strip);
    }
    section.append(confetti);
  }
  if (navigate) {
    const actions = document.createElement('div');
    actions.className = 'result-actions';
    for (const [target, title] of [['replay', ro.replay], ['select', ro.levels], ['lobby', ro.back]] as const) {
      const button = document.createElement('button');
      button.textContent = title;
      if (target === 'replay') {
        button.className = 'primary';
        button.disabled = !state.players.some((p) => p.connected);
      }
      button.onclick = () => navigate(target);
      actions.append(button);
    }
    section.append(actions);
  }
  return section;
}
