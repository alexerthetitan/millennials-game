// M-023 (M-024 step 11), laptop/PC players: device detection and the forced switch, the device on the server and in
// the snapshot, the TV's own browser refused as a player, and the desktop key and mouse map in client/play.ts (its
// functions are taken from the source and run here with stand-ins, so the real code is what is tested).
import { standStill } from '../shared/adita/story.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import { Room } from '../server/room.ts';
import { RUN } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { ro } from '../shared/strings.ro.ts';

// ── client/device.ts in Node: a fake localStorage, matchMedia and window listeners ──
const store = new Map<string, string>();
const listeners = new Map<string, ((e: unknown) => void)[]>();
let fine = true;
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) },
  matchMedia: (query: string) => ({ matches: query === '(pointer: fine) and (hover: hover)' && fine }),
  addEventListener: (type: string, fn: (e: unknown) => void, options?: { signal?: AbortSignal }) => {
    listeners.set(type, [...listeners.get(type) ?? [], fn]);
    options?.signal?.addEventListener('abort', () => listeners.set(type, (listeners.get(type) ?? []).filter((f) => f !== fn)));
  },
  HTMLInputElement: class {},
});
const fire = (type: string, e: unknown) => { for (const fn of listeners.get(type) ?? []) fn(e); };
let loads = 0;
/** A fresh page load of device.ts (the module reads the pointer once, at load). */
const load = async () => await import('../client/device.ts?load=' + ++loads) as typeof import('../client/device.ts');

test('device(): a fine hovering pointer is a laptop, anything else a phone; the forced choice wins and survives a reload', async () => {
  store.clear();
  fine = true;
  assert.equal((await load()).device(), 'desktop');
  fine = false;
  const phone = await load();
  assert.equal(phone.device(), 'phone', 'touch / coarse pointer');
  phone.force('desktop');
  assert.equal(phone.device(), 'desktop');
  assert.equal(store.get('device'), 'desktop');
  assert.equal((await load()).device(), 'desktop', 'after a reload');
  phone.force(undefined);
  assert.equal((await load()).device(), 'phone', 'back to automatic');
  store.set('device', 'tablet');
  assert.equal((await load()).forced(), undefined, 'junk in storage is ignored');
});

test('watchInput: the first real input corrects the guess, typing the room code does not, a forced choice stays', async () => {
  store.clear();
  listeners.clear();
  fine = false;
  const mod = await load();
  const changes: string[] = [];
  const stop = mod.watchInput((d) => changes.push(d));
  fire('keydown', { code: 'KeyW', target: new (globalThis as unknown as { HTMLInputElement: new () => object }).HTMLInputElement(), isComposing: false, keyCode: 87 });
  assert.deepEqual(changes, [], 'a key in the code field');
  fire('keydown', { code: 'KeyW', target: {}, isComposing: true, keyCode: 229 });
  assert.deepEqual(changes, [], 'composing');
  fire('keydown', { code: 'KeyW', target: {}, isComposing: false, keyCode: 87 });
  assert.deepEqual(changes, ['desktop']);
  assert.equal(mod.device(), 'desktop');
  fire('pointerdown', { pointerType: 'touch' });
  assert.deepEqual(changes, ['desktop', 'phone']);
  mod.force('desktop');
  fire('pointerdown', { pointerType: 'mouse' });
  fire('pointerdown', { pointerType: 'touch' });
  assert.deepEqual(changes, ['desktop', 'phone'], 'forced: no callbacks');
  assert.equal(mod.device(), 'desktop');
  stop();
  mod.force(undefined);
  fire('pointerdown', { pointerType: 'mouse' });
  assert.equal(changes.length, 2, 'stopped');
});

test('sensitivity (0.2..3, default 1) and invert-Y are stored', async () => {
  store.clear();
  const { settings } = await load();
  assert.equal(settings.sensitivity, 1);
  settings.sensitivity = 2.5;
  assert.equal(store.get('mouse-sensitivity'), '2.5');
  assert.equal((await load()).settings.sensitivity, 2.5, 'after a reload');
  settings.sensitivity = 9;
  assert.equal(settings.sensitivity, 3);
  settings.sensitivity = .01;
  assert.equal(settings.sensitivity, .2);
  assert.equal(settings.invertY, false);
  settings.invertY = true;
  assert.equal((await load()).settings.invertY, true);
});

