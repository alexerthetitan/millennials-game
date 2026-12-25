// A page's keys for tests of the TV's scenes (host/skip.ts): what listens, and a key held or let go.
type Any = any;
const listeners = new Set<Any>();
const kept = new Map<string, string>();
const element = (): Any => {
  const node: Any = { dataset: {}, children: [], style: { setProperty() {} }, classList: { add() {}, remove() {} }, addEventListener() {}, removeEventListener() {}, append() {}, remove() {}, replaceChildren(...items: Any[]) { node.children = items; } };
  return node;
};
export const page = {
  element, kept,
  /** Installs it as this process's page. */
  open(createElement: Any = element) {
    listeners.clear();
    Object.assign(globalThis, {
      localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } },
      document: { createElement, hidden: false, querySelector: () => null, body: { append() {} } },
      window: {
        addEventListener: (type: string, run: Any) => listeners.add({ type, run }),
        removeEventListener: (type: string, run: Any) => { for (const it of listeners) if (it.type === type && it.run === run) listeners.delete(it); },
      },
    });
  },
  /** True when the key was kept from the page behind the scene. */
  fire(type: string, key = 'Enter', more = {}) {
    let taken = false;
    const event = { key, code: key, repeat: false, preventDefault() { taken = true; }, stopImmediatePropagation() {}, ...more };
    for (const it of [...listeners]) if (it.type === type) it.run(event);
    return taken;
  },
  listening: () => listeners.size,
};
