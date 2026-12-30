import assert from 'node:assert/strict';
import test from 'node:test';
import { progress } from '../host/progress.ts';
import { HZ } from '../shared/constants.ts';
import { bind, type Hub } from '../server/bind.ts';
import { Room } from '../server/room.ts';
import type { Commands, Events, JoinResult, Result, Snapshot } from '../shared/protocol.ts';
import { furniture, landmarks } from '../shared/level/apartment.ts';
import { center, closeWindows, keepRadiatorsOpen, facing, pitchTo, sebiAnswer, skipErrand, stickToward, walkTo, uncaught } from './places.ts';

const code = 'ABCD';
const hostOrigin = 'http://127.0.0.1:5173';
const phoneOrigin = 'http://127.0.0.1:5174';
const joinUrl = `${phoneOrigin}/?code=${code}`;
const qr = 'data:image/png;base64,test';

interface Incoming extends Commands {
  disconnect: () => void;
}

class TestSocket {
  readonly id: string;
  readonly handshake: { headers: { origin: string } };
  readonly listeners: Partial<Incoming> = {};
  readonly rooms = new Set<string>();
  readonly messages: { [Event in keyof Events]: Parameters<Events[Event]>[] } = { welcome: [], claim: [], asks: [], replaced: [], run: [], state: [], lecture: [], page: [], pages: [], omen: [], shade: [], sting: [], layout: [] };

  constructor(id: string, origin: string) {
    this.id = id;
    this.handshake = { headers: { origin } };
  }

  on<Event extends keyof Incoming>(event: Event, listener: Incoming[Event]) {
    this.listeners[event] = listener;
    return this;
  }

  emit<Event extends keyof Events>(event: Event, ...args: Parameters<Events[Event]>) {
    this.messages[event].push(args);
  }

  join(room: string) {
    this.rooms.add(room);
  }

  snapshot(): Snapshot | undefined {
    return this.messages.state.at(-1)?.[0];
  }
}

class TestHub implements Hub {
  private readonly sockets = new Set<TestSocket>();
  private onConnection?: Parameters<Hub['on']>[1];

  on(_event: 'connection', listener: Parameters<Hub['on']>[1]) {
    this.onConnection = listener;
    return this;
  }

  to(room: string) {
    return {
      emit: <Event extends keyof Events>(event: Event, ...args: Parameters<Events[Event]>) => {
        for (const socket of this.sockets) {
          if (socket.rooms.has(room)) socket.emit(event, ...args);
        }
      },
    };
  }

  connect(id: string, origin = phoneOrigin) {
    assert.ok(this.onConnection);
    const socket = new TestSocket(id, origin);
    this.sockets.add(socket);
    this.onConnection(socket);
    return socket;
  }

  disconnect(socket: TestSocket) {
    this.sockets.delete(socket);
    socket.listeners.disconnect?.();
  }
}

function acknowledge<Reply>(send: (reply: (value: Reply) => void) => void): Reply {
  let value: Reply | undefined;
  send((reply) => { value = reply; });
  assert.ok(value !== undefined);
  return value;
}

test('only the host and admitted phones receive room snapshots', () => {
  const hub = new TestHub();
  const tick = bind(hub, new Room(code), joinUrl, qr);
  const host = hub.connect('host', hostOrigin);
  const phone = hub.connect('phone');
  const unjoined = hub.connect('unjoined');
  const rejected = hub.connect('rejected');

  assert.deepEqual(host.messages.welcome, [[code, joinUrl, qr]]);
  assert.equal(acknowledge<JoinResult>((reply) => phone.listeners.join?.(code, null, reply)).ok, true);
  assert.equal(acknowledge<JoinResult>((reply) => rejected.listeners.join?.('WXYZ', null, reply)).ok, false);
  assert.equal(acknowledge<Result>((reply) => phone.listeners.pick?.('alex', reply)).ok, true);
  tick();

  assert.equal(host.snapshot()?.players[0]?.character, 'alex');
  assert.deepEqual(phone.snapshot(), host.snapshot());
  assert.equal(unjoined.messages.state.length, 0);
  assert.equal(rejected.messages.state.length, 0);
});

