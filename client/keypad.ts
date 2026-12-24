import { PUZZLE } from '../shared/constants.ts';
import type { Connection } from '../shared/connection.ts';
import type { Point } from '../shared/level/apartment.ts';
import { containerById } from '../shared/level/items.ts';
import { distanceTo } from '../shared/level/motion.ts';
import { PADLOCK } from '../shared/level/stairs.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { stairwell } from '../shared/strings.ro.ts';

const text = stairwell.keypad;
/** M-042: the padlock's keypad (USE on the lock opens it). Three digits go to the server by themselves; a wrong code
 *  rests until the lock takes one again. Keys 0 to 9 and Backspace on a laptop. */
export function keypad(root: HTMLElement, socket: Connection) {
  const panel = document.createElement('section');
  panel.id = 'keypad';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', text.title);
  panel.innerHTML = `<header><h2>${text.title}</h2><button class="close" aria-label="${text.close}">×</button></header>
    <div class="code" role="status">${[1, 2, 3].map((n) => `<span><b></b><i>${'•'.repeat(n)}</i></span>`).join('')}</div>
    <p></p>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => `<button data-digit="${n}" aria-label="${text.digit(n)}">${n}</button>`).join('')}<button class="back" aria-label="${text.back}">⌫</button></div>`;
  root.append(panel);
  const cells = [...panel.querySelectorAll('.code b')], hint = panel.querySelector('p')!;
  let typed = '', resting = false, sent = false, hurried = false;
  function draw() {
    cells.forEach((cell, i) => { cell.textContent = typed[i] ?? ''; });
    panel.classList.toggle('resting', resting);
    const line = resting ? hurried ? text.wrong + ' · ' + stairwell.hurry : text.wrong : '';
    if (hint.textContent !== line) hint.textContent = line;
  }
  function press(digit: string) {
    if (panel.hidden || resting || sent) return;
    typed += digit;
    navigator.vibrate?.(15);
    if (typed.length === 3) { sent = true; socket.emit('unlock', typed); sentAt = performance.now(); }
    draw();
  }
  let sentAt = 0;
  function back() { if (!sent && !resting) { typed = typed.slice(0, -1); draw(); } }
  function close() { panel.hidden = true; typed = ''; sent = false; }
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  // M-091: it opens as the finger leaves USE, under that finger: the click of that same touch is no key.
  let shownAt = 0;
  panel.addEventListener('click', (e) => { if (e.detail && performance.now() - shownAt < 350) e.stopPropagation(); }, true);
  for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-digit]')) button.onclick = () => press(button.dataset.digit!);
  panel.querySelector<HTMLButtonElement>('.back')!.onclick = back;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick = close;
  return {
    get open() { return !panel.hidden; },
    show() { panel.hidden = false; shownAt = performance.now(); typed = ''; sent = false; draw(); },
    close,
    /** A laptop's key: true when the keypad took it. */
    key(code: string) {
      if (panel.hidden) return false;
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
      if (digit) press(digit);
      else if (code === 'Backspace') back();
      else return false;
      return true;
    },
    /** `busy`: Sebi has this player or is after them. It closes by itself then, when the lock is open, and when they walk away. */
    update(state: Snapshot, at: Point, busy: boolean) {
      if (panel.hidden) return;
      const lock = state.stairs?.puzzle, piece = containerById(PADLOCK);
      if (busy || lock?.kind !== 'lock' || lock.open || !piece || distanceTo(at, piece.box) > PUZZLE.lockReach) { close(); return; }
      const rest = (lock.wait ?? 0) > state.tick;
      if (rest !== resting) {
        resting = rest;
        hurried = !!state.stairs?.mistake?.hurry;
        if (!rest) typed = '';
        sent = false;
        draw();
      } else if (sent && !rest && performance.now() - sentAt > 1500) { sent = false; typed = ''; draw(); }
    },
    dispose() { panel.remove(); },
  };
}
