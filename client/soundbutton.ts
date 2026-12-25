// M-114: this page's sound off, or on again: several players in one room hear everything several times. One small button on every screen of
// the player's page, over the scenes too, and M on a laptop. It stays as it was left.
import { setMuted } from '../shared/sound.ts';
import { ro } from '../shared/strings.ro.ts';

const KEY = 'muted';
const icon = (on: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="box" d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5z"/>${on
  ? '<path d="M15.3 9.2a4 4 0 0 1 0 5.6M17.9 6.8a7.4 7.4 0 0 1 0 10.4"/>' : '<path d="m15.6 9.4 5.2 5.2M20.8 9.4l-5.2 5.2"/>'}</svg>`;

export function soundButton() {
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* Private mode. */ }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sound-button';
  button.setAttribute('aria-label', ro.sound);
  function draw() {
    button.innerHTML = icon(!muted);
    button.setAttribute('aria-pressed', String(!muted));
    setMuted(muted);
  }
  function toggle() {
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* Private mode. */ }
    draw();
  }
  button.onclick = () => { toggle(); button.blur(); };
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).matches?.('input, textarea')) return;
    toggle();
  });
  draw();
  document.body.append(button);
}
