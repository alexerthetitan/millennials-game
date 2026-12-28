// M-160: the red door's scene lies between the red room and the climb: on to its end.
import type { Room } from '../server/room.ts';
import { bursting } from '../shared/reddoor/scene.ts';

export function through(room: Room) { for (let n = 0; n < 500 && bursting(room.snapshot().moment); n++) room.tick(); }
