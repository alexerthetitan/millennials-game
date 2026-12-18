import { PerspectiveCamera, WebGLRenderer } from 'three';
import { metrics } from '../shared/metrics.ts';
import type { Connection } from '../shared/connection.ts';
import { timeline } from '../shared/interpolation.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { controls, monitor } from '../shared/strings.ro.ts';
import { createWorld } from '../shared/world.ts';
import { feeds } from './cameras.ts';
import { createOverlay } from './overlay.ts';

export function startMonitor(app: HTMLElement, first: Snapshot, socket: Connection) {
  app.innerHTML = `<div class="monitor"><canvas id="feeds" aria-label="${monitor.feeds}"></canvas>
    <canvas id="overlay" aria-label="${monitor.time}, ${monitor.temperature}, ${monitor.watch}"></canvas></div>`;
  const canvas = app.querySelector<HTMLCanvasElement>('#feeds')!;
  const overlay = app.querySelector<HTMLCanvasElement>('#overlay')!;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    app.textContent = controls.noGraphics;
    return { update() {}, dispose() {} };
  }
  const stats = metrics(app.querySelector('.monitor')!, socket);
  const clock = timeline(first);
  const world = createWorld(true);
  const paint = createOverlay(overlay);
  const cameras = feeds.map(({ x, z, tx, tz }) => {
    const camera = new PerspectiveCamera(74, 16 / 9, .04, 25);
    camera.position.set(x, 2.48, z);
    camera.lookAt(tx, .66, tz);
    return camera;
  });
  const regions: { x: number; y: number; w: number; h: number }[] = [];
  function resize() {
    const dpr = Math.min(devicePixelRatio, 1, 1920 / innerWidth, 1080 / innerHeight);
    const width = overlay.width = Math.round(innerWidth * dpr);
    const height = overlay.height = Math.round(innerHeight * dpr);
    renderer.setSize(width, height, false);
    feeds.forEach(({ slot }, i) => {
      const column = slot % 3;
      const row = 2 - Math.floor(slot / 3);
      const x = Math.round(column * width / 3);
      const y = Math.round(row * height / 3);
      const w = Math.round((column + 1) * width / 3) - x;
      const h = Math.round((row + 1) * height / 3) - y;
      regions[i] = { x, y, w, h };
      cameras[i].aspect = w / h;
      cameras[i].updateProjectionMatrix();
    });
  }
  resize();
  window.addEventListener('resize', resize);
  renderer.setScissorTest(true);
  renderer.info.autoReset = false;
  let frames = 0;
  renderer.setAnimationLoop((now) => {
    stats?.frame(now);
    const state = clock.sample(now);
    renderer.info.reset();
    world.update(state);
    for (const [index, camera] of cameras.entries()) {
      const { x, y, w, h } = regions[index];
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      world.showRoom(feeds[index].id);
      renderer.render(world.scene, camera);
    }
    paint(state);
    canvas.dataset.frame = String(++frames);
    canvas.dataset.calls = String(renderer.info.render.calls);
  });
  return { update(state: Snapshot) { stats?.snapshot(); clock.push(state); }, dispose() {
    window.removeEventListener('resize', resize);
    renderer.setAnimationLoop(null);
    world.dispose();
    renderer.dispose();
  } };
}
