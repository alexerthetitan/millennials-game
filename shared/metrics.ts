import type { Connection } from './connection.ts';
import { monitor } from './strings.ro.ts';

/** `lost`: a phone's count of touches whose end went missing (M-047). */
export function metrics(root: HTMLElement, socket: Connection, lost?: () => number) {
  if (new URLSearchParams(location.search).get('fps') !== '1') return;
  const label = document.createElement('output');
  label.className = 'performance';
  root.append(label);
  let start = performance.now(), received = start, frames = 0;
  let ping: number | undefined;
  let lastProbe = -Infinity;
  return {
    snapshot() { received = performance.now(); },
    frame(now: number) {
      frames++;
      if (now - lastProbe >= 1000 && now - received < 1000) {
        lastProbe = now;
        const sent = performance.now();
        socket.emit('probe', () => { ping = Math.round(performance.now() - sent); });
      }
      if (now - start < 500) return;
      const fps = Math.round(1000 * frames / (now - start));
      label.textContent = monitor.metrics(fps, ping, Math.max(0, Math.round(now - received)), lost?.());
      frames = 0;
      start = now;
    },
  };
}
