import { NOTEBOOK } from '../shared/constants.ts';
import { howTo } from '../shared/howto.ts';
import { help } from '../shared/strings.ro.ts';
import { sheet as leaf } from './page.ts';
import { soundSwitch } from './soundbutton.ts';

/** M-030 step 4, M-196: the menu sheet: how to play in drawings, his notebook's pages, and the way out of the game. The phone opens it from a burger
 *  button top left (M-122), a laptop with Esc, the lobby from its own. The game keeps running while it is open. */
export type Tab = 'how' | 'pages' | 'leave';

/** M-044: the notebook pages this phone may read again (the server's list; empty: no such tab). */
let found: string[] = [];
export function setPages(texts: string[]) { found = texts; }

/** M-041: the room's switch against flickering lights: what the drawn pages say of Sebi's sign follows it. */
let calm = false;
export function setCalm(on: boolean) { calm = on; }

export interface Sheet {
  el: HTMLElement;
  open(tab?: Tab): void;
  close(): void;
  /** The list of pages changed. */
  refresh(): void;
  /** M-196: what they are after now: the corner says it for a moment only. */
  goal(text: string): void;
  readonly isOpen: boolean;
}

/** The loading screen's drawn pages (shared/howto.ts), what they are after now over them, and the red way out at the foot, where READY was.
 *  `inRound`: the wording of leaving (a round keeps the seat for a rejoin, the lobby frees it). */
export function helpSheet(parent: HTMLElement, { desktop, inRound, onQuit, onClose }: {
  desktop: boolean; inRound: boolean; onQuit: () => void; onClose?: () => void;
}): Sheet {
  const el = document.createElement('div');
  el.className = 'help-sheet';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', help.open);
  el.innerHTML = `<div class="help-card">
    <header><p class="help-now" hidden></p><button class="help-book" hidden>${help.pages}</button>
      <button class="help-close" aria-label="${help.close}">✕</button></header>
    <section data-tab="how"></section>
    <section data-tab="pages" class="help-pages"></section>
    <section data-tab="leave"><h2>${help.leaveTitle}</h2><p>${inRound ? help.leaveRound : help.leaveLobby}</p>
      <div class="help-leave"><button class="help-stay">${help.stay}</button><button class="help-quit">${help.confirm}</button></div></section></div>`;
  el.querySelector('.help-close')!.before(soundSwitch());
  parent.append(el);
  const how = el.querySelector<HTMLElement>('section[data-tab="how"]')!, book = el.querySelector<HTMLButtonElement>('.help-book')!;
  let tab: Tab = 'how', drawn = '', pager: ReturnType<typeof howTo> | undefined, pagerCalm = false;
  /** The drawings, on the page they were left at; again when the room's switch against flickering lights has changed. */
  function pagesOf() {
    if (pager && pagerCalm === calm) return;
    const at = pager?.index ?? 0;
    pager?.dispose();
    pager = howTo('phone', { laptop: desktop, calm });
    pagerCalm = calm;
    if (at) pager.show(at);
    const leave = document.createElement('button');
    leave.type = 'button';
    leave.className = 'help-exit';
    leave.textContent = help.leave;
    leave.onclick = () => show('leave');
    pager.element.querySelector('.howto-nav')!.append(leave);
    how.replaceChildren(pager.element);
  }
  function refresh() {
    const key = found.join('|');
    if (key === drawn) return;
    drawn = key;
    el.querySelector('.help-pages')!.replaceChildren(...found.map((text, i) => leaf({ n: i + 1, total: NOTEBOOK.pages, text })));
    book.hidden = !found.length;
    if (!found.length && tab === 'pages') show('how');
  }
  function show(next: Tab) {
    tab = next;
    book.classList.toggle('on', tab === 'pages');
    for (const s of el.querySelectorAll<HTMLElement>('section')) s.hidden = s.dataset.tab !== tab;
  }
  book.onclick = () => show(tab === 'pages' ? 'how' : 'pages');
  // Taps on the sheet never reach the look area or the joystick under it.
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  const sheet: Sheet = {
    el,
    open(next = 'how') { pagesOf(); refresh(); show(next === 'pages' && !found.length ? 'how' : next); el.hidden = false; },
    refresh,
    goal(text) { const line = el.querySelector<HTMLElement>('.help-now')!; if (line.textContent !== text) { line.textContent = text; line.hidden = !text; } },
    close() { if (el.hidden) return; el.hidden = true; onClose?.(); },
    get isOpen() { return !el.hidden; },
  };
  el.querySelector<HTMLButtonElement>('.help-close')!.onclick = () => sheet.close();
  el.querySelector<HTMLButtonElement>('.help-stay')!.onclick = () => show('how');
  el.querySelector<HTMLButtonElement>('.help-quit')!.onclick = () => { el.hidden = true; onQuit(); };
  pagesOf();
  refresh();
  show('how');
  return sheet;
}

/** The round burger button (M-122; phones: a laptop has Esc). */
export function helpButton(onClick: () => void) {
  const button = document.createElement('button');
  button.className = 'help-button';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';
  button.setAttribute('aria-label', help.open);
  button.addEventListener('pointerdown', (e) => e.stopPropagation());
  button.onclick = onClick;
  return button;
}
