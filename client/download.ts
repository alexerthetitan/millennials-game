// M-181: the whole game onto the phone first, with a bar; the next evening it is there already. The pages come over plain http on the
// home network, where a browser has no service worker and no Cache API: the files lie in IndexedDB, as they came (nothing is decoded
// ahead), and `fetch` hands them out, so that no loader knows of it. The list is made by `vite build` (scripts/download-list.ts); without
// one (`npm run dev`) and over the internet link (the host's own upload would carry it all) everything loads as before.
import type { Item } from '../scripts/download-list.ts';

type Fetch = typeof fetch;
/** Files by address. A phone that keeps nothing (a private tab, a full disk) throws. */
export interface Store { keys(): Promise<string[]>; get(url: string): Promise<ArrayBuffer | undefined>; put(url: string, data: ArrayBuffer): Promise<void>; drop(urls: string[]): Promise<void> }
/** `missing`: files that did not come (nothing asks for them again by itself). `loose`: this phone does not keep them all: some come again when they are needed. */
export interface Progress { done: number; total: number; /** A file did not come and is asked for again. */ stuck: boolean; over: boolean; missing: number; loose: boolean }

/** At once; in a round one, so that the round's own messages get through. */
const ABREAST = 4;
/** Before a file is asked for again, ms; after the last one it is left to whoever needs it. */
const AGAIN_MS = [1000, 3000, 8000, 15_000, 30_000];
/** No byte for this long: the line is dead, ms. */
const STALLED_MS = 30_000;
/** The phone's own store that does not answer for this long is left alone, ms: nobody waits at READY for it. */
const STORE_MS = 5000;
const TYPES: Record<string, string> = { glb: 'model/gltf-binary', ktx2: 'image/ktx2', webp: 'image/webp', jpg: 'image/jpeg', json: 'application/json', m4a: 'audio/mp4', ogg: 'audio/ogg', mp4: 'video/mp4' };

export function createDownload(items: readonly Item[], store: Store, net: Fetch, tell: (now: Progress) => void, again: readonly number[] = AGAIN_MS, { stalled = STALLED_MS, storing = STORE_MS } = {}) {
  /** `kept`: has come; `stored`: lies in the phone's store; `left`: given up. */
  const known = new Map(items.map((item) => [item.url, item])), kept = new Set<string>(), stored = new Set<string>(), left = new Set<string>();
  /** On their way: whoever needs one of these waits for it. */
  const coming = new Map<string, Promise<ArrayBuffer>>(), parts = new Map<string, number>(), tries = new Map<string, number>();
  let waiting = [...items], reads = true, writes = true, urgent = 0, running = 0, calm = false;
  /** Did not come, and wait to be asked for again. */
  const asleep = new Set<string>();

  function report() {
    let done = 0, total = 0;
    for (const { url, size } of items) { total += size; done += kept.has(url) ? size : Math.min(size, parts.get(url) ?? 0); }
    tell({ done, total, stuck: asleep.size > 0, over: kept.size + left.size === items.length, missing: left.size, loose: stored.size < kept.size });
  }
  const inTime = <T>(work: Promise<T>) => { let timer: ReturnType<typeof setTimeout>; return Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('the store does not answer')), storing); })]).finally(() => clearTimeout(timer)); };

  async function pull({ url, size }: Item) {
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(new Error(`${url}: nothing came`)), stalled); };
    alive();
    try {
      // Kept here: not in the browser's cache as well. Without a store that cache has to do, and for a picture, which an <img> asks for.
      const response = await net(url, { signal: stop.signal, cache: writes && !/\.(webp|jpg)$/.test(url) ? 'no-store' : 'default' });
      if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
      const data = new Uint8Array(size);
      let at = 0;
      for (const reader = response.body.getReader();;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (at + value.length > size) throw new Error(`${url}: more than ${size} bytes`);
        alive();
        data.set(value, at);
        parts.set(url, at += value.length);
        report();
      }
      if (at !== size) throw new Error(`${url}: ${at} of ${size} bytes`);
      return data.buffer;
    } finally { clearTimeout(timer); parts.delete(url); }
  }
  function take(item: Item) {
    let it = coming.get(item.url);
    if (it) return it;
    waiting = waiting.filter((other) => other !== item);
    // Fetched for the store only, not for the browser's cache as well.
    const hoped = writes;
    it = pull(item).then(async (data) => {
      if (writes) try { await inTime(store.put(item.url, data)); stored.add(item.url); } catch (error) { writes = false; console.warn('download: this phone keeps no more', error); }
      // Then this one is nowhere: once more, for the cache.
      if (hoped && !stored.has(item.url)) waiting.push(item); else { kept.add(item.url); left.delete(item.url); }
      return data;
    }).finally(() => { coming.delete(item.url); report(); });
    coming.set(item.url, it);
    return it;
  }
  /** It did not come: again in a while, or it is given up. */
  function later(item: Item) {
    if (asleep.has(item.url)) return;
    const n = tries.get(item.url) ?? 0, wait = again[n];
    tries.set(item.url, n + 1);
    if (wait === undefined) { left.add(item.url); report(); return; }
    asleep.add(item.url);
    report();
    setTimeout(() => { asleep.delete(item.url); if (!kept.has(item.url) && !coming.has(item.url) && !waiting.includes(item)) waiting.unshift(item); report(); pump(); }, wait);
  }
  /** Straight from the network, whole, for whoever needs it now: a dead line ends it here too. */
  async function whole(input: RequestInfo | URL, init?: RequestInit) {
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(new Error('nothing came')), stalled); };
    alive();
    try {
      const response = await net(input, { ...init, signal: stop.signal });
      if (!response.ok || !response.body) return response;
      const parts: Uint8Array<ArrayBuffer>[] = [];
      for (const reader = response.body.getReader();;) {
        const { done, value } = await reader.read();
        if (done) break;
        alive();
        parts.push(value);
      }
      const all = new Blob(parts);
      return new Response(all, { status: response.status, headers: { 'content-type': response.headers.get('content-type') ?? '', 'content-length': String(all.size) } });
    } finally { clearTimeout(timer); }
  }
  function pump() {
    while (!urgent && waiting.length && running < (calm ? 1 : ABREAST)) {
      const item = waiting[0]!;
      running++;
      take(item).catch(() => later(item)).finally(() => { running--; pump(); });
    }
  }

  return {
    async start() {
      try {
        const there = await inTime(store.keys()), old = there.filter((url) => !known.has(url));
        for (const url of there) if (known.has(url)) { kept.add(url); stored.add(url); }
        // An older version of the game.
        if (old.length) await inTime(store.drop(old));
      } catch (error) { writes = false; if (!stored.size) reads = false; console.warn('download: this phone keeps nothing', error); }
      waiting = waiting.filter(({ url }) => !kept.has(url) && !coming.has(url));
      report();
      pump();
    },
    /** The files given up, from the beginning. */
    retry() {
      for (const url of left) { tries.delete(url); waiting.push(known.get(url)!); }
      left.clear();
      report();
      pump();
    },
    /** A round is on. */
    set calm(on: boolean) { if (calm !== on) { calm = on; pump(); } },
    /** In the place of `fetch`. */
    async answer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const base = typeof location === 'undefined' ? 'http://phone/' : location.href;
      // three.js asks with a Request.
      const asked = input instanceof Request ? input : undefined, url = new URL(asked ? asked.url : input as string | URL, base);
      const item = url.origin === new URL(base).origin && (init?.method ?? asked?.method ?? 'GET') === 'GET' ? known.get(url.pathname) : undefined;
      if (!item) return net(input, init);
      // A piece of a film (client/reels.ts): from the store whole, else that piece and no more.
      const piece = new Headers(init?.headers ?? asked?.headers).has('range');
      if (piece && !(reads && stored.has(item.url)) && !coming.has(item.url)) return net(input, init);
      let data: ArrayBuffer | undefined;
      try {
        if (!kept.has(item.url)) {
          // Needed now: the others wait.
          urgent++;
          try { data = await take(item); } finally { urgent--; pump(); }
          // Two may have waited for the same one, and a loader may give its bytes away.
          data = data.slice(0);
        } else if (reads && stored.has(item.url)) {
          try { data = await inTime(store.get(item.url)); } catch (error) { reads = false; throw error; }
        }
      } catch (error) {
        console.warn('download: asked for again', error);
        if (!kept.has(item.url) && !waiting.includes(item) && !coming.has(item.url) && !left.has(item.url)) later(item);
      }
      if (data?.byteLength !== item.size) return whole(input, init);
      return new Response(data, { headers: { 'content-type': TYPES[item.url.split('.').pop()!] ?? 'application/octet-stream', 'content-length': String(item.size) } });
    },
  };
}

