// M-039: the one place every scare asks before it hits. The director of M-033 goes here: it will hold the round's hits
// and their gaps. What is agreed for Adiță: he is the only scare allowed on the landing; he takes one of the round's 3
// places; his hit restarts the 90 to 180 s gap; nothing else may hit in the 90 s before him.
/** `adita-post`: the scene after the credits (M-045). The round is over by then: it takes none of the 3 places. */
export type ScareId = 'adita' | 'adita-post';

/** The lobby's "Sperieturi: pornite / oprite" (M-033 builds the switch). Off: always the quiet ending. */
export function scaresOn() { return true; }

export class Scares {
  /** This round's hits, by the tick they landed on. */
  readonly hits: { id: ScareId; tick: number }[] = [];
  /** May `id` hit now? */
  mayHit(_id: ScareId): boolean { return true; }
  record(id: ScareId, tick: number) { this.hits.push({ id, tick }); }
}