// ── Server ──
test('Room.device(): stored on the player, true only when it changes, junk ignored, in the snapshot', () => {
  const room = new Room('ABCD');
  assert.ok(room.join('s', 'ABCD').ok);
  assert.equal(room.pick('s', 'alex').ok, true);
  const seat = () => room.snapshot().players.find((p) => p.character === 'alex')!;
  assert.equal(seat().device, undefined);
  assert.equal(room.device('s', 'desktop'), true);
  assert.equal(seat().device, 'desktop');
  assert.equal(room.device('s', 'desktop'), false, 'same again: nothing to publish');
  assert.equal(room.device('s', 'tv'), false);
  assert.equal(room.device('nobody', 'phone'), false);
  assert.equal(room.device('s', 'phone'), true);
  assert.equal(seat().device, 'phone');
});

type Handlers = Record<string, (...args: never[]) => void>;
function hub() {
  const room = new Room('ABCD');
  const sent: Snapshot[] = [];
  let connect: Parameters<Hub['on']>[1] = () => {};
  const h: Hub = { on: (_e, handle) => { connect = handle; }, to: () => ({ emit: (name: string, s: Snapshot) => { if (name === 'state') sent.push(s); } }) as never };
  bind(h, room, 'url', 'qr');
  let n = 0;
  const peer = (origin: string, address?: string, agent?: string) => {
    const handlers: Handlers = {};
    connect({ id: 'peer' + ++n, handshake: { address, headers: { origin, ...(agent ? { 'user-agent': agent } : {}) } }, join() {}, emit() {},
      on: (name: string, fn: (...args: never[]) => void) => { handlers[name] = fn; } } as never);
    return handlers;
  };
  const join = (handlers: Handlers) => {
    let result: { ok: boolean; error?: string } | undefined;
    (handlers.join as (c: string, t: null, r: (x: typeof result) => void) => void)('ABCD', null, (r) => { result = r; });
    return result!;
  };
  return { room, sent, peer, join };
}
const CHROME = 'Mozilla/5.0 (Macintosh) Chrome/143', SAFARI = 'Mozilla/5.0 (Macintosh) Version/19 Safari/605';

test('bind: the TV\'s own browser cannot join (error host); another browser on that laptop and a phone can', () => {
  const { peer, join } = hub();
  const tv = peer('http://192.168.1.5:5173', '::ffff:192.168.1.5', CHROME);
  assert.deepEqual(join(peer('http://192.168.1.5:5174', '192.168.1.5', CHROME)), { ok: false, error: 'host' }, 'same address (v4-mapped) + UA');
  assert.equal(join(peer('http://192.168.1.5:5174', '192.168.1.5', SAFARI)).ok, true, 'Safari on the same laptop');
  assert.equal(join(peer('http://192.168.1.5:5174', '192.168.1.23', CHROME)).ok, true, 'a phone with the same UA string elsewhere');
  // localhost spellings are one machine.
  const { peer: p2, join: j2 } = hub();
  p2('http://localhost:5173', '::1', CHROME);
  assert.equal(j2(p2('http://localhost:5174', '127.0.0.1', CHROME)).ok, false);
  // The TV tab closes: that browser may play.
  (tv.disconnect as () => void)();
  assert.equal(join(peer('http://192.168.1.5:5174', '192.168.1.5', CHROME)).ok, true, 'TV gone');
  assert.ok(ro.errors.host.length > 10, 'the Romanian message exists');
});

test('bind: a device message is published only when it changes', () => {
  const { sent, peer, join } = hub();
  const phone = peer('http://x:5174', '10.0.0.2', CHROME);
  assert.equal(join(phone).ok, true);
  (phone.pick as (c: string, r: () => void) => void)('rada', () => {});
  const count = sent.length;
  (phone.device as (k: string) => void)('desktop');
  assert.equal(sent.length, count + 1);
  assert.equal(sent.at(-1)!.players[0].device, 'desktop');
  (phone.device as (k: string) => void)('desktop');
  (phone.device as (k: string) => void)('fridge');
  assert.equal(sent.length, count + 1, 'no change, no publish');
});

