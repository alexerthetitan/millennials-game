// M-029: one feed of the camera wall shown large. Step 3: the red room, while a living player is alone in it (the
// couch watches them). Step 4: Sebi on the ceiling, his feed zoomed to the whole screen for 2–3 s. The tile is copied
// out of the wall's canvas right after the wall is drawn (like the recap's stills), so no camera renders twice.
import { feeds } from '../shared/level/cameras.ts';
import { HZ, LOCKUP, SEARCH, SNATCH } from '../shared/constants.ts';
import { RED, type RoomId } from '../shared/level/apartment.ts';
import { hideout } from '../shared/level/hideouts.ts';
import { darkRooms } from '../shared/level/plush.ts';
import { floorOf } from '../shared/level/stairs.ts';
import { controls, ro, roomNames } from '../shared/strings.ro.ts';
import type { Snapshot } from '../shared/protocol.ts';

type Region = { x: number; y: number; w: number; h: number };
export type InsetMode = 'red' | 'zoom' | 'locked';

/** Which feed is shown large right now, if any: the ceiling stare first, then the red room. */
export function insetFor(state: Snapshot): { index: number; mode: InsetMode } | undefined {
  const stare = state.sebi?.ceiling;
  if (stare?.zoom) {
    const index = feeds.findIndex((f) => f.id === stare.room);
    if (index >= 0) return { index, mode: 'zoom' };
  }
  // M-051: Sebi with the thermostat in the hall; the hiding place somebody has just opened.
  const stairs = state.stairs, theme = stairs && floorOf(stairs.floor)?.id, zoom = (room: RoomId) => ({ index: feeds.findIndex((f) => f.id === room), mode: 'zoom' as const });
  if (stairs?.taken?.how === 'snatch' && state.tick < stairs.taken.tick + SNATCH.sayTicks) return zoom('hall');
  if (theme && stairs.done !== undefined && state.tick < stairs.done + SEARCH.lookTicks) return zoom(hideout(theme).room);
  // M-055: somebody is locked in Baia 2: its camera when they have just gone in or throw themselves against the door, else the hall
  // with him in it.
  const jail = state.lockup;
  if (jail?.shut) {
    const inside = state.tick - jail.since < 4 * HZ || jail.bang !== undefined && state.tick - jail.bang < 2 * HZ;
    return { index: feeds.findIndex((f) => f.id === (inside ? LOCKUP.room : 'hall')), mode: 'locked' };
  }
  // Not on the climb: that feed is the stairwell's (M-032).
  if (state.act === 3 && state.red?.inside && !state.stairs) return { index: feeds.findIndex((f) => f.id === RED.door), mode: 'red' };
  return undefined;
}

export function createInset(host: HTMLElement) {
  const box = document.createElement('figure');
  box.className = 'tv-inset';
  box.hidden = true;
  const canvas = document.createElement('canvas');
  const label = document.createElement('figcaption');
  box.append(canvas, label);
  host.append(box);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  let shown: string | undefined;
  /** Copy cost of the last frames (ms), for the TV's budget. */
  let last = 0;

  return {
    /** Every frame, right after the wall was drawn. */
    frame(state: Snapshot, source: HTMLCanvasElement, regions: readonly Region[]) {
      const want = insetFor(state);
      const inside = state.red?.inside;
      const key = want && want.mode + ':' + want.index + ':' + (inside ?? '');
      if (key !== shown) {
        shown = key;
        box.hidden = !want;
        box.className = 'tv-inset' + (want ? ' ' + want.mode : '');
        if (want) label.textContent = want.mode === 'red' ? controls.redInside(inside ? ro.characters[inside] : '') : roomNames[feeds[want.index].id as keyof typeof roomNames] ?? '';
      }
      if (!want) return;
      const region = regions[want.index];
      if (!region) return;
      const begin = performance.now();
      // Half the screen's pixels at most: the copy is scaled up by CSS, a security camera is soft anyway.
      const w = Math.round(source.width * (want.mode === 'zoom' ? .75 : .34)), h = Math.round(w * region.h / region.w);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      // M-056: that camera is gone for a moment.
      if (darkRooms(state).includes(feeds[want.index].id)) ctx.fillRect(0, 0, w, h);
      else ctx.drawImage(source, region.x, source.height - region.y - region.h, region.w, region.h, 0, 0, w, h);
      last = performance.now() - begin;
    },
    cost: () => last,
    dispose() { box.remove(); },
  };
}
