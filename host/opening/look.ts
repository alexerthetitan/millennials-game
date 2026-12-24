// M-076: what lies over the opening scene's picture, the same on both renderers: the warm and the cold colours, the frost on the
// lens, Sebi's words, the logo, and black at both ends. All of it follows the scene's clock.
import { heatLogo } from '../../shared/levels.ts';
import type { OpeningPlan } from '../../shared/opening.ts';
import { opening, ro } from '../../shared/strings.ro.ts';

const ss = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** His words, seconds after the line they are in began. */
const WORDS = [{ line: 0, part: 0, from: 0, to: 1.05 }, { line: 0, part: 1, from: 1.25, to: 2.95 }, { line: 1, part: 0, from: 0, to: 1.95 }] as const;
/** The colours turn a little before the cold hits. */
const TURN = [-.68, .37] as const;
/** Black: in at the start, out at the end. */
const FADE = { in: .4, out: .6 } as const;

/** Ice that grows from the edges: noise in three sizes for how far, thin bright ridges for the crystals. */
export function frost(width: number, height: number) {
  let seed = 5;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const canvas = (w: number, h: number) => { const it = document.createElement('canvas'); it.width = w; it.height = h; return { it, c: it.getContext('2d', { willReadFrequently: true })! }; };
  /** Soft noise with spots of `size` pixels, turned by `angle` degrees. */
  function noise(size: number, angle = 0) {
    const w = Math.ceil(1500 / size) + 2, small = canvas(w, w), big = canvas(width, height), dots = small.c.createImageData(w, w);
    for (let i = 0; i < w * w; i++) dots.data.set([255 * random(), 0, 0, 255], i * 4);
    small.c.putImageData(dots, 0, 0);
    big.c.imageSmoothingQuality = 'high';
    big.c.translate(width / 2, height / 2);
    big.c.rotate(angle * Math.PI / 180);
    big.c.drawImage(small.it, -750, -750, 1500, 1500);
    return big.c.getImageData(0, 0, width, height).data;
  }
  const far = [[noise(90), .45], [noise(30), .3], [noise(7), .25]] as const;
  const ridges = [[noise(46, 33), .5], [noise(22, -24), .32], [noise(11, 51), .18]] as const;
  const { it, c } = canvas(width, height), out = c.createImageData(width, height), k = 1280 / width;
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    let reach = 0, ice = 0;
    for (const [data, share] of far) reach += data[i] / 255 * share;
    for (const [data, share] of ridges) ice += (1 - Math.abs(2 * data[i] / 255 - 1)) ** 3 * share;
    const edge = Math.min(x, width - 1 - x, Math.min(y, height - 1 - y) * 1.15) * k;
    const level = Math.max(0, 1 - edge / (60 + 190 * reach)) ** 1.5 * (.45 + .95 * ice);
    out.data.set([225, 240, 255, Math.min(255, level * 215)], i);
  }
  c.putImageData(out, 0, 0);
  return it;
}

export function createLook(panel: HTMLElement, plan: OpeningPlan) {
  const layer = document.createElement('div');
  layer.className = 'opening-look';
  layer.innerHTML = `<i class="warm"></i><i class="cold"></i><div class="ice"></div>
    <p class="said"><b>${opening.from}</b><span></span></p><p class="hint">${opening.skip}</p>
    <div class="title"><img src="${heatLogo}" alt="${ro.title}"></div><i class="black"></i>`;
  const ice = layer.querySelector<HTMLElement>('.ice')!;
  ice.append(frost(960, 540));
  panel.append(layer);
  const $ = (name: string) => layer.querySelector<HTMLElement>(name)!;
  const warm = $('.warm'), chill = $('.cold'), said = $('.said'), words = $('.said span'), title = $('.title'), logo = $('.title img'), black = $('.black'), hint = $('.hint');
  const written = new Map<string, string>();
  const set = (element: HTMLElement, property: string, value: string) => {
    const key = element.className + property;
    if (written.get(key) !== value) { written.set(key, value); element.style.setProperty(property, value); }
  };
  return {
    at(t: number) {
      const k = ss(TURN[0], TURN[1], t - plan.cold), u = t - plan.logo;
      set(warm, 'opacity', (1 - k).toFixed(3));
      set(chill, 'opacity', k.toFixed(3));
      set(ice, 'opacity', k.toFixed(3));
      const word = WORDS.find(({ line, from, to }) => t >= plan.lines[line] + from && t < plan.lines[line] + to);
      const text = word ? opening.lines[word.line][word.part] ?? '' : '';
      set(said, 'opacity', text ? '1' : '0');
      if (text && words.textContent !== text) words.textContent = text;
      set(hint, 'opacity', (1 - ss(3, 3.6, t)).toFixed(3));
      set(title, 'opacity', Math.min(1, Math.max(0, u / .25)).toFixed(3));
      set(title, 'visibility', u >= 0 ? 'visible' : 'hidden');
      const after = Math.max(0, u - .12);
      set(logo, 'transform', `scale(${(ss(0, .22, u) * (1 + .12 * Math.exp(-after * 9) * Math.cos(after * 22)) * (1 + Math.max(0, u) * .01)).toFixed(4)})`);
      set(black, 'opacity', Math.max(1 - t / FADE.in, (t - plan.seconds + FADE.out) / (FADE.out - .1), 0).toFixed(3));
    },
    dispose() { layer.remove(); },
  };
}
