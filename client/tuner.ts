// M-208: the tuning dial of Proprietara's TV, on the screen of whoever is at it. The picture they see is the set itself, from close by (`eye`);
// here is only the knob: a thumb goes round it, on a laptop the mouse, the wheel or A and D. Where it stands goes to the server with every input;
// what comes of it (server/granny.ts) is the snow on the set, its sound, and the waves over the knob.
import * as THREE from 'three';
import { AERIAL } from '../shared/constants.ts';
import { WHOLE } from '../shared/granny/act.ts';
import { SET_SCREEN } from '../shared/granny/furniture.ts';
import type { Point } from '../shared/level/apartment.ts';
import { atAerial } from '../shared/level/items.ts';
import { GRANNY } from '../shared/level/stairs.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { controls, ro, stairwell } from '../shared/strings.ro.ts';
import type { Character } from '../shared/constants.ts';

const text = stairwell.dial, SWEEP = AERIAL.sweep * 180 / Math.PI;
/** The numbers round the knob, as on a radio. */
const NUMBERS = [88, 92, 96, 100, 104, 108], NOTCH = 1 / 15;
/** Seconds of the way from their eyes to the set and back; how fast the keys turn it, a second; what a pixel of the mouse and a notch of its wheel are. */
const GO = .35, KEYS = .55, MOUSE = .0016, WHEEL = .05;
/** Metres before the glass, over its middle, and how far right of it the look goes: the knob is there, the picture beside it. */
const FROM = { far: .68, up: .05, right: .21 };

const at = (deg: number, r: number) => { const a = deg * Math.PI / 180; return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; };

