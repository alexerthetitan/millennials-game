// The flat's doors on both screens: each leaf hangs from its hinge and swings (shared/level/swing.ts). The server only
// knows open or shut (`closed`); TV and phones run the same swing from the same snapshots.
import * as THREE from 'three';
import { LOCKUP } from './constants.ts';
import { DOOR_ROOMS, RED, type RoomId } from './level/apartment.ts';
import { RADIUS } from './level/motion.ts';
import { fromHinge, hinges, inSweep, SLAM_MS, SWING_MS } from './level/swing.ts';
import type { Snapshot } from './protocol.ts';
import { FILM_DOOR } from './vermin.ts';

/** A leaf waits this long for somebody stepping out of its way. */
const WAIT_MS = 500, SLIM = .06;
/** After a slam the leaf rattles in its frame: radians, milliseconds. */
const RATTLE = .03, RATTLE_MS = 260;
/** M-055: forced from inside, it jumps further. */
const SHOVE = .055;
/** M-130: a fist on it. */
const KNOCK = .009;
/** M-115a: in the film camera's picture it swings this much wider, out past the edge, and is gone only there. */
const WIDER = 1.25;

interface Door { id: string; pivot: THREE.Group; leaf: THREE.Object3D; turn: number; /** 0 shut … 1 open. */ t: number; open: boolean; since: number; slam: boolean; rattle: number; shove?: boolean; knocked?: boolean; /** The film camera has the picture: clear(). */ filmed?: boolean }

