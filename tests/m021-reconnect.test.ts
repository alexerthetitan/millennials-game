// M-021 step 0: a phone back from a locked screen reconnects at once (socket.io's connect() alone waits out its
// backoff timer while it is reconnecting, so revive must disconnect first).
import assert from 'node:assert/strict';
import test from 'node:test';

test('visible again: a dropped socket is reopened at once, a live one is left alone', async () => {
  const listeners = new Map<string, () => void>();
  const calls: string[] = [];
  let script: { src?: string; onload?: () => void; onerror?: () => void } = {};
  const socket = { connected: false, on() {}, off() {}, emit() {},
    connect() { calls.push('connect'); }, disconnect() { calls.push('disconnect'); } };
  const doc = { hidden: false, querySelector: () => ({ textContent: '' }), head: { append() {} },
    createElement: () => (script = {}), addEventListener: (name: string, f: () => void) => listeners.set('doc:' + name, f) };
  Object.assign(globalThis, { window: globalThis, document: doc, location: { hostname: 'x' }, io: () => socket,
    addEventListener: (name: string, f: () => void) => listeners.set(name, f) });
  const { connect } = await import('../shared/connection.ts');
  connect(() => {});
  script.onload!();
  listeners.get('doc:visibilitychange')!();
  assert.deepEqual(calls, ['disconnect', 'connect']);
  socket.connected = true;
  listeners.get('pageshow')!();
  assert.deepEqual(calls, ['disconnect', 'connect'], 'connected: nothing to do');
  socket.connected = false; doc.hidden = true;
  listeners.get('online')!();
  assert.deepEqual(calls, ['disconnect', 'connect'], 'still hidden: wait for the page to show');
});
