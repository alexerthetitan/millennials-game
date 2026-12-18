import type { Character } from './constants.ts';

export interface Player {
  character: Character;
  connected: boolean;
}

export interface Snapshot {
  phase: 'lobby' | 'playing';
  tick: number;
  players: Player[];
}

export type Failure = { ok: false; error: 'wrongCode' | 'taken' | 'started' | 'needTwo' | 'invalid' };
export type Result = { ok: true } | Failure;
export type JoinResult = { ok: true; token: string; character: Character | null } | Failure;
export interface Commands {
  join: (code: string, token: string | null, reply: (result: JoinResult) => void) => void;
  pick: (character: Character, reply: (result: Result) => void) => void;
  start: (reply: (result: Result) => void) => void;
}
export interface Events {
  welcome: (code: string, url: string, qr: string) => void;
  state: (snapshot: Snapshot) => void;
}
