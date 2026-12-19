import { Sebi } from './sebi.ts';
import { ThermalRound } from './thermal.ts';
import { CHARACTERS, HZ, RESERVE_MS, WALK_SPEED, type Character } from '../shared/constants.ts';
import { doors, rooms, spawns } from '../shared/level/apartment.ts';
import { canHide, distanceTo, doorsInReach, exitSpot, move, nearby, RADIUS, targetsInView } from '../shared/level/motion.ts';
import type { Intent, JoinResult, LectureView, Result, Snapshot, UseRequest } from '../shared/protocol.ts';

interface Session {
  socket: string | null;
  character: Character | null;
  pose: Intent;
  input?: Intent & { seq?: number; hold?: boolean };
  ack?: number;
  lastInput?: number;
  /** Set while a dropped player waits in the lobby or level select. */
  droppedAt?: number;
  shown?: number;
  /** The bed or wardrobe this player is hiding in. */
  hidden?: string;
}

export class Room {
  readonly code: string;
  private sessions = new Map<string, Session>();
  private phase: Snapshot['phase'] = 'lobby';
  private cleared = false;
  private participants = new Set<Character>();
  private sebi?: Sebi;
  private round = new ThermalRound();
  private closed: string[] = [];
  private dark: string[] = [];
  /** Ticks of flips not yet sent to the screens as a `sting`. */
  private stings: number[] = [];

  private readonly now: () => number;
  private readonly ejects: boolean;

  constructor(code: string, now: () => number = Date.now, { ejects = true } = {}) {
    this.code = code;
    this.now = now;
    this.ejects = ejects;
  }

  /** Lobby and level select time out dropped players; a round and its result never do. */
  private get waiting() { return this.phase === 'lobby' || this.phase === 'select'; }

  private setPhase(next: Snapshot['phase']) {
    const was = this.waiting;
    this.phase = next;
    if (this.waiting && !was) {
      for (const session of this.sessions.values()) {
        if (session.character && session.socket === null) session.droppedAt ??= this.now();
      }
    }
    if (!this.waiting) for (const session of this.sessions.values()) session.droppedAt = undefined;
  }

  /** Frees characters whose 15 s ran out. True when the TV needs a fresh snapshot. */
  sweep() {
    if (!this.waiting) return false;
    let changed = false;
    for (const [token, session] of this.sessions) {
      if (session.droppedAt === undefined) continue;
      const left = RESERVE_MS - (this.now() - session.droppedAt);
      if (left <= 0) {
        this.sessions.delete(token);
        changed = true;
        continue;
      }
      const seconds = Math.ceil(left / 1000);
      if (seconds !== session.shown) changed = true;
      session.shown = seconds;
    }
    return changed;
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
      saved.droppedAt = saved.shown = undefined;
      if (this.playing && saved.character) this.participants.add(saved.character);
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
    session.pose = { ...spawns[CHARACTERS.indexOf(character)] };
    return { ok: true };
  }

  disconnect(socket: string) {
    const match = this.find(socket);
    if (!match) return;
    match[1].input = undefined;
    if (match[1].character) {
      match[1].socket = null;
      if (this.waiting) match[1].droppedAt = this.now();
    } else this.sessions.delete(match[0]);
  }

  restore() { this.cleared = true; }

  navigate(target: unknown): Result {
    const result = this.phase === 'won' || this.phase === 'lost';
    if (target === 'select' && this.phase !== 'select') {
      if (this.phase === 'lobby' && !this.players().some((p) => p.connected)) {
        return { ok: false, error: 'needPlayer' };
      }
      this.setPhase('select');
    } else if (target === 'lobby' && (result || this.phase === 'select')) {
      this.setPhase('lobby');
    } else if ((target === 1 && this.phase === 'select') || (target === 'replay' && result)) {
      return this.start();
    } else return { ok: false, error: 'invalid' };
    return { ok: true };
  }

