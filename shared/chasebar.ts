// M-128: what lies over the picture of a chase: two words to choose between, the ring that closes for a press, the one to hold. The
// chased player's page takes the choice and the presses; every other page and the TV show the same, to watch.
import './chase.css';
import { createPress, createWays } from './press.ts';
import { CHASE, dangerOf, settled, partOf, turnOf, type ChaseAct, type ChaseView, type ChaseWord, type Way } from './chases.ts';
import { HZ, type Character } from './constants.ts';
import { behind, onFilm } from './slowmo.ts';

/** How long it is seen how a press went. */
const SHOWN = .35 * HZ;
/** Ticks until the cracked glass at the end is gone: longer looks like a picture that hangs. */
const FADES = .5 * HZ;

/** `send`: a player's page (false: it could not be sent). `keys`: a laptop. */
/** `names`: the players', where a choice is one of them, and over whose button it is (M-197). */
export function createChaseBar(host: HTMLElement, words: Record<ChaseWord, string>, names: Record<Character, string>, mine?: { keys: boolean; send(what: ChaseAct): boolean }) {
  const box = document.createElement('div');
  box.className = 'chase';
  box.hidden = true;
  const ways = createWays(box, mine?.keys ? ['A', 'D'] : undefined), press = createPress(box, mine?.keys ? 'E' : undefined);
  // M-182: on a phone whose player only watches there is nothing to press, only whom it is about.
  const seen = document.createElement('p');
  seen.className = 'seen';
  seen.hidden = true;
  if (mine) box.append(seen);
  const whose = document.createElement('p');
  whose.className = 'whose';
  whose.hidden = true;
  box.append(whose);
  host.append(box);
  let it: ChaseView | undefined, tick = 0, yours = false, down = false, holding = false;
  /** M-190: the finger that is on it: another one, on the stick or the picture, does not let go for it. */
  let finger: number | undefined;
  /** The ring this page has pressed: the server's word on it is on its way. */
  let pressed: number | undefined;
  /** The last button shown: when it was the end of them, it stays a moment, cracked. */
  let last: { kind: 'hold' | 'ring'; word: string; missed?: number } | undefined;
  const send = (what: Partial<ChaseAct>) => !!it && yours && !it.end && mine!.send({ part: it.part, at: tick, ...what });
  const label = (way: Way) => { const who = way.name === undefined ? undefined : it?.cast?.[way.name]; return who ? names[who].toUpperCase() : words[way.word]; };
  function pick(way: 0 | 1) { if (it && tick >= it.at && settled(it, tick) && partOf(it).do === 'choose' && it.picked === undefined) send({ pick: way }); }
  function hit() {
    if (!it || down) return;
    const { do: kind } = partOf(it);
    if (kind !== 'press' && kind !== 'hold') return;
    down = true;
    if (kind === 'hold') holding = true; else { const next = it.marks?.find((m) => m.hit === undefined); if (next && tick >= next.at - CHASE.lead) pressed = next.at; }
    if (send(kind === 'hold' ? { hold: true } : {})) press.knock();
  }
  /** The finger, or the key, is up again. */
  function up() { if (holding) send({ hold: false }); down = holding = false; finger = undefined; }
  const lifted = (e: PointerEvent) => { if (e.pointerId === finger) up(); };
  const key = (e: KeyboardEvent) => { if (e.code === 'KeyE') up(); };
  if (mine) {
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (it && partOf(it).do === 'choose') pick(e.clientX < box.getBoundingClientRect().left + box.clientWidth / 2 ? 0 : 1); else if (!down) { finger = e.pointerId; hit(); }
    });
    for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, lifted);
    if (mine.keys) { window.addEventListener('keyup', key); window.addEventListener('blur', up); }
  }
  return {
    pick, hit, up,
    /** Every frame, with the tick the picture shows. `you`: this page's player; `watching`: the line for a phone that only watches. */
    frame(moment: ChaseView | undefined, now: number, you?: boolean, watching = '') {
      if (!moment && !it) return;
      it = moment;
      tick = now;
      yours = !!mine && !!you;
      if (box.hidden === !!it) box.hidden = !it;
      if (!it) { down = holding = false; pressed = last = undefined; return; }
      box.dataset.it = it.id;
      box.classList.toggle('mine', yours);
      box.classList.toggle('watch', !yours);
      box.dataset.chase = it.id;
      // Everybody who only watches sees whose it is, where more than one of them has something to do.
      // (M-206: a friend's button as well.)
      const turn = !mine && ((it.cast?.length ?? 1) > 1 || !!it.friend && turnOf(it, partOf(it)) === it.friend) && /^(choose|press)$/.test(partOf(it).do) ? names[turnOf(it, partOf(it))].toUpperCase() : '';
      if (whose.hidden === !!turn) whose.hidden = !turn;
      if (whose.textContent !== turn) whose.textContent = turn;
      if (mine) {
        if (seen.hidden === !yours) seen.hidden = yours;
        if (!yours) { if (seen.textContent !== watching) seen.textContent = watching; ways.frame(undefined); press.frame(undefined); last = undefined; return; }
      }
      // M-164: on the balcony the middle is their back, or a hat as light as the words.
      box.classList.toggle('aside', it.id === 'balcony' && /^(hang|slip|low|found)$/.test(it.part));
      const part = partOf(it), reel = part.do === 'hold' && part.film ? onFilm({ tick, phase: 'playing', moment: it }, tick) : undefined,
        // (A hold on the film's ticks is full when the film is; a `whole` one lasts longer by what its picture is behind.)
        t = reel ? reel.tick - (reel.state.moment as ChaseView).at : tick - it.at - (part.do === 'hold' && part.whole ? behind(it, tick) : 0), { steps, miss, window: slack } = dangerOf(it.id, it);
      ways.frame(part.do === 'choose' && t >= 0 && settled(it, tick) ? { words: [label(part.ways[0]), label(part.ways[1])], left: Math.max(0, 1 - t / part.ticks), picked: it.picked } : undefined);
      // Over, and he has them: no ring any more, the cracked glass is seen for a moment and fades. (In a staged chase the catch is a picture
      // of its own, and the glass would lie on their hands.)
      if (it.end && !it.end.won && (it.id === 'struggle' || it.id === 'hammer')) { const gone = (tick - it.end.tick) / FADES; press.frame(last && gone < 1 ? { ...last, miss: true, broken: true, fades: Math.max(0, gone) } : undefined); return; }
      // Rings gone by, the server's word on them still to come: when they are the end of them already, there is no next one.
      const over = part.do === 'press' ? it.marks?.filter((m) => m.hit === undefined && tick > m.at + slack && pressed !== m.at) ?? [] : [];
      const fatal = over.length && it.closer + over.length * miss >= steps ? over.at(-1) : undefined;
      // The ring to press comes before how the last one went. One gone by stays until the server has said so, or it would go out for a moment.
      const mark = fatal ?? it.marks?.find((m) => m.hit === undefined && tick >= m.at - CHASE.lead && tick <= m.at + slack) ?? it.marks?.findLast((m) => m.hit === undefined ? tick > m.at : tick < (m.said ?? m.at) + SHOWN), holds = part.do === 'hold';
      if (part.do !== 'press' && part.do !== 'hold' || !mark && !(holds && t >= 0)) { press.frame(undefined); return; }
      const missed = it.marks?.findLast((m) => m.hit === false || m.hit === undefined && tick > m.at + slack && pressed !== m.at)?.at;
      last = { kind: holds ? 'hold' : 'ring', word: words[part.word], missed };
      press.frame({
        ...last, broken: !!fatal,
        hit: holds ? !!it.held : mark?.hit === true,
        miss: mark?.hit === false || !!mark && mark.hit === undefined && tick > mark.at + slack && pressed !== mark.at,
        // It closes on the button: there, now. (A `whole` hold: from there on it has to be held.)
        open: mark ? Math.max(0, (mark.at - tick) / CHASE.lead) : part.do === 'hold' ? Math.max(0, 1 - t / (part.whole ? part.from : part.ticks)) : 0,
        done: part.do === 'hold' ? Math.min(1, Math.max(0, (t - part.from) / (part.ticks - part.from))) : 0,
      });
    },
    dispose() { for (const name of ['pointerup', 'pointercancel'] as const) window.removeEventListener(name, lifted); window.removeEventListener('keyup', key); window.removeEventListener('blur', up); box.remove(); },
  };
}