export function createDoors(leaves: ReadonlyMap<string, THREE.Object3D>, parent: THREE.Object3D) {
  const list: Door[] = [];
  for (const [id, leaf] of leaves) {
    const h = hinges.get(id);
    if (!h) continue;
    leaf.visible = true;
    leaf.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(leaf), middle = box.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.name = 'swing__' + id;
    // The leaf was modelled with its hinge at the low end; both faces are alike, so half a turn hangs it from the other.
    if (h.along.x + h.along.z < 0) {
      const half = new THREE.Group();
      half.position.copy(middle);
      parent.add(half);
      half.updateWorldMatrix(true, false);
      half.attach(leaf);
      half.rotation.y = Math.PI;
      half.updateWorldMatrix(true, true);
      parent.attach(leaf);
      half.removeFromParent();
    }
    pivot.position.set(h.x, 0, h.z);
    parent.add(pivot);
    pivot.updateWorldMatrix(true, false);
    pivot.attach(leaf);
    // The model's nodes keep a fixed matrix; only the pivot turns.
    leaf.updateMatrix();
    // Rotation about y that takes `along` to `out`.
    const turn = h.max * Math.sign(h.along.z * h.out.x - h.along.x * h.out.z);
    list.push({ id, pivot, leaf, turn, t: 0, open: false, since: -Infinity, slam: false, rattle: 0 });
  }
  let last: number | undefined, floor: number | undefined, bang: number | undefined, filmed = false;

  const smooth = THREE.MathUtils.smoothstep;
  const pose = (d: Door, angle: number) => {
    const h = hinges.get(d.id)!, turned = Math.abs(d.turn) * angle;
    d.pivot.rotation.y = d.turn * angle;
    const slip = h.tuck * (smooth(angle, 0, .07) - smooth(angle, .42, .7)), c = Math.cos(turned) * slip, s = Math.sin(turned) * slip;
    d.pivot.position.set(h.x - h.along.x * c - h.out.x * s, 0, h.z - h.along.z * c - h.out.z * s);
  };
  /** Where it is drawn: as it swings (eased), or wider for the film camera. */
  const wide = (d: Door) => eased(d) * (d.filmed ? WIDER : 1);
  /** M-115b: pushed in from behind by so many radians, though it is shut. */
  const leant = new Map<string, number | undefined>();
  const eased = (d: Door) => d.slam ? 1 - (1 - d.t) ** 2 : d.t * d.t * (3 - 2 * d.t);

  /** `now`: the round's clock (it stands still in a pause). */
  function update(state: Pick<Snapshot, 'closed' | 'players' | 'sebi' | 'stairs' | 'slam' | 'lockup'> & Pick<Partial<Snapshot>, 'moment'>, now: number, film = false) {
    const dt = last === undefined ? 0 : now - last;
    // The first picture, a page that slept, another floor of the climb: the doors just stand as they are.
    const jump = last === undefined || dt > 1000 || dt < 0 || state.stairs?.floor !== floor || film !== filmed;
    last = now;
    floor = state.stairs?.floor;
    // M-130: in a chase with a place of its own they stand where the leaf has room, and it flies open: only what it would really touch stops it.
    const thick = state.moment?.kind === 'chase' && state.moment.stand ? SLIM : RADIUS;
    filmed = film;
    const bodies = [...state.players.filter((p) => !p.hidden && !p.ghost), ...state.sebi && !state.sebi.away && !state.sebi.ceiling ? [state.sebi] : []];
    const shoved = state.lockup?.shut && state.lockup.bang !== undefined && state.lockup.bang !== bang;
    bang = state.lockup?.bang;
    for (const d of list) {
      // M-108: the red door lets Sebi out; it stays shut in `closed`.
      const open = !state.closed.includes(d.id) || d.id === RED.door && state.sebi?.door === 'red' || filmed && d.id === FILM_DOOR;
      if (jump) { Object.assign(d, { open, t: open ? 1 : 0, rattle: 0 }); pose(d, wide(d)); if (leant.get(d.id) === undefined) continue; }
      if (open !== d.open) {
        Object.assign(d, { open, since: now, slam: !open && state.slam === d.id, rattle: 0 });
        // The two kinds of swing ease differently: start from the angle it stands at.
        if (d.slam) d.t = 1 - Math.sqrt(1 - Math.min(1, Math.abs(d.pivot.rotation.y / d.turn)));
      }
      const goal = open ? 1 : 0;
      if (d.t !== goal) {
        const before = d.t, step = dt / (d.slam ? SLAM_MS : SWING_MS);
        d.t = open ? Math.min(1, d.t + step) : Math.max(0, d.t - step);
        // Nobody is swept through: the leaf stops at a body until it has stepped aside.
        if (now - d.since < WAIT_MS && !d.slam && bodies.some((at) => hits(d, at, before, thick))) d.t = before;
        if (!d.t && d.slam) Object.assign(d, { rattle: now, shove: false, knocked: false });
      } else if (shoved && d.id === LOCKUP.room && !open) Object.assign(d, { rattle: now, shove: true, knocked: false });
      const shake = d.rattle && now - d.rattle < RATTLE_MS ? 1 - (now - d.rattle) / RATTLE_MS : 0;
      // (Held at 0 it is shut: the swing that went on behind it is over too, else it stood open again as it is let go.)
      const by = leant.get(d.id);
      if (by === 0) d.t = 0;
      if (by) { pose(d, 0); d.pivot.rotation.y = Math.sign(d.turn) * by; continue; }
      pose(d, wide(d) + (shake ? (d.shove ? SHOVE : d.knocked ? KNOCK : RATTLE) * shake * Math.abs(Math.sin((now - d.rattle) / 28)) : 0));
    }
  }
  /** Is this body between the leaf's last place and its next one? */
  function hits(d: Door, at: { x: number; z: number }, before: number, thick: number) {
    if (!inSweep(d.id, at, thick)) return false;
    const { distance, angle } = fromHinge(d.id, at), half = Math.asin(Math.min(1, thick / distance)), max = Math.abs(d.turn);
    const next = eased(d) * max, was = before * before * (3 - 2 * before) * max;
    return d.open ? next > angle - half && was < angle : next < angle + half && was > angle;
  }

  return {
    update,
    /** M-130: it trembles under a fist, while it is shut. */
    knock(id: string, now: number) { for (const d of list) if (d.id === id && !d.open && now - d.rattle > 120) Object.assign(d, { rattle: now, shove: false, knocked: true }); },
    /** Before `update`: it stands by so many radians, 0: held shut; undefined: no longer held. */
    lean(id: string, by: number | undefined) { leant.set(id, by); },
    /** Stand still at once: 0 shut, 1 open. */
    set(id: string, t: number) { for (const d of list) if (d.id === id) { d.t = t; d.open = t > .5; pose(d, t); } },
    /** M-203: does it fill its frame in this picture (nothing is seen past it)? */
    shut: (id: string) => list.some((d) => d.id === id && !d.open && d.t === 0 && d.pivot.rotation.y === 0 && d.pivot.visible && d.leaf.visible),
    /** A TV feed draws only the doors of the rooms in its picture. */
    show(seen: ReadonlySet<RoomId>) { for (const d of list) d.pivot.visible = DOOR_ROOMS.get(d.id)!.some((room) => seen.has(room)); },
    /** M-115a: a wide open leaf that stands in the film camera's picture, out of it (and back). */
    /** M-197: something on the leaf, placed as the door is shut: it swings with it, and is gone where the leaf is. */
    hang(id: string, it: THREE.Object3D) {
      const d = list.find((door) => door.id === id);
      if (!d) return;
      pose(d, 0); d.pivot.updateWorldMatrix(true, true); d.leaf.attach(it); pose(d, wide(d));
    },
    clear(id: string, on: boolean) { for (const d of list) if (d.id === id) { if (on !== !!d.filmed) { d.filmed = on; pose(d, wide(d)); } d.leaf.visible = !(on && d.t === 1); } },
    ids: list.map((d) => d.id),
  };
}
export type Doors = ReturnType<typeof createDoors>;
