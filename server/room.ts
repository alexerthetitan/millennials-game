import { CHARACTERS, type Character } from '../shared/constants.ts';
import type { JoinResult, Result, Snapshot } from '../shared/protocol.ts';

interface Session {
  socket: string | null;
  character: Character | null;
}

export class Room {
  readonly code: string;
  private sessions = new Map<string, Session>();
  private phase: Snapshot['phase'] = 'lobby';
  private frame = 0;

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
      return { ok: true, token, character: saved.character };
    }
    if (this.phase !== 'lobby') return { ok: false, error: 'started' };
    const fresh = crypto.randomUUID();
    this.sessions.set(fresh, { socket, character: null });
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
    return { ok: true };
  }

  disconnect(socket: string) {
    const match = this.find(socket);
    if (!match) return;
    if (match[1].character) match[1].socket = null;
    else this.sessions.delete(match[0]);
  }

  start(): Result {
    if (this.phase !== 'lobby') return { ok: false, error: 'started' };
    if (this.snapshot().players.filter((p) => p.connected).length < 2) {
      return { ok: false, error: 'needTwo' };
    }
    this.phase = 'playing';
    return { ok: true };
  }

  tick() {
    this.frame++;
  }

  snapshot(): Snapshot {
    const players = [...this.sessions.values()].flatMap(({ character, socket }) =>
      character ? [{ character, connected: socket !== null }] : []);
    return { phase: this.phase, tick: this.frame, players };
  }
}
