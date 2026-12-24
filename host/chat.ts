// M-085: which of the players' lines the TV says and writes: those from a room its wall shows.
import { HZ, type Character } from '../shared/constants.ts';
import { placeAt } from '../shared/level/earshot.ts';
import { RED, type RoomId } from '../shared/level/apartment.ts';
import { darkRooms } from '../shared/level/plush.ts';
import { PLAYER_LINES } from '../shared/player-lines.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { playerVoice, ro } from '../shared/strings.ro.ts';
import { feeds } from './cameras.ts';
import { lost } from './focus.ts';

/** These say where Sebi is, or are said right next to him: not while the cameras have lost him (act 3's hunt, M-026). */
const TELLS = ['T1', 'T2', 'T3', 'T5', 'scared', 'ear'];

/** The camera that shows this speaker, if any. The landing's takes the place of the red door's. */
export function feedOf(state: Snapshot, by: Character, id: string): RoomId | undefined {
  const player = state.players.find((p) => p.character === by);
  if (!player || lost(state) && TELLS.includes(PLAYER_LINES[id]?.moment)) return undefined;
  const place = placeAt(player), room = place === 'landing' ? state.stairs && RED.door : place === 'red' ? undefined : place;
  // On the tile of Andrei's room the landing is shown while they are out there.
  if (!room || place === RED.door && state.stairs) return undefined;
  return feeds.some((feed) => feed.id === room) && !darkRooms(state).includes(room) ? room : undefined;
}

/** What is written under the pictures: at least 2 s, unless the line was cut off. */
export function createCaptions() {
  let shown: { n: number; id: string; by: Character; ends: number; until: number }[] = [];
  let latest = 0;
  return (state: Snapshot) => {
    const lines = state.chats ?? [];
    if (state.tick < 2 * HZ && !lines.length) latest = 0;
    for (const { id, n, tick, by } of lines) if (n > latest) {
      latest = n;
      const ends = tick + PLAYER_LINES[id].seconds * HZ;
      shown.push({ n, id, by, ends, until: Math.max(ends + .4 * HZ, tick + 2 * HZ) });
    }
    shown = shown.filter((one) => state.tick < one.until && one.until - state.tick < 60 * HZ && (state.tick >= one.ends - 2 || lines.some((line) => line.n === one.n)));
    return shown.flatMap(({ id, by }) => {
      const room = feedOf(state, by, id);
      return room && playerVoice[id] ? { room, text: ro.characters[by] + ': ' + playerVoice[id] } : [];
    });
  };
}
