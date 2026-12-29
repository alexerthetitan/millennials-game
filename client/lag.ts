// M-203: `?lag=1` on a phone's address: how smoothly this phone draws, and where it does not. Everything is written down on the
// phone itself (localStorage) and goes nowhere, until its player taps the button and sends or keeps the file. Off without the
// parameter: nothing here runs then.
import { lagView } from '../shared/strings.ro.ts';

const KEY = 'lag-log', KEEP = 4;
export const LAG = {
  /** Over this many ms a picture is late (30 a second), a hitch, a freeze. */
  late: 34.5, hitch: 100, freeze: 700,
  /** So many hitches are kept of one page: the longest ones. */
  most: 150, saveMs: 2000,
} as const;

export interface Place { room: string; act: number; moment?: string }
/** What the graphics hold at this moment: a hitch in which `programs` grew built a shader, one in which `textures` grew loaded pictures. */
export interface Held { programs: number; textures: number; geometries: number; calls: number; triangles: number }
interface Hitch extends Place { at: number; ms: number; work: number; programs: number; textures: number; geometries: number }
interface Sum { frames: number; ms: number; work: number; late: number; hitches: number; longest: number }
export interface LagLog {
  began: string; seconds: number; page: Record<string, unknown>;
  /** Closed in good order. A page the phone threw away stays open: `last` says where it was. */
  closed: boolean; last?: Place;
  places: Record<string, Sum>; minutes: (Sum & Partial<Held> & { ping?: number })[]; hitches: Hitch[];
  net: { snapshots: number; late: number; longest: number; pings: number[] }; notes: { at: number; what: string; times: number }[];
}

const sum = (): Sum => ({ frames: 0, ms: 0, work: 0, late: 0, hitches: 0, longest: 0 });
const round = (n: number) => Math.round(n * 10) / 10;

/** The writing down, without a page (tests). All times in ms on one clock. */
export function createLagLog(start: number, page: Record<string, unknown> = {}, began = new Date().toISOString()) {
  const log: LagLog = { began, seconds: 0, page, closed: false, places: {}, minutes: [], hitches: [], net: { snapshots: 0, late: 0, longest: 0, pings: [] }, notes: [] };
  let last: number | undefined, held: Held | undefined, heard: number | undefined;
  const add = (to: Sum, ms: number, work: number) => {
    to.frames++; to.ms = round(to.ms + ms); to.work = round(to.work + work);
    if (ms > LAG.late) to.late++;
    if (ms > LAG.hitch) to.hitches++;
    to.longest = Math.max(to.longest, round(ms));
  };
  return {
    log,
    /** Once a drawn picture. `work`: the script's own share of it. */
    frame(now: number, work: number, place: Place, has: Held) {
      const ms = last === undefined ? 0 : now - last, was = held;
      last = now;
      held = { ...has };
      log.seconds = Math.round((now - start) / 1000);
      log.last = place;
      if (!ms) return;
      add(log.places[`${place.act} ${place.room}`] ??= sum(), ms, work);
      const minute = Math.floor((now - start) / 60000);
      while (log.minutes.length <= minute) log.minutes.push(sum());
      add(log.minutes[minute], ms, work);
      Object.assign(log.minutes[minute], held);
      if (ms <= LAG.hitch || !was) return;
      log.hitches.push({ ...place, at: round((now - start) / 1000), ms: Math.round(ms), work: Math.round(work),
        programs: has.programs - was.programs, textures: has.textures - was.textures, geometries: has.geometries - was.geometries });
      if (log.hitches.length > LAG.most) log.hitches.splice(log.hitches.reduce((least, h, i, all) => h.ms < all[least].ms ? i : least, 0), 1);
    },
    /** The page was hidden, turned or left: the gap until the next picture is nobody's fault. */
    rest() { last = heard = undefined; },
    snapshot(now: number) {
      log.net.snapshots++;
      if (heard !== undefined) { const gap = now - heard; if (gap > 150) log.net.late++; log.net.longest = Math.max(log.net.longest, Math.round(gap)); }
      heard = now;
    },
    ping(ms: number) { log.net.pings.push(Math.round(ms)); if (log.net.pings.length > 600) log.net.pings.shift(); },
    note(now: number, what: string) {
      const known = log.notes.find((n) => n.what === what);
      if (known) known.times++; else if (log.notes.length < 60) log.notes.push({ at: round((now - start) / 1000), what, times: 1 });
    },
  };
}

function kept(): LagLog[] { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as LagLog[]; } catch { return []; } }

function open() {
  const before = kept().slice(-(KEEP - 1)), book = createLagLog(performance.now(), { phone: navigator.userAgent, screen: `${screen.width}x${screen.height}`, ratio: devicePixelRatio,
    cores: navigator.hardwareConcurrency, memory: (navigator as { deviceMemory?: number }).deviceMemory });
  const { log } = book;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...before, log])); } catch { /* Private mode, or full: only what is on the screen. */ } };
  const box = document.createElement('div'), line = document.createElement('output'), send = document.createElement('button');
  box.className = 'lagview';
  send.type = 'button';
  send.textContent = lagView.send;
  box.append(line, send);
  document.body.append(box);
  send.onclick = () => {
    save();
    const file = new File([JSON.stringify([...before, log])], `millennials-lag-${log.began.slice(0, 16).replace(/\D/g, '')}.json`, { type: 'application/json' });
    const keep = () => { const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
    // The share sheet is there on https only; on the home network's http the phone keeps the file among its downloads.
    if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch((e: unknown) => { if ((e as Error)?.name !== 'AbortError') keep(); });
    else keep();
  };
  addEventListener('pagehide', () => { log.closed = true; save(); });
  addEventListener('pageshow', () => { log.closed = false; book.rest(); });
  document.addEventListener('visibilitychange', () => { book.rest(); save(); });
  addEventListener('error', (e) => book.note(performance.now(), 'error: ' + e.message));
  addEventListener('unhandledrejection', (e) => book.note(performance.now(), 'rejection: ' + String((e.reason as Error)?.message ?? e.reason).slice(0, 200)));
  let saved = 0, shown = 0, frames = 0, longest = 0, prior = 0;
  return {
    log, rest: () => book.rest(), note: (what: string) => { book.note(performance.now(), what); save(); },
    snapshot: () => book.snapshot(performance.now()), ping: (ms: number) => book.ping(ms),
    frame(now: number, work: number, place: Place, has: Held) {
      book.frame(now, work, place, has);
      frames++;
      if (prior) longest = Math.max(longest, now - prior);
      prior = now;
      if (now - shown > 1000) {
        line.textContent = lagView.line(shown ? Math.round(1000 * frames / (now - shown)) : 0, Math.round(longest), log.net.pings.at(-1), log.hitches.filter((h) => h.ms >= LAG.freeze).length, place.room);
        shown = now; frames = 0; longest = 0;
      }
      // Not in the picture that is being timed.
      if (now - saved > LAG.saveMs) { saved = now; setTimeout(save); }
    },
  };
}
/** Undefined without `?lag=1`. */
export const lagview = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lag') === '1' ? open() : undefined;
