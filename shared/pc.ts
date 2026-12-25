// M-073: Marică's PC in the room: with somebody at it the monitor shows what they have on their own screen (client/pc.ts), and
// throws a little light on the desk. A small canvas, drawn again only when something on it changed.
import * as THREE from 'three';
import { ICONS, type TipId } from './level/items.ts';
import { PC } from './constants.ts';
import type { PcView, Snapshot } from './protocol.ts';
import { drawCracks, drawDead, LAST } from './cracks.ts';
import { pcText as text } from './strings.ro.ts';

/** M-110: a tip: the item, where it goes, what comes of it. No words. */
export const TIP_ROWS: Record<TipId, { parts: string[]; gives: string }> = {
  cheie: { parts: [ICONS.cheie, '♨️'], gives: '🔥🔥' }, ulei: { parts: [ICONS.ulei, '👣'], gives: '💫' }, siguranta: { parts: [ICONS.siguranta, '⚡'], gives: '💡😵' },
};
export const PC_COLOURS = { desktop: '#14304a', bar: '#0b1c2c', barText: '#dfe9f2', window: '#f4f1ea', title: '#ffd23f', text: '#17212b', line: '#d9d2c3', sign: '#6b6456', next: '#8c8474', wait: '#b9b1a1' };

export interface PcRow { parts: string[]; gives: string; /** Nobody has opened this one; `next`: it has the button. */ shut?: boolean; next?: boolean }
/** The three rows, open ones first. */
export function pcRows(view: Pick<PcView, 'open' | 'more'>): PcRow[] {
  return Array.from({ length: PC.hints }, (_, i) => {
    const tip = view.open[i];
    if (tip) return TIP_ROWS[tip];
    return { parts: ['?', '?'], gives: '', shut: true, next: view.more && i === view.open.length };
  });
}
export const pcLeft = (view: Pick<PcView, 'open'>) => text.left[PC.hints - view.open.length];

/** M-096: how far the glass is gone. */
export const crackStep = (view: Pick<PcView, 'open' | 'spent'>) => view.spent ? LAST : Math.min(LAST - 1, view.open.length);

const W = 1600, H = 900, SIZE = 640;
const FONT = 'Nunito, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
function draw(ctx: CanvasRenderingContext2D, view: PcView) {
  const C = PC_COLOURS;
  const put = (what: string, x: number, y: number, size: number, colour: string, weight = 900, align: CanvasTextAlign = 'left') => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.fillText(what, x, y);
    return ctx.measureText(what).width;
  };
  const box = (x: number, y: number, w: number, h: number, r: number | number[], colour: string) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  ctx.setTransform(SIZE / W, 0, 0, SIZE / W, 0, 0);
  ctx.textBaseline = 'middle';
  box(0, 0, W, H, 0, C.desktop);
  box(0, H - 64, W, 64, 0, C.bar);
  put(text.bar, 28, H - 30, 30, C.barText, 700);
  put(text.clock, W - 28, H - 30, 30, C.barText, 700, 'right');
  box(130, 52, 1340, 744, 14, C.window);
  box(130, 52, 1340, 84, [14, 14, 0, 0], C.title);
  put(text.title, 164, 96, 42, C.text);
  put(pcLeft(view), 1436, 96, 42, C.text, 900, 'right');
  pcRows(view).forEach((row, i) => {
    const y = 136 + 220 * i, mid = y + 112;
    if (i) box(130, y, 1340, 3, 0, C.line);
    if (row.shut) {
      put(row.parts.join(' + '), 174, mid, 100, row.next ? C.next : C.wait);
      if (row.next) { box(1176, mid - 52, 250, 104, 16, C.text); put(text.open, 1301, mid + 4, 48, C.title, 900, 'center'); }
      return;
    }
    let x = 174;
    row.parts.forEach((part, k) => { if (k) x += put('+', x, mid, 72, C.sign, 800) + 26; x += put(part, x, mid, 112, C.text) + 26; });
    put('=', 1426 - put(row.gives, 1426, mid, 112, C.text, 900, 'right') - 26, mid, 72, C.sign, 800, 'right');
  });
  drawCracks(ctx, W, H, crackStep(view));
}

