// M-030 step 11: the game modes the TV offers before it makes a room. One today ("Dă Căldura!"); a later minigame adds
// its own card here with its own player count and length.
export interface Mode {
  id: 'heat';
  /** Fewest and most connected players a round of it takes (the lobby's START and the character picks). */
  min: number;
  max: number;
  /** The player count it is made for (shown on the card), and about how long a round takes. */
  best: [number, number];
  minutes: [number, number];
}

// Solo still plays (M-030 step 1 paces one player too): `min` 1, the card says 2–4 as it is made for.
export const MODES: readonly Mode[] = [{ id: 'heat', min: 1, max: 4, best: [2, 4], minutes: [20, 30] }];
export const modeById = (id: unknown) => MODES.find((mode) => mode.id === id);
