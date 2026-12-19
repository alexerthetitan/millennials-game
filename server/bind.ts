import type { Commands, Events } from '../shared/protocol.ts';
import type { Room } from './room.ts';

interface Peer {
  id: string;
  handshake: { headers: { origin?: string } };
  on<K extends keyof Commands | 'disconnect'>(name: K, handler: (Commands & { disconnect: () => void })[K]): void;
  emit<K extends keyof Events>(name: K, ...args: Parameters<Events[K]>): void;
  join(channel: string): void;
}

export interface Hub {
  on(event: 'connection', handle: (peer: Peer) => void): void;
  to(channel: string): Pick<Peer, 'emit'>;
}

export function bind(io: Hub, room: Room, url: string, qr: string) {
  // Lecture screens are private: each phone gets only its own, and only when it changes.
  const phones = new Map<string, { peer: Peer; sent: string }>();
  function whisper(id: string) {
    const phone = phones.get(id);
    if (!phone) return;
    const view = room.lectureView(id);
    const json = JSON.stringify(view);
    if (json === phone.sent) return;
    phone.sent = json;
    phone.peer.emit('lecture', view);
  }
  function publish() {
    io.to('public').emit('state', room.snapshot());
    for (const id of phones.keys()) whisper(id);
  }
  io.on('connection', (peer) => {
    peer.on('probe', (reply) => { if (typeof reply === 'function') reply(); });
    const origin = peer.handshake.headers.origin;
    const host = origin && /^http:\/\/[^/]+:5173$/.test(origin);
    if (host) {
      peer.join('public');
      peer.emit('welcome', room.code, url, qr);
      peer.emit('state', room.snapshot());
      peer.on('restore', () => { room.restore(); publish(); });
      peer.on('navigate', (target, reply) => {
        if (typeof reply !== 'function') return;
        const result = room.navigate(target);
        reply(result);
        if (result.ok) publish();
      });
      return;
    }
    peer.on('join', (code, token, reply) => {
      if (typeof reply !== 'function') return;
      const result = room.join(peer.id, code, token);
      if (result.ok) {
        peer.join('public');
        phones.set(peer.id, { peer, sent: 'null' });
      }
      reply(result);
      if (result.ok) publish();
    });
    peer.on('pick', (name, reply) => {
      if (typeof reply !== 'function') return;
      reply(room.pick(peer.id, name));
      publish();
    });
    peer.on('navigate', (_target, reply) => {
      if (typeof reply === 'function') reply({ ok: false, error: 'invalid' });
    });
    peer.on('input', (intent) => room.input(peer.id, intent));
    peer.on('interact', (request) => room.use(peer.id, request));
    peer.on('ghost', (action) => room.ghost(peer.id, action));
    peer.on('answer', (choice) => {
      room.answer(peer.id, choice);
      whisper(peer.id);
    });
    peer.on('disconnect', () => {
      phones.delete(peer.id);
      room.disconnect(peer.id);
      publish();
    });
  });
  return () => {
    if (room.playing) {
      room.tick();
      const sting = room.takeSting();
      if (sting !== undefined) io.to('public').emit('sting', sting);
      publish();
    } else if (room.sweep()) publish();
  };
}
