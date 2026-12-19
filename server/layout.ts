// M-025 step 0: the furniture layout file (shared/level/layout.ts). The server reads it at start and every time it
// changes (the F2 editor's save writes it through the host's dev server), applies it to its own colliders and nav
// grid, and sends it to every page.
import { readFileSync, watchFile } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LAYOUT_FILE, parseLayout, type Layout } from '../shared/level/layout.ts';

export const layoutPath = fileURLToPath(new URL('../' + LAYOUT_FILE, import.meta.url));

/** The layout in `file`; undefined when there is none, it is empty or it is not a layout (logged). */
export function readLayout(file = layoutPath): Layout | undefined {
  let text: string;
  try { text = readFileSync(file, 'utf8'); } catch { return undefined; }
  if (!text.trim()) return undefined;
  try {
    const layout = parseLayout(JSON.parse(text));
    if (!layout) console.warn(`layout: ${file} is not a furniture layout, ignored`);
    return layout;
  } catch (error) {
    console.warn(`layout: ${file} is not valid JSON, ignored`, (error as Error).message);
    return undefined;
  }
}

/** Calls `changed` with the file's layout whenever the file is written, created or removed (polls once a second:
 *  works while the file or its folder does not exist yet). */
export function watchLayout(changed: (layout: Layout | undefined) => void, file = layoutPath) {
  watchFile(file, { interval: 1000 }, () => changed(readLayout(file)));
}
