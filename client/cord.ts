// M-210 (Xer): the string on her chair is pulled down with the finger, like a cord. The finger lies on the string itself or on the button,
// which is then the cord's handle and goes down with it; on a laptop the wheel or a swipe on the trackpad pulls it (E or the mouse button held, and the mouse, do too). How far down it is
// goes to the server with every input; what comes of it (server/granny.ts) is the key's way and her temper.
import * as THREE from 'three';
import { GRANNY } from '../shared/level/stairs.ts';

/** The way down: a part of the screen's height, and pixels of a laptop's mouse. */
const WAY = .28, MOUSE = 240, WHEEL = 320;
/** Milliseconds: a wheel that says nothing for `rest` has let go; pulled all the way it lets go after `full`, however long a trackpad runs on. */
const REST = 220, FULL = 180;
/** How near the string a finger must land, in screen heights. */
const NEAR = .1;
/** The string as it hangs (shared/granny/parlour.ts). */
const { lap, arm, lock } = GRANNY.string;
const LINE = [[lap.x, lap.y, lap.z], [arm.x, arm.y, arm.z], [arm.x - .04, .5, arm.z + .12], [(arm.x + lock.x) / 2, .3, (arm.z + lock.z) / 2], [lock.x, .32, lock.z - .16], [lock.x, lock.y, lock.z]].map(([x, y, z]) => new THREE.Vector3(x, y, z));

/** What a wheel's turns come to. `by`: the last way it went; `spent`: this swipe is over and only runs out. */
export function wheeling() {
  let sign = 0, last = -Infinity, fullAt: number | undefined, at = 0, spent = false;
  return {
    /** Which way is down differs from one computer to the next (natural scrolling): a swipe's first way is, back is up. */
    turn(dy: number, now: number) {
      if (now - last > REST) { sign = Math.sign(dy); at = 0; fullAt = undefined; spent = false; }
      last = now;
      if (!spent) at = Math.max(0, Math.min(1, at + dy * sign / WHEEL));
      if (at >= 1) fullAt ??= now; else fullAt = undefined;
      return at;
    },
    /** Has it let go? */
    over(now: number) {
      if (now - last <= REST && !(fullAt !== undefined && now - fullAt > FULL)) return false;
      at = 0; spent = true; fullAt = undefined;
      return true;
    },
    get spent() { return spent; },
  };
}

export function cord(root: HTMLElement) {
  let from: number | undefined, at = 0;
  const draw = () => { root.style.setProperty('--cord', at.toFixed(3)); root.classList.toggle('corded', from !== undefined); };
  const p = new THREE.Vector3(), eye = new THREE.Vector3();
  return {
    get held() { return from !== undefined; },
    /** 0 where it was taken, 1 all the way down. */
    get value() { return Math.round(at * 1000) / 1000; },
    /** Is `x`, `y` on the string as `camera` shows it? */
    hit(camera: THREE.PerspectiveCamera, x: number, y: number) {
      const { left, top, width, height } = root.getBoundingClientRect();
      const line = LINE.flatMap((v) => eye.copy(v).applyMatrix4(camera.matrixWorldInverse).z > -.05 ? [] : [(p.copy(v).project(camera), { x: left + (p.x + 1) / 2 * width, y: top + (1 - p.y) / 2 * height })]);
      return line.some((b, i) => {
        const a = line[Math.max(0, i - 1)], dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(x - a.x - dx * k, y - a.y - dy * k) < NEAR * height;
      });
    },
    take(y: number) { from = y; at = 0; draw(); },
    move(y: number) {
      if (from === undefined) return;
      const way = root.clientHeight * WAY;
      at = Math.max(0, Math.min(1, (y - from) / way));
      // Past either end the finger takes its start along: back up it gives at once.
      from = y - at * way;
      draw();
    },
    mouse(dy: number) { if (from === undefined) return; at = Math.max(0, Math.min(1, at + dy / MOUSE)); draw(); },
    /** Straight to so far down (the wheel). */
    set(to: number) { if (from === undefined) return; at = to; draw(); },
    drop() { if (from === undefined) return; from = undefined; at = 0; draw(); },
  };
}
