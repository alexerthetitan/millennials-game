// M-073: Marică's PC in the room: with somebody at it the monitor shows the little game they play (M-125, client/pc.ts), and throws a
// little light on the desk. A small canvas. The others see a game, not their very one: nobody can tell from there.
import * as THREE from 'three';
import { painter, peopleOf } from './arcade/draw.ts';
import { H, W } from './arcade/flat.ts';
import { Arcade } from './arcade/game.ts';
import { HZ } from './constants.ts';
import type { Snapshot } from './protocol.ts';
import { drawDead } from './cracks.ts';

/** The monitor's pixels to each of the game's; its pictures, ticks apart. */
const BIG = 2, EVERY = HZ / 5;

/** The monitor's glass, as measured in the model before any layout: a layout that moves the desk takes it along. */
const PANEL = { w: .6, h: .3375, x: 4.944, y: 1.085, z: 11.503 }, DESK = 'gamingDesk';
/** M-096: Andrei's laptop: its lid leans over the keys. */
const LAPTOP = { w: .318, h: .208, x: 4.47, y: .877, z: 8.3485, tilt: .262, desk: 'andreiDesk' };

export function createPc() {
  // Pages only (the node tests stub a bare document).
  const ctx = typeof document !== 'undefined' && !!document.body && typeof HTMLCanvasElement !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: W * BIG, height: H * BIG }).getContext('2d') : null;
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
  let shown = '', game: Arcade | undefined, paint: ReturnType<typeof painter> | undefined, pixels: HTMLCanvasElement | undefined;
  function play(tick: number) {
    const key = 'on' + Math.floor(tick / EVERY);
    if (key === shown) return false;
    shown = key;
    if (!game || game.wonUntil) game = new Arcade();
    for (let i = 0; i < 6; i++) game.tick(EVERY / HZ / 6, game.bot());
    game.sounds.length = 0;
    paint ??= painter(() => document.createElement('canvas'));
    pixels ??= Object.assign(document.createElement('canvas'), { width: W, height: H });
    paint(pixels.getContext('2d', { willReadFrequently: true })!, { time: game.time, people: peopleOf(game), open: game.open });
    ctx!.imageSmoothingEnabled = false;
    ctx!.drawImage(pixels, 0, 0, W * BIG, H * BIG);
    return true;
  }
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
      if (view) { if (play(state.tick)) texture.needsUpdate = true; return; }
      game = undefined;
      if (!dead || shown === 'dead') return;
      shown = 'dead';
      drawDead(ctx, ctx.canvas.width, ctx.canvas.height, 'marica');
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
