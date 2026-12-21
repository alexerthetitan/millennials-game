// M-009 step 0: the flashing-light warning on the TV, before the first round of a session (one server run = one room
// code). It covers every screen that leads to START, so no round can begin before someone has dismissed it here. A TV
// page that opens in the middle of a round shows it afterwards: it never covers a round.
import type { Snapshot } from '../shared/protocol.ts';
import { safety } from '../shared/strings.ro.ts';

const key = 'millennials.warned';

export function createWarning(host: HTMLElement = document.body, storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => sessionStorage) {
  let code = '';
  let seen = '';
  try { seen = storage().getItem(key) ?? ''; } catch { /* Shown again after a refresh. */ }
  let dialog: HTMLDialogElement | undefined;
  function dismiss() {
    seen = code;
    try { storage().setItem(key, code); } catch { /* Kept in memory. */ }
    removeEventListener('keydown', keys, true);
    dialog?.remove();
    dialog = undefined;
  }
  // The page's own menu keys (host/menu.ts, on the window) would press the buttons behind it.
  function keys(event: KeyboardEvent) {
    if (event.key === 'F5' || event.metaKey || event.ctrlKey) return;
    event.stopPropagation();
    if (event.key === 'Escape') event.preventDefault();
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) dismiss();
  }
  function show() {
    dialog = document.createElement('dialog');
    dialog.className = 'safety';
    dialog.innerHTML = `<p>${safety.warning}</p><button type="button" class="primary">${safety.ok}</button>`;
    dialog.querySelector('button')!.onclick = dismiss;
    dialog.addEventListener('cancel', (event) => event.preventDefault());
    addEventListener('keydown', keys, true);
    host.append(dialog);
    dialog.showModal();
  }
  return {
    room(next: string) { code = next; },
    update(phase: Snapshot['phase']) {
      const before = phase === 'mode' || phase === 'lobby' || phase === 'select' || phase === 'loading';
      if (code && before && seen !== code && !dialog) show();
    },
  };
}