test('phones pick exclusively and resume their character after the host starts', () => {
  const hub = new TestHub();
  const tick = bind(hub, new Room(code), joinUrl, qr);
  const host = hub.connect('host', hostOrigin);
  const first = hub.connect('phone-1');
  const second = hub.connect('phone-2');

  const firstJoin = acknowledge<JoinResult>((reply) => first.listeners.join?.(code, null, reply));
  assert.equal(firstJoin.ok, true);
  assert.equal(acknowledge<JoinResult>((reply) => second.listeners.join?.(code, null, reply)).ok, true);
  assert.equal(acknowledge<Result>((reply) => first.listeners.pick?.('alex', reply)).ok, true);
  assert.equal(acknowledge<Result>((reply) => second.listeners.pick?.('alex', reply)).ok, false);
  assert.equal(acknowledge<Result>((reply) => second.listeners.pick?.('rada', reply)).ok, true);

  assert.equal('start' in first.listeners, false);
  for (const target of ['select', 1, 'lobby', 'replay'] as const) {
    assert.equal(acknowledge<Result>((reply) => first.listeners.navigate!(target, reply)).ok, false);
  }
  tick();
  assert.equal(host.snapshot()?.phase, 'lobby');
  assert.equal(acknowledge<Result>((reply) => host.listeners.navigate!('select', reply)).ok, true);
  tick();
  assert.equal(second.snapshot()?.phase, 'select');
  assert.equal('leader' in second.snapshot()!, false);
  assert.equal(acknowledge<Result>((reply) => second.listeners.navigate?.(1, reply)).ok, false);
  assert.equal(acknowledge<Result>((reply) => host.listeners.navigate?.(1, reply)).ok, true);
  assert.equal(second.snapshot()?.phase, 'playing');

  hub.disconnect(first);
  tick();
  assert.equal(host.snapshot()?.players.find((player) => player.character === 'alex')?.connected, false);
  const returning = hub.connect('phone-1-reconnected');
  const resumed = acknowledge<JoinResult>((reply) => returning.listeners.join?.(code, firstJoin.token, reply));
  assert.equal(resumed.ok, true);
  assert.equal(resumed.character, 'alex');
  tick();
  const snapshot = returning.snapshot();
  assert.equal(snapshot?.phase, 'playing');
  assert.equal(snapshot.players.find((player) => player.character === 'alex')?.connected, true);
  assert.equal(JSON.stringify(host.messages.state).includes(firstJoin.token), false);
  assert.equal(acknowledge<Result>((reply) => host.listeners.navigate?.('select', reply)).ok, true);
  assert.equal(host.snapshot()?.phase, 'select');
  assert.equal(second.listeners.restore, undefined);
  host.listeners.restore?.();
  assert.equal(returning.snapshot()?.cleared, true);
  assert.equal(acknowledge<Result>((reply) => host.listeners.navigate?.('lobby', reply)).ok, true);
  assert.equal(host.snapshot()?.phase, 'lobby');
});

