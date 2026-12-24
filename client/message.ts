// M-076: the phone during the opening scene: "look at the TV", then Sebi's voice message arrives here too: it buzzes as the phone in the
// picture does, and says his two lines on its own speaker. Timed by the server's clock (`opening.at`); with no sound the words are enough.
import { openingPlan, MESSAGE, type OpeningPlan } from '../shared/opening.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { audio } from '../shared/sound.ts';
import { opening } from '../shared/strings.ro.ts';

const FILE = new URL('../shared/audio/phone_message.m4a', import.meta.url).href;
/** When each part of the words is said, seconds after its line begins. */
const SAID = [[0, 1.25], [0]] as const;
let recording: Promise<AudioBuffer | undefined> | undefined;

/** In a tap (READY): the sound is allowed from then on, and the recording is here when it is needed. */
export function expectMessage() {
  try {
    const { context } = audio();
    recording ??= fetch(FILE).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))).then((data) => context.decodeAudioData(data))
      .catch((error: unknown) => { console.warn('voice message: no sound', error); recording = undefined; return undefined; });
  } catch (error) { console.warn('voice message: no sound', error); }
}

export function openingScreen(panel: HTMLElement) {
  panel.innerHTML = `<div class="opening-phone"><p class="watch">${opening.watch}</p>
    <div class="message" hidden><i>${opening.from[0]}</i><div><b>${opening.from}</b><small>${opening.voice}</small><p></p></div></div></div>`;
  const card = panel.querySelector<HTMLElement>('.message')!, words = card.querySelector('p')!;
  let plan: OpeningPlan | undefined, zero = Infinity, timer: ReturnType<typeof setInterval> | undefined, buzzed = false, over = false;
  const playing: AudioBufferSourceNode[] = [];
  const now = () => (performance.now() - zero) / 1000;

  async function speak(lines: OpeningPlan['lines']) {
    expectMessage();
    const buffer = await recording;
    if (!buffer || over) return;
    const { context, out } = audio();
    if (context.state !== 'running') return;
    const start = context.currentTime - now();
    MESSAGE.forEach(({ from, to }, i) => {
      const late = Math.max(0, now() - lines[i]);
      if (late >= to - from) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(out);
      source.start(start + lines[i] + late, from + late, to - from - late);
      playing.push(source);
    });
  }
  function tick() {
    const t = now(), buzz = plan!.cuts.find(({ id }) => id === 'buzz')!.from;
    if (t < buzz) return;
    if (!buzzed) {
      buzzed = true;
      card.hidden = false;
      if (t < plan!.lines[0]) navigator.vibrate?.([350, 200, 350]);
    }
    const text = plan!.lines.flatMap((at, i) => opening.lines[i].filter((_, k) => t >= at + SAID[i][k]!)).join(' ');
    if (words.textContent !== text) words.textContent = text;
  }
  return {
    update({ opening: it }: Snapshot) {
      if (it?.at === undefined) return;
      // The state that came the fastest tells the time best.
      zero = Math.min(zero, performance.now() - it.at);
      if (plan) return;
      plan = openingPlan(it.cast);
      timer = setInterval(tick, 50);
      void speak(plan.lines);
    },
    dispose() {
      over = true;
      clearInterval(timer);
      for (const source of playing) try { source.stop(); } catch { /* Never started. */ }
    },
  };
}
