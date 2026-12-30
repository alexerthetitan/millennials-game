import { randomUUID } from 'node:crypto';
import type { Commands, Events } from '../shared/protocol.ts';
import type { Layout } from '../shared/level/layout.ts';
import type { Room } from './room.ts';
import { HZ } from '../shared/constants.ts';
import { REMOTE } from './gateway.ts';

interface Peer {
  id: string;
  /** `address` and the user agent are absent in tests (fake peers). */
  handshake: { address?: string; headers: { origin?: string; 'user-agent'?: string; [REMOTE]?: string | string[] } };
  on<K extends keyof Commands | 'disconnect'>(name: K, handler: (Commands & { disconnect: (reason?: string) => void })[K]): void;
  emit<K extends keyof Events>(name: K, ...args: Parameters<Events[K]>): void;
  join(channel: string): void;
  /** Absent in some tests. */
  leave?(channel: string): void;
  disconnect?(close?: boolean): void;
}

/** socket.io's heartbeat (index.ts): a phone that says nothing for `pingTimeout` ms after a ping is gone. */
export const HEARTBEAT = { pingInterval: 10_000, pingTimeout: 20_000 } as const;

/** Wrong room codes one address may send in an evening (M-082; M-205: on the home network too). */
export const WRONG_CODES = 40;

/** M-205: pages one address may have open at once. Four friends behind one home address, each with a second tab and an old
 *  connection that has not timed out yet, stay well under it. */
export const MOST_PAGES = 24;

/** M-205: messages a phone may send: `burst` at once, then `rate` a second; what comes over it is left out. A phone in a round
 *  sends 20 a second and its taps; 20 s of them may arrive together after a gap in the Wi-Fi. `asked`: those that wait for a
 *  reply or change who is in the room, counted apart, so that a flood of the others never costs a player their way back in. Time is counted in ticks: a simulated round runs faster. */
export const FLOOD = { sent: { burst: 400, rate: 100 }, asked: { burst: 40, rate: 5 } } as const;
const ASKED = new Set(['join', 'pick', 'navigate', 'quit']);
function bucket({ burst, rate }: { burst: number; rate: number }, tick: () => number) {
  let left = burst, at = tick();
  return () => {
    const now = tick();
    left = Math.min(burst, left + (now - at) * rate / HZ);
    at = now;
    if (left < 1) return false;
    left--;
    return true;
  };
}

/** M-190: a paused round whose only TV went away waits this long for it, ticks. */
export const TV_BACK = 60 * HZ;
const NOBODY = '';

export interface Hub {
  on(event: 'connection', handle: (peer: Peer) => void): void;
  to(channel: string): Pick<Peer, 'emit'>;
}

/** `layout`: the furniture layout in force (M-025), sent to every page as it connects. `failed` (M-046, the real server):
 *  told of every error in a tick or a message, and everything goes on without it. Tests and sims leave it out: there an
 *  error is thrown as it is. `tvPort`: the port of the TV's page. `own` (M-205): this machine's addresses. */
