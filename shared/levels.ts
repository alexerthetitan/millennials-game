export const heatLogo = new URL('./brand/logo-da-caldura-transparent.webp', import.meta.url).href;
import type { Destination, Snapshot } from './protocol.ts';
import { FACES } from './brand/faces.ts';
import { COLORS } from './constants.ts';
import { monitor, recap, ro } from './strings.ro.ts';

const lock = `<svg viewBox="0 0 32 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3">
  <rect x="3" y="15" width="26" height="18" rx="4"/><path d="M8 15V10a8 8 0 0 1 16 0v5M16 21v6"/></svg>`;

/** M-028: 0–3 stars, filled and empty, with a label for screen readers. */
export function starRow(n: number, className = 'stars') {
  return `<span class="${className}" role="img" aria-label="${recap.stars(n)}">${[1, 2, 3].map((i) => `<b class="${i <= n ? 'on' : ''}">★</b>`).join('')}</span>`;
}

/** `stars`: the best saved for level 1 (M-028). */
export function levelScreen(state: Snapshot, navigate: (target: Destination) => void, stars = 0) {
  const section = document.createElement('section');
  section.className = 'levels';
  const enough = state.players.some((p) => p.connected);
  section.innerHTML = `<h1>${ro.levels}</h1>
    <p>${enough ? ro.apartment : ro.errors.needPlayer}</p>
    <div class="cards">
      <button class="heat" ${enough ? '' : 'disabled'}>
        <img src="${heatLogo}" alt="${ro.title}"><strong>${ro.level} · ${ro.title}</strong>${starRow(stars)}
      </button>
      ${[2, 3].map(() => `<button aria-disabled="true">${state.cleared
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

/** M-203: the TV's button for another try waits for the phones, but no longer than this. */
export const AGAIN_MS = 10_000;
/** Is a phone that is here still building the next try's flat? */
export const preparing = (state: Snapshot) => state.phase === 'lost' && state.players.some((p) => p.connected && !p.loaded);

/** `again`, on the TV: on from before the death with that number (M-123). `waited`: for how long this screen has been up (ms). */
export function resultScreen(state: Snapshot, navigate?: (target: Destination) => void, again?: (n: number) => void, waited = 0) {
  const section = document.createElement('section');
  section.className = 'levels result';
  const deaths = state.phase === 'lost' && state.choices || [];
  section.innerHTML = `<img src="${heatLogo}" alt="${ro.title}">
    <h1>${state.phase === 'won' ? ro.win : state.broken ? ro.loseBroken : ro.loseGhosts}</h1>
    <h2>${monitor.degrees(state.temperature)}</h2>
    ${state.phase === 'won' && state.recap?.stars ? starRow(state.recap.stars, 'stars earned')
      + `<ul class="rules">${recap.rules.map((rule, i) => `<li class="${i < state.recap!.stars! ? 'on' : ''}">${'★'.repeat(i + 1)} ${rule}</li>`).join('')}</ul>` : ''}`;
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
  if (!navigate) section.insertAdjacentHTML('beforeend', `<p>${deaths.length > 1 ? ro.chooseOnTv : ro.goOnTv}</p>`);
  if (navigate) {
    if (deaths.length > 1) section.insertAdjacentHTML('beforeend', `<h3>${ro.chooseDeath}</h3>`);
    if (deaths.length) {
      const list = document.createElement('div');
      list.className = 'result-actions deaths';
      for (const { n, who } of deaths) {
        const button = document.createElement('button'), one = deaths.length < 2;
        button.className = one ? 'primary tape' : 'death';
        if (one) button.textContent = ro.retry;
        else button.innerHTML = `<span class="faces">${who.map((c) => `<span class="avatar" style="--c:${COLORS[c]}"><img src="${FACES[c]}" alt="" draggable="false"></span>`).join('')}</span><b>${ro.before(who.map((c) => ro.characters[c]))}</b>`;
        // It stays in the menu's reach while it fills, so that ENTER does not fall on the button beside it.
        if (preparing(state) && waited < AGAIN_MS) {
          button.classList.add('filling');
          button.setAttribute('aria-disabled', 'true');
          button.style.setProperty('--waited', `${-waited}ms`);
          setTimeout(() => { button.classList.remove('filling'); button.removeAttribute('aria-disabled'); }, AGAIN_MS - waited);
        }
        button.onclick = () => { if (!button.classList.contains('filling')) again?.(n); };
        list.append(button);
      }
      section.append(list);
    }
    const actions = document.createElement('div');
    actions.className = 'result-actions';
    for (const [target, title] of ([['replay', ro.replay], ['select', ro.levels], ['lobby', ro.back]] as const).filter(([target]) => target !== 'replay' || !deaths.length)) {
      const button = document.createElement('button');
      button.textContent = title;
      if (target === 'replay') {
        button.className = 'primary tape';
        button.disabled = !state.players.some((p) => p.connected);
      }
      button.onclick = () => navigate(target);
      actions.append(button);
    }
    section.append(actions);
  }
  return section;
}