// ── client/play.ts: the real key and mouse code, taken from the source ──
const play = readFileSync('client/play.ts', 'utf8');
function grab(start: string, end = '\n  }\n') {
  const at = play.indexOf(start);
  assert.ok(at >= 0, start);
  return stripTypeScriptTypes(play.slice(at, play.indexOf(end, at) + end.length));
}
type Env = { keys: Set<string>; strafe: number; forward: number; yaw: number; ghost: boolean; menuHidden: boolean; paused?: boolean; page?: boolean; /** M-125: at the little game. */ game?: boolean; /** M-190: no word from the server for a moment. */ silent?: boolean; /** M-208: at the dial. */ dial?: boolean };
function intentOf(env: Partial<Env>) {
  const e: Env = { keys: new Set(), strafe: 0, forward: 0, yaw: 0, ghost: false, menuHidden: true, ...env };
  const body = grab('  function intent() {');
  const run = new Function('keys', 'RUN', 'strafe', 'forward', 'yaw', 'ghost', 'menu', 'document', 'online', 'held', 'hidden', 'upright', 'latest', 'leaf', 'standStill', 'away', 'blind', 'snatched', 'pc', 'silent', 'dial',
    `const SILENT = {}, pressed = (key, arrow) => Number(keys.has(key) || keys.has(arrow)), gripping = () => false, rooted = false;\n${body}\nreturn intent();`);
  return run(e.keys, RUN, e.strafe, e.forward, e.yaw, e.ghost, { hidden: e.menuHidden }, { hidden: false }, true, false, undefined, () => false, { paused: e.paused }, { open: !!e.page }, standStill, { busy: false }, () => false, () => false, { playing: !!e.game }, () => !!e.silent, { open: !!e.dial }) as
    { x: number; z: number; yaw: number };
}
const len = (v: { x: number; z: number }) => Math.hypot(v.x, v.z);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('keys: WASD and arrows give the joystick\'s world deltas; W walks just under running, Shift runs at full tilt; diagonals not faster', () => {
  for (const yaw of [0, .7, -2.1]) {
    const w = intentOf({ keys: new Set(['KeyW']), yaw }), up = intentOf({ keys: new Set(['ArrowUp']), yaw });
    assert.deepEqual(w, up, 'arrow = letter');
    assert.ok(near(len(w), RUN.threshold - .02), 'walk below the run threshold: ' + len(w));
    const run = intentOf({ keys: new Set(['KeyW', 'ShiftLeft']), yaw });
    const stick = intentOf({ forward: 1, yaw });
    assert.ok(near(run.x, stick.x) && near(run.z, stick.z), 'Shift+W = joystick pushed fully forward');
    const strafe = intentOf({ keys: new Set(['KeyD', 'ShiftLeft']), yaw }), right = intentOf({ strafe: 1, yaw });
    assert.ok(near(strafe.x, right.x) && near(strafe.z, right.z), 'Shift+D = joystick fully right');
    for (const keys of [['KeyW', 'KeyD'], ['KeyS', 'KeyA'], ['ArrowUp', 'ArrowLeft']]) {
      assert.ok(near(len(intentOf({ keys: new Set(keys), yaw })), len(w)), 'diagonal ' + keys);
      assert.ok(near(len(intentOf({ keys: new Set([...keys, 'ShiftRight']), yaw })), 1));
    }
    assert.equal(len(intentOf({ keys: new Set(['KeyW', 'KeyS']), yaw })), 0, 'W+S cancel');
  }
  // yaw 0 looks along -z: W is -z, D is +x.
  const w = intentOf({ keys: new Set(['KeyW', 'ShiftLeft']) });
  assert.ok(near(w.x, 0) && near(w.z, -1));
  const d = intentOf({ keys: new Set(['KeyD', 'ShiftLeft']) });
  assert.ok(near(d.x, 1) && near(d.z, 0));
  assert.equal(len(intentOf({ keys: new Set(['KeyW']), menuHidden: false })), 0, 'the Esc menu stops the keys');
  assert.equal(len(intentOf({ keys: new Set(['KeyW']), ghost: true })), 0, 'a ghost does not walk');
  assert.equal(len(intentOf({ keys: new Set(['KeyW']), page: true })), 0, 'nor somebody reading a page (M-044)');
  assert.equal(len(intentOf({ keys: new Set(['KeyW']), game: true })), 0, 'the keys are the little game\'s (M-125)');
  assert.equal(len(intentOf({ keys: new Set(['KeyW']), silent: true })), 0, 'nor on alone while the line is dead (M-190)');
  assert.equal(len(intentOf({ keys: new Set(['KeyW']), paused: true })), 0, 'nobody walks while the TV edits the layout (M-025)');
});

