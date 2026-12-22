// M-047: a held control always lets go, also when the browser loses the pointer event that ends the touch.
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createHolds, LATE_MS } from '../client/hold.ts';

function stage(t: TestContext, { throws = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const target = new EventTarget(), controller = new AbortController(), before = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value: target, configurable: true });
  t.after(() => { if (before) Object.defineProperty(globalThis, 'window', before); else Reflect.deleteProperty(globalThis, 'window'); });
  const heard: string[] = [];
  let lost = 0;
  const holds = createHolds(controller.signal, () => { lost++; });
  const element = (name: string) => {
    const el: any = { contains: (other: unknown) => other === el, setPointerCapture() { if (throws) throw new Error('gone'); } };
    const letGo = holds.hold(el, { down: (e) => heard.push(`${name} down ${e.pointerId}`), move: (e) => heard.push(`${name} move ${e.pointerId}`), up: () => heard.push(name + ' up') });
    const fire = (type: string, pointerId: number, pointerType = 'touch') => el['on' + type]({ pointerId, pointerType });
    return { el, fire, letGo };
  };
  const touch = (type: string, ...on: { el: unknown }[]) => target.dispatchEvent(Object.assign(new Event(type), { touches: on.map(({ el }) => ({ target: el })) }));
  return { element, touch, holds, controller, take: () => heard.splice(0), wait: () => t.mock.timers.tick(LATE_MS + 1), lost: () => lost };
}

test('M-047: a normal lift ends the hold once and counts nothing', (t) => {
  const s = stage(t), stick = s.element('stick');
  stick.fire('pointerdown', 1);
  s.touch('touchstart', stick);
  stick.fire('pointermove', 1);
  stick.fire('pointerup', 1);
  stick.fire('lostpointercapture', 1);
  s.touch('touchend');
  s.wait();
  assert.deepEqual(s.take(), ['stick down 1', 'stick move 1', 'stick up']);
  assert.equal(s.lost(), 0);
});

test('M-047: without the ending pointer event the touch check lets go, of that control only, and counts it', (t) => {
  const s = stage(t), stick = s.element('stick'), look = s.element('look');
  stick.fire('pointerdown', 1);
  look.fire('pointerdown', 2);
  s.touch('touchstart', stick, look);
  s.take();
  s.touch('touchend', look);
  assert.deepEqual(s.take(), ['stick up']);
  s.wait();
  assert.equal(s.lost(), 1);
  stick.fire('pointerdown', 3);
  s.touch('touchstart', stick, look);
  look.fire('pointermove', 2);
  assert.deepEqual(s.take(), ['stick down 3', 'look move 2']);
  // A pointer event that comes just after the touch event is late, not lost.
  s.touch('touchcancel', look);
  stick.fire('pointercancel', 3);
  s.wait();
  assert.deepEqual(s.take(), ['stick up']);
  assert.equal(s.lost(), 1);
});

test('M-047: a new finger takes over and the old one can neither steer nor stop it', (t) => {
  const s = stage(t), stick = s.element('stick');
  stick.fire('pointerdown', 1);
  stick.fire('pointerdown', 2);
  s.take();
  stick.fire('pointermove', 1);
  stick.fire('pointerup', 1);
  stick.fire('lostpointercapture', 1);
  assert.deepEqual(s.take(), []);
  stick.fire('pointermove', 2);
  stick.fire('pointerup', 2);
  assert.deepEqual(s.take(), ['stick move 2', 'stick up']);
});

test('M-047: no capture, a mouse beside touches, a reset and the end of the round', (t) => {
  const s = stage(t, { throws: true }), stick = s.element('stick');
  stick.fire('pointerdown', 1);
  stick.fire('pointermove', 1);
  stick.fire('pointerup', 1);
  assert.deepEqual(s.take(), ['stick down 1', 'stick move 1', 'stick up']);
  stick.fire('pointerdown', 1, 'mouse');
  s.touch('touchend');
  assert.deepEqual(s.take(), ['stick down 1'], 'a mouse has no touches');
  s.holds.drop();
  stick.fire('pointermove', 1);
  stick.fire('pointerup', 1);
  assert.deepEqual(s.take(), [], 'dropped without a word');
  stick.fire('pointerdown', 2);
  s.controller.abort();
  s.touch('touchend');
  s.wait();
  assert.deepEqual(s.take(), ['stick down 2'], 'the listeners are gone');
  assert.equal(s.lost(), 0);
});
