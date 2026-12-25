// M-051: where the thermostat is not: the hiding place of each floor of the climb. The same sign marks all three (frost, a
// cold light, a click); one of them is a door, two are pieces of furniture, so they follow the layout. Pure.
import { doors, furniture, TV_OFF, type Point, type RoomId } from './apartment.ts';
import { containerById, frontPoint } from './items.ts';
import { PADLOCK, SEARCHED, type Floor } from './stairs.ts';

/** A place on a surface facing `normal`: its middle, how wide and how high. */
export interface Panel extends Point { y: number; w: number; h: number; normal: Point }
export interface Hideout {
  /** The room it opens in: the TV cuts there. */
  room: RoomId;
  /** Where the sign is, seen from outside, and the light at its foot. */
  sign: Panel; from: RoomId;
  /** Inside: the pale mark with the two screw holes, and Sebi's note. */
  mark: Panel; note: Panel;
}
const NOTE = { w: .15, h: .15 }, MARK = { w: .12, h: .16 };

export function hideout(theme: Floor['id']): Hideout {
  if (theme === 'unicorn') {
    const { box } = doors.find((door) => door.id === 'bath')!, normal = { x: 0, z: 1 }, wall = { x: -1, z: 0 };
    return { room: 'bath', from: 'hall', sign: { x: box.x + box.w / 2, y: 1.02, z: box.z + box.d, w: box.w - .04, h: 2, normal },
      // M-109: there an old clock hangs in its place.
      mark: { x: 6.67, y: 1.52, z: 3.3, normal: wall, w: .3, h: .3 }, note: { x: 6.67, y: 1.26, z: 3.33, normal: wall, ...NOTE } };
  }
  // Bunica's is the whole TV unit, not one bank of its drawers.
  const bank = containerById(theme === 'bunica' ? SEARCHED : PADLOCK)!, c = theme === 'bunica' ? { ...bank, box: furniture.find((f) => f.id === SEARCHED)!.box } : bank;
  const { front: normal, box } = c, along = normal.x ? box.d : box.w, off = theme === 'bunica' ? TV_OFF / along : 0, middle = frontPoint(c, .5 + off);
  const at = (t: number, y: number, size: { w: number; h: number }): Panel => ({ ...frontPoint(c, t), y, normal, ...size });
  const high = (c.low + c.high) / 2, tall = Math.min(1, (c.high - c.low) / .2);
  return { room: c.room, from: c.room, sign: { ...middle, y: c.high / 2 + .04, normal, w: along * .96, h: c.high },
    // The items lie right of the middle.
    mark: at(c.style === 'doors' ? .14 : .5 + off - .228 / along, c.style === 'doors' ? high - .1 : high, { w: MARK.w * tall, h: MARK.h * tall }),
    note: at(c.style === 'doors' ? .3 : .5 + off - .399 / along, c.style === 'doors' ? high - .1 : high, NOTE) };
}
