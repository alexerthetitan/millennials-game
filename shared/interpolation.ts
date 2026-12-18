import { TICK_MS } from './constants.ts';
import type { Snapshot } from './protocol.ts';

// Keep rendering one server interval behind the newest received snapshot.
export function timeline(first: Snapshot) {
  let previous = first;
  let latest = first;
  let arrived = performance.now();
  function sample(now: number): Snapshot {
    const t = Math.min(1, Math.max(0, (now - arrived) / TICK_MS));
    if (t === 1) return latest;
    return {
      ...latest,
      sebi: latest.sebi && previous.sebi ? {
        ...latest.sebi,
        x: previous.sebi.x + t * (latest.sebi.x - previous.sebi.x),
        z: previous.sebi.z + t * (latest.sebi.z - previous.sebi.z),
      } : latest.sebi,
      players: latest.players.map((player) => {
        const from = previous.players.find((p) => p.character === player.character);
        if (!from) return player;
        return { ...player, x: from.x + t * (player.x - from.x), z: from.z + t * (player.z - from.z) };
      }),
    };
  }
  function push(state: Snapshot) {
    previous = sample(performance.now());
    arrived = performance.now();
    latest = state;
  }
  return { push, sample };
}
