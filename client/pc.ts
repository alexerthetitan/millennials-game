// M-073: a PC over the whole screen of who sits at it. Marică's (M-125): a little game of this very flat (shared/arcade); M-096:
// Andrei's laptop: his chat with Proprietara.
import './pc.css';
import { painter, gauges, peopleOf, signs } from '../shared/arcade/draw.ts';
import { H, W } from '../shared/arcade/flat.ts';
import { Arcade } from '../shared/arcade/game.ts';
import { drawHint, HINT } from '../shared/arcade/scare.ts';
import { arcadeSound } from '../shared/arcade/sound.ts';
import type { Connection } from '../shared/connection.ts';
import { drawBroken, drawDead } from '../shared/cracks.ts';
import { roundNow } from '../shared/pause.ts';
import type { PcView } from '../shared/protocol.ts';
import { landlady, pcText as text } from '../shared/strings.ro.ts';

/** One press sends one message: not again before the server has answered, or this long. */
const AGAIN = 700;
/** M-096: how long Andrei's broken screen stays in their face, ms. */
const DEAD = 1300;
/** How long his chat can still be seen, the message sent, under the broken glass, ms. */
const LIT = 1200;
/** M-125: the little game goes in steps no longer than this, and loses what is over `LOST`, seconds. */
const STEP = 1 / 60, LOST = .1;
type Desk = 'marica' | 'andrei';

/** `stick`: where the player pushes, -1 to 1 each way, down is plus. `gone`: the glass went, and the room is back at that time of the
 *  round's clock. */
