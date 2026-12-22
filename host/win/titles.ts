// M-037: the win scene's words: subtitles, titles and the credits' glass panel, laid out as in the video (its 1280x720
// pixels are the style sheet's --u). Everything follows the scene's clock.
import { heatLogo } from '../../shared/levels.ts';
import { ro, win } from '../../shared/strings.ro.ts';
import { AFTER, CREDITS_AT } from './timeline.ts';

const studio = new URL('./di-studio-full.webp', import.meta.url).href;
const { subtitles: say, credits: text } = win;
/** From, to, words. */
export const SUBTITLES: readonly (readonly [number, number, string])[] = [[8.6, 10.4, say.count], [12.2, 13.9, say.short],
  [16.2, 18.1, say.fine], [18.1, 19.9, say.split], [19.9, 21.4, say.sums]];
/** Seconds after CREDITS_AT: the title fades, the panel slides in, the text scrolls from ... to. */
export const CREDITS = { fade: [1.6, 2], slide: [2, 2.8], scroll: [3.2, 24.2] } as const;
/** M-045: how much smaller the credits are in the narrow panel (style.css has the same number). */
const SMALLER = .829;
/** The panel's height and where the text starts and stops in it (design pixels; see comp.py in the card's sources). */
const PANEL = 664, FIRST = PANEL - 360, LAST = PANEL / 2 + 150;

const part = (t: number, [a, b]: readonly [number, number]) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const smooth = (x: number) => x * x * (3 - 2 * x);

function creditsText() {
  const line = (s: string, look = '') => `<p${look && ` class="${look}"`}>${s}</p>`;
  return `<img class="logo" src="${heatLogo}" alt="${ro.title}">
    <dl>${text.roles.map(([role, name]) => `<dt>${role}</dt><dd>${name}</dd>`).join('')}</dl>
    ${text.parts.map((p) => `<h2>${p.title}</h2>${p.big ? line(p.big, 'big') : ''}${(p.lines ?? []).map((l) => line(l)).join('')}${p.small ? line(p.small, 'small') : ''}`).join('')}
    <div class="notes">${text.notes.map((l) => line(l, 'small')).join('')}</div>
    <div class="end">${line(text.thanks, 'big')}<img class="studio" src="${studio}" alt=""></div>`;
}

/** `leaving` (M-045): the narrow panel, which goes away again, so that the room stays in sight. */
export function createTitles(panel: HTMLElement, leaving = false) {
  const root = document.createElement('div');
  root.className = 'win-titles';
  root.innerHTML = `<p class="subtitle"></p><p class="degrees">${win.degrees}</p>
    <div class="won"><h1>${ro.win}</h1><p>${win.after}</p></div>
    <section class="credits glass${leaving ? ' narrow' : ''}"><div class="window"><div class="scroll">${creditsText()}</div></div></section>
    <p class="hint">${win.skip}</p>`;
  panel.append(root);
  const $ = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const subtitle = $('.subtitle'), degrees = $('.degrees'), won = $('.won'), credits = $('.credits'), scroll = $('.scroll'), hint = $('.hint');
  const times = leaving ? { fade: AFTER.title, slide: AFTER.slide, scroll: AFTER.scroll, away: AFTER.away } : { ...CREDITS, away: [1e6, 2e6] as const };
  const unit = leaving ? 1 / SMALLER : 1, stop = leaving ? PANEL / 2 + 120 : LAST;
  // Written only when it changes: the layout is not touched every frame.
  const last = new Map<HTMLElement, string>();
  const set = (element: HTMLElement, property: 'opacity' | 'transform' | 'visibility', value: string) => {
    if (last.get(element) === property + value) return;
    last.set(element, property + value);
    element.style[property] = value;
  };
  return {
    at(t: number) {
      const words = SUBTITLES.find(([from, to]) => t >= from && t < to)?.[2] ?? '';
      if (subtitle.textContent !== words) subtitle.textContent = words;
      set(degrees, 'visibility', t >= 3 && t < 6.3 ? 'visible' : 'hidden');
      const c = t - CREDITS_AT;
      set(won, 'opacity', c < -.1 ? '0' : (1 - smooth(part(c, times.fade))).toFixed(3));
      const slid = smooth(part(c, times.slide)) * (1 - smooth(part(c, times.away)));
      set(credits, 'transform', `translateX(calc(${((1 - slid) * 640).toFixed(1)} * var(--u)))`);
      set(hint, 'opacity', slid.toFixed(3));
      if (slid > 0) {
        // In parts of its own height, so a new window size needs no measuring.
        const k = part(c, times.scroll);
        set(scroll, 'transform', `translateY(calc(${((FIRST + (stop - FIRST) * k) * unit).toFixed(2)} * var(--u) - ${(100 * k).toFixed(4)}%))`);
      }
    },
  };
}
