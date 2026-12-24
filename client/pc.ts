// M-073: Marică's PC, over the whole screen of who sits at it: three recipes for the whole team, opened one at a time.
import './pc.css';
import type { Connection } from '../shared/connection.ts';
import { crackStep, pcLeft, pcRows } from '../shared/pc.ts';
import { drawBroken, drawCracks, drawDead, type Desk } from '../shared/cracks.ts';
import type { PcView } from '../shared/protocol.ts';
import { landlady, pcText as text } from '../shared/strings.ro.ts';

/** One press opens one hint: not again before the server has answered, or this long. */
const AGAIN = 700;
/** M-096: how long the broken screen stays in their face, ms. */
const DEAD = 1300;
/** Andrei's: how long his chat can still be seen, the message sent, under the broken glass, ms. */
const LIT = 1200;
export function pcScreen(root: HTMLElement, socket: Connection, desktop: boolean, yaw: () => number) {
  const panel = document.createElement('section');
  panel.id = 'pc';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', text.bar);
  panel.innerHTML = `<div class="window"><header><b>${text.title}</b><b class="left" aria-live="polite"></b></header><ol></ol></div>
    <footer><span>${text.bar}</span><button class="shut" aria-label="${text.closeIt}">${desktop ? text.closeKey : text.close}</button><span>${text.clock}</span></footer><canvas class="cracks" aria-hidden="true"></canvas>`;
  root.append(panel);
  const left = panel.querySelector<HTMLElement>('.left')!, list = panel.querySelector('ol')!;
  const glass = panel.querySelector('canvas')!;
  let dying = 0, step = 0, lit = false;
  function crack() {
    const w = panel.clientWidth, h = panel.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), ctx = glass.getContext('2d');
    if (!w || !h || !ctx) return;
    glass.width = Math.round(w * dpr);
    glass.height = Math.round(h * dpr);
    if (lit) drawBroken(ctx, glass.width, glass.height, desk); else if (dying) drawDead(ctx, glass.width, glass.height, desk); else drawCracks(ctx, glass.width, glass.height, step);
  }
  const sized = new ResizeObserver(crack);
  sized.observe(panel);
  /** M-096: whose screen it is. */
  let desk: Desk = 'marica';
  const title = panel.querySelector<HTMLElement>('header b')!, bar = panel.querySelector<HTMLElement>('footer span')!;
  /** Andrei's: his chat with Proprietara. */
  function chat(view: Pick<PcView, 'more'>) {
    list.replaceChildren(...landlady.chat.map(({ text: said, mine: his }, i) => {
      const line = document.createElement('li'), bubble = document.createElement('p'), draft = view.more && i === landlady.chat.length - 1;
      line.className = (his ? 'his' : 'hers') + (draft ? ' draft' : '');
      bubble.textContent = said;
      line.append(bubble);
      if (draft) {
        const button = document.createElement('button');
        button.textContent = desktop ? landlady.sendKey : landlady.send;
        button.setAttribute('aria-label', landlady.sendIt);
        button.onclick = open;
        line.append(button);
      }
      return line;
    }));
  }
  let count = 0, key = '', asked = -Infinity, more = false;
  function open() {
    if (panel.hidden || dying || !more || performance.now() - asked < AGAIN) return;
    asked = performance.now();
    socket.emit('interact', { kind: 'hint', yaw: yaw(), slot: count });
  }
  function close() { if (panel.hidden || dying) return; socket.emit('interact', { kind: 'pc', yaw: yaw(), id: 'off' }); }
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.querySelector<HTMLButtonElement>('.shut')!.onclick = close;
  return {
    get open() { return !panel.hidden; },
    hint: open,
    close,
    /** `broken`: M-096, it will not come on again; whoever put it off themselves sees it go. */
    show(view: PcView | undefined, smashed: readonly Desk[] = []) {
      const broken = smashed.includes(desk);
      if (dying) {
        if (performance.now() < dying && broken && !view) {
          if (lit && performance.now() >= dying - DEAD) { lit = false; panel.classList.add('dead'); crack(); }
          return;
        }
        dying = 0;
        lit = false;
        panel.classList.remove('dead');
      } else if (!view && broken && !panel.hidden) {
        lit = desk === 'andrei';
        dying = performance.now() + DEAD + (lit ? LIT : 0);
        if (lit) chat({ more: false }); else panel.classList.add('dead');
        crack();
        return;
      }
      if (panel.hidden !== !view) {
        panel.hidden = !view;
        root.classList.toggle('at-pc', !!view);
        // The tap that turned it on is not one for the button under it.
        asked = performance.now() - AGAIN + 350;
      }
      const now = view ? (view.desk ?? '') + view.open.join() + view.more + view.spent : key;
      if (!view || now === key) return;
      key = now;
      more = view.more;
      count = view.open.length;
      desk = view.desk ?? 'marica';
      step = crackStep(view);
      crack();
      asked = Math.min(asked, performance.now() - AGAIN + 350);
      panel.classList.toggle('chat', desk === 'andrei');
      title.textContent = desk === 'andrei' ? landlady.name : text.title;
      bar.textContent = desk === 'andrei' ? landlady.bar : text.bar;
      panel.setAttribute('aria-label', bar.textContent);
      left.textContent = desk === 'andrei' ? '' : pcLeft(view);
      if (desk === 'andrei') { chat(view); return; }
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
    dispose() { sized.disconnect(); panel.remove(); root.classList.remove('at-pc'); },
  };
}
