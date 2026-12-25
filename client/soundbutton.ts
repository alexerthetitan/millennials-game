// M-114: this page's sound off, or on again: several players in one room hear everything several times. The switch is in the
// menu (M-122), and M on a laptop, menu or not. It stays as it was left.
import { setMuted } from '../shared/sound.ts';
import { help } from '../shared/strings.ro.ts';

const KEY = 'muted';
const icon = (on: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="box" d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5z"/>${on
  ? '<path d="M15.3 9.2a4 4 0 0 1 0 5.6M17.9 6.8a7.4 7.4 0 0 1 0 10.4"/>' : '<path d="m15.6 9.4 5.2 5.2M20.8 9.4l-5.2 5.2"/>'}</svg>`;

let muted = false;
/** The switches of the menus built so far (lobby, round, result screen). */
const drawn = new Set<() => void>();

function toggle() {
  muted = !muted;
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* Private mode. */ }
  setMuted(muted);
  for (const draw of drawn) draw();
}

/** Once, when the page starts: what was left last time, and the M key. */
export function startSound() {
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* Private mode. */ }
  setMuted(muted);
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).matches?.('input, textarea')) return;
    toggle();
  });
}

/** The menu's own switch. */
export function soundSwitch() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'help-sound';
  const draw = () => {
    button.innerHTML = icon(!muted);
    button.title = muted ? help.sound.off : help.sound.on;
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(!muted));
  };
  button.onclick = () => { toggle(); button.blur(); };
  drawn.add(draw);
  draw();
  return button;
}
