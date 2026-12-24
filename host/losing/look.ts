// M-083: what lies over the losing scene's picture, the same on both renderers: the colours of the night, the morning and the thing at the
// door, the frost on the lens, Sebi's words, "Încă o rundă?", and black. All of it follows the scene's clock.
import { losing, win } from '../../shared/strings.ro.ts';
import { frost } from '../opening/look.ts';
import { clamp, DIES, LOSS_SECONDS, MORNING_LINES, SHORT_FROM, SHOTS, SLAM, ss, TITLE, VISIT, VISIT_LINES, type Visit } from './timeline.ts';

const title = new URL('./title.webp', import.meta.url).href;
/** The light dies: how bright each 24th of a second is. */
const FLICKER = [1, .25, .8, .15, .5, .05, .2, 0];
/** The film was brighter than the camera wall's picture: how much each part of the scene is raised. */
const GAIN = { night: 1.15, morning: 1.12, door: 1 } as const;
const GLOW = { clock: 'radial-gradient(ellipse 48% 26% at 41% 92%, rgb(215 70 52), rgb(120 30 22) 45%, #000)', door: 'radial-gradient(ellipse 50% 85% at 78% 58%, rgb(70 26 18), rgb(40 12 8) 50%, #000)' } as const;
/** From, to, words; `at`: how far across, for the one that would lie over Adiță's face. */
type Words = { from: number; to: number; text: string; at?: number; horror?: boolean };
const words = (visit: Visit, spared: boolean): Words[] => {
  const [hello, tea] = MORNING_LINES;
  return [{ from: hello.at, to: hello.at + 1, text: losing.morning, at: .72 }, { from: tea.at, to: tea.at + .8, text: losing.sip }, { from: tea.at + 1.05, to: tea.at + 3.55, text: losing.tea },
    { from: tea.at + 3.75, to: tea.at + 5.15, text: losing.fine, at: .66 },
    ...spared ? [] : VISIT_LINES[visit].map(({ at, from, to }, i) => ({ from: at, to: at + to - from + .35, text: losing.visits[visit][i], horror: true }))];
};

export function createLook(panel: HTMLElement, canvas: HTMLElement, { visit, spared, calm }: { visit: Visit; spared: boolean; calm: boolean }) {
  const layer = document.createElement('div');
  layer.className = 'losing-look';
  layer.innerHTML = `<i class="glow"></i><i class="tint"></i><div class="ice"></div><i class="night"></i><i class="day"></i><i class="red"></i>
    <p class="said"><b></b><span></span></p><p class="hint">${win.skip}</p><i class="black"></i><img class="again" src="${title}" alt="${losing.title}">`;
  const $ = (name: string) => layer.querySelector<HTMLElement>(name)!;
  const glow = $('.glow'), tint = $('.tint'), ice = $('.ice'), dark = $('.night'), day = $('.day'), red = $('.red'), said = $('.said'), who = $('.said b'), text = $('.said span'), hint = $('.hint'), black = $('.black'), again = $('.again');
  ice.append(frost(960, 540));
  panel.append(layer);
  const lines = words(visit, spared), written = new Map<HTMLElement, Map<string, string>>();
  // Written only when it changes: the layout is not touched every frame.
  const set = (element: HTMLElement, property: string, value: string) => {
    let mine = written.get(element);
    if (!mine) written.set(element, mine = new Map());
    if (mine.get(property) !== value) { mine.set(property, value); element.style.setProperty(property, value); }
  };
  return {
    at(t: number) {
      const night = t < SHOTS.morning, end = t >= SLAM;
      const worse = spared ? 0 : ss(SHORT_FROM, SHORT_FROM + 1, t);
      set(tint, 'background', night ? 'rgb(255 231 255)' : `rgb(${[[203, 200], [229, 165], [255, 200]].map(([a, b]) => Math.round(a + (b - a) * worse)).join(' ')})`);
      // The clock's red on the table, and the same red on the door that opens by itself (the bake knows neither).
      set(glow, 'background', night ? GLOW.clock : GLOW.door);
      set(glow, 'opacity', night ? '1' : spared || t >= SHOTS.door ? '0' : ss(VISIT.open - .1, VISIT.open + .15, t).toFixed(3));
      const flash = !calm && !spared && t >= VISIT.head + .11 && t < VISIT.head + .2 ? 1.35 : 1;
      set(canvas, 'filter', `brightness(${((night ? GAIN.night : GAIN.morning + (GAIN.door - GAIN.morning) * ss(SHORT_FROM, SHORT_FROM + 1, t)) * flash).toFixed(3)}) contrast(1.14) saturate(1.05)`);
      set(dark, 'opacity', night ? '1' : '0');
      set(ice, 'opacity', night ? '0' : '1');
      set(day, 'opacity', night ? '0' : '1');
      set(red, 'opacity', worse.toFixed(3));
      const word = lines.find(({ from, to }) => t >= from && t < to);
      set(said, 'opacity', word && !end ? '1' : '0');
      if (word) {
        if (text.textContent !== word.text) text.textContent = word.text;
        const name = word.horror ? losing.whoever : losing.who;
        if (who.textContent !== name) who.textContent = name;
        said.classList.toggle('horror', !!word.horror);
        set(said, 'left', `${(word.at ?? .5) * 100}%`);
      }
      set(hint, 'opacity', (1 - ss(3, 3.6, t)).toFixed(3));
      // Black: in at the start, as the light dies (no flicker with the switch against flashing lights), before the morning, and at the end.
      let light = 1;
      if (t < .3) light = t / .3;
      else if (night && t > DIES) light = calm ? 1 - ss(DIES, DIES + .5, t) : FLICKER[Math.min(FLICKER.length - 1, Math.floor((t - DIES) * 24))];
      else if (t < SHOTS.morning + .65) light = night ? 1 : ss(.1, .65, t - SHOTS.morning);
      else if (end) light = calm || spared ? 1 - ss(SLAM, SLAM + .3, t) : 0;
      set(black, 'opacity', (1 - light).toFixed(3));
      // It slams in, or it is simply there.
      const u = t - TITLE, soft = calm, after = Math.max(0, u - .1);
      set(again, 'visibility', u >= 0 ? 'visible' : 'hidden');
      const size = soft ? 1 : ss(0, .16, u) * (1 + .16 * Math.exp(-after * 9) * Math.cos(after * 24));
      set(again, 'opacity', (Math.min(soft ? ss(0, .8, u) : 1, 1 - clamp((t - LOSS_SECONDS + .4) / .35))).toFixed(3));
      set(again, 'transform', `translate(-50%, -50%) scale(${(size * (1 + .012 * Math.max(0, u))).toFixed(4)})`);
      set(again, 'left', end ? '50%' : '25.8%');
      set(again, 'top', end ? '50%' : '41.7%');
    },
  };
}
