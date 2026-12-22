import type { Commands, Events } from '../shared/protocol.ts';
import type { Layout } from '../shared/level/layout.ts';
import type { Room } from './room.ts';

interface Peer {
  id: string;
  /** `address` and the user agent are absent in tests (fake peers). */
  handshake: { address?: string; headers: { origin?: string; 'user-agent'?: string } };
  on<K extends keyof Commands | 'disconnect'>(name: K, handler: (Commands & { disconnect: (reason?: string) => void })[K]): void;
  emit<K extends keyof Events>(name: K, ...args: Parameters<Events[K]>): void;
  join(channel: string): void;
}

/** socket.io's heartbeat (index.ts): a phone that says nothing for `pingTimeout` ms after a ping is gone. */
export const HEARTBEAT = { pingInterval: 10_000, pingTimeout: 20_000 } as const;

export interface Hub {
  on(event: 'connection', handle: (peer: Peer) => void): void;
  to(channel: string): Pick<Peer, 'emit'>;
}

/** `layout`: the furniture layout in force (M-025), sent to every page as it connects. */
export function bind(io: Hub, room: Room, url: string, qr: string, { layout }: { layout?: () => Layout | undefined } = {}) {
  // TVs in the F2 layout editor: while any is, the round stands still (no tick, no USE) and says so.
  const editing = new Set<string>();
  const snapshot = () => editing.size ? { ...room.snapshot(), paused: true } : room.snapshot();
  const edit = (id: string, on: boolean) => {
    const was = editing.size;
    if (on) editing.add(id); else editing.delete(id);
    if (!was !== !editing.size) publish();
  };
  // Lecture screens are private: each phone gets only its own, and only when it changes.
  // M-042: so is what a phone knows about a floor's puzzle. M-044: and a page of the notebook.
  const phones = new Map<string, { peer: Peer; sent: string; secret: string; page: string; pages: string }>();
  function whisper(id: string) {
    const phone = phones.get(id);
    if (!phone) return;
    const view = room.lectureView(id);
    const json = JSON.stringify(view);
    if (json !== phone.sent) {
      phone.sent = json;
      phone.peer.emit('lecture', view);
    }
    const secret = room.secretView(id), known = JSON.stringify(secret);
    if (known !== phone.secret) {
      phone.secret = known;
      phone.peer.emit('secret', secret);
    }
    const page = room.pageView(id), leaf = JSON.stringify(page);
    if (leaf !== phone.page) {
      phone.page = leaf;
      phone.peer.emit('page', page);
    }
    const pages = room.pagesView(id), shelf = JSON.stringify(pages);
    if (shelf !== phone.pages) {
      phone.pages = shelf;
      phone.peer.emit('pages', pages);
    }
  }
  function publish() {
    io.to('public').emit('state', snapshot());
    for (const id of phones.keys()) whisper(id);
  }
  // M-023: the TV's browser never plays. A join from the same machine and the same browser as an open TV page is
  // refused (another browser on that machine still works, e.g. for tests).
  const hosts = new Map<string, string>();
  const who = (peer: Peer) => peer.handshake.address === undefined ? peer.id
    : peer.handshake.address.replace(/^::ffff:/, '').replace(/^::1$/, '127.0.0.1') + '|' + (peer.handshake.headers['user-agent'] ?? '');
  io.on('connection', (peer) => {
    peer.on('probe', (reply) => { if (typeof reply === 'function') reply(); });
    // Before anything else: a page builds the flat from it.
    peer.join('layout');
    peer.emit('layout', layout?.() ?? null);
    const origin = peer.handshake.headers.origin;
    const host = origin && /^http:\/\/[^/]+:5173$/.test(origin);
    if (host) {
      hosts.set(peer.id, who(peer));
      peer.on('disconnect', () => { hosts.delete(peer.id); room.prepared(peer.id, false); edit(peer.id, false); });
      peer.on('adita', (ready) => room.prepared(peer.id, ready === true));
      peer.on('scared', () => room.scaredAfter());
      // M-039: the fourth ending comes over the recap.
      peer.on('recap', () => {
        const plan = room.recapShown();
        if (plan) io.to('public').emit('scare', plan);
      });
      peer.join('public');
      peer.emit('welcome', room.code, url, qr);
      peer.emit('state', snapshot());
      peer.on('edit', (on) => edit(peer.id, on === true));
      peer.on('restore', () => { room.restore(); publish(); });
      peer.on('calm', (on) => { room.calm = on === true; publish(); });
      // M-030 step 11: the mode screen makes the room; the lobby (code, QR) comes with it.
      peer.on('mode', (id, reply) => {
        if (typeof reply !== 'function') return;
        const result = room.chooseMode(id);
        reply(result);
        if (result.ok) publish();
      });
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
      if ([...hosts.values()].includes(who(peer))) { reply({ ok: false, error: 'host' }); return; }
      const result = room.join(peer.id, code, token);
      if (result.ok) {
        peer.join('public');
        // Nothing sent yet on this connection: a phone that slept through the end of its lecture still shows the
        // sheet, so "no lecture" is news to it (M-009).
        phones.set(peer.id, { peer, sent: '', secret: '', page: '', pages: '' });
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
    peer.on('interact', (request) => { if (!editing.size) room.use(peer.id, request); });
    peer.on('ghost', (action) => { if (!editing.size) room.ghost(peer.id, action); });
    peer.on('adita', (ready) => { if (phones.has(peer.id)) room.prepared(peer.id, ready === true); });
    peer.on('device', (kind) => { if (room.device(peer.id, kind)) publish(); });
    peer.on('answer', (choice) => {
      if (editing.size) return;
      room.answer(peer.id, choice);
      whisper(peer.id);
    });
    peer.on('fold', () => { room.fold(peer.id); whisper(peer.id); });
    peer.on('unlock', (digits) => { if (!editing.size) room.unlock(peer.id, digits); });
    // M-028: a vote and advice change what every screen shows: published on the next tick.
    peer.on('vote', (character) => { if (!editing.size) room.vote(peer.id, character); });
    peer.on('advise', (choice) => { if (!editing.size) room.advise(peer.id, choice); });
    peer.on('ready', () => { if (room.ready(peer.id)) publish(); });
    peer.on('loaded', () => { if (room.loaded(peer.id)) publish(); });
    peer.on('quit', () => {
      phones.delete(peer.id);
      room.prepared(peer.id, false);
      room.quit(peer.id);
      publish();
    });
    peer.on('disconnect', (reason) => {
      phones.delete(peer.id);
      room.prepared(peer.id, false);
      // M-046: a phone that locks often closes nothing: its time counts from the ping it did not answer.
      room.disconnect(peer.id, reason === 'ping timeout' ? HEARTBEAT.pingTimeout : 0);
      publish();
    });
  });
  return () => {
    if (room.playing && editing.size) return;
    if (room.playing) {
      room.tick();
      const sting = room.takeSting();
      if (sting !== undefined) io.to('public').emit('sting', sting, room.calm);
      publish();
    } else {
      room.idle();
      if (room.sweep()) publish();
    }
  };
}
