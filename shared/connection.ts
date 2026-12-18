import { PORT } from './constants.ts';
import type { Commands, Events } from './protocol.ts';
import { ro } from './strings.ro.ts';

type Incoming = Events & { connect: () => void; disconnect: () => void; connect_error: () => void };
export interface Connection {
  off<K extends keyof Incoming>(name: K, listener: Incoming[K]): void;
  on<K extends keyof Incoming>(name: K, listener: Incoming[K]): void;
  emit<K extends keyof Commands>(name: K, ...args: Parameters<Commands[K]>): void;
}

export function connect(setup: (socket: Connection) => void) {
  const origin = 'http://' + location.hostname + ':' + PORT;
  const script = document.createElement('script');
  script.src = origin + '/socket.io/socket.io.js';
  const notice = document.querySelector<HTMLElement>('#connection')!;
  notice.textContent = ro.connecting;
  script.onerror = () => { notice.textContent = ro.failed; };
  script.onload = () => {
    const socket = Reflect.get(window, 'io')(origin) as Connection;
    socket.on('connect', () => { notice.textContent = ''; });
    socket.on('disconnect', () => { notice.textContent = ro.disconnected; });
    socket.on('connect_error', () => { notice.textContent = ro.disconnected; });
    setup(socket);
  };
  document.head.append(script);
}
