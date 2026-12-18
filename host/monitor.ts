import { ACESFilmicToneMapping, PerspectiveCamera, WebGLRenderer } from 'three';
import { startApartment } from '../shared/level/loading.ts';
import { pickQuality, shouldStepDown, STEP_DOWN, type Quality } from './quality.ts';
import { createPost } from './post.ts';
import { metrics } from '../shared/metrics.ts';
import type { Connection } from '../shared/connection.ts';
import { timeline } from '../shared/interpolation.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { controls, monitor } from '../shared/strings.ro.ts';
import { createWorld } from '../shared/world.ts';
import { feeds } from './cameras.ts';
import { CAMERA } from '../shared/level/cameras.ts';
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
  renderer.toneMapping = ACESFilmicToneMapping;
  // ACES at exposure 1 (three scales by 1/0.6 before the curve): with the environment's diffuse term off on baked
  // surfaces this lands close to the phone's untone-mapped look.
  renderer.toneMappingExposure = 1;
  // Quality preset: ?quality=high|medium|low, else auto (starts high, steps down while the TV runs under 50 fps).
  let quality: Quality = pickQuality(location.search);
  const auto = !new URLSearchParams(location.search).has('quality');
  canvas.dataset.quality = quality.name;
  // Shaders and lightmaps go up front while the loading bar is still the excuse, not mid-round.
  let ready = false;
  void startApartment('tv', renderer, world, app.querySelector('.monitor')!)
    .then(() => world.prepare(renderer, cameras[0], quality.post || quality.stride > 1 ? post.target : null)).finally(() => { ready = true; });
  // Static apartment: matrices are updated once per frame below, not once per feed by every render() call.
  world.scene.matrixWorldAutoUpdate = false;
  const post = createPost(renderer);
  const paint = createOverlay(overlay);
  const cameras = feeds.map(({ x, z, tx, tz }) => {
    const camera = new PerspectiveCamera(CAMERA.fov, CAMERA.aspect, .04, 25);
    camera.position.set(x, CAMERA.height, z);
    camera.lookAt(tx, CAMERA.aimHeight, tz);
    return camera;
  });
  const regions: { x: number; y: number; w: number; h: number }[] = [];
  let full = true;
  let wasOffscreen = false;
  function resize() {
    // Each feed is a third of the screen; the preset scales the internal resolution of all eight.
    const dpr = Math.min(devicePixelRatio, 1, 1920 / innerWidth, 1080 / innerHeight) * quality.scale;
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
    post.setSize(width, height, cameras[0], regions[0].h);
    // 3: only AO reads the depth buffer; skip resolving it on the presets without post.
    post.target.resolveDepthBuffer = quality.post;
    full = true; // setSize disposed the target: every tile must be drawn again before any is skipped
  }
  resize();
  window.addEventListener('resize', resize);
  renderer.setScissorTest(true);
  renderer.info.autoReset = false;
  let frames = 0;
  let windowStart = 0, settledAt = 0, previous = 0;
  const window_: number[] = [];
  renderer.setAnimationLoop((now) => {
    stats?.frame(now);
    // Auto preset: 3 s windows of frame times; a slow or hitchy window (shouldStepDown) steps down once, never back
    // up mid-round. Only once the realistic apartment is in, compiled and settled: loading stalls are not the TV.
    if (world.model && ready && !settledAt) settledAt = now;
    if (auto && settledAt && now - settledAt > 2000) {
      if (!windowStart) windowStart = now;
      else window_.push(now - previous);
      if (now - windowStart > STEP_DOWN.windowMs) {
        if (shouldStepDown(window_) && quality.lower) {
          quality = quality.lower;
          canvas.dataset.quality = quality.name;
          resize();
        }
        windowStart = now;
        window_.length = 0;
      }
    }
    previous = now;
    const state = clock.sample(now);
    renderer.info.reset();
    world.update(state);
    world.scene.updateMatrixWorld();
    // Through the HDR target whenever there is post or a half-rate wall (the screen buffer is not kept between
    // frames); straight to the screen only for the blockout.
    const offscreen = !!world.model && (quality.post || quality.stride > 1);
    if (offscreen !== wasOffscreen) { wasOffscreen = offscreen; full = true; }
    for (const [index, camera] of cameras.entries()) {
      if (offscreen && !full && (index + frames) % quality.stride) continue;
      const { x, y, w, h } = regions[index];
      if (offscreen) {
        // A bound render target draws with its own viewport/scissor, not the renderer's.
        post.target.viewport.set(x, y, w, h);
        post.target.scissor.set(x, y, w, h);
        post.target.scissorTest = true;
        renderer.setRenderTarget(post.target);
      } else {
        renderer.setRenderTarget(null);
        renderer.setViewport(x, y, w, h);
        renderer.setScissor(x, y, w, h);
      }
      world.showRoom(feeds[index].id);
      renderer.render(world.scene, camera);
    }
    full = false;
    if (offscreen) post.finish(quality.post);
    paint(state);
    canvas.dataset.frame = String(++frames);
    canvas.dataset.calls = String(renderer.info.render.calls);
  });
  return { update(state: Snapshot) { stats?.snapshot(); clock.push(state); }, dispose() {
    window.removeEventListener('resize', resize);
    renderer.setAnimationLoop(null);
    world.dispose();
    post.dispose();
    renderer.dispose();
  } };
}