export function tuner(root: HTMLElement, desktop: boolean, on: { closed(): void; notch(): void; busy(text: string): void }) {
  const panel = document.createElement('section');
  panel.id = 'tuner';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', text.title);
  const ticks = [...Array(31)].map((_, i) => { const deg = -SWEEP + i * SWEEP / 15; return `M${at(deg, 78)}L${at(deg, i % 6 ? 83 : 88)}`; }).join('');
  panel.innerHTML = `<svg viewBox="-104 -132 208 224" role="slider" tabindex="-1" aria-label="${text.title}" aria-valuemin="0" aria-valuemax="100">
      <g class="waves">${[1, 2, 3, 4].map((n) => `<path d="M${-7 * n} ${-112 - 1.5 * n}A${10 * n} ${10 * n} 0 0 1 ${7 * n} ${-112 - 1.5 * n}"/>`).join('')}<circle cy="-107" r="3.4"/></g>
      <path class="ticks" d="${ticks}"/>
      ${NUMBERS.map((n, i) => { const [x, y] = at(-SWEEP + i * SWEEP / 2.5, 97).split(' '); return `<text x="${x}" y="${y}">${n}</text>`; }).join('')}
      <g class="knob"><circle r="66"/><path d="${[...Array(36)].map((_, i) => `M${at(i * 10, 58)}L${at(i * 10, 65)}`).join('')}"/><circle class="cap" r="52"/><path class="mark" d="M0-60V-30"/></g>
      <g class="show"><path d="M${at(-42, 42)}A42 42 0 0 1 ${at(42, 42)}"/><path d="M${at(-24, 47)}L${at(-44, 42)}L${at(-28, 31)}M${at(24, 47)}L${at(44, 42)}L${at(28, 31)}"/></g>
    </svg>${desktop ? '<kbd class="less">A</kbd><kbd class="more">D</kbd>' : ''}<button class="done" type="button" aria-label="${text.done}">${desktop ? 'E · ' : ''}${controls.done}</button>`;
  root.append(panel);
  const svg = panel.querySelector('svg')!, knob = panel.querySelector<SVGGElement>('.knob')!, waves = [...panel.querySelectorAll('.waves path')];
  let value = 0, turned = 0, notch = 0, openedAt = 0, finger: { id: number; angle?: number } | undefined, k = 0;
  function draw() {
    knob.setAttribute('transform', `rotate(${(value * SWEEP).toFixed(1)})`);
    svg.setAttribute('aria-valuenow', String(Math.round((value + 1) * 50)));
    // The arrows go once they have found out that it turns.
    panel.classList.toggle('turned', turned > .12);
  }
  /** The waves over the knob; green when the picture is whole. */
  function heard(signal: number) {
    waves.forEach((wave, i) => { wave.setAttribute('opacity', String(Math.max(.16, Math.min(1, signal / WHOLE * 4 - i)))); });
    panel.classList.toggle('whole', signal >= WHOLE);
  }
  function turn(by: number) {
    if (panel.hidden || !by) return;
    const was = value;
    value = Math.max(-1, Math.min(1, value + by));
    turned += Math.abs(value - was);
    const now = Math.round(value / NOTCH);
    if (now !== notch) { notch = now; on.notch(); }
    draw(); // (Where it stands goes out with the next input: twenty a second are enough.)
  }
  function close() { if (panel.hidden) return; panel.hidden = true; finger = undefined; root.classList.remove('tuning'); on.closed(); }
  /** The finger's angle round the knob; none on its very middle, where a hair would be half a turn. */
  function angle(e: PointerEvent) {
    const m = svg.getScreenCTM()!, dx = e.clientX - m.e, dy = e.clientY - m.f;
    return Math.hypot(dx, dy) < 14 * m.a ? undefined : Math.atan2(dx, -dy);
  }
  panel.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    e.preventDefault();
    // (A new finger always takes over: a browser may lose the end of the last one.)
    finger = { id: e.pointerId, angle: angle(e) };
    panel.setPointerCapture(e.pointerId);
  });
  panel.addEventListener('pointermove', (e) => {
    if (finger?.id !== e.pointerId) return;
    const now = angle(e), was = finger.angle;
    finger.angle = now;
    if (now !== undefined && was !== undefined) turn(Math.atan2(Math.sin(now - was), Math.cos(now - was)) / AERIAL.sweep);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) panel.addEventListener(end, (e) => { if (finger?.id === e.pointerId) finger = undefined; });
  // (The finger that opened it is still being lifted.)
  // M-091: on the lift, not on a click: with the other thumb on the knob a phone sends none.
  const done = panel.querySelector('button')!, end = () => { if (performance.now() - openedAt > 350) close(); };
  done.onpointerup = end;
  done.onclick = (e) => { if (!e.detail) end(); };

  // Close by, before the glass.
  const { x, z, yaw, y } = GRANNY.set, world = (dx: number, dy: number, dz: number) => new THREE.Vector3(x + dx * Math.cos(yaw) + dz * Math.sin(yaw), y + dy, z - dx * Math.sin(yaw) + dz * Math.cos(yaw));
  const eye = world(SET_SCREEN.x + FROM.right, SET_SCREEN.y + FROM.up, SET_SCREEN.z + FROM.far), look = world(SET_SCREEN.x + FROM.right, SET_SCREEN.y, SET_SCREEN.z);
  const faces = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, look, new THREE.Vector3(0, 1, 0)));
  return {
    get open() { return !panel.hidden; },
    get value() { return Math.round(value * 1000) / 1000; },
    show(state: Snapshot) {
      const tv = state.stairs?.puzzle;
      if (tv?.kind !== 'adverts') return;
      value = tv.aerial.angle;
      notch = Math.round(value / NOTCH);
      turned = 0;
      openedAt = performance.now();
      panel.hidden = false;
      root.classList.add('tuning');
      heard(tv.signal); // (Not as it was when they left it.)
      draw();
    },
    close,
    /** A laptop's mouse and its wheel. */
    mouse(dx: number) { turn(dx * MOUSE); },
    wheel(dy: number) { turn(Math.sign(dy) * WHEEL); },
    /** `busy`: Sebi has them or is after them, a scene or a vote begins. It also closes when her show does, and when a friend had it first. */
    update(state: Snapshot, pos: Point, me: Character, busy: boolean) {
      if (panel.hidden) return;
      const tv = state.stairs?.puzzle;
      if (busy || tv?.kind !== 'adverts' || tv.tv !== 'show' || tv.granny.act !== 'sit' || state.stairs?.done !== undefined || !atAerial(pos, .1)) { close(); return; }
      if (tv.aerial.by && tv.aerial.by !== me && performance.now() - openedAt > 400) { close(); on.busy(text.busy(ro.characters[tv.aerial.by])); return; }
      heard(tv.signal);
    },
    /** Every frame. `way`: what the keys say, -1 to 1. The camera goes to the set and back. True: it is not at their own eyes. */
    frame(camera: THREE.PerspectiveCamera, span: number, way: number, off: boolean) {
      if (!panel.hidden && way) turn(way * KEYS * span);
      k = off ? 0 : Math.max(0, Math.min(1, k + (panel.hidden ? -1 : 1) * span / GO));
      if (!k) return false;
      const s = k * k * (3 - 2 * k);
      camera.position.lerp(eye, s);
      camera.quaternion.slerp(faces, s);
      return true;
    },
    dispose() { panel.remove(); root.classList.remove('tuning'); },
  };
}
