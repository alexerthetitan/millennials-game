import type { Connection } from '../shared/connection.ts';
import type { PageView } from '../shared/protocol.ts';
import { notebook as text } from '../shared/strings.ro.ts';

/** A torn edge: the sheet's outline as a clip-path, the same for the same page every time. */
function torn(seed: number) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const points: string[] = [], side = (n: number, at: (t: number, d: number) => [number, number]) => {
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + random() * .7) / n, random());
      points.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
    }
  };
  side(26, (t, d) => [t * 100, d * 1.8]);
  side(12, (t, d) => [100 - d * .9, t * 100]);
  side(26, (t, d) => [100 - t * 100, 100 - d * 2.4]);
  side(12, (t, d) => [d * .5, 100 - t * 100]);
  return `polygon(${points.join(',')})`;
}

/** Dried blood: uneven blots with a dark rim and a few drops thrown off them, at the sheet's edges (the words stay
 *  clear), and on the last page a run down the right side. Drawn in tenths of the sheet's own letters. */
function stains(n: number) {
  let seed = n * 4241;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blot = (x: number, y: number, r: number, flat = 1) => {
    const at = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2, d = r * (.78 + random() * .42); return [x + Math.cos(a) * d, y + Math.sin(a) * d * flat]; });
    const mid = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(2)} ${((a[1] + b[1]) / 2).toFixed(2)}`;
    return `M${mid(at[13], at[0])}` + at.map((p, i) => `Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${mid(p, at[(i + 1) % 14])}`).join('') + 'Z';
  };
  const spray = (x: number, y: number, r: number, from: number, to: number) => Array.from({ length: 9 }, () => {
    const a = from + random() * (to - from), d = r * (1.15 + random() * .9);
    return blot(x + Math.cos(a) * d, y + Math.sin(a) * d, .22 + random() * random() * 1.3);
  }).join('');
  const paint = (d: string) => `<path d="${d}" fill="#7a0f16" fill-opacity=".82" stroke="#45050a" stroke-opacity=".6" stroke-width=".35"/>`;
  const box = (place: string, inner: string) => `<svg class="${place}" viewBox="0 0 30 30" aria-hidden="true">${inner}</svg>`;
  return box('top', paint(blot(26, 3, 7.4, .85) + spray(26, 3, 7, 1.7, 3.1)))
    + box('low', paint(blot(2.5, 27.5, 5.2, .7) + spray(2.5, 27.5, 5, -1.35, -.1)))
    + (n === 6 ? box('run', paint(`M12 0C12.4 9 11.4 15 11.8 22C11.6 25.6 14.6 25.6 14.3 22C14 15 14.8 8 14.6 0Z${blot(13, 27.6, .7)}M17 0C17.2 5 16.7 8 17 11C17 12.7 18.5 12.7 18.4 11C18.2 8 18.7 5 18.5 0Z`)) : '');
}

/** A page of Sebi's notebook: squared paper, his handwriting. The last two are shaky and stained (`worse`). */
export function sheet(page: PageView) {
  const el = document.createElement('article');
  el.className = 'leaf' + (page.n >= 5 ? ' worse' : '');
  el.dataset.n = String(page.n);
  el.innerHTML = `<div class="paper"><i class="stains">${page.n >= 5 ? stains(page.n) : ''}</i><small></small><p></p></div>`;
  el.querySelector<HTMLElement>('.paper')!.style.clipPath = torn(page.n * 7919);
  el.querySelector('small')!.textContent = text.page(page.n, page.total);
  const line = el.querySelector('p')!;
  // Whole words on a line (a break after a hyphen would split "că-i").
  const words = page.text.split(' ').map((word) => {
    const whole = document.createElement('span');
    whole.className = 'word';
    whole.textContent = word;
    return whole;
  });
  line.append(...words.flatMap((word, i) => i ? [' ', word] : [word]));
  if (page.n >= 5) {
    // A shaking hand: every letter a little off its line. A screen reader still gets the sentence.
    line.setAttribute('role', 'text');
    line.setAttribute('aria-label', page.text);
    let k = page.n;
    for (const word of words) {
      word.setAttribute('aria-hidden', 'true');
      word.replaceChildren(...[...word.textContent!].map((letter) => {
        const b = document.createElement('b');
        b.textContent = letter;
        k = (k * 16807 + 11) % 2147483647;
        b.style.transform = `translateY(${((k % 100) / 100 - .5) * .13}em) rotate(${((k % 89) / 89 - .5) * 13}deg)`;
        return b;
      }));
    }
  }
  return el;
}

/** The finder's own screen: the page over everything until a tap (E on a laptop), or until Sebi comes for them. */
export function pageScreen(root: HTMLElement, socket: Connection, desktop: boolean) {
  const panel = document.createElement('section');
  panel.id = 'page';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', text.title);
  root.append(panel);
  // His handwriting is here before the first page is.
  void document.fonts.load('1em "Patrick Hand"', 'a\u0103\u021b').catch(() => {});
  let shown = 0, since = 0;
  function close() {
    // The taps that took it may still be landing.
    if (panel.hidden || performance.now() - since < 500) return;
    panel.hidden = true;
    socket.emit('fold');
  }
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.addEventListener('click', close);
  return {
    get open() { return !panel.hidden; },
    close,
    show(page: PageView | null) {
      if (!page) { panel.hidden = true; shown = 0; return; }
      if (page.n === shown) return;
      shown = page.n;
      since = performance.now();
      const hint = document.createElement('span');
      hint.textContent = desktop ? text.closeKey : text.close;
      panel.replaceChildren(sheet(page), hint);
      panel.hidden = false;
    },
    dispose() { panel.remove(); },
  };
}
