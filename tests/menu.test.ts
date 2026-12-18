import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuControls } from '../host/menu.ts';
import { levelScreen, resultScreen } from '../shared/levels.ts';
import { Room } from '../server/room.ts';
import { ROUND } from '../shared/constants.ts';
import type { Destination } from '../shared/protocol.ts';

// Exercise real handlers with a minimal focusable surface, without requiring a browser.
class Surface {
  children: Surface[] = [];
  disabled = false;
  onclick?: () => void;
  readonly tag: string;
  constructor(tag: string) { this.tag = tag; }
  set innerHTML(markup: string) {
    this.children = [...markup.matchAll(/<button([^>]*)>/g)].map(([, attrs]) => {
      const button = new Surface('button');
      button.disabled = /\sdisabled/.test(attrs);
      return button;
    });
  }
  append(child: Surface) { this.children.push(child); }
  click() { if (!this.disabled) this.onclick?.(); }
  focus() { page.activeElement = this; }
  querySelector(selector: string) { return selector === 'button' ? this.children[0] : null; }
  querySelectorAll(): Surface[] {
    return this.children.flatMap((c) => c.tag === 'button' ? (c.disabled ? [] : [c]) : c.querySelectorAll());
  }
}
const page = { activeElement: null as Surface | null, createElement: (tag: string) => new Surface(tag) };

for (const mode of ['mouse','keyboard']) test(mode + ' can pick, replay and return through TV menus', () => {
  const room = new Room('HOST');
  room.join('one','HOST');
  room.pick('one','rada');
  let press: (key: string) => void = () => {};
  const root = new Surface('main');
  Object.assign(globalThis, { document: page, window: {
    addEventListener(_name: string, handler: (key: Partial<KeyboardEvent>) => void) {
      press = (key) => handler({ key, preventDefault() {} });
    },
  } });
  const navigate = (target: Destination) => { assert.ok(room.navigate(target).ok); };
  const focus = menuControls(root as unknown as HTMLElement, () => navigate('lobby'));
  const show = () => {
    const s = room.snapshot();
    root.children = [(s.phase === 'select' ? levelScreen : resultScreen)(s, navigate) as unknown as Surface];
    focus();
  };
  const activate = (index: number) => {
    if (mode === 'mouse') root.querySelectorAll()[index].click();
    else {
      focus();
      for (let i = 0; i < index; i++) press('ArrowRight');
      press('Enter');
    }
  };
  navigate('select');
  show();
  activate(1);
  assert.equal(room.snapshot().phase, 'select');
  activate(0);
  assert.equal(room.snapshot().phase, 'playing');
  for (let i = 0; i < ROUND.durationTicks; i++) room.tick();
  show();
  activate(0);
  assert.equal(room.snapshot().phase, 'playing');
  for (let i = 0; i < ROUND.durationTicks; i++) room.tick();
  show();
  activate(1);
  assert.equal(room.snapshot().phase, 'select');
  show();
  if (mode === 'keyboard') press('Escape');
  else activate(3);
  assert.equal(room.snapshot().phase, 'lobby');
});
