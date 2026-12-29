import { PORT } from './constants.ts';
import type { Commands, Events } from './protocol.ts';
import { ro } from './strings.ro.ts';

type Incoming = Events & { connect: () => void; disconnect: () => void; connect_error: () => void };
export interface Connection {
  off<K extends keyof Incoming>(name: K, listener: Incoming[K]): void;
  on<K extends keyof Incoming>(name: K, listener: Incoming[K]): void;
  emit<K extends keyof Commands>(name: K, ...args: Parameters<Commands[K]>): void;
}

/** M-101, M-190: this page's files may be from an older build. The game answers before the server of the pages does: a reload would end on the
 *  browser's own error page, so it waits for that one. */
export async function newPage() {
  while (!await fetch(location.href, { cache: 'no-store' }).then((r) => r.ok, () => false)) await new Promise((next) => setTimeout(next, 500));
  location.reload();
}

export function connect(setup: (socket: Connection) => void) {
  // M-082: scripts/online.ts builds the phone page to talk to the address it came from (one https link for everything).
  const origin = import.meta.env?.VITE_ONLINE === 'page' ? location.origin : 'http://' + location.hostname + ':' + (import.meta.env?.VITE_ONLINE || PORT);
  const script = document.createElement('script');
  script.src = origin + '/socket.io/socket.io.js';
  const notice = document.querySelector<HTMLElement>('#connection')!;
  notice.textContent = ro.connecting;
  script.onerror = () => { notice.textContent = ro.failed; };
  script.onload = () => {
    const socket = Reflect.get(window, 'io')(origin) as Connection & { connected: boolean; connect(): void; disconnect(): void };
    // Back from a locked screen or another app: reconnect now instead of waiting out socket.io's backoff, which
    // a suspended iOS page stretches to many seconds (M-021: a frozen phone that vanished from the TV).
    // connect() alone is a no-op while the manager waits to reconnect: disconnect() cancels that timer first.
    const revive = () => { if (!document.hidden && !socket.connected) { socket.disconnect(); socket.connect(); } };
    document.addEventListener('visibilitychange', revive);
    addEventListener('pageshow', revive);
    addEventListener('online', revive);
    socket.on('connect', () => { notice.textContent = ''; });
    socket.on('disconnect', () => { notice.textContent = ro.disconnected; });
    socket.on('connect_error', () => { notice.textContent = ro.disconnected; });
    setup(socket);
  };
  document.head.append(script);
}
