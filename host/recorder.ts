import { LOCKUP, type Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { inRed, roomAt, type RoomId } from '../shared/level/apartment.ts';
import { CATCH_CLIP } from '../shared/players/catch/table.ts';
import { feeds } from '../shared/level/cameras.ts';

export type MomentKind = 'catch' | 'vote' | 'escape' | 'ghost';
/** Internal: the kitchen when a lecture starts, or Baia 2 when its door shuts (M-055), kept per player (it becomes the ghost still
 *  if that is how it ends). */
type Kind = MomentKind | 'lecture';
export interface Moment { kind: MomentKind; character: Character; image: HTMLCanvasElement; votes?: number; guilty?: boolean }
type Region = { x: number; y: number; w: number; h: number };

/** A still is this wide (16:9): small enough to copy in well under 2 ms, big enough for the recap's cards. */
const STILL = { w: 480, h: 270 };
/** M-061: Sebi's hand on their neck: the hit, and the wall's own delay. */
const HIT_MS = CATCH_CLIP.hit * 1000 + 130;
/** The picture on the wall trails the snapshot (interpolation): the still is taken this long after the event. */
const DELAY_MS = 450;

/**
 * M-028 step 4: the round's moments for the recap, taken from the camera wall while the round runs. The TV watches
 * the snapshots for the first catch, the "Cine a fost?" result with the most votes, the first escape from the red
 * room and the last player to become a ghost; a short moment later the monitor's loop copies that room's tile of the
 * wall into a small canvas (a single drawImage right after the wall is drawn).
 */
export function createRecorder() {
  const moments = new Map<MomentKind, Moment>();
  const lectures = new Map<Character, HTMLCanvasElement>();
  let pending: { kind: Kind; character: Character; room: RoomId; at: number; votes?: number; guilty?: boolean }[] = [];
  let previous: Snapshot | undefined;
  let lastVote = 0;
  /** Capture cost (ms) of each still taken, for the < 2 ms per frame budget. */
  const costs: number[] = [];

  function want(kind: Kind, character: Character, room: RoomId, now: number, extra: { votes?: number; guilty?: boolean } = {}, wait = DELAY_MS) {
    pending = pending.filter((p) => p.kind !== kind || kind === 'lecture' && p.character !== character);
    pending.push({ kind, character, room, at: now + wait, ...extra });
  }

  /** Every snapshot while the round runs. */
  function observe(state: Snapshot, now = performance.now()) {
    if (state.phase !== 'playing') return;
    const before = previous;
    previous = state;
    if (!before || before.phase !== 'playing') return;
    for (const player of state.players) {
      const was = before.players.find((p) => p.character === player.character);
      if (!was) continue;
      if ((player.held === 'slap' || player.held === 'ear') && was.held !== player.held && !moments.has('catch') && !pending.some((p) => p.kind === 'catch')) {
        want('catch', player.character, roomAt(player), now, {}, player.held === 'slap' ? HIT_MS : DELAY_MS);
      }
      if (state.act === 3 && inRed(was) && !inRed(player) && !player.ghost && !player.held && !moments.has('escape')
        && !pending.some((p) => p.kind === 'escape')) want('escape', player.character, 'hall', now);
      // The kitchen as the lecture starts: if it ends in a ghost, that still is the ghost's moment.
      if (player.held === 'lecture' && was.held !== 'lecture') want('lecture', player.character, 'kitchen', now);
      if (player.locked === 'in' && was.locked !== 'in') want('lecture', player.character, LOCKUP.room, now);
      // The last ghost wins the slot: a later one replaces it.
      if (player.ghost && !was.ghost) ghost(player.character);
    }
    const vote = state.vote;
    if (vote?.result && vote.id !== lastVote) {
      lastVote = vote.id;
      const votes = vote.counts[vote.result] ?? 0;
      const best = moments.get('vote')?.votes ?? pending.find((p) => p.kind === 'vote')?.votes ?? -1;
      const called = state.players.find((p) => p.character === vote.result);
      if (votes > best && called) want('vote', vote.result, roomAt(called), now, { votes, ...(vote.guilty !== undefined ? { guilty: vote.guilty } : {}) });
    }
  }

  function ghost(character: Character) {
    const image = lectures.get(character);
    if (image) moments.set('ghost', { kind: 'ghost', character, image });
  }

  /** The round is over: the last ghost of a lost round shows only in the server's list (that snapshot has no ghosts). */
  function end(state: Snapshot) {
    const last = state.recap?.ghosts?.at(-1);
    if (last && moments.get('ghost')?.character !== last) ghost(last);
  }

  /** The feed whose tile should be copied this frame, if a moment is due. */
  function due(now = performance.now()) {
    const next = pending.find((p) => now >= p.at);
    if (!next) return undefined;
    const index = feeds.findIndex((f) => f.id === next.room);
    return index >= 0 ? index : 0;
  }

  /** Copy the due moment's tile (`region` in the renderer's bottom-up pixels) out of the wall's canvas. */
  function take(source: HTMLCanvasElement, region: Region, now = performance.now()) {
    const index = pending.findIndex((p) => now >= p.at);
    if (index < 0) return;
    const [next] = pending.splice(index, 1);
    const begin = performance.now();
    const image = document.createElement('canvas');
    image.width = STILL.w;
    image.height = STILL.h;
    const top = source.height - region.y - region.h;
    image.getContext('2d')!.drawImage(source, region.x, top, region.w, region.h, 0, 0, STILL.w, STILL.h);
    costs.push(performance.now() - begin);
    if (next.kind === 'lecture') lectures.set(next.character, image);
    else moments.set(next.kind, { kind: next.kind, character: next.character, image, votes: next.votes, guilty: next.guilty });
  }

  /** At most three: the first catch, the vote, the escape (or else the last ghost). */
  function list(): Moment[] {
    const third = moments.get('escape') ?? moments.get('ghost');
    return [moments.get('catch'), moments.get('vote'), third].filter((m): m is Moment => !!m);
  }

  function reset() {
    moments.clear();
    lectures.clear();
    lastVote = 0;
    pending = [];
    previous = undefined;
    costs.length = 0;
  }

  return { observe, end, due, take, list, reset, costs: () => [...costs] };
}
export type Recorder = ReturnType<typeof createRecorder>;

