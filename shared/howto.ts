// The how-to pages of the loading screen (M-030, redrawn in M-035): a drawing and three or four short lines, one page
// at a time with back/next, dots and (on a phone) swipe. The TV and the phones show the same pages; each screen pages
// on its own. A laptop player gets the keyboard's controls.
import { chevron } from './lobby.ts';
import { HOWTO_ART, LAPTOP_ART } from './howto-art.ts';
import { ROUND_MINUTES } from './constants.ts';
import { lasting, loading } from './strings.ro.ts';

export function howTo(view: 'tv' | 'phone', { laptop = false, auto = 0, calm = false, minutes = ROUND_MINUTES[0] as number } = {}) {
  const pages = loading.pages;
  const root = document.createElement('div');
  root.className = `howto howto-${view}`;
  root.innerHTML = `<div class="howto-page glass" aria-live="polite"></div>
    <nav class="howto-nav">
      <button type="button" class="howto-prev glass" aria-label="${loading.prev}">${chevron}</button>
      <span class="howto-dots">${pages.map((page, i) =>
        `<button type="button" class="dot" aria-label="${page.title} · ${loading.page(i + 1, pages.length)}"></button>`).join('')}</span>
      <button type="button" class="howto-next glass" aria-label="${loading.next}">${chevron}</button>
    </nav>`;
  const body = root.querySelector<HTMLElement>('.howto-page')!;
  const dots = [...root.querySelectorAll<HTMLButtonElement>('.dot')];
  let index = 0;
  function show(next: number) {
    index = (next + pages.length) % pages.length;
    const page = pages[index];
    const keys = laptop && page.laptop;
    body.innerHTML = `<div class="art">${keys ? LAPTOP_ART : HOWTO_ART[index]}</div>
      <div class="copy"><h2>${page.title}</h2><ul class="lines${page.numbered && !keys ? ' numbered' : ''}">${(keys || calm && page.calm || page.lines).map((line) => `<li>${line.replace('{minutes}', lasting.minutes(minutes))}</li>`).join('')}</ul></div>`;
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
