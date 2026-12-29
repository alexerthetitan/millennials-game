import { NOTEBOOK } from '../shared/constants.ts';
import { help } from '../shared/strings.ro.ts';
import { sheet as leaf } from './page.ts';
import { soundSwitch } from './soundbutton.ts';

/** M-030 step 4: the menu sheet with three tabs (how to play, controls, leave the room). The phone opens it from a burger
 *  button top left (M-122), a laptop with Esc, the lobby from its own. The game keeps running while it is open. */
export type Tab = 'how' | 'controls' | 'pages' | 'leave';

/** M-044: the notebook pages this phone may read again (the server's list; empty: no such tab). */
let found: string[] = [];
export function setPages(texts: string[]) { found = texts; }

/** M-041: the room's switch against flickering lights: what the menu says of Sebi's sign follows it. */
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

const rows = (list: [string, string][]) => list.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('');

/** `inRound`: the leave tab's wording (a round keeps the seat for a rejoin, the lobby frees it). `extra`: more
 *  content on the controls tab (the laptop's mouse settings). */
export function helpSheet(parent: HTMLElement, { desktop, inRound, onQuit, onClose, extra }: {
  desktop: boolean; inRound: boolean; onQuit: () => void; onClose?: () => void; extra?: HTMLElement;
}): Sheet {
  const el = document.createElement('div');
  el.className = 'help-sheet';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', help.open);
  const controls = desktop
    ? `<h3>${help.laptopTitle}</h3><ul>${rows(help.laptop)}</ul>`
    : `<ul>${rows(help.phone)}</ul><h3>${help.laptopTitle}</h3><ul class="small">${rows(help.laptop)}</ul>`;
  el.innerHTML = `<div class="help-card">
    <nav>${(Object.keys(help.tabs) as Tab[]).map((t) => `<button data-tab="${t}">${help.tabs[t]}</button>`).join('')}
      <button class="help-close" aria-label="${help.close}">✕</button></nav>
    <section data-tab="how"><ol>${help.how.map(([a, b]) => `<li><b>${a}</b><span>${b.replace('{sign}', '<span class="sign"></span>')}</span></li>`).join('')}</ol></section>
    <section data-tab="controls">${controls}</section>
    <section data-tab="pages" class="help-pages"></section>
    <section data-tab="leave"><p>${inRound ? help.leaveRound : help.leaveLobby}</p>
      <div class="help-leave"><button class="help-quit">${help.confirm}</button><button class="help-stay">${help.stay}</button></div></section>
    <p class="help-now" hidden></p><small>${help.running}</small></div>`;
  el.querySelector('.help-close')!.before(soundSwitch());
  if (extra) el.querySelector('section[data-tab="controls"]')!.append(extra);
  parent.append(el);
  let tab: Tab = 'how', drawn = '';
  function refresh() {
    const key = found.join('|');
    if (key === drawn) return;
    drawn = key;
    el.querySelector('.help-pages')!.replaceChildren(...found.map((text, i) => leaf({ n: i + 1, total: NOTEBOOK.pages, text })));
    el.querySelector<HTMLElement>('nav [data-tab="pages"]')!.hidden = !found.length;
    if (!found.length && tab === 'pages') show('how');
  }
  function show(next: Tab) {
    tab = next;
    for (const b of el.querySelectorAll<HTMLButtonElement>('nav button[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    for (const s of el.querySelectorAll<HTMLElement>('section')) s.hidden = s.dataset.tab !== tab;
  }
  for (const b of el.querySelectorAll<HTMLButtonElement>('nav button[data-tab]')) b.onclick = () => show(b.dataset.tab as Tab);
  // Taps on the sheet never reach the look area or the joystick under it.
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  const sheet: Sheet = {
    el,
    open(next = tab) { el.querySelector('.sign')!.textContent = help.sign(calm); refresh(); show(next === 'pages' && !found.length ? 'how' : next); el.hidden = false; },
    refresh,
    goal(text) { const line = el.querySelector<HTMLElement>('.help-now')!; if (line.textContent !== text) { line.textContent = text; line.hidden = !text; } },
    close() { if (el.hidden) return; el.hidden = true; onClose?.(); },
    get isOpen() { return !el.hidden; },
  };
  el.querySelector<HTMLButtonElement>('.help-close')!.onclick = () => sheet.close();
  el.querySelector<HTMLButtonElement>('.help-stay')!.onclick = () => show('how');
  el.querySelector<HTMLButtonElement>('.help-quit')!.onclick = () => { el.hidden = true; onQuit(); };
  el.querySelector<HTMLElement>('nav [data-tab="pages"]')!.hidden = true;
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
