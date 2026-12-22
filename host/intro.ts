// M-035: the studio's name when the TV page opens, about 2.5 s, once per page load. A click or any key ends it. It
// covers the menus only: a page that opens in the middle of a round drops it at once.
import { ro } from '../shared/strings.ro.ts';

const mark = new URL('../shared/brand/di-mark.webp', import.meta.url).href;
const name = new URL('../shared/brand/di-name.webp', import.meta.url).href;
const studio = new URL('../shared/brand/di-studio.webp', import.meta.url).href;

export const INTRO_MS = 2500;

/** `onEnd` runs once, when it ends, is skipped or is dropped. */
export function playIntro(onEnd: () => void, host: HTMLElement = document.body) {
  const box = document.createElement('div');
  box.className = 'intro';
  box.innerHTML = `<div role="img" aria-label="${ro.studio}"><img class="mark" src="${mark}" alt="">
    <img class="name" src="${name}" alt=""><img class="studio" src="${studio}" alt=""></div>`;
  host.append(box);
  let playing = true;
  const timer = setTimeout(end, INTRO_MS);
  function end() {
    if (!playing) return;
    playing = false;
    clearTimeout(timer);
    removeEventListener('keydown', key, true);
    box.classList.add('gone');
    setTimeout(() => box.remove(), 300);
    onEnd();
  }
  // The key that skips it must not press the button behind it (host/menu.ts listens on the window).
  function key(event: KeyboardEvent) {
    if (event.key === 'F5' || event.metaKey || event.ctrlKey) return;
    event.stopPropagation();
    event.preventDefault();
    end();
  }
  addEventListener('keydown', key, true);
  box.onclick = end;
  return { end, get playing() { return playing; } };
}