/** Runs the desktop keydown handler from play.ts on a list of key presses; returns what it clicked or pressed. */
function keydown(events: { code: string; at: number; repeat?: boolean }[], { ghost = false, sheetAt = 0, knockReady = true, pingReady = true, sheetOpen = true, picked = undefined as number | undefined, pollOpen = false, pad = false, page = false, climb = false, pc = false, hot = false, film = false, drawing = false, dial = false } = {}) {
  const src = grab("    window.addEventListener('keydown', (e) => {\n      if (e.repeat) return;", '    }, { signal: controller.signal });\n');
  const clicks: string[] = [];
  const button = (name: string) => ({ click: () => clicks.push(name) });
  let pressing = false;
  let handler: (e: unknown) => void = () => {};
  // The vote card offers choices 1–3 here (a 4th digit names no button).
  const root = { querySelector: (sel: string) => { const m = /data-key="(\w)"/.exec(sel), v = /data-poll="([1-3])"/.exec(sel);
    return m ? button('answer ' + m[1]) : v ? button('vote ' + v[1]) : null; } };
  const haunt = { querySelector: (sel: string) => button(sel) };
  let now = 0;
  new Function('window', 'performance', 'root', 'haunt', 'knock', 'ping', 'assist', 'ghost', 'sheetAt', 'controller', 'send', 'setPressing',
    'sheetOpen', 'picked', 'choose', 'discard', 'pollOpen', 'pad', 'drawing', 'leaf', 'pc', 'blind', 'mayThrow', 'wind', 'latest', 'moment', 'choices', 'dial',
    src.replace('press();', 'setPressing();'))(
    { addEventListener: (_t: string, fn: (e: unknown) => void) => { handler = fn; } }, { now: () => now }, root, haunt,
    { disabled: !knockReady, click: () => clicks.push('knock') }, { disabled: !pingReady, click: () => clicks.push('ping') }, { hidden: !climb, click: () => clicks.push('help') },
    ghost, sheetAt, { signal: undefined }, () => {}, () => { pressing = true; clicks.push('E down'); },
    sheetOpen, picked, (i: number) => clicks.push('slot ' + (i + 1)), (i: number) => clicks.push('drop ' + (i + 1)), pollOpen,
    { key: (code: string) => pad && code.startsWith('Digit') && !!clicks.push('pad ' + code.slice(5)) },
    { open: drawing, close: () => clicks.push('drawing away') },
    { open: page, close: () => clicks.push('page away') }, { open: pc, hint: () => clicks.push('hint'), close: () => clicks.push('pc off') }, () => false, () => hot, () => clicks.push('wind'), { moment: film || undefined }, { hit: () => clicks.push('pull') },
    { hit() {}, pick: (way: number) => clicks.push('way ' + way) }, { open: dial, close: () => clicks.push('dial away') });
  for (const e of events) { now = e.at; handler({ code: e.code, repeat: !!e.repeat }); }
  return { clicks, pressing };
}

