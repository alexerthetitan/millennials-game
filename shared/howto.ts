// M-030 step 11 follow-up: the how-to pages of the loading screen, one at a time with Prev/Next, page dots and (on
// a phone) swipe. The TV shows each page in full; a phone shows its short line (and its own controls on the controls
// page). Each screen pages on its own.
import { help, loading } from './strings.ro.ts';

type Controls = { title: string; rows: [string, string][] }[];

export function howTo(view: 'tv' | 'phone', controls: Controls, { auto = 0 } = {}) {
  const pages = loading.pages;
  const root = document.createElement('div');
  root.className = `howto ${view}`;
  root.innerHTML = `<div class="howto-page" aria-live="polite"></div>
    <nav class="howto-nav">
      <button type="button" class="howto-prev" aria-label="${loading.prev}">‹</button>
      <span class="howto-dots">${pages.map((page, i) =>
        `<button type="button" class="dot" aria-label="${page.title} · ${loading.page(i + 1, pages.length)}"></button>`).join('')}</span>
      <button type="button" class="howto-next" aria-label="${loading.next}">›</button>
    </nav>`;
  const body = root.querySelector<HTMLElement>('.howto-page')!;
  const dots = [...root.querySelectorAll<HTMLButtonElement>('.dot')];
  const list = (rows: [string, string][]) => `<ul class="keys">${rows.map(([key, what]) => `<li><b>${key}</b><span>${what}</span></li>`).join('')}</ul>`;
  let index = 0;
  function show(next: number) {
    index = (next + pages.length) % pages.length;
    const page = pages[index];
    const text = page.controls
      ? `<div class="columns">${controls.map((c) => `<section><h3>${c.title}</h3>${list(c.rows)}</section>`).join('')}</div>`
      : view === 'tv' ? `<ul class="lines">${page.tv.map((line) => `<li>${line}</li>`).join('')}</ul>` : `<p>${page.phone}</p>`;
    body.innerHTML = `<i aria-hidden="true">${page.icon}</i><h2>${page.title}</h2>${text}`;
    body.dataset.page = String(index + 1);
    dots.forEach((dot, i) => dot.toggleAttribute('aria-current', i === index));
  }
  // The TV turns its pages by itself (nobody may touch it), and waits a while after someone did.
  let timer: ReturnType<typeof setInterval> | undefined;
  let quietUntil = 0;
  const turn = (to: number) => { quietUntil = Date.now() + 2 * auto; show(to); };
  if (auto) timer = setInterval(() => { if (Date.now() >= quietUntil && root.isConnected) show(index + 1); }, auto);
  root.querySelector<HTMLButtonElement>('.howto-prev')!.onclick = () => turn(index - 1);
  root.querySelector<HTMLButtonElement>('.howto-next')!.onclick = () => turn(index + 1);
  dots.forEach((dot, i) => { dot.onclick = () => turn(i); });
  // Swipe: a mostly sideways drag of 40 px turns the page.
  let from: { x: number; y: number; id: number } | undefined;
  body.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  body.addEventListener('pointerup', (e) => {
    if (!from || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    from = undefined;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(index + (dx < 0 ? 1 : -1));
  });
  body.addEventListener('pointercancel', () => { from = undefined; });
  show(0);
  return { element: root, show: turn, get index() { return index; }, dispose() { clearInterval(timer); } };
}

/** The controls page: the phone's or the laptop's own, the TV both. */
export const controlsFor = (what: 'phone' | 'laptop' | 'both'): Controls => [
  ...(what !== 'laptop' ? [{ title: help.phoneTitle, rows: help.phone }] : []),
  ...(what !== 'phone' ? [{ title: help.laptopTitle, rows: help.laptop }] : []),
];
