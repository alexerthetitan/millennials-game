// M-181: after `vite build` of the phone page: /download.json, the files a phone needs for a whole evening, the first needed first.
import type { Plugin } from 'vite';

export interface Item { url: string; size: number; /** Of the voice lines only one format is needed. */ only?: 'ogg' | 'm4a' }

/** Not for a phone: the TV's and a laptop's detailed files. `all`: every source, to find the light twin of a file. */
export function forPhone(source: string, all: ReadonlySet<string>) {
  if (!/\.(glb|ktx2|webp|jpg|json|bin|m4a|ogg|mp4)$/.test(source)) return false;
  if (/\/tv\//.test(source) && !source.includes('/audio/')) return false;
  if (/(^|\/)host\//.test(source)) return false;
  // A phone's TVs are mute.
  if (source.includes('/audio/tv/')) return false;
  if (/\/lightmaps\//.test(source)) return /-lite\.ktx2$/.test(source);
  const [, name, kind] = /^(.*)(\.\w+)$/.exec(source)!, folder = source.replace(/\/([^/]+)$/, '/phone/$1');
  return !all.has(name + '_phone' + kind) && !all.has(name + '-phone' + kind) && !all.has(folder);
}

/** The flat and the people first, then what moves and sounds, the films last. */
export function turn(source: string) {
  if (/apartment\//.test(source)) return 0;
  if (/(sebi|players)\/phone\//.test(source)) return 1;
  if (/\.mp4$/.test(source)) return 4;
  if (/\/audio\/(sebi|players)\//.test(source)) return 3;
  return 2;
}

export function downloadList(): Plugin {
  return {
    name: 'millennials-download-list',
    apply: 'build',
    generateBundle(_, bundle) {
      const found = Object.values(bundle).flatMap((it) => it.type === 'asset' && it.originalFileNames[0]
        ? [{ source: '/' + it.originalFileNames[0].replaceAll('\\', '/'), url: '/' + it.fileName, size: Buffer.byteLength(it.source) }] : []);
      const all = new Set(found.map((it) => it.source));
      const items = found.filter((it) => forPhone(it.source, all)).sort((a, b) => turn(a.source) - turn(b.source) || a.source.localeCompare(b.source))
        .map(({ source, url, size }): Item => {
          const [, start, kind] = /^(.*)\.(\w+)$/.exec(source)!;
          const twin = kind === 'ogg' ? start.replace(/\/ogg\//, '/m4a/') + '.m4a' : start.replace(/\/m4a\//, '/ogg/') + '.ogg';
          return (kind === 'ogg' || kind === 'm4a') && all.has(twin) ? { url, size, only: kind } : { url, size };
        });
      this.emitFile({ type: 'asset', fileName: 'download.json', source: JSON.stringify(items) });
    },
  };
}