/** The monitor's glass, as measured in the model before any layout: a layout that moves the desk takes it along. */
const PANEL = { w: .6, h: .3375, x: 4.944, y: 1.085, z: 11.503 }, DESK = 'gamingDesk';
/** M-096: Andrei's laptop: its lid leans over the keys. */
const LAPTOP = { w: .318, h: .208, x: 4.47, y: .877, z: 8.3485, tilt: .262, desk: 'andreiDesk' };

export function createPc() {
  // Pages only (the node tests stub a bare document).
  const ctx = typeof document !== 'undefined' && !!document.body && typeof HTMLCanvasElement !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE * H / W }).getContext('2d') : null;
  if (!ctx) return { attach() {}, update() {}, prepare() {}, dispose() {} };
  // The colour space and the map from the start: another one mid-round would be another shader.
  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  glass.position.set(PANEL.x, PANEL.y, PANEL.z);
  glass.rotation.y = -Math.PI / 2;
  // Its light on the desk top in front of it: black at the edges, added.
  const glow = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), soft = glow.getContext('2d')!;
  const fade = soft.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#5a7486'); fade.addColorStop(.5, '#22303a'); fade.addColorStop(1, '#000');
  soft.fillStyle = fade;
  soft.fillRect(0, 0, 64, 64);
  const light = new THREE.CanvasTexture(glow);
  light.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(.36, .8), new THREE.MeshBasicMaterial({ map: light, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55 }));
  pool.position.set(PANEL.x - .2, .765, PANEL.z);
  pool.rotation.x = -Math.PI / 2;
  const both = new THREE.Group();
  both.name = 'pc-screen';
  both.add(glass, pool);
  both.visible = false;
  // M-096: Andrei's, only once it is broken.
  const small = Object.assign(document.createElement('canvas'), { width: 512, height: 322 });
  drawDead(small.getContext('2d')!, small.width, small.height, 'andrei');
  const web = new THREE.CanvasTexture(small);
  web.colorSpace = THREE.SRGBColorSpace;
  web.anisotropy = 4;
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(LAPTOP.w, LAPTOP.h), new THREE.MeshBasicMaterial({ map: web, toneMapped: false }));
  lid.name = 'laptop-broken';
  lid.rotation.set(LAPTOP.tilt, Math.PI, 0, 'YXZ');
  lid.position.set(LAPTOP.x, LAPTOP.y - .002 * Math.sin(LAPTOP.tilt), LAPTOP.z - .002);
  lid.visible = false;
  let shown = '';
  // The first picture may come before its letters.
  void document.fonts?.load(`900 42px Nunito`, 'a\u0103').then(() => { shown = ''; }).catch(() => {});
  return {
    attach(root: THREE.Object3D) {
      // The desk hangs in a group of its own that a layout moves (arrangeModel): inside it everything is where it was measured.
      let desk: THREE.Object3D | undefined, other: THREE.Object3D | undefined;
      root.traverse((node) => { if (node.userData?.furniture === DESK) desk ??= node; if (node.userData?.furniture === LAPTOP.desk) other ??= node; });
      other?.parent?.add(lid);
      lid.updateMatrixWorld(true);
      desk?.parent?.add(both);
      both.updateMatrixWorld(true);
    },
    update(state: Snapshot) {
      const view = state.phase === 'playing' ? state.pc : undefined;
      const smashed = state.phase === 'playing' ? state.smashed ?? [] : [], dead = !view && smashed.includes('marica');
      lid.visible = smashed.includes('andrei');
      both.visible = !!view || dead;
      // Broken, it lights nothing.
      pool.visible = !dead;
      const key = view ? view.open.join() + view.more + crackStep(view) : dead ? 'dead' : shown;
      if (key === shown) return;
      shown = key;
      if (view) draw(ctx, view); else { ctx.setTransform(1, 0, 0, 1, 0, 0); drawDead(ctx, ctx.canvas.width, ctx.canvas.height, 'marica'); }
      texture.needsUpdate = true;
    },
    /** world.prepare(): drawn once while every shader is compiled. */
    prepare() { if (both.parent) both.visible = true; if (lid.parent) lid.visible = true; },
    dispose() {
      both.removeFromParent();
      lid.removeFromParent();
      web.dispose();
      for (const mesh of [glass, pool, lid]) { mesh.geometry.dispose(); mesh.material.dispose(); }
      texture.dispose();
      light.dispose();
    },
  };
}
