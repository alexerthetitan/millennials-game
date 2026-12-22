// M-039: the one place every scare asks before it hits. The director of M-033 (part B) goes here. What is agreed for Adiță
// (M-052, his scene in the lift before floor 23, the same every round): he has one of the round's 3 places for himself from
// the start and may always hit; from the group's arrival on that landing until the door of 23 opens nothing else may hit
// (`held`, set by the room); his hit restarts the 90 to 180 s gap (count it from the last of `hits`).
/** `adita-post`: the scene after the credits (M-045). The round is over by then: it takes none of the 3 places.
 *  `rats`: they answer a wrong code on floor 3 (M-051): none of the 3 places, but the gap to the next scare counts from them.
 *  `other`: whatever M-033 B brings. */
export type ScareId = 'adita' | 'adita-post' | 'rats' | 'other';
/** How many scares a round has room for, his included. */
export const PLACES = 3;

/** The lobby's "Sperieturi: pornite / oprite" (M-033 builds the switch). Off: his scene plays without the hit. */
export function scaresOn() { return true; }

export class Scares {
  /** This round's hits, by the tick they landed on. */
  readonly hits: { id: ScareId; tick: number }[] = [];
  /** The last landing is his. */
  held = false;
  /** May `id` hit now? */
  mayHit(id: ScareId): boolean {
    return id !== 'other' || !this.held && this.hits.filter((hit) => hit.id === 'other').length < PLACES - 1;
  }
  record(id: ScareId, tick: number) { this.hits.push({ id, tick }); }
}
