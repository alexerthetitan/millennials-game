// M-108: from 16 °C until he tears the thermostat away, Sebi is out of the flat and comes for visits. By which door he comes
// says through which rooms he then goes, always the same ones; he leaves through the front door. When he comes: server/visits.ts.
import { doors, frontDoor, landmarks, RED, type Point, type RoomId } from './level/apartment.ts';
import type { SebiSnapshot } from './protocol.ts';

/** The front door's lock, the red door's creak, the knocking in the bathroom's pipes. */
export type Way = 'front' | 'red' | 'pipes';

const red = doors.find((door) => door.id === RED.door)!.box;
/** `at`: where its sign is heard, and where he comes out. */
export const WAYS: Record<Way, { at: Point; rooms: readonly RoomId[] }> = {
  front: { at: { x: frontDoor.x + frontDoor.w / 2, z: frontDoor.z }, rooms: ['gaming', 'bath2', 'kitchen'] },
  red: { at: { x: red.x + red.w / 2, z: red.z + red.d / 2 }, rooms: ['kitchen', 'living', 'sebi'] },
  pipes: { at: { ...landmarks.patrol.bath }, rooms: ['bath', 'sebi', 'living'] },
};

/** Whose light flickers while he is on his way. */
export const SIGN_ROOMS: Record<Way, RoomId> = { front: 'hall', red: 'hall', pipes: 'bath' };

/** The horror act's hunt: the cameras do not show him (M-026). On a visit only while he is after somebody. */
/** (M-182: nor while he waits at the place of the next scene.) */
export const offCameras = (sebi: Pick<SebiSnapshot, 'cycle' | 'way' | 'state' | 'lurks'> | undefined) =>
  !!sebi?.lurks || sebi?.cycle?.phase === 'hunt' && (!sebi.way || sebi.state === 'EjectPlayer');
