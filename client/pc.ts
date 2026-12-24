// M-073: Marică's PC, over the whole screen of who sits at it: three recipes for the whole team, opened one at a time.
import './pc.css';
import type { Connection } from '../shared/connection.ts';
import { pcLeft, pcRows } from '../shared/pc.ts';
import type { PcView } from '../shared/protocol.ts';
import { pcText as text } from '../shared/strings.ro.ts';

/** One press opens one hint: not again before the server has answered, or this long. */
const AGAIN = 700;
export function pcScreen(root: HTMLElement, socket: Connection, desktop: boolean, yaw: () => number) {
  const panel = document.createElement('section');
  panel.id = 'pc';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', text.bar);
  panel.innerHTML = `<div class="window"><header><b>${text.title}</b><b class="left" aria-live="polite"></b></header><ol></ol></div>
    <footer><span>${text.bar}</span><button class="shut" aria-label="${text.closeIt}">${desktop ? text.closeKey : text.close}</button><span>${text.clock}</span></footer>`;
  root.append(panel);
  const left = panel.querySelector<HTMLElement>('.left')!, list = panel.querySelector('ol')!;
  let count = 0, key = '', asked = -Infinity, more = false;
  function open() {
    if (panel.hidden || !more || performance.now() - asked < AGAIN) return;
    asked = performance.now();
    socket.emit('interact', { kind: 'hint', yaw: yaw(), slot: count });
  }
  function close() { if (!panel.hidden) socket.emit('interact', { kind: 'pc', yaw: yaw(), id: 'off' }); }
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.querySelector<HTMLButtonElement>('.shut')!.onclick = close;
  return {
    get open() { return !panel.hidden; },
    hint: open,
    close,
    show(view: PcView | undefined) {
      if (panel.hidden !== !view) {
        panel.hidden = !view;
        root.classList.toggle('at-pc', !!view);
        // The tap that turned it on is not one for the button under it.
        asked = performance.now() - AGAIN + 350;
      }
      const now = view ? view.open.join() + view.more : key;
      if (!view || now === key) return;
      key = now;
      more = view.more;
      count = view.open.length;
      asked = Math.min(asked, performance.now() - AGAIN + 350);
      left.textContent = pcLeft(view);
      list.replaceChildren(...pcRows(view).map((row) => {
        const line = document.createElement('li');
        line.className = row.shut ? row.next ? 'shut next' : 'shut' : '';
        const parts = document.createElement('span');
        parts.append(...row.parts.flatMap((part, i) => {
          const it = document.createElement('i');
          it.textContent = part;
          if (!i) return [it];
          const plus = document.createElement('b');
          plus.textContent = '+';
          return [plus, it];
        }));
        line.append(parts);
        if (row.gives) {
          const gives = document.createElement('span'), is = document.createElement('b'), what = document.createElement('i');
          is.textContent = '=';
          what.textContent = row.gives;
          gives.append(is, what);
          line.append(gives);
        } else if (row.next) {
          const button = document.createElement('button');
          button.textContent = desktop ? text.openKey : text.open;
          button.setAttribute('aria-label', text.openHint);
          button.onclick = open;
          line.append(button);
        }
        return line;
      }));
    },
    dispose() { panel.remove(); root.classList.remove('at-pc'); },
  };
}