  start(): Result {
    if (this.phase === 'playing') return { ok: false, error: 'started' };
    if (!this.players().some((p) => p.connected)) return { ok: false, error: 'needPlayer' };
    this.closed = [];
    this.dark = [];
    this.stings = [];
    for (const session of this.sessions.values()) {
      session.input = undefined;
      session.ack = undefined;
      session.hidden = undefined;
      if (session.character) session.pose = { ...spawns[CHARACTERS.indexOf(session.character)] };
    }
    this.round = new ThermalRound();
    this.participants = new Set(this.players().filter((p) => p.connected).map((p) => p.character));
    this.sebi = new Sebi(undefined, { ejects: this.ejects });
    this.setPhase('playing');
    return { ok: true };
  }

  input(socket: string, intent: Intent & { seq?: number; hold?: boolean }) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || !player?.character || !intent) return;
    const { x, z, yaw, seq, hold } = intent;
    if (seq !== undefined && (!Number.isSafeInteger(seq) || seq <= (player.input?.seq ?? -1))) return;
    if (![x, z, yaw].every(Number.isFinite)) return;
    const length = Math.max(1, Math.hypot(x, z));
    player.input = { seq, x: x / length, z: z / length, yaw: yaw % (Math.PI * 2), hold: hold === true };
    player.lastInput = this.round.elapsed;
  }

  use(socket: string, request: UseRequest) {
    const player = this.find(socket)?.[1];
    if (!player?.character || !request || !Number.isFinite(request.yaw)) return;
    // Hidden players can only come out, whatever they aim at.
    if (player.hidden) { if (request.kind === 'hide') this.hide(socket, null); return; }
    // The phone outlined one object from its predicted pose; honour it while it is still a valid choice here,
    // so the server never acts on a different object than the one the player saw lit up.
    const options = targetsInView(player.pose, request.yaw);
    // An id that is no longer valid means the player saw a different object lit: do nothing rather than guess.
    const target = request.id === undefined ? options[0]
      : options.find((o) => o.id === request.id && o.kind === request.kind);
    if (target?.kind === 'hide') { if (request.kind === 'hide') this.hide(socket, target.id); }
    else if (target && target.kind === request.kind) this.interact(socket, target.kind, target.id);
  }

  /** Crawl under a bed or into a wardrobe within reach, or come out with `null`. */
  hide(socket: string, spot: string | null) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || !player?.character || this.sebi?.frozen() === player.character) return;
    if (spot === null) {
      if (!player.hidden) return;
      // Come out on free floor in camera: never inside someone who walked up to the bed meanwhile, or a closed door.
      const others = [...this.sessions.values()].filter((s) => s !== player && s.character && !s.hidden).map((s) => s.pose);
      if (this.sebi) others.push(this.sebi.snapshot());
      player.pose = { ...exitSpot(player.hidden, player.pose, others, this.closed), yaw: player.pose.yaw };
      player.hidden = undefined;
      return;
    }
    if (!player.hidden && canHide(player.pose, spot)) player.hidden = spot;
  }

  /** `id`: which door, when several are in reach (the USE target); defaults to the nearest. */
  interact(socket: string, kind: 'door' | 'light' | 'thermostat', id?: string) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || !player?.character || player.hidden) return;
    if (this.sebi?.frozen() === player.character) return;
    const before = this.signature();
    this.apply(player, kind, id);
    // Sebi notices a prank only if something actually changed in front of him.
    if (this.signature() !== before) {
      const me = this.players().find((p) => p.character === player.character);
      if (me) this.sebi?.prank(me);
    }
  }

  private signature() { return this.closed.join() + '|' + this.dark.join(); }

  private apply(player: Session, kind: 'door' | 'light' | 'thermostat', id?: string) {
    const { light } = nearby(player.pose);
    const reach = doorsInReach(player.pose);
    const door = (reach.find((d) => d.id === id) ?? reach[0])?.id;
    // Hold-to-heat: the thermostat follows the held USE button in the input stream (see holders()), not a tap.
    if (kind === 'thermostat') return;
    // The power is cut from the flip on: switches do nothing in the horror act.
    if (kind === 'light' && light && this.round.act < 3) {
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
    const held = { character: this.sebi?.frozen() };
    this.round.tick({ holders: this.holders(held.character), windows: 0, away: false });
    if (this.round.flipTick === this.round.elapsed) this.flip();
    this.phase = this.round.phase;
    if (this.phase === 'won') this.cleared = true;
    if (this.phase !== 'playing') return;
    for (const player of this.sessions.values()) {
      if (!player.input || !player.socket || this.round.elapsed - (player.lastInput ?? 0) > HZ / 4) continue;
      const { x, z, yaw } = player.input;
      player.ack = player.input.seq;
      // A held, lectured or hidden player's input is acknowledged but does not move them.
      if (player.character === held?.character || player.hidden) continue;
      const step = WALK_SPEED / HZ;
      player.pose = { ...move(player.pose, x * step, z * step, this.closed), yaw };
    }
    // A hidden player is never seen, even in his cone: Sebi does not get them at all.
    this.sebi?.tick({ round: this.round, closed: this.closed, dark: this.dark, players: this.players().filter((p) => !p.hidden) });
    const captive = this.sebi?.captive();
    const session = captive && [...this.sessions.values()].find((s) => s.character === captive.character);
    if (session && captive) {
      const sebi = this.sebi!.snapshot();
      session.pose = { x: captive.x, z: captive.z, yaw: Math.atan2(-(sebi.x - captive.x), -(sebi.z - captive.z)) };
    }
  }

  /** Players holding USE on the thermostat right now: in reach, facing it, free to act, with a live input stream. */
  private holders(frozen?: Character) {
    let count = 0;
    for (const player of this.sessions.values()) {
      if (!player.character || !player.socket || !player.input?.hold || player.hidden || player.character === frozen) continue;
      if (this.round.elapsed - (player.lastInput ?? 0) > HZ / 4) continue;
      if (targetsInView(player.pose, player.input.yaw).some((target) => target.kind === 'thermostat')) count++;
    }
    return count;
  }

  /** 16 °C: the power goes (every room dark, switches dead), Sebi stares into the camera, every screen gets the static. */
  private flip() {
    this.dark = rooms.map((room) => room.id);
    this.sebi?.flip();
    this.stings.push(this.round.elapsed);
  }

  /** The flip to announce to every screen, once. */
  takeSting() { return this.stings.shift(); }

  private players() {
    return [...this.sessions.values()].flatMap(({ character, socket, pose, ack, droppedAt, hidden }) => {
      if (!character) return [];
      const reconnect = droppedAt === undefined ? undefined
        : Math.max(0, Math.ceil((RESERVE_MS - (this.now() - droppedAt)) / 1000));
      const frozen = this.phase === 'playing' && this.sebi?.frozen() === character;
      const held = !frozen ? {} : { held: this.sebi?.lecture ? 'lecture' as const : 'ear' as const };
      return [{ character, ack, connected: socket !== null, ...pose, ...(reconnect === undefined ? {} : { reconnect }), ...held,
        ...(hidden && this.phase === 'playing' ? { hidden } : {}) }];
    });
  }

  /** A phone's answer to the lecture on its screen. */
  answer(socket: string, choice: unknown) {
    const character = this.find(socket)?.[1].character;
    const lecture = this.sebi?.lecture;
    if (this.phase === 'playing' && character && lecture?.character === character) lecture.answer(choice);
  }

  /** Private lecture screen for this phone, or null. */
  lectureView(socket: string): LectureView | null {
    const character = this.find(socket)?.[1].character;
    const lecture = this.sebi?.lecture;
    return this.phase === 'playing' && character && lecture?.character === character ? lecture.view() : null;
  }

  snapshot(): Snapshot {
    const players = this.players();
    const { temperature, heating, holdTicks, act, flipTick } = this.round;
    return {
      temperature, heating, holdTicks, act, flipTick, cleared: this.cleared,
      phase: this.phase, tick: this.round.elapsed, players, closed: [...this.closed], dark: [...this.dark],
      sebi: this.sebi?.snapshot(),
      participants: this.phase === 'won' ? [...this.participants] : undefined,
    };
  }
}
