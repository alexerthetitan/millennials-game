// Whoever is in the room of a scene besides the chased player is in its picture too: they get out of the way, stand against a wall and are
// afraid. They choose and press nothing. The server walks them (server/bystanders.ts), every screen draws the walk it always draws.
import type { Character } from './constants.ts';
import type { Snapshot } from './protocol.ts';

type Told = Partial<Pick<Snapshot, 'moment'>>;
/** Those of them the server has found a place for. */
export const beside = ({ moment }: Told): readonly Character[] => moment?.kind === 'chase' ? moment.beside ?? [] : [];
export const stoodBy = (who: Character, state: Told) => beside(state).includes(who);
