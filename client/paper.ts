// M-195: a drawn hint, big, on the screen of whoever looks at it. Only this phone knows; a tap (E on a laptop) puts it back.
import type { Point } from '../shared/level/apartment.ts';
import { legible, PAPER, papersOn, type PaperId } from '../shared/level/papers.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { papers as text } from '../shared/strings.ro.ts';

const PICTURES: Record<PaperId, string> = {
  yellow: new URL('../shared/papers/yellow.webp', import.meta.url).href, blue: new URL('../shared/papers/blue.webp', import.meta.url).href, red: new URL('../shared/papers/red.webp', import.meta.url).href,
  aerial: new URL('../shared/papers/aerial.webp', import.meta.url).href, alone: new URL('../shared/papers/alone.webp', import.meta.url).href, laugh: new URL('../shared/papers/laugh.webp', import.meta.url).href,
  torch: new URL('../shared/papers/torch.webp', import.meta.url).href, dots: new URL('../shared/papers/dots.webp', import.meta.url).href,
  wrong: new URL('../shared/papers/wrong.webp', import.meta.url).href, holds: new URL('../shared/papers/holds.webp', import.meta.url).href,
};

export function paperScreen(root: HTMLElement, desktop: boolean) {
  const panel = document.createElement('section'), picture = document.createElement('img'), hint = document.createElement('span');
  panel.id = 'paper';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', text.title);
  picture.draggable = false;
  hint.textContent = desktop ? text.closeKey : text.close;
  panel.append(picture, hint);
  root.append(panel);
  let shown: PaperId | undefined, since = 0;
  const ready = new Map<PaperId, HTMLImageElement>();
  function close() { panel.hidden = true; shown = undefined; }
  // The finger that opened it is still being lifted.
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.addEventListener('click', () => { if (performance.now() - since > 350) close(); });
  return {
    get open() { return !panel.hidden; },
    close,
    show(id: PaperId) {
      shown = id;
      since = performance.now();
      picture.src = PICTURES[id];
      picture.alt = text.says[id];
      panel.hidden = false;
    },
    /** `busy`: Sebi has them or is after them, a scene begins. It also goes back when they walk away. */
    update(state: Snapshot, at: Point, busy: boolean) {
      const here = papersOn(state.phase === 'playing' ? state.stairs?.floor : undefined);
      // This floor's are fetched as they come in, so that none opens empty.
      for (const { id } of here) if (!ready.has(id)) { const image = new Image(); image.src = PICTURES[id]; ready.set(id, image); }
      if (!shown) return;
      const paper = here.find((p) => p.id === shown);
      if (busy || !paper || !legible(at, paper, PAPER.leave)) close();
    },
    dispose() { panel.remove(); },
  };
}