const wish = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
async function openStore(): Promise<Store> {
  const opening = indexedDB.open('game-files', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('files');
  const db = await wish(opening);
  const write = (work: (files: IDBObjectStore) => void) => new Promise<void>((resolve, reject) => {
    const deal = db.transaction('files', 'readwrite');
    deal.oncomplete = () => resolve();
    deal.onabort = deal.onerror = () => reject(deal.error);
    work(deal.objectStore('files'));
  });
  const read = () => db.transaction('files').objectStore('files');
  return {
    keys: async () => (await wish(read().getAllKeys())).map(String),
    get: (url) => wish(read().get(url) as IDBRequest<ArrayBuffer | undefined>),
    put: (url, data) => write((files) => { files.put(data, url); }),
    drop: (urls) => write((files) => { for (const url of urls) files.delete(url); }),
  };
}
const nowhere: Store = { keys: () => Promise.reject(new Error('no store')), get: async () => undefined, put: () => Promise.reject(new Error('no store')), drop: async () => {} };

/** The page's own: begins at once. Undefined: nothing to download ahead here. */
export async function downloadGame(tell: (now: Progress) => void) {
  if (!import.meta.env?.PROD || import.meta.env.VITE_ONLINE) return undefined;
  const net = globalThis.fetch.bind(globalThis);
  try {
    const list = await net('/download.json', { cache: 'no-cache' }).then((r) => r.ok ? r.json() as Promise<Item[]> : Promise.reject(new Error(`${r.status}`)));
    const format = document.createElement('audio').canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a';
    // (M-190: one that does not even open.)
    const store = await Promise.race([openStore(), new Promise<never>((_, reject) => { setTimeout(() => reject(new Error('the store does not open')), STORE_MS); })]).catch(() => nowhere);
    const game = createDownload(list.filter(({ only }) => !only || only === format), store, net, tell);
    globalThis.fetch = game.answer;
    await game.start();
    return game;
  } catch (error) { console.warn('download: the game loads piece by piece', error); return undefined; }
}
