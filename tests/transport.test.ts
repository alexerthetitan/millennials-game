import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import { Room } from '../server/room.ts';
import type { Commands, Events, JoinResult, Result, Snapshot } from '../shared/protocol.ts';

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
  readonly messages: { [Event in keyof Events]: Parameters<Events[Event]>[] } = { welcome: [], state: [] };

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

  first.listeners.start?.(() => {});
  tick();
  assert.equal(host.snapshot()?.phase, 'lobby');
  assert.equal(acknowledge<Result>((reply) => host.listeners.start?.(reply)).ok, true);
  tick();
  assert.equal(second.snapshot()?.phase, 'select');
  assert.equal(second.snapshot()?.leader, 'alex');
  assert.equal(acknowledge<Result>((reply) => second.listeners.navigate?.(1, reply)).ok, false);
  assert.equal(acknowledge<Result>((reply) => first.listeners.navigate?.(1, reply)).ok, true);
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
  assert.equal(snapshot.leader, 'rada');
  assert.equal(acknowledge<Result>((reply) => second.listeners.navigate?.('select', reply)).ok, true);
  assert.equal(host.snapshot()?.phase, 'select');
  assert.equal(second.listeners.restore, undefined);
  host.listeners.restore?.();
  assert.equal(returning.snapshot()?.cleared, true);
  assert.equal(acknowledge<Result>((reply) => second.listeners.navigate?.('lobby', reply)).ok, true);
  assert.equal(host.snapshot()?.phase, 'lobby');
});