export function pcScreen(root: HTMLElement, socket: Connection, desktop: boolean, { yaw, stick, gone }: { yaw: () => number; stick: () => { x: number; y: number }; gone: (at: number) => void }) {
  const panel = document.createElement('section');
  panel.id = 'pc';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', text.bar);
  panel.innerHTML = `<div class="window"><header><b></b></header><ol></ol></div><canvas class="game" aria-hidden="true"></canvas>
    <footer><span>${text.bar}</span><button class="shut" aria-label="${text.closeIt}">${desktop ? text.closeKey : text.close}</button><span>${text.clock}</span></footer><canvas class="cracks" aria-hidden="true"></canvas>`;
  root.append(panel);
  const list = panel.querySelector('ol')!, title = panel.querySelector<HTMLElement>('header b')!, bar = panel.querySelector<HTMLElement>('footer span')!;
  const glass = panel.querySelector<HTMLCanvasElement>('.cracks')!, picture = panel.querySelector<HTMLCanvasElement>('.game')!;
  /** M-096: whose screen it is. */
  let desk: Desk = 'marica';
  let dying = 0, lit = false;
  function crack() {
    const w = panel.clientWidth, h = panel.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), ctx = glass.getContext('2d');
    if (!w || !h || !ctx) return;
    glass.width = Math.round(w * dpr);
    glass.height = Math.round(h * dpr);
    if (dying && desk === 'andrei') { if (lit) drawBroken(ctx, glass.width, glass.height, desk); else drawDead(ctx, glass.width, glass.height, desk); }
  }
  const sized = new ResizeObserver(crack);
  sized.observe(panel);

  // ── M-125: the little game. It is this page's own; the server hears only that it was won.
  const make = () => document.createElement('canvas');
  const small = Object.assign(make(), { width: W, height: H }), sound = arcadeSound();
  let play: { game: Arcade; frame: number; last: number; won?: number; /** The glass has gone in the middle of the win, since then. */ broke?: number; dead?: boolean } | undefined;
  let paint: ReturnType<typeof painter> | undefined;
  function start() {
    end();
    sound.preload();
    void sound.tune();
    const game = new Arcade();
    if (import.meta.env?.DEV) (globalThis as { __arcade?: Arcade }).__arcade = game;
    play = { game, frame: requestAnimationFrame(frame), last: roundNow() };
  }
  /** A push that still lasts when the game goes off is not a step in the room. */
  let pushed = false;
  function end() { if (play) { cancelAnimationFrame(play.frame); pushed = true; } play = undefined; sound.stop(); }
  function frame() {
    if (!play) return;
    play.frame = requestAnimationFrame(frame);
    const { game } = play, now = roundNow(), t = play.broke === undefined ? 0 : (now - play.broke) / 1000, ctx = small.getContext('2d', { willReadFrequently: true })!;
    if (t >= HINT.end) { const at = play.broke! + (HINT.end + HINT.hands) * 1000; shut(); gone(at); return; }
    if (t < HINT.crack) {
      for (let left = Math.min(LOST, (now - play.last) / 1000); left > 0; left -= STEP) game.tick(Math.min(STEP, left), stick());
      for (const it of game.sounds.splice(0)) {
        void sound.hear(it);
        if (it === 'won') { play.won = now; socket.emit('interact', { kind: 'hint', yaw: yaw() }); }
      }
      paint ??= painter(make);
      paint(ctx, { time: game.time, people: peopleOf(game), open: game.open });
      gauges(ctx, game);
      signs(ctx, game);
    } else if (!play.dead) { play.dead = true; sound.stop(); void sound.hear('glass'); }
    play.last = now;
    // Whole pixels where there is room for them.
    const dpr = Math.min(2, devicePixelRatio || 1), k = Math.max(1, Math.floor(picture.clientWidth * dpr / W)), out = picture.getContext('2d')!;
    if (picture.width !== W * k) { picture.width = W * k; picture.height = H * k; }
    drawHint(out, picture.width, picture.height, small, t);
  }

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
        button.onclick = send;
        line.append(button);
      }
      return line;
    }));
  }
  let key = '', asked = -Infinity, more = false;
  function send() {
    if (panel.hidden || dying || !more || performance.now() - asked < AGAIN) return;
    asked = performance.now();
    socket.emit('interact', { kind: 'hint', yaw: yaw() });
  }
  function close() { if (panel.hidden || dying || play?.broke !== undefined) return; socket.emit('interact', { kind: 'pc', yaw: yaw(), id: 'off' }); }
  function shut() {
    end();
    dying = 0;
    lit = false;
    key = '';
    panel.classList.remove('dead');
    panel.hidden = true;
    root.classList.remove('at-pc');
  }
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.querySelector<HTMLButtonElement>('.shut')!.onclick = close;
  return {
    get open() { return !panel.hidden; },
    /** M-125: the stick is the little game's, until it has been let go of. */
    get playing() { if (!play && pushed) { const { x, y } = stick(); pushed = !!x || !!y; } return !!play || pushed; },
    hint: send,
    close,
    /** Something else takes the whole page. */
    clear() { if (!panel.hidden) shut(); },
    /** `smashed`: M-096, those will not come on again; whoever broke one sees it go. */
    show(view: PcView | undefined, smashed: readonly Desk[] = []) {
      const broken = smashed.includes(desk);
      if (!view) {
        if (panel.hidden) return;
        if (desk === 'marica') {
          if (play?.broke !== undefined) return;
          // Won before 16 °C: in the middle of it. An answer that comes late still shows all of it.
          if (broken && play?.won !== undefined) play.broke = Math.max(play.won, roundNow() - HINT.crack * 1000); else shut();
          return;
        }
        if (dying) {
          if (performance.now() >= dying || !broken) shut();
          else if (lit && performance.now() >= dying - DEAD) { lit = false; panel.classList.add('dead'); crack(); }
        } else if (broken) {
          lit = true;
          dying = performance.now() + DEAD + LIT;
          chat({ more: false });
          crack();
        } else shut();
        return;
      }
      const now = (view.desk ?? 'marica') + view.more;
      if (!panel.hidden && now === key) return;
      if (dying || play?.broke !== undefined) shut();
      const fresh = panel.hidden;
      panel.hidden = false;
      root.classList.add('at-pc');
      // The tap that turned it on is not one for the button under it.
      asked = fresh ? performance.now() - AGAIN + 350 : Math.min(asked, performance.now() - AGAIN + 350);
      key = now;
      more = view.more;
      desk = view.desk ?? 'marica';
      panel.classList.toggle('chat', desk === 'andrei');
      title.textContent = landlady.name;
      bar.textContent = desk === 'andrei' ? landlady.bar : text.bar;
      panel.setAttribute('aria-label', bar.textContent);
      crack();
      if (desk === 'andrei') { end(); chat(view); } else if (!play) start();
    },
    dispose() { end(); sized.disconnect(); panel.remove(); root.classList.remove('at-pc'); },
  };
}
