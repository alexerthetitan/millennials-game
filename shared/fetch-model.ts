// M-101: a model that did not come is asked for again, and says why. Before, one bad answer left the coloured capsule for good.

/** No byte for this long: the line is dead, and a download that never ends would never be asked for again. Before the answer begins it
 *  may stand in the browser's queue behind the flat, on a slow line: longer. */
const STALLED_MS = 45_000, QUEUED_MS = 180_000;
/** Waits between the tries, ms; the last one again and again, as long as the round lasts. */
export const AGAIN_MS: readonly number[] = [1000, 2000, 4000, 8000, 15_000, 30_000];

/** A .glb, whole and really one. A dev server answers an address it does not know with its page and 200 OK: a page built for `npm run
 *  online` that stayed open got that for every model it had not in the browser's cache, and kept it as the model. */
export async function fetchGlb(url: string, { stalled = STALLED_MS, queued = QUEUED_MS, get = fetch as (url: string, init: RequestInit) => Promise<Response> } = {}): Promise<ArrayBuffer> {
  const name = url.split('/').pop(), stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alive = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => stop.abort(new Error(`${name}: nothing came for ${ms / 1000} s`)), ms); };
  alive(queued);
  try {
    const response = await get(url, { signal: stop.signal });
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    const parts: Uint8Array<ArrayBuffer>[] = [];
    if (response.body) for (const reader = response.body.getReader();;) {
      alive(stalled);
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
    }
    const bytes = await new Blob(parts).arrayBuffer(), head = new DataView(bytes);
    if (bytes.byteLength < 12 || head.getUint32(0, true) !== 0x46546c67) throw new Error(`${name}: not a model but ${response.headers.get('content-type') ?? 'something else'}, ${bytes.byteLength} bytes`);
    if (head.getUint32(8, true) !== bytes.byteLength) throw new Error(`${name}: ${bytes.byteLength} of ${head.getUint32(8, true)} bytes`);
    return bytes;
  } finally { clearTimeout(timer); }
}

let tell: (text: string) => void = () => {};
/** The TV passes it on to the server's log. */
export function onTrouble(listener: typeof tell) { tell = listener; }
export function trouble(text: string, error: unknown) {
  console.warn(text, error);
  tell(`${text}: ${error instanceof Error ? error.message : String(error)}`);
}

/** `load` until it works or `gone` (`waits` of one's own: only so often). Settles after the first try: a round does not wait for the others. */
export async function keepTrying<T>(what: string, load: () => Promise<T>, came: (it: T) => void, gone: () => boolean, waits: readonly number[] = AGAIN_MS): Promise<void> {
  const attempt = async (n: number): Promise<void> => {
    let it: T;
    const wait = waits[n] ?? (waits === AGAIN_MS ? waits.at(-1) : undefined);
    try { it = await load(); } catch (error) {
      if (gone()) return;
      trouble(`${what}: model failed to load, the capsule stays${wait === undefined ? '' : ` (again in ${wait / 1000} s)`}`, error);
      if (wait !== undefined) setTimeout(() => { if (!gone()) void attempt(n + 1); }, wait);
      return;
    }
    try { came(it); } catch (error) { trouble(`${what}: model came, but not into the world`, error); }
    if (n) tell(`${what}: model came at try ${n + 1}`);
  };
  await attempt(0);
}
