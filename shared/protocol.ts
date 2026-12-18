import type { Character } from './constants.ts';

export interface Intent { x: number; z: number; yaw: number }
export interface Player extends Intent {
  ack?: number;
  character: Character;
  connected: boolean;
  /** Seconds left before a dropped lobby player's character is freed. */
  reconnect?: number;
  /** Sebi is walking this player out by the ear. */
  held?: 'ear';
}

export interface Snapshot {
  phase: 'lobby' | 'select' | 'playing' | 'won' | 'lost';
  temperature: number;
  heating: boolean;
  holdTicks: number;
  cleared: boolean;
  tick: number;
  players: Player[];
  participants?: Character[];
  sebi?: SebiSnapshot;
  closed: string[];
  dark: string[];
}

export type Failure = { ok: false; error: 'wrongCode' | 'taken' | 'started' | 'needPlayer' | 'invalid' };
export type Result = { ok: true } | Failure;
export type JoinResult = { ok: true; token: string; character: Character | null } | Failure;
export type Destination = 'select' | 'lobby' | 'replay' | 1;
export type UseKind = 'door' | 'light' | 'thermostat';
export interface UseRequest { kind: UseKind; yaw: number; pitch: number }
export interface Commands {
  probe: (reply: () => void) => void;
  navigate: (target: Destination, reply: (result: Result) => void) => void;
  restore: () => void;
  input: (intent: Intent & { seq: number }) => void;
  interact: (request: UseRequest) => void;
  join: (code: string, token: string | null, reply: (result: JoinResult) => void) => void;
  pick: (character: Character, reply: (result: Result) => void) => void;
}
export interface Events {
  welcome: (code: string, url: string, qr: string) => void;
  state: (snapshot: Snapshot) => void;
}

export type SebiState = 'Routine' | 'GoToThermostat' | 'Investigate' | 'Lecture'
  | 'Debate' | 'Distracted' | 'EjectPlayer';
export interface SebiSnapshot extends Intent {
  state: SebiState;
  activity: string;
  variant: number;
  alerts: number;
  nextAlert: number | null;
  visits: number;
  ejections: number;
  target: Character | null;
  speed: number;
  moving: boolean;
  seen: Character[];
}
