// M-024 step 8 (Task 24 step 8): the horror UI is the same screens as the normal ones; only colours and materials
// change. These tests pin what the browser run found worth pinning: the lecture view's structure (A/B keys, the
// topic as its own element, the midnight sheet class) and that the horror CSS leaves the HUD's geometry alone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lectureScreen } from '../client/lecture.ts';
import { lecture as text } from '../shared/strings.ro.ts';
import type { LectureView } from '../shared/protocol.ts';

// A minimal element: enough for lectureScreen (no browser).
class Node {
  id = '';
  hidden = false;
  disabled = false;
  className = '';
  textContent = '';
  dataset: Record<string, string> = {};
  children: Node[] = [];
  attributes: Record<string, string> = {};
  onclick?: () => void;
  readonly tag: string;
  private classes = new Set<string>();
  constructor(tag: string) { this.tag = tag; }
  classList = {
    toggle: (name: string, on: boolean) => { if (on) this.classes.add(name); else this.classes.delete(name); },
    contains: (name: string) => this.classes.has(name),
  };
  setAttribute(name: string, value: string) { this.attributes[name] = value; }
  get childElementCount() { return this.children.length; }
  append(...nodes: Node[]) { this.children.push(...nodes); }
  replaceChildren() { this.children = []; }
  all(): Node[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(selector: string) { return this.all().filter((n) => n.tag === selector); }
  remove() {}
}

function screen() {
  Object.assign(globalThis, { document: { createElement: (tag: string) => new Node(tag) } });
  const root = new Node('div');
  const sent: unknown[] = [];
  const lecture = lectureScreen(root as unknown as HTMLElement, { emit: (...args: unknown[]) => sent.push(args) } as never);
  const panel = root.children[0];
  return { lecture, panel, sent };
}
const view = (stage: LectureView['stage'], midnight: boolean): LectureView => ({
  stage, index: 0, total: 3, topic: 'Psihologie', take: 'Toată lumea ar trebui să meargă la terapie.',
  answers: ['De acord.', 'Nu.'], midnight, seconds: stage === 'pick' ? 5 : undefined, score: midnight ? 0 : undefined,
});

test('step 8: the lecture answers carry their A/B key and the topic is its own element (both lectures)', () => {
  for (const midnight of [false, true]) {
    const { lecture, panel, sent } = screen();
    lecture.show(view('pick', midnight));
    assert.equal(panel.hidden, false);
    assert.equal(panel.classList.contains('midnight'), midnight);
    const card = panel.children[0];
    const header = card.children.find((n) => n.tag === 'header')!;
    assert.equal(header.textContent, (midnight ? text.midnight : text.title)(1, 3) + ' · ');
    const topic = header.children.find((n) => n.className === 'topic');
    assert.equal(topic?.textContent, 'Psihologie');
    const buttons = panel.querySelectorAll('button');
    assert.deepEqual(buttons.map((b) => [b.textContent, b.dataset.key]), [['De acord.', 'A'], ['Nu.', 'B']]);
    buttons[1].onclick!();
    assert.deepEqual(sent, [['answer', 1]]);
    assert.ok(buttons.every((b) => b.disabled), 'one tap locks both answers');
    lecture.dispose();
  }
});

test('step 8: the midnight result keeps the midnight sheet; the sitcom lecture never gets it', () => {
  const { lecture, panel } = screen();
  lecture.show(view('pick', true));
  lecture.show({ ...view('result', true), score: 2, outcome: 'escape' });
  assert.equal(panel.classList.contains('midnight'), true);
  lecture.show(view('pick', false));
  assert.equal(panel.classList.contains('midnight'), false, 'a later sitcom lecture is plain again');
  lecture.dispose();
});

// BUG (step 8, found by the tester): client/lecture.ts sets the `midnight` class only after the `coming` stage has
// returned, so the first screen of a midnight lecture ("Sebi te-a văzut!…") is the plain sitcom card
// (screenshot logs/m024/tester-78/run2/h-L0-coming-alex.png).
test('step 8: the midnight lecture is a paper sheet from its first screen (coming)', () => {
  const { lecture, panel } = screen();
  lecture.show(view('coming', true));
  assert.equal(panel.hidden, false);
  assert.equal(panel.classList.contains('midnight'), true);
  lecture.dispose();
});

/** The horror block of the phone stylesheet: rule selector -> declarations. */
function horrorRules() {
  const css = readFileSync('client/style.css', 'utf8');
  const start = css.indexOf('Horror UI (act 3');
  assert.ok(start > 0, 'the horror UI block');
  const block = css.slice(start).replace(/\/\*[\s\S]*?\*\//g, '');
  return [...block.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
}

test('step 8: joystick and USE keep their shape and place in the horror act (colours only)', () => {
  const geometry = /(?:^|[;\s])(?:width|height|left|right|top|bottom|inset|margin[\w-]*|padding[\w-]*|font-size|border-radius|border-width|transform|position)\s*:/;
  const rules = horrorRules().filter((r) => /\.play\.horror[^,]*#(?:stick|use)\b/.test(r.selector));
  assert.ok(rules.length >= 4, `horror rules for the stick and USE: ${rules.length}`);
  for (const rule of rules) assert.doesNotMatch(rule.body, geometry, rule.selector);
});

// BUG (step 8, found by the tester): the rule is "same elements, same places and sizes". Measured with
// getBoundingClientRect at 844x390 (logs/m024/tester-78/step8b-facts.json): the temperature pill is 240.6 px wide in
// act 2 and 275.1 px in act 3 (the thermometer/flag icons are new inline boxes), and the objective line changes font
// (#quest 204 -> 166 px wide, 23.8 -> 27.3 px high). Transforms (the slight tilt of paper) are allowed here.
test('step 8: no horror rule changes the size of a phone HUD element (temperature pill, objective line)', () => {
  const geometry = /(?:^|[;\s])(?:width|height|margin[\w-]*|padding[\w-]*|font-size|font-family|font|content)\s*:/;
  const hud = /\.play\.horror\s+(?:\.temperature|\.location|#quest|#carry|#draft|#sweater|#hiding|#caught|#breath)\b/;
  const offenders = horrorRules()
    .flatMap((r) => r.selector.split(',').map((s) => ({ selector: s.trim(), body: r.body })))
    // Decorations that take no room (absolutely placed ::before / ::after, like the pill's two icons) are allowed.
    .filter((r) => hud.test(r.selector) && !/\.scale/.test(r.selector) && geometry.test(r.body)
      && !(/::(?:before|after)$/.test(r.selector) && /position:\s*absolute/.test(r.body)))
    .map((r) => r.selector);
  assert.deepEqual(offenders, []);
});
