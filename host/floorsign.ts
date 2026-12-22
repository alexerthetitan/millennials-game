// M-032 step 4: "ETAJUL N/3" big over the camera wall when the group reaches a floor.
import { HZ } from '../shared/constants.ts';
import { floorOf, HOME, TOP } from '../shared/level/stairs.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { stairwell } from '../shared/strings.ro.ts';

const SHOWN = 4 * HZ;
export function floorName(floor: number) {
  return floor === HOME ? stairwell.home : floor === TOP ? stairwell.almost : stairwell.floor(Math.max(1, floor));
}
export function createFloorSign(host: HTMLElement) {
  const box = document.createElement('div');
  box.className = 'tv-floor';
  box.hidden = true;
  box.setAttribute('role', 'status');
  host.append(box);
  return {
    update(state: Snapshot) {
      const s = state.stairs, show = !!s && s.floor > 0 && state.tick - s.since < SHOWN && s.lift?.from === undefined;
      if (box.hidden === !show) return;
      box.hidden = !show;
      if (!show) return;
      const theme = floorOf(s.floor)?.id, name = document.createElement('strong');
      name.textContent = floorName(s.floor);
      box.replaceChildren(name);
      if (theme || s.looped && s.floor === TOP) {
        const line = document.createElement('span');
        line.textContent = theme ? stairwell.themes[theme] : stairwell.looped;
        box.append(line);
      }
    },
    dispose() { box.remove(); },
  };
}
