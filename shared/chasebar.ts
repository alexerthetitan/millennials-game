// M-128: what lies over the picture of a chase: two words to choose between, the ring that closes for a press, the one to hold. The
// chased player's page takes the choice and the presses; every other page and the TV show the same, to watch.
import './chase.css';
import { CHASE, DANGER, partOf, type ChaseAct, type ChaseView, type ChaseWord } from './chases.ts';
import { HZ } from './constants.ts';

/** How long it is seen how a press went. */
const SHOWN = .35 * HZ;

/** `send`: a player's page (false: it could not be sent). `keys`: a laptop. */
export function createChaseBar(host: HTMLElement, words: Record<ChaseWord, string>, mine?: { keys: boolean; send(what: ChaseAct): boolean }) {
  const box = document.createElement('div');
  box.className = 'chase';
  box.hidden = true;
  box.innerHTML = '<div class="ways"><b></b><b></b></div><div class="press"><i></i><b></b></div>';
  const ways = box.querySelector<HTMLElement>('.ways')!, words2 = [...ways.children] as HTMLElement[], press = box.querySelector<HTMLElement>('.press')!, ring = press.querySelector('i')!, word = press.querySelector('b')!;
  if (mine?.keys) { words2[0].dataset.key = 'A'; words2[1].dataset.key = 'D'; word.dataset.key = 'E'; }
  host.append(box);
  let it: ChaseView | undefined, tick = 0, yours = false, down = false, holding = false;
  /** The ring this page has pressed: the server's word on it is on its way. */
  let pressed: number | undefined;
  const text = (at: HTMLElement, what: string) => { if (at.textContent !== what) at.textContent = what; };
  const send = (what: Partial<ChaseAct>) => !!it && yours && !it.end && mine!.send({ part: it.part, at: tick, ...what });
  function pick(way: 0 | 1) { if (it && partOf(it).do === 'choose' && it.picked === undefined) send({ pick: way }); }
  function hit() {
    if (!it || down) return;
    const { do: kind } = partOf(it);
    if (kind !== 'press' && kind !== 'hold') return;
    down = true;
    if (kind === 'hold') holding = true; else pressed = it.marks?.find((m) => m.hit === undefined)?.at;
    if (send(kind === 'hold' ? { hold: true } : {})) word.animate([{ transform: 'scale(.86)' }, { transform: 'scale(1)' }], { duration: 110 });
  }
  /** The finger, or the key, is up again. */
  function up() { if (holding) send({ hold: false }); down = holding = false; }
  const key = (e: KeyboardEvent) => { if (e.code === 'KeyE') up(); };
  if (mine) {
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (it && partOf(it).do === 'choose') pick(e.clientX < box.getBoundingClientRect().left + box.clientWidth / 2 ? 0 : 1); else hit();
    });
    for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, up);
    if (mine.keys) { window.addEventListener('keyup', key); window.addEventListener('blur', up); }
  }
  return {
    pick, hit, up,
    /** Every frame, with the tick the picture shows. `you`: this page's player. */
    frame(moment: ChaseView | undefined, now: number, you?: boolean) {
      if (!moment && !it) return;
      it = moment;
      tick = now;
      yours = !!mine && !!you;
      if (box.hidden === !!it) box.hidden = !it;
      if (!it) { down = holding = false; pressed = undefined; return; }
      box.classList.toggle('mine', yours);
      const part = partOf(it), t = tick - it.at, slack = DANGER[it.id].window + (it.eased ?? 0);
      ways.hidden = part.do !== 'choose' || t < 0;
      if (part.do === 'choose') words2.forEach((b, i) => {
        text(b, words[part.ways[i].word]);
        b.classList.toggle('on', it!.picked === i);
        b.classList.toggle('off', it!.picked !== undefined && it!.picked !== i);
      });
      if (part.do === 'choose') ways.style.setProperty('--left', String(Math.max(0, 1 - t / part.ticks)));
      // The ring to press comes before how the last one went. One gone by stays until the server has said so, or it would go out for a moment.
      const mark = it.marks?.find((m) => m.hit === undefined && tick >= m.at - CHASE.lead && tick <= m.at + slack) ?? it.marks?.findLast((m) => m.hit === undefined ? tick > m.at : tick < (m.said ?? m.at) + SHOWN), holds = part.do === 'hold';
      press.hidden = !mark && !(holds && t >= 0);
      if (press.hidden) return;
      if (part.do === 'press' || part.do === 'hold') text(word, words[part.word]);
      press.classList.toggle('hit', holds ? !!it.held : mark?.hit === true);
      press.classList.toggle('miss', mark?.hit === false || !!mark && mark.hit === undefined && tick > mark.at + slack && pressed !== mark.at);
      // It closes on the button: there, now.
      const open = mark ? Math.max(0, (mark.at - tick) / CHASE.lead) : holds ? Math.max(0, 1 - t / part.ticks) : 0;
      ring.style.transform = `scale(${1 + 1.5 * open})`;
    },
    dispose() { for (const name of ['pointerup', 'pointercancel'] as const) window.removeEventListener(name, up); window.removeEventListener('keyup', key); window.removeEventListener('blur', up); box.remove(); },
  };
}
