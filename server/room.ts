import { Sebi } from './sebi.ts';
import { ThermalRound } from './thermal.ts';
import { CHARACTERS, HZ, WALK_SPEED, type Character } from '../shared/constants.ts';
import { doors, spawns } from '../shared/level/apartment.ts';
import { distanceTo, move, nearby, RADIUS } from '../shared/level/motion.ts';
import type { Intent, JoinResult, Result, Snapshot } from '../shared/protocol.ts';

interface Session {
  socket: string | null;
  character: Character | null;
  pose: Intent;
  input?: Intent & { seq?: number };
  ack?: number;
  lastInput?: number;
}

export class Room {
  readonly code: string;
  private sessions = new Map<string, Session>();
  private phase: Snapshot['phase'] = 'lobby';
  private leader?: Character;
  private cleared = false;
  private sebi?: Sebi;
  private round = new ThermalRound();
  private closed: string[] = [];
  private dark: string[] = [];

  constructor(code: string) {
    this.code = code;
  }

  private find(socket: string) {
    return [...this.sessions.entries()].find(([, session]) => session.socket === socket);
  }

  join(socket: string, code: string, token?: string | null): JoinResult {
    if (code !== this.code) return { ok: false, error: 'wrongCode' };
    const existing = this.find(socket);
    if (existing) return { ok: true, token: existing[0], character: existing[1].character };
    const saved = token && this.sessions.get(token);
    if (token && saved) {
      // A refresh can reconnect before the old transport times out.
      saved.socket = socket;
      this.leader ??= saved.character ?? undefined;
      saved.input = undefined;
      saved.ack = undefined;
      return { ok: true, token, character: saved.character };
    }
    if (this.phase !== 'lobby') return { ok: false, error: 'started' };
    const fresh = crypto.randomUUID();
    this.sessions.set(fresh, { socket, character: null, pose: { ...spawns[0] } });
    return { ok: true, token: fresh, character: null };
  }

  pick(socket: string, name: string): Result {
    const session = this.find(socket)?.[1];
    const character = CHARACTERS.find((key) => key === name);
    if (this.phase !== 'lobby') return { ok: false, error: 'started' };
    if (!session || !character || session.character) return { ok: false, error: 'invalid' };
    if ([...this.sessions.values()].some((s) => s.character === character)) {
      return { ok: false, error: 'taken' };
    }
    session.character = character;
    this.leader ??= character;
    session.pose = { ...spawns[CHARACTERS.indexOf(character)] };
    return { ok: true };
  }

  disconnect(socket: string) {
    const match = this.find(socket);
    if (!match) return;
    match[1].input = undefined;
    if (match[1].character) match[1].socket = null;
    else this.sessions.delete(match[0]);
    if (match[1].character === this.leader) {
      this.leader = [...this.sessions.values()].find((s) => s.socket && s.character)?.character ?? undefined;
    }
  }

  restore() { this.cleared = true; }

  openSelection(): Result {
    if (this.phase !== 'lobby') return { ok: false, error: 'started' };
    if (this.snapshot().players.filter((p) => p.connected).length < 2) return { ok: false, error: 'needTwo' };
    this.phase = 'select';
    return { ok: true };
  }

  navigate(socket: string, target: unknown): Result {
    const invalid = { ok: false, error: 'invalid' } as const;
    if (!this.leader || this.find(socket)?.[1].character !== this.leader) return invalid;
    if (target === 'select' && this.phase === 'lobby') return this.openSelection();
    if (target === 1 && this.phase === 'select') return this.start();
    if (target === 'lobby' && this.phase === 'select') this.phase = 'lobby';
    else if (target === 'select' && this.phase !== 'select') this.phase = 'select';
    else return invalid;
    return { ok: true };
  }

  start(): Result {
    if (this.phase !== 'lobby' && this.phase !== 'select') return { ok: false, error: 'started' };
    if (this.snapshot().players.filter((p) => p.connected).length < 2) {
      return { ok: false, error: 'needTwo' };
    }
    this.closed = [];
    this.dark = [];
    for (const session of this.sessions.values()) {
      session.input = undefined;
      session.ack = undefined;
      if (session.character) session.pose = { ...spawns[CHARACTERS.indexOf(session.character)] };
    }
    this.round = new ThermalRound();
    this.sebi = new Sebi();
    this.phase = 'playing';
    return { ok: true };
  }

  input(socket: string, intent: Intent & { seq?: number }) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || !player?.character || !intent) return;
    const { x, z, yaw, seq } = intent;
    if (seq !== undefined && (!Number.isSafeInteger(seq) || seq <= (player.input?.seq ?? -1))) return;
    if (![x, z, yaw].every(Number.isFinite)) return;
    const length = Math.max(1, Math.hypot(x, z));
    player.input = { seq, x: x / length, z: z / length, yaw: yaw % (Math.PI * 2) };
    player.lastInput = this.round.elapsed;
  }

  interact(socket: string, kind: 'door' | 'light' | 'thermostat') {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || !player?.character) return;
    const { light, door, thermostat } = nearby(player.pose);
    if (kind === 'thermostat' && thermostat) {
      this.round.toggle();
      if (this.round.heating) this.sebi?.heatingStarted();
      return;
    }
    if (kind === 'light' && light) {
      this.dark = this.dark.includes(light) ? this.dark.filter((id) => id !== light) : [...this.dark, light];
    }
    if (kind !== 'door' || !door) return;
    if (this.closed.includes(door)) {
      this.closed = this.closed.filter((id) => id !== door);
      return;
    }
    const box = doors.find((entry) => entry.id === door)!.box;
    if ([...this.sessions.values()].some((s) => s.character && distanceTo(s.pose, box) < RADIUS)) return;
    if (this.sebi && distanceTo(this.sebi.snapshot(), box) < RADIUS) return;
    this.closed.push(door);
  }

  get playing() { return this.phase === 'playing'; }

  tick() {
    if (this.phase !== 'playing') return;
    this.round.tick();
    this.phase = this.round.phase;
    if (this.phase === 'won') this.cleared = true;
    if (this.phase !== 'playing') return;
    for (const player of this.sessions.values()) {
      if (!player.input || !player.socket || this.round.elapsed - (player.lastInput ?? 0) > HZ / 4) continue;
      const { x, z, yaw } = player.input;
      player.ack = player.input.seq;
      const step = WALK_SPEED / HZ;
      player.pose = { ...move(player.pose, x * step, z * step, this.closed), yaw };
    }
    this.sebi?.tick(this.round, this.closed, this.dark, this.players());
  }

  private players() {
    return [...this.sessions.values()].flatMap(({ character, socket, pose, ack }) =>
      character ? [{ character, ack, connected: socket !== null, ...pose }] : []);
  }

  snapshot(): Snapshot {
    const players = this.players();
    const { temperature, heating, holdTicks } = this.round;
    return {
      temperature, heating, holdTicks, leader: this.leader, cleared: this.cleared,
      phase: this.phase, tick: this.round.elapsed, players, closed: [...this.closed], dark: [...this.dark],
      sebi: this.sebi?.snapshot(),
    };
  }
}