test('E presses USE (held until keyup); 1/2 and A/B answer a lecture, letters only after 0.6 s; auto-repeat ignored', () => {
  assert.deepEqual(keydown([{ code: 'KeyE', at: 0 }, { code: 'KeyE', at: 30, repeat: true }]).clicks, ['E down']);
  // M-115a: in a moment every E is a tap, and no other key does anything.
  assert.deepEqual(keydown([{ code: 'KeyE', at: 0 }, { code: 'KeyE', at: 30, repeat: true }, { code: 'KeyG', at: 40 }, { code: 'KeyE', at: 90 }], { film: true, hot: true }).clicks, ['pull', 'pull']);
  // And at the hammer A and D, or the arrows, choose.
  assert.deepEqual(keydown([{ code: 'KeyA', at: 0 }, { code: 'ArrowRight', at: 9 }], { film: true }).clicks, ['way 0', 'way 1']);
  assert.deepEqual(keydown([{ code: 'Digit1', at: 100 }, { code: 'Digit2', at: 100 }], { sheetAt: 0 }).clicks, ['answer A', 'answer B']);
  assert.deepEqual(keydown([{ code: 'KeyA', at: 500 }, { code: 'KeyB', at: 599 }], { sheetAt: 0 }).clicks, [], 'A is also "walk left"');
  assert.deepEqual(keydown([{ code: 'KeyA', at: 601 }, { code: 'KeyB', at: 700 }], { sheetAt: 0 }).clicks, ['answer A', 'answer B']);
  assert.deepEqual(keydown([{ code: 'KeyC', at: 900 }, { code: 'Digit3', at: 900 }]).clicks, []);
  // M-027: without a lecture sheet, 1–5 pick an inventory slot and G drops the picked item.
  assert.deepEqual(keydown([{ code: 'Digit1', at: 0 }, { code: 'Digit5', at: 10 }, { code: 'KeyG', at: 20 }], { sheetOpen: false }).clicks,
    ['slot 1', 'slot 5']);
  assert.deepEqual(keydown([{ code: 'KeyG', at: 20 }], { sheetOpen: false, picked: 2 }).clicks, ['drop 3']);
  // M-115a: with the thermostat in hand in the ending G holds THROW, whatever is picked.
  assert.deepEqual(keydown([{ code: 'KeyG', at: 20 }], { sheetOpen: false, picked: 2, hot: true }).clicks, ['wind']);
  // M-028: a vote card up: a digit that names a choice votes, any other still picks a slot; your own lecture sheet takes 1/2 first.
  assert.deepEqual(keydown([{ code: 'Digit1', at: 0 }, { code: 'Digit4', at: 10 }, { code: 'Digit5', at: 20 }], { sheetOpen: false, pollOpen: true }).clicks,
    ['vote 1', 'slot 4', 'slot 5']);
  assert.deepEqual(keydown([{ code: 'Digit2', at: 0 }], { sheetOpen: true, pollOpen: true }).clicks, ['answer B']);
  // M-044: over a page E puts it away; nothing under it is pressed, by a ghost neither.
  for (const ghost of [false, true]) assert.deepEqual(keydown([{ code: 'Digit1', at: 0 }, { code: 'KeyE', at: 10 }], { sheetOpen: false, page: true, ghost }).clicks, ['page away']);
  // M-073: at Marică's PC E opens a hint and Q closes it.
  assert.deepEqual(keydown([{ code: 'KeyE', at: 0 }, { code: 'KeyE', at: 5, repeat: true }, { code: 'KeyQ', at: 10 }], { sheetOpen: false, pc: true }).clicks, ['hint', 'pc off']);
  // M-042: the padlock's keypad takes the digits while it is up, and nothing else.
  assert.deepEqual(keydown([{ code: 'Digit1', at: 0 }, { code: 'KeyE', at: 10 }], { sheetOpen: false, pad: true }).clicks, ['pad 1', 'E down']);
  assert.deepEqual(keydown([{ code: 'Digit1', at: 0 }], { sheetOpen: false, pad: true, pollOpen: true }).clicks, ['pad 1']);
  // The keyup half: E released → tap (doors, hiding) and the hold ends.
  assert.match(play, /window\.addEventListener\('keyup', \(e\) => \{\s*if \(e\.code === 'KeyG'\) letFly\(true\);\s*if \(e\.code !== 'KeyE' \|\| !pressing\) return;\s*if \(string\.held\) \{ letGo\(\); return; \}\s*release\(\);\s*tap\(\);\s*send\(\);/);
});

test('M-195: E puts a drawn hint back, and does nothing else', () => {
  assert.deepEqual(keydown([{ code: 'KeyE', at: 10 }], { drawing: true }), { clicks: ['drawing away'], pressing: false });
});

test('M-208: at the dial E lets go of it, and A, D and the digits do nothing else', () => {
  assert.deepEqual(keydown([{ code: 'KeyA', at: 10 }, { code: 'Digit1', at: 15 }, { code: 'KeyE', at: 20 }], { sheetOpen: false, dial: true }), { clicks: ['dial away'], pressing: false });
  assert.equal(len(intentOf({ keys: new Set(['KeyD']), dial: true })), 0, 'they stand still');
});

test('ghost keys: ←/→ cycle the cameras, E knocks, Q pings (only when ready), E is not USE', () => {
  const g = (code: string, extra = {}) => keydown([{ code, at: 1000 }], { ghost: true, ...extra }).clicks;
  assert.deepEqual(g('ArrowLeft'), ['.prev']);
  assert.deepEqual(g('ArrowRight'), ['.next']);
  assert.deepEqual(g('KeyE'), ['knock']);
  assert.deepEqual(g('KeyQ'), ['ping']);
  assert.deepEqual(g('KeyE', { knockReady: false }), [], 'knock resting');
  assert.deepEqual(g('KeyQ', { pingReady: false }), []);
  assert.deepEqual(g('KeyQ', { climb: true }), ['help'], 'on a floor of the climb: the help (M-051)');
  assert.deepEqual(keydown([{ code: 'KeyQ', at: 1000 }]).clicks, [], 'Q does nothing alive');
});

test('mouse: yaw/pitch follow movementX/Y at 0.0022 rad/px × sensitivity, spikes over 250 px dropped, invert-Y flips', () => {
  const src = grab("    document.addEventListener('mousemove', (e) => {", '    }, { signal: controller.signal });\n');
  const run = (moves: [number, number][], sensitivity = 1, invertY = false, held = false) => {
    let handler: (e: unknown) => void = () => {};
    const state = { yaw: 0, pitch: 0, pulled: 0 };
    const look = {};
    new Function('document', 'look', 'settings', 'controller', 'state', 'gaze', 'pc', 'away', 'blind', 'dark', 'roundNow', 'dial', 'string', src.replaceAll('yaw', 'state.yaw').replaceAll('pitch', 'state.pitch'))(
      { addEventListener: (_t: string, fn: (e: unknown) => void) => { handler = fn; }, pointerLockElement: look }, look,
      { sensitivity, invertY }, { signal: undefined }, state, { turn: 0 }, { open: false }, { look: () => false }, () => false, { move() {} }, () => 0, { open: false }, { held, mouse: (dy: number) => { state.pulled += dy; } });
    for (const [movementX, movementY] of moves) handler({ movementX, movementY });
    return state;
  };
  const one = run([[100, 0]]);
  assert.ok(near(one.yaw, -.22), 'right turns right (yaw down): ' + one.yaw);
  assert.ok(near(run([[100, 0]], 2).yaw, -.44), 'sensitivity 2 doubles it');
  assert.ok(near(run([[2000, 0], [10, 0]]).yaw, -.022), 'the 2000 px spike is dropped');
  assert.ok(near(run([[0, 100]]).pitch, -.22), 'mouse down looks down');
  assert.ok(near(run([[0, 100]], 1, true).pitch, .22), 'inverted');
  assert.ok(near(run([[0, -10000 / 50]]).pitch, .44));
  assert.deepEqual(run([[5, 30], [0, 20]], 1, false, true), { yaw: 0, pitch: 0, pulled: 50 }, 'M-210: with her string in hand it pulls, and turns nobody');
  assert.ok(run(Array(40).fill([0, -200])).pitch <= 1.15, 'pitch clamped');
});

test('M-190: a slot: the press belongs to one finger, and drops only what lay there when it began', (c) => {
  c.mock.timers.enable({ apis: ['setTimeout'] });
  const dropped: number[] = [], pocket = ['ceai'], button: Record<string, any> = {};
  const body = grab('  const slots = Array.from({ length: ITEMS.slots }', '\n  });\n');
  new Function('ITEMS', 'document', 'bag', 'pocket', 'discard', 'choose', `const lets = [];\n${body}`)({ slots: 1 }, { createElement: () => button }, { append() {} }, pocket, (i: number) => dropped.push(i), () => {});
  const finger = (pointerId: number) => ({ pointerId, stopPropagation() {} });
  button.onpointerdown(finger(1)); button.onpointerdown(finger(2)); button.onpointerup(finger(2)); button.onpointerup(finger(1));
  c.mock.timers.tick(1000);
  assert.deepEqual(dropped, [], 'both are up again');
  button.onpointerdown(finger(1)); pocket[0] = 'cheie';
  c.mock.timers.tick(1000); button.onpointerup(finger(1));
  assert.deepEqual(dropped, [], 'another thing lies there now');
  button.onpointerdown(finger(1)); c.mock.timers.tick(1000);
  assert.deepEqual(dropped, [0]);
});