export function bind(io: Hub, room: Room, url: string, qr: string,
  { layout, failed, tvPort = 5173, own = () => [] }: { layout?: () => Layout | undefined; failed?: (error: unknown, where: string) => void; tvPort?: number; own?: () => string[] } = {}) {
  function attempt(where: string, act: () => void, otherwise?: () => void) {
    if (!failed) { act(); return; }
    try { act(); } catch (error) {
      failed(error, where);
      if (otherwise) attempt(where + ', the reply', otherwise);
    }
  }
  // TVs in the F2 layout editor: while any is, the round stands still (no tick, no USE) and says so.
  const editing = new Set<string>();
  // M-046: TVs that paused the round (Esc, "Niveluri"). The same standstill; it ends with the round.
  // M-190: a TV page that is loaded again keeps it: another TV has it then, or the next one that comes within TV_BACK ticks.
  const pausing = new Set<string>();
  let orphan: number | undefined;
  const paused = () => editing.size ? true : room.playing && pausing.size ? 'menu' as const : undefined;
  const still = () => !!paused();
  const snapshot = () => still() ? { ...room.snapshot(), paused: paused() } : room.snapshot();
  const change = (act: () => void) => {
    const was = paused();
    act();
    if (was !== paused()) publish();
  };
  const edit = (id: string, on: boolean) => change(() => { if (on) editing.add(id); else editing.delete(id); });
  // Lecture screens are private: each phone gets only its own, and only when it changes.
  // M-044: so is a page of the notebook.
  const phones = new Map<string, { peer: Pick<Peer, 'emit' | 'leave'>; sent: string; page: string; pages: string }>();
  function whisper(id: string) {
    const phone = phones.get(id);
    if (!phone) return;
    const view = room.lectureView(id);
    const json = JSON.stringify(view);
    if (json !== phone.sent) {
      phone.sent = json;
      phone.peer.emit('lecture', view);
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
  const tvs = new Map<string, Pick<Peer, 'emit'>>();
  function publish() {
    // M-033 B: before the snapshot, so a phone knows how a catch goes on when it sees it.
    attempt('omens', () => { for (const { to, omen } of room.takeOmens()) if (to) phones.get(to)?.peer.emit('omen', omen); else for (const tv of tvs.values()) tv.emit('omen', omen); });
    attempt('shades', () => { for (const { to, shade } of room.takeShades()) if (to) phones.get(to)?.peer.emit('shade', shade); else for (const tv of tvs.values()) tv.emit('shade', shade); });
    attempt('snapshot', () => io.to('public').emit('state', snapshot()));
    for (const id of phones.keys()) attempt('private screens', () => whisper(id));
  }
  // M-023: the TV's browser never plays. A join from the same machine and the same browser as an open TV page is
  // refused (another browser on that machine still works, e.g. for tests).
  const hosts = new Map<string, string>(), run = randomUUID();
  // M-082: a friend at home comes through the gateway on this machine, so their own address counts, not its.
  const from = (peer: Peer) => peer.handshake.headers[REMOTE] ? 'online ' + String(peer.handshake.headers[REMOTE])
    : peer.handshake.address?.replace(/^::ffff:/, '').replace(/^::1$/, '127.0.0.1');
  const who = (peer: Peer) => { const address = from(peer); return address === undefined ? peer.id : address + '|' + (peer.handshake.headers['user-agent'] ?? ''); };
  // M-082: wrong codes of each address. Four letters are guessed in seconds without a limit.
  const guesses = new Map<string, number>();
  const open = new Map<string, number>();
  let beats = 0;
  // M-205: not everybody on the Wi-Fi is the TV. This machine always is. Another one is when no TV has been open for TV_BACK
  // ticks, and stays it for the evening; else it waits for ALLOW on the TV that is open.
  const trusted = new Set<string>(), denied = new Set<string>(), waiting = new Map<string, { peer: Pick<Peer, 'emit'>; address: string }>();
  let alone: number = TV_BACK;
  const mayBeTv = (address?: string) => address === undefined || /^127\./.test(address) || own().includes(address) || trusted.has(address) || !denied.has(address) && !tvs.size && alone >= TV_BACK;
  const asks = () => [...waiting.values()].find(({ address }) => !denied.has(address))?.address ?? null;
  const tellAsks = () => { for (const tv of tvs.values()) tv.emit('asks', asks()); };
  function admit(address: string, ok: boolean) {
    const all = [...waiting].filter(([, one]) => one.address === address);
    if (!all.length) return;
    (ok ? trusted : denied).add(address);
    for (const [id, one] of all) { if (ok) waiting.delete(id); one.peer.emit('claim', ok ? 'yes' : 'no'); }
    tellAsks();
  }
  io.on('connection', (page) => {
    const address = from(page);
    if (address !== undefined) {
      const pages = open.get(address) ?? 0;
      if (pages >= MOST_PAGES) { page.disconnect?.(true); return; }
      open.set(address, pages + 1);
      page.on('disconnect', () => { const left = open.get(address)! - 1; if (left) open.set(address, left); else open.delete(address); });
    }
    let limited = true;
    const sent = bucket(FLOOD.sent, () => beats), asked = bucket(FLOOD.asked, () => beats);
    // Every message of this page through attempt(); a reply it waits for comes in any case.
    const peer: Pick<Peer, 'id' | 'handshake' | 'on' | 'emit' | 'join' | 'leave'> = {
      id: page.id, handshake: page.handshake,
      emit: (name, ...args) => page.emit(name, ...args),
      join: (channel) => page.join(channel),
      leave: (channel) => page.leave?.(channel),
      on(name, handler) {
        page.on(name, ((...args: unknown[]) => {
          const reply = args.at(-1);
          if (limited && name !== 'disconnect' && !(ASKED.has(name) ? asked : sent)()) {
            if (typeof reply === 'function') attempt('message ' + name + ', refused', () => reply({ ok: false, error: 'invalid' }));
            return;
          }
          attempt('message ' + name, () => (handler as (...args: unknown[]) => void)(...args),
            typeof reply === 'function' ? () => reply({ ok: false, error: 'invalid' }) : undefined);
        }) as typeof handler);
      },
    };
    peer.on('probe', (reply) => { if (typeof reply === 'function') reply(); });
    // Before anything else: a page builds the flat from it.
    peer.join('layout');
    peer.emit('layout', layout?.() ?? null);
    const origin = peer.handshake.headers.origin;
    // M-082: nobody who comes through the link is a TV, whatever they say.
    const host = origin && !peer.handshake.headers[REMOTE] && new RegExp(`^http://[^/]+:${tvPort}$`).test(origin);
    if (host && !mayBeTv(address)) {
      waiting.set(peer.id, { peer, address: address! });
      peer.on('disconnect', () => { waiting.delete(peer.id); tellAsks(); });
      peer.emit('claim', denied.has(address!) ? 'no' : 'wait');
      tellAsks();
      return;
    }
    if (host) {
      limited = false;
      if (address !== undefined) trusted.add(address);
      hosts.set(peer.id, who(peer));
      tvs.set(peer.id, peer);
      room.screens = tvs.size;
      if (pausing.delete(NOBODY)) { pausing.add(peer.id); orphan = undefined; }
      peer.on('disconnect', () => { hosts.delete(peer.id); tvs.delete(peer.id); alone = 0; room.screens = tvs.size; room.unopened(peer.id); room.prepared(peer.id, false); change(() => {
        editing.delete(peer.id);
        if (!pausing.delete(peer.id) || pausing.size || !room.playing) return;
        const [other] = tvs.keys();
        if (other) pausing.add(other); else { pausing.add(NOBODY); orphan = TV_BACK; }
      }); });
      peer.on('adita', (ready) => room.prepared(peer.id, ready === true));
      peer.on('slapless', () => room.slapless());
      // M-101: into the Terminal and logs/server-errors.log.
      let troubles = 0;
      peer.on('trouble', (text) => { if (typeof text === 'string' && ++troubles <= 60) failed?.(text.slice(0, 400).replace(/\p{Cc}/gu, ' '), 'TV page'); });
      peer.on('scared', () => room.scaredAfter());
      peer.on('admit', (one, ok) => { if (typeof one === 'string') admit(one, ok === true); });
      if (asks() !== null) peer.emit('asks', asks());
      peer.join('public');
      peer.emit('run', run);
      peer.emit('welcome', room.code, url, qr);
      attempt('snapshot', () => peer.emit('state', snapshot()));
      peer.on('edit', (on) => edit(peer.id, on === true));
      // Any TV may go on with it, whichever one paused.
      peer.on('pause', (on) => change(() => { if (on !== true) pausing.clear(); else if (room.playing) pausing.add(peer.id); }));
      peer.on('without', () => { if (room.without()) publish(); });
      peer.on('restore', () => { room.restore(); publish(); });
      peer.on('calm', (on) => { room.calm = on === true; publish(); });
      peer.on('opening', (step) => { if (room.opened(peer.id, step)) publish(); });
      peer.on('santas', (step) => { if (step === 'skip' && room.skipCarol()) publish(); });
      peer.on('film', (step) => { if (room.filmed(peer.id, step)) publish(); });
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
        if (!room.playing) pausing.clear();
        reply(result);
        if (result.ok) publish();
      });
      peer.on('again', (n, reply) => {
        if (typeof reply !== 'function') return;
        const result = room.again(n);
        reply(result);
        if (result.ok) publish();
      });
      return;
    }
    // M-190: the page may be from the evening before: it loads itself again when this is another run than its first.
    peer.emit('run', run);
    peer.on('join', (code, token, reply) => {
      if (typeof reply !== 'function') return;
      if ([...hosts.values()].includes(who(peer))) { reply({ ok: false, error: 'host' }); return; }
      const tries = address === undefined ? 0 : guesses.get(address) ?? 0;
      // (M-205: whoever has a seat comes back to it, whatever somebody else at the same address has guessed.)
      if (tries >= WRONG_CODES && !room.knows(token)) { reply({ ok: false, error: 'wrongCode' }); return; }
      const before = room.holder(token), result = room.join(peer.id, code, token);
      if (address !== undefined && !result.ok && result.error === 'wrongCode') guesses.set(address, tries + 1);
      if (result.ok) {
        // M-190: the same player in a second tab: the first one is told, and hears no more of the room.
        if (before && before !== peer.id && room.holder(token) === peer.id) {
          const old = phones.get(before)?.peer;
          phones.delete(before);
          room.prepared(before, false);
          old?.leave?.('public');
          old?.emit('replaced');
        }
        peer.join('public');
        // Nothing sent yet on this connection: a phone that slept through the end of its lecture still shows the
        // sheet, so "no lecture" is news to it (M-009).
        phones.set(peer.id, { peer, sent: '', page: '', pages: '' });
      }
      reply(result);
      if (result.ok) publish();
    });
    peer.on('pick', (name, reply) => {
      if (typeof reply !== 'function') return;
      const result = room.pick(peer.id, name);
      reply(result);
      if (result.ok) publish();
    });
    peer.on('navigate', (_target, reply) => {
      if (typeof reply === 'function') reply({ ok: false, error: 'invalid' });
    });
    peer.on('input', (intent) => room.input(peer.id, intent));
    peer.on('interact', (request) => { if (!still()) room.use(peer.id, request); });
    peer.on('tap', (at, moved) => { if (!still()) room.tap(peer.id, typeof at === 'number' ? at : undefined, moved === true); });
    // (M-190: a finger may come up in a pause.)
    peer.on('chase', (what) => { if (!still() || what?.hold === false) room.chaseAct(peer.id, what); });
    peer.on('ghost', (action) => { if (!still()) room.ghost(peer.id, action); });
    peer.on('adita', (ready) => { if (phones.has(peer.id)) room.prepared(peer.id, ready === true); });
    peer.on('slapless', () => { if (phones.has(peer.id)) room.slapless(); });
    peer.on('device', (kind) => { if (room.device(peer.id, kind)) publish(); });
    peer.on('answer', (choice) => {
      if (still()) return;
      room.answer(peer.id, choice);
      whisper(peer.id);
    });
    peer.on('fold', () => { room.fold(peer.id); whisper(peer.id); });
    peer.on('unlock', (digits) => { if (!still()) room.unlock(peer.id, digits); });
    // M-028: a vote and advice change what every screen shows: published on the next tick.
    peer.on('vote', (character) => { if (!still()) room.vote(peer.id, character); });
    peer.on('advise', (choice) => { if (!still()) room.advise(peer.id, choice); });
    peer.on('ready', (load) => { if (room.ready(peer.id, load)) publish(); });
    peer.on('loaded', (load) => { if (room.loaded(peer.id, load)) publish(); });
    peer.on('quit', () => {
      if (!phones.delete(peer.id)) return;
      room.prepared(peer.id, false);
      room.quit(peer.id);
      publish();
    });
    peer.on('disconnect', (reason) => {
      if (!phones.delete(peer.id)) return;
      room.prepared(peer.id, false);
      // M-046: a phone that locks often closes nothing: its time counts from the ping it did not answer.
      room.disconnect(peer.id, reason === 'ping timeout' ? HEARTBEAT.pingTimeout : 0);
      publish();
    });
  });
  return () => {
    beats++;
    if (!tvs.size && alone < TV_BACK) alone++;
    if (!tvs.size && alone >= TV_BACK && asks() !== null) admit(asks()!, true);
    if (orphan !== undefined && (!room.playing || !--orphan)) { orphan = undefined; change(() => pausing.delete(NOBODY)); }
    if (room.playing && still()) return;
    if (room.playing) {
      attempt('tick', () => room.tick());
      const sting = room.takeSting();
      if (sting !== undefined) io.to('public').emit('sting', sting, room.calm);
      publish();
    } else attempt('between rounds', () => { if (room.sweep()) publish(); });
  };
}
