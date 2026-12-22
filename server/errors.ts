import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const REPEAT_MS = 10_000;

/** M-046: one error must not end the evening: it goes to the Terminal and to `file` with its stack, the same one at most
 *  once per 10 s (told by where it was thrown), and the server carries on. */
export function errorLog(file: string, { now = Date.now, print = (text: string) => console.error(text) } = {}) {
  const known = new Map<string, { at: number; more: number }>();
  return (error: unknown, where: string) => {
    const stack = error instanceof Error ? error.stack ?? String(error) : String(error);
    const key = where + '|' + (stack.split('\n').find((line) => /^\s+at /.test(line)) ?? stack);
    const seen = known.get(key), time = now();
    if (seen && time - seen.at < REPEAT_MS) { seen.more++; return; }
    if (known.size > 200) known.clear();
    known.set(key, { at: time, more: 0 });
    const text = `[${new Date(time).toISOString()}] ${where}${seen?.more ? ` (and ${seen.more} more like it since)` : ''}: ${stack}`;
    print(text);
    try {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, text + '\n');
    } catch { /* A full or read-only disk is no reason to stop either. */ }
  };
}
