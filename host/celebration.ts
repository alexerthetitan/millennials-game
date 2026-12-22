import type { Snapshot } from '../shared/protocol.ts';
import { ro } from '../shared/strings.ro.ts';
import { drawVictory, VICTORY_SECONDS, type Faces } from './victory.ts';
import type { Character } from '../shared/constants.ts';
import { metrics } from '../shared/metrics.ts';
import type { Connection } from '../shared/connection.ts';

export function celebrate(root: HTMLElement, state: Snapshot, socket: Connection, onEnd: () => void, photos?: Record<Character, string>) {
  const panel = document.createElement('div');
  panel.className = 'cinematic';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', ro.win + ' ' + ro.skip);
  panel.append(canvas);
  root.replaceChildren(panel);
  const stats = metrics(panel, socket);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const cast = state.participants ?? state.players.map((player) => player.character);
  const faces: Faces = {};
  if (photos) for (const key of cast) Object.assign(faces[key] = new Image(), { src: photos[key] });
  const start = performance.now();
  let frame = 0;
  let active = true;
  function dispose() {
    active = false;
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown', key);
    panel.removeEventListener('click', finish);
  }
  function finish() {
    if (!active) return;
    dispose();
    onEnd();
  }
  function key(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.repeat) return;
    event.preventDefault();
    finish();
  }
  function animate(now: number) {
    const t = Math.max(0, (now - start) / 1000);
    if (t >= VICTORY_SECONDS) { finish(); return; }
    const ratio = Math.min(1, 1920 / innerWidth, 1080 / innerHeight);
    const w = Math.round(innerWidth * ratio), h = Math.round(innerHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    stats?.frame(now);
    drawVictory(ctx, cast, t, faces);
    frame = requestAnimationFrame(animate);
  }
  panel.addEventListener('click', finish);
  window.addEventListener('keydown', key);
  animate(start);
  return dispose;
}
