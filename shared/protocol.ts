import type { Character } from './constants.ts';

export interface Intent { x: number; z: number; yaw: number }
export interface Player extends Intent {
  ack?: number;
  character: Character;
  connected: boolean;
}

export interface Snapshot {
  phase: 'lobby' | 'select' | 'playing' | 'won' | 'lost';
  temperature: number;
  heating: boolean;
  holdTicks: number;
  leader?: Character;
  cleared: boolean;
  tick: number;
  players: Player[];
  sebi?: SebiSnapshot;
  closed: string[];
  dark: string[];
}

export type Failure = { ok: false; error: 'wrongCode' | 'taken' | 'started' | 'needTwo' | 'invalid' };
export type Result = { ok: true } | Failure;
export type JoinResult = { ok: true; token: string; character: Character | null } | Failure;
export interface Commands {
  probe: (reply: () => void) => void;
  navigate: (target: 'select' | 'lobby' | 1, reply: (result: Result) => void) => void;
  restore: () => void;
  input: (intent: Intent & { seq: number }) => void;
  interact: (kind: 'door' | 'light' | 'thermostat') => void;
  join: (code: string, token: string | null, reply: (result: JoinResult) => void) => void;
  pick: (character: Character, reply: (result: Result) => void) => void;
  start: (reply: (result: Result) => void) => void;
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
  speed: number;
  moving: boolean;
  seen: Character[];
}