test('both phones and TV get the final result once, then a new room restores the TV unlock', () => {
  const values = new Map<string, string>();
  const storage = () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  });
  const save = progress(storage);
  assert.equal(save.restore(), false);
  const hub = new TestHub();
  // The scripted player stands at the thermostat; Sebi's ear eject has its own tests.
  const game = new Room(code, undefined, { ejects: false });
  const tick = bind(hub, game, joinUrl, qr);
  const tv = hub.connect('tv', hostOrigin);
  const first = hub.connect('one');
  const second = hub.connect('two');
  for (const phone of [first, second]) {
    phone.listeners.join!(code, null, (reply) => assert.ok(reply.ok));
    phone.listeners.pick!(phone === first ? 'alex' : 'rada', (reply) => assert.ok(reply.ok));
  }
  tv.listeners.navigate!('select', (reply) => assert.ok(reply.ok));
  tv.listeners.navigate!(1, (reply) => assert.ok(reply.ok));
  // Step 6: no red-door errand here, heat runs 0 → 23 (m024-reddoor tests the errand).
  skipErrand(game);
  const alex = () => tv.snapshot()!.players.find((p) => p.character === 'alex')!;
  assert.ok(walkTo(landmarks.thermostat, alex, (x, z) => first.listeners.input!({x, z, yaw: 0, seq: tv.snapshot()!.tick + 1}), tick));
  const dial = center(furniture.find((p) => p.kind === 'thermostat')!.box);
  const aim = { yaw: facing(landmarks.thermostat, dial), pitch: pitchTo(landmarks.thermostat, dial, 1.45) };
  // M-024 step 2: in act 3 Sebi catches whoever he sees, so Rada holds too and heats while he lectures Alex.
  const rada = () => tv.snapshot()!.players.find((p) => p.character === 'rada')!;
  assert.ok(walkTo(landmarks.thermostat, rada, (x, z) => second.listeners.input!({x, z, yaw: 0, seq: tv.snapshot()!.tick + 1}), tick));
  // M-026: every radiator open (the valves have their own tests); both stand by the dial and tap it back on
  // whenever Sebi switched it off. Released in the kitchen after a lecture, each walks back to the dial.
  (game as unknown as { open: string[] }).open = ['sebi', 'living', 'kitchen', 'andrei', 'gaming', 'bath', 'bath2', 'hall'];
  const send = (phone: TestSocket, me: () => { x: number; z: number }, yaw: number) => {
    const seq = tv.snapshot()!.tick + 1;
    if (Math.hypot(me().x - landmarks.thermostat.x, me().z - landmarks.thermostat.z) < .05) {
      phone.listeners.input!({ x: 0, z: 0, yaw, seq });
      if (!tv.snapshot()!.heat!.thermostat.on) phone.listeners.interact!({ kind: 'thermostat', id: 'sebi', yaw, pitch: aim.pitch });
      return;
    }
    const [x, z] = stickToward(me(), landmarks.thermostat);
    phone.listeners.input!({ x, z, yaw: 0, seq });
  };
  for (let i = 0; i < 15 * 60 * HZ && tv.snapshot()?.phase === 'playing'; i++) {
    send(first, alex, aim.yaw);
    send(second, rada, facing(rada(), dial));
    // Step 4: caught players are lectured in the kitchen; both answer Sebi's way so nobody turns ghost.
    for (const phone of [first, second]) {
      const view = phone.messages.lecture.at(-1)?.[0];
      if (view?.stage === 'pick') phone.listeners.answer!(sebiAnswer(view));
      else if (view?.stage === 'verdict') phone.listeners.answer!(0);
    }
    closeWindows(game);
    uncaught(game);
    keepRadiatorsOpen(game);
    tick();
    save.observe(tv.snapshot()!.cleared);
  }
  tick();
  for (const peer of [first,second,tv]) {
    assert.equal(peer.messages.sting.length, 1, 'every screen gets the 16 °C sting once');
    assert.equal(peer.messages.state.filter(([s]) => s.phase === 'won').length, 1);
    assert.ok(peer.snapshot()?.cleared);
  }
  tv.listeners.navigate!('select', (reply) => assert.ok(reply.ok));
  assert.equal(tv.snapshot()?.phase, 'select');
  const fresh = new TestHub();
  bind(fresh, new Room('ABCE'), joinUrl, qr);
  const nextTV = fresh.connect('tv', hostOrigin);
  assert.equal(nextTV.snapshot()?.cleared, false);
  if (progress(storage).restore()) nextTV.listeners.restore!();
  assert.equal(nextTV.snapshot()?.cleared, true);
  const privateMode = progress(() => { throw new Error('Storage unavailable'); });
  privateMode.observe(true);
  assert.ok(privateMode.restore());
});

test('only the TV can replay a lost round and navigate back to the lobby', () => {
  const hub = new TestHub(), room = new Room(code);
  const tick = bind(hub, room, joinUrl, qr);
  const tv = hub.connect('tv', hostOrigin);
  const phone = hub.connect('phone');
  const go = (peer: TestSocket, target: Parameters<Commands['navigate']>[0]) =>
    acknowledge<Result>((reply) => peer.listeners.navigate!(target, reply)).ok;
  assert.equal(go(tv, 'select'), false);
  phone.listeners.join!(code, null, (reply) => assert.ok(reply.ok));
  phone.listeners.pick!('alex', (reply) => assert.ok(reply.ok));
  assert.equal(go(tv, 'select'), true);
  assert.equal(go(phone, 1), false);
  assert.equal(go(tv, 1), true);
  tick();
  (room as unknown as { round: { fail(): void } }).round.fail();
  tick();
  assert.equal(tv.snapshot()?.phase, 'lost');
  for (const action of ['select','lobby','replay',1] as const) assert.equal(go(phone, action), false);
  assert.equal(go(tv, 'replay'), true);
  assert.equal(phone.snapshot()?.phase, 'playing');
  assert.equal(phone.snapshot()?.tick, 0);
  assert.equal(go(tv, 'select'), true);
  assert.equal(go(tv, 'lobby'), true);
  assert.equal(phone.snapshot()?.phase, 'lobby');
});
