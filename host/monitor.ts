import { redBlood, redFilter } from './redblood.ts';
import { PerspectiveCamera, WebGLRenderer } from 'three';
import { startApartment } from '../shared/level/loading.ts';
import { tone, useTone } from '../shared/level/tone.ts';
import { cpuProbe, pickBackend, pickQuality, shouldStepDown, STEP_DOWN, stepDown, type Quality } from '../shared/quality.ts';
import { createPost } from './post.ts';
import { metrics } from '../shared/metrics.ts';
import type { Connection } from '../shared/connection.ts';
import { timeline } from '../shared/interpolation.ts';
import type { Omen, Shade, Snapshot } from '../shared/protocol.ts';
import { chaseWords, controls, monitor, ro } from '../shared/strings.ro.ts';
import { createWorld, SKY_GAIN } from '../shared/world.ts';
import { feeds } from './cameras.ts';
import { CAMERA, feedView } from '../shared/level/cameras.ts';
import { createOverlay } from './overlay.ts';
import type { ThreeRenderer, TvKit } from '../shared/level/model.ts';
import { usePersonKit } from '../shared/characters/person.ts';
import { useGrannyKit } from '../shared/granny/light.ts';
import { CHARACTERS, ACTS, HZ } from '../shared/constants.ts';
import { roundNow } from '../shared/pause.ts';
import { CUTS, filmShot, flowTick } from '../shared/vermin.ts';
import { createStatic } from '../shared/static.ts';
import { SPEED, speed } from '../shared/speed.ts';
import { nextFocus, type Focus } from './focus.ts';
import { createBanner } from './votes.ts';
import type { Recorder } from './recorder.ts';
import { createInset } from './inset.ts';
import { drawSlow, onFilm } from '../shared/slowmo.ts';
import { muffle } from '../shared/sound.ts';
import { stairsBlack } from '../shared/act4/stage.ts';
import { railBlack } from '../shared/rail/stage.ts';
import { fridgeBlack } from '../shared/act5/fridge/stage.ts';
import { lastBlack } from '../shared/last/scene.ts';
import { buttonOf } from '../shared/friends.ts';
import { chaseOf, aim, blackOut, flowing, shotOf, type Shot } from '../shared/moment.ts';
import { act2 } from '../shared/act2/stage.ts';
import { createMomentBar } from '../shared/momentbar.ts';
import { createChaseBar } from '../shared/chasebar.ts';
import { createPulse } from '../shared/pulse.ts';
import { createOmens } from './omens.ts';
import { createShades } from './shades.ts';
import { createFloorSign } from './floorsign.ts';
import { createAnnouncer } from '../shared/announce.ts';
import { createCast, type Cast } from './win/cast.ts';
import { LINE } from './win/places.ts';
import { freshEnding } from './win/timeline.ts';
import { playScene, type SceneOptions, type Screen } from './win/scene.ts';
import { playLoss, type LossOptions } from './losing/scene.ts';
import type { Playing } from './win/video.ts';
import { createOpeningScene, type OpeningEvents, type OpeningScene } from './opening/scene.ts';
import { dropScore, loadScore } from './opening/score.ts';
import type { Character } from '../shared/constants.ts';
import { apartmentSources } from '../shared/level/sources.ts';
import { hook } from '../shared/hooks.ts';
import type { AditaShow } from '../shared/adita/show.ts';
import { liftShot } from '../shared/adita/story.ts';
import { createStory } from '../shared/granny/story.ts';
import { RED } from '../shared/level/apartment.ts';
import { freeCast } from '../shared/level/cast.ts';

/** M-039: ms from the wall being ready to loading Adiță (after the win scene's people have begun). */
const ADITA_AFTER = 6000;

/** The camera that becomes the win scene's (its room is where the scene is). */
const LIVING = feeds.findIndex((feed) => feed.id === 'living');

/** M-129: seconds of the washing machine's film, a first and a last picture of each of its views. */
const FILM_VIEWS = [0, CUTS.drum - .1, CUTS.drum, CUTS.search, CUTS.leap - .1, CUTS.hall, CUTS.hall + .01, CUTS.hall + 2] as const;

type Region = { x: number; y: number; w: number; h: number };

/** How the wall gets drawn: WebGPU with per-feed effect pipelines (M-021 step 5, shared/gpu/), or WebGL 2 with the
 *  M-019 grid post (host/post.ts) when the browser has no WebGPU or ?renderer=webgl. */
interface Backend {
  name: 'webgpu' | 'webgl';
  renderer: ThreeRenderer;
  kit?: TvKit;
  /** New size or preset. `solo`: only this feed is on the screen, in its region; the others keep their pictures. */
  configure(quality: Quality, regions: readonly Region[], width: number, height: number, solo?: number): void;
  /** Draw feed `index` (its rooms are shown). `offscreen`: through the kept target (always on WebGPU). */
  /** `focus`: the feed that gets the heavy effects (WebGPU, M-025 step 6); WebGL draws every feed alike. */
  draw(index: number, region: Region, offscreen: boolean, focus: boolean): void;
  finish(quality: Quality, offscreen: boolean): void;
  /** M-037: one full-screen picture from `camera`, whose lens may change every frame. */
  lens(camera: PerspectiveCamera, height: number): void;
  /** Compile everything for the round while the loading bar is still up. `pause`/`resume`: the animation loop. */
  prepare(pause: () => void, resume: () => void): Promise<void>;
  /** Draws are kept between frames (a skipped feed keeps its picture) only when offscreen; WebGPU always. */
  /** M-147: the cameras' recordings, for the test scripts. */
  still?: unknown;
  keeps(quality: Quality, model: boolean): boolean;
  calls(): number;
  dispose(): void;
}

async function webgpuBackend(canvas: HTMLCanvasElement, world: ReturnType<typeof createWorld>,
  cameras: PerspectiveCamera[]): Promise<Backend> {
  const [{ createGpuRenderer, createGpuWall }, { gpuKit, perFeedLight }, { personKit }] = await Promise.all([import('../shared/gpu/wall.ts'), import('../shared/gpu/kit.ts'), import('../shared/gpu/person.ts')]);
  const { grannyKit } = await import('../shared/gpu/granny.ts');
  const renderer = await createGpuRenderer(canvas);
  const backend = renderer.backend as { isWebGPUBackend?: boolean };
  // three's own WebGL fallback inside WebGPURenderer would skip the tuned WebGL 2 path below: use that instead.
  if (!backend.isWebGPUBackend) { renderer.dispose(); throw new Error('no WebGPU adapter'); }
  // Tone mapping: the wall's own last pass (shared/gpu/wall.ts).
  renderer.info.autoReset = false;
  usePersonKit(personKit);
  useGrannyKit(grannyKit);
  const wall = createGpuWall(renderer, world.scene, cameras);
  perFeedLight(world.keyLight);
  world.setSkyGain(SKY_GAIN);
  return {
    name: 'webgpu', renderer, kit: gpuKit, still: wall.still,
    configure: (quality, regions, width, height, solo) => wall.configure(quality, regions, width, height, solo),
    draw: (index, _region, _offscreen, focus) => wall.draw(index, focus),
    finish: () => wall.present(),
    lens() { /* Its effects read the camera itself. */ },
    async prepare(pause, resume) {
      // Every scene material, with every room, leaf and actor shown (world.prepare), so no shader compiles
      // mid-round. Drawing the pipelines once would not do it: their passes render once per animation frame, and
      // the loop had already drawn this one. The loop pauses: the pass keeps its target bound across the awaits.
      pause();
      try {
        // `draw`: both graphs of every feed once (the focus moves mid-round: neither may compile then); the first
        // also renders the key light's shadow pass with every caster in view.
        await world.prepare(renderer, cameras[0], null, () => wall.warm(), async () => {
          for (const [i] of cameras.entries()) { wall.draw(i, true); wall.draw(i, false); }
          // M-129: the washing machine's film looks where the hall's camera never does, and what a feed draws for the first time costs
          // about 4 ms a thing: its first pictures stood still for half a second. Its views once, a frame each (a pass draws once a frame).
          const hall = feeds.findIndex((feed) => feed.id === 'hall'), camera = cameras[hall], place = camera.position.clone(), turn = camera.quaternion.clone(), { fov } = camera;
          for (const t of FILM_VIEWS) {
            await new Promise<void>((done) => requestAnimationFrame(() => done()));
            aim(camera, filmShot(t, true, t === CUTS.hall ? 'alex' : undefined));
            wall.draw(hall, true);
          }
          camera.position.copy(place);
          camera.quaternion.copy(turn);
          camera.fov = fov;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
        });
      } finally {
        resume();
      }
      // Two frames with the loop running: the first full wall (every feed's render objects, every effect's quad
      // shaders) is drawn while the loading bar is still up.
      await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    },
    keeps: () => true,
    calls: () => renderer.info.render.drawCalls,
    dispose() { wall.dispose(); renderer.dispose(); },
  };
}

function webglBackend(canvas: HTMLCanvasElement, world: ReturnType<typeof createWorld>,
  cameras: PerspectiveCamera[]): Backend {
  usePersonKit(undefined);
  useGrannyKit(undefined);
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  useTone(renderer, 'aces');
  renderer.setScissorTest(true);
  renderer.info.autoReset = false;
  const post = createPost(renderer);
  let quality: Quality | undefined;
  return {
    name: 'webgl', renderer,
    configure(q, regions, width, height) {
      quality = q;
      post.setSize(width, height, cameras[0], regions[0].h);
      // 3: only AO reads the depth buffer; skip resolving it on the presets without post.
      post.target.resolveDepthBuffer = q.post;
    },
    draw(_index, { x, y, w, h }, offscreen) {
      tone(renderer);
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
    },
    finish(q, offscreen) { if (offscreen) post.finish(q.post); },
    lens: (camera, height) => post.lens(camera, height, 1),
    async prepare() {
      await world.prepare(renderer, cameras[0], quality && (quality.post || quality.stride > 1) ? post.target : null);
    },
    // Through the HDR target whenever there is post or a half-rate wall (the screen buffer is not kept between
    // frames); straight to the screen only for the blockout.
    keeps: (q, model) => model && (q.post || q.stride > 1),
    calls: () => renderer.info.render.calls,
    dispose() { post.dispose(); freeCast(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

/** `attempt`: how many times this round's wall lost its GPU before (0: first start). After a loss the wall comes back
 *  on the lighter WebGL 2 renderer, then also on the low preset. `lost`: the GPU context or device is gone; the caller
 *  disposes this monitor and starts a new one (host/main.ts), as often as it takes. */
/** `recorder`: takes the recap's stills from the wall (M-028). */
/** `adita`: M-039, the drunk on the stairs, kept from wall to wall. */
/** `opening`: M-076, built while the phones load, with the opening scene for these players on it; the round begins with begin(). */
export interface MonitorOptions { attempt?: number; lost?: () => void; recorder?: Recorder; adita?: AditaShow; opening?: readonly Character[] }

export function startMonitor(app: HTMLElement, first: Snapshot, socket: Connection,
  { attempt = 0, lost, recorder, adita, opening }: MonitorOptions = {}) {
  if (adita) first = adita.filter(first);
  app.innerHTML = `<div class="monitor"><canvas id="feeds" aria-label="${monitor.feeds}"></canvas>
    <canvas id="overlay" aria-label="${monitor.temperature}, ${monitor.watch}"></canvas></div>`;
  let canvas = app.querySelector<HTMLCanvasElement>('#feeds')!;
  const overlay = app.querySelector<HTMLCanvasElement>('#overlay')!;
  const host = app.querySelector<HTMLElement>('.monitor')!;
  const stats = metrics(host, socket);
  let clock = timeline(first);
  const world = createWorld(true, CHARACTERS);
  // Quality preset: ?quality=high|medium|low, else auto (starts high, steps down while the TV runs under 50 fps).
  const params = new URLSearchParams(location.search);
  let quality: Quality = attempt >= 2 ? pickQuality('?quality=low') : pickQuality(location.search);
  const auto = !params.has('quality') && attempt < 2;
  host.dataset.attempt = String(attempt);
  const snow = createStatic(host);
  const banner = createBanner(host);
  const inset = createInset(host), bar = createMomentBar(host), chase = createChaseBar(host, chaseWords, ro.characters), pulse = createPulse({ tv: true });
  const sign = createFloorSign(host);
  const announcer = createAnnouncer(host);
  banner.update(first);
  let gone = false;
  // M-037: the win scene's people, loaded during the round, and the scene itself once the round is won.
  let cast: Cast | undefined;
  let filming = false;
  let filmLost: ((reason: unknown) => void) | undefined;
  let drunkTimer: ReturnType<typeof setTimeout> | undefined;
  /** Adiță and Bunica, if they are not in yet. */
  let guests = () => {};
  let latest = first;
  // M-076: the scene before the round. `curtain`: it can play (false: it will not). `onAir`: the round has begun.
  let show: OpeningScene | undefined, live = !opening, rehearsed = false, resume = () => {}, idling = false, lamenting = false;
  let raised = (_ready: boolean) => {}, startRound = () => {};
  const curtain = new Promise<boolean>((done) => { raised = done; });
  const onAir = new Promise<void>((done) => { startRound = done; });
  const giveBack = () => {
    if (gone || disposed) return;
    gone = true;
    if (filming) { filmLost?.('the GPU context was lost'); if (!opening || live) return; }
    raised(false);
    console.warn('monitor: the GPU context was lost, starting the wall again');
    lost?.();
  };
  canvas.dataset.quality = quality.name;
  // Static apartment: matrices are updated once per frame below, not once per feed by every render() call.
  world.scene.matrixWorldAutoUpdate = false;
  const paint = createOverlay(overlay);
  const cameras = feeds.map(({ x, z, tx, tz }) => {
    const camera = new PerspectiveCamera(CAMERA.fov, CAMERA.aspect, .04, 25);
    camera.position.set(x, CAMERA.height, z);
    camera.lookAt(tx, CAMERA.aimHeight, tz);
    return camera;
  });
  // M-033 B: the scares of the wall itself.
  const omens = createOmens(host, world, cameras), shades = createShades(host, world, cameras);
  let backend: Backend | undefined;
  let disposed = false, unhook: (() => void) | undefined;
  const regions: Region[] = [];
  let full = true;
  let aimedAct = 1, aimedStairs = false;
  /** M-052: the landing over the whole screen, while Adiță comes out of its lift: the picture it is taken from. */
  let shot: Shot | undefined, solo = -1;
  /** The tick the film camera is at, between two of the server's, and when that was. */
  let flow = 0, flowed = 0;
  /** M-119: the end of Proprietara's evening, in her living room. */
  let story = createStory();
  let wasOffscreen = false;
  let captured = false;

  /** M-147: of the preset's resolution (stepDown). */
  let share = 1;

  function resize() {
    if (!backend) return;
    // Each feed is a third of the screen; the preset scales the internal resolution of all eight.
    const dpr = Math.min(devicePixelRatio, 1, 1920 / innerWidth, 1080 / innerHeight) * quality.scale * share;
    const width = Math.round(innerWidth * dpr), height = Math.round(innerHeight * dpr);
    // Setting a canvas's size empties it, the same size too, and the labels are painted again only when something in them changes.
    if (overlay.width !== width) overlay.width = width;
    if (overlay.height !== height) overlay.height = height;
    backend.renderer.setSize(width, height, false);
    feeds.forEach(({ slot }, i) => {
      const column = slot % 3;
      const row = 2 - Math.floor(slot / 3);
      const x = Math.round(column * width / 3);
      const y = Math.round(row * height / 3);
      const w = Math.round((column + 1) * width / 3) - x;
      const h = Math.round((row + 1) * height / 3) - y;
      regions[i] = i === solo ? { x: 0, y: 0, w: width, h: height } : !filming ? { x, y, w, h } : i === LIVING ? { x: 0, y: 0, w: width, h: height } : { x: 0, y: 0, w: 1, h: 1 };
      if (filming) return;
      cameras[i].aspect = i === solo ? width / height : w / h;
      cameras[i].updateProjectionMatrix();
    });
    if (filming) cameras[LIVING].aspect = width / height;
    backend.configure(quality, regions, width, height, shot && solo);
    full = true; // the targets were resized: every tile must be drawn again before any is skipped
  }

  async function choose(): Promise<Backend> {
    let probe: number | undefined;
    // After a loss the wall comes back on WebGL 2: one context, no per-feed effect targets.
    const gpu = attempt === 0 && pickBackend(location.search, 'gpu' in navigator, () => (probe = cpuProbe())) === 'webgpu';
    if (probe !== undefined) canvas.dataset.probe = probe.toFixed(1);
    if (gpu) {
      try {
        return await webgpuBackend(canvas, world, cameras);
      } catch (error) {
        console.warn('monitor: WebGPU unavailable, using WebGL 2', error);
        // A canvas keeps the first context type it was asked for: WebGL needs a fresh one.
        const fresh = canvas.cloneNode() as HTMLCanvasElement;
        canvas.replaceWith(fresh);
        canvas = fresh;
      }
    }
    return webglBackend(canvas, world, cameras);
  }

  void choose().then((chosen) => {
    if (disposed) { chosen.dispose(); return; }
    backend = chosen;
    canvas.dataset.renderer = chosen.name;
    canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); giveBack(); });
    const device = (chosen.renderer as { backend?: { device?: { lost?: Promise<{ reason?: string }> } } }).backend?.device;
    void device?.lost?.then((info) => { if (info.reason !== 'destroyed') giveBack(); });
    resize();
    window.addEventListener('resize', resize);
    // Shaders and lightmaps go up front while the loading bar is still the excuse, not mid-round.
    let ready = false;
    // The first frames after prepare draw every feed's heavy graph too: the load-time draw alone does not keep its
    // SSR/GTAO pipelines (the step-6 tester saw each built again on the feed's first focus, 2 per feed).
    // Two frames: stride is 1 or 2, so every feed is drawn in one of them.
    let warmFrames = 0;
    /** prepare() has stopped the loop. */
    let held = false;
    void startApartment('tv', chosen.renderer, world, host, chosen.kit,
      () => {
        // No frame may have been drawn yet (below): everybody is put in the picture first.
        if (!live) { world.update(clock.sample(performance.now())); world.scene.updateMatrixWorld(); }
        return chosen.prepare(() => { held = true; chosen.renderer.setAnimationLoop(null); },
          () => { held = false; if (!disposed) { warmFrames = 2; chosen.renderer.setAnimationLoop(loop); } });
      })
      .finally(() => {
        ready = true;
      }).then(async () => {
        if (!opening) return;
        canvas.dataset.opening = 'loading';
        if (!live && !disposed) raised(await rehearse(chosen, opening).catch((error) => { console.warn('opening scene: not ready', error); if (!live) closeOpening(); return false; }));
        canvas.dataset.opening = rehearsed ? 'ready' : 'none';
        // Everything below is the round's.
        await onAir;
      }).then(() => {
        // The win scene's people, behind the round. Not on a wall that has already given up twice, nor on the lightest preset:
        // such a TV gets the video.
        const transcoder = apartmentSources('tv')?.transcoder;
        if (disposed || !transcoder || !world.model || attempt >= 2 || quality.name === 'low') return;
        cast ??= createCast(chosen.renderer, transcoder);
        cast.want(latest.players.map((p) => p.character), all([]));
        cast.rest(rehearsed);
      }).then(() => {
        const transcoder = apartmentSources('tv')?.transcoder;
        // Nor Adiță and Bunica on a wall that has given up twice: the climb plays without them there.
        if (disposed) return;
        // M-061: nothing to show a slap with: he catches without it.
        if (!transcoder || !world.model || attempt >= 2) { socket.emit('slapless'); return; }
        // M-061: five smaller ones, before he can catch anybody.
        world.useCatches(() => socket.emit('slapless'));
        // M-058: four small files, one after the other.
        world.useSlaps();
        let met = false;
        guests = () => {
          clearTimeout(drunkTimer);
          drunkTimer = setTimeout(() => void (async () => {
            if (!disposed && !filming && !met) { met = true; await adita?.load(transcoder, () => world.useAdita(chosen.renderer, transcoder)); }
            if (!disposed && !filming) await world.useGranny(chosen.renderer, transcoder);
          })().catch((error) => console.warn('granny: not on this screen, her chair stays empty', error)), ADITA_AFTER);
        };
        guests();
      });
    let frames = 0;
    // Step 6: the feed with the heavy effects (Sebi's room first; it starts on the first feed).
    const rooms = feeds.map((feed) => feed.id);
    let focus: Focus = { index: 0, since: -Infinity };
    let windowStart = 0, settledAt = 0, previous = 0, slow = 0;
    const window_: number[] = [];
    let cpuSum = 0, windowCpu = 0;
    const loop = (now: number) => {
      if (idling) return;
      const begin = performance.now();
      stats?.frame(now);
      // Auto preset: 3 s windows of frame times; two slow or hitchy windows in a row (shouldStepDown) step down
      // once, never back up mid-round. Only once the realistic apartment is in, compiled and settled: loading
      // stalls are not the TV.
      if (world.model && ready && !settledAt) settledAt = now;
      if (auto && settledAt && now - settledAt > 2000) {
        if (!windowStart) windowStart = now;
        else window_.push(now - previous);
        if (now - windowStart > STEP_DOWN.windowMs) {
          slow = shouldStepDown(window_) ? slow + 1 : 0;
          const step = slow >= STEP_DOWN.windows ? stepDown(quality, share, windowCpu / window_.length, SPEED.steps && chosen.name === 'webgpu') : undefined;
          if (step) {
            // After a small step one slow window is enough for the next.
            slow = step.quality === quality ? STEP_DOWN.windows - 1 : 0;
            ({ quality, share } = step);
            canvas.dataset.quality = quality.name;
            canvas.dataset.share = String(share);
            resize();
          }
          windowCpu = 0;
          windowStart = now;
          window_.length = 0;
        }
      }
      previous = now;
      const state = clock.sample(now);
      // One feed has the whole screen, from a film camera. M-052: the lift, M-115a: a moment, M-119: the end of her evening.
      flow = flowing(flow, (now - flowed) / 1000 * HZ, state.tick);
      flowed = now;
      // M-128: slow motion: the picture has its own time, the rings and everything else the real one.
      // (M-130: act 1's scenes move between two ticks by the clock itself.)
      const played = state.moment?.kind === 'chase' && !act2(state.moment), reel = onFilm(state, played ? chaseOf(state.moment)?.waits ? state.tick : Math.max(state.tick, clock.at) : flow);
      muffle(reel.rate);
      const lift = liftShot(state.stairs, state.tick), film = lift ? undefined : shotOf(reel.state, state.vermin?.film ? flowTick(state.tick, roundNow()) : played ? reel.tick : world.reel ?? reel.tick, true) ?? story(state);
      const next: Shot | undefined = lift ? { ...lift, feed: RED.door, key: 'lift' + lift.fov } : film;
      const cut = next?.key !== shot?.key, one = next ? feeds.findIndex((f) => f.id === next.feed) : -1, wide = one !== solo;
      shot = next;
      solo = one;
      if (wide) resize();
      if (cut) host.classList.toggle('film', !!film);
      host.classList.toggle('possessed', !!next?.key.startsWith('red'));
      host.classList.toggle('blackout', state.phase === 'playing' && (blackOut(state.red, state.tick) || stairsBlack(chaseOf(state.moment), state.tick) || railBlack(chaseOf(state.moment), state.tick) || fridgeBlack(chaseOf(state.moment), state.tick) || lastBlack(chaseOf(state.moment), state.tick)));
      if (cut || state.act !== aimedAct || !!state.stairs !== aimedStairs) {
        // The flip moves Andrei's camera behind the red door.
        aimedAct = state.act;
        aimedStairs = !!state.stairs;
        feeds.forEach((feed, i) => {
          const { x, z, tx, tz } = feedView(feed, state.act, aimedStairs);
          cameras[i].position.set(x, CAMERA.height, z);
          cameras[i].fov = CAMERA.fov;
          cameras[i].lookAt(tx, CAMERA.aimHeight, tz);
          cameras[i].updateProjectionMatrix();
          cameras[i].updateMatrixWorld();
        });
        full = true;
      }
      if (shot) aim(cameras[solo], shot);
      chosen.renderer.info.reset();
      if (cut) world.cut();
      world.look(shot);
      drawSlow(reel.lag, () => world.update(reel.state, undefined, undefined, played ? reel.tick : undefined));
      omens.before(state);
      shades.before(state);
      // One of them at a time: the win scene's people, then Adiță.
      const guest = cast?.warm() ?? world.warm();
      if (cast) {
        canvas.dataset.cast = cast.ready(all(state.players.map((p) => p.character))) ? 'ready' : 'loading';
        canvas.dataset.after = cast.after;
      }
      if (guest) world.scene.add(guest);
      world.scene.updateMatrixWorld();
      const offscreen = chosen.keeps(quality, !!world.model);
      if (offscreen !== wasOffscreen) { wasOffscreen = offscreen; full = true; }
      focus = shot ? { index: solo, since: now } : nextFocus(state, rooms, focus, now);
      if (shot) chosen.lens(cameras[solo], regions[solo].h);
      canvas.dataset.focus = String(focus.index);
      for (const [index] of cameras.entries()) {
        // (M-115b: a film picture is one camera, not nine: a slow TV draws it every time too.)
        const stride = shot ? 1 : index !== focus.index && chosen.name === 'webgpu' ? quality.others ?? quality.stride : quality.stride;
        if (offscreen && !full && (index + frames) % stride) continue;
        if (shot && index !== solo) continue;
        world.showRoom(feeds[index].id, shot && index === solo ? shot : undefined, index === focus.index);
        if (guest) {
          // One camera is enough for the shaders; its lamp must be on for the shadow's (too faint to see).
          guest.visible = index === (shot ? solo : LIVING);
          if (guest.visible) { world.keyLight.intensity ||= 1e-6; world.keyLight.shadow.autoUpdate = true; }
        }
        if (warmFrames > 0 && index !== focus.index && chosen.name === 'webgpu') chosen.draw(index, regions[index], offscreen, true);
        chosen.draw(index, regions[index], offscreen, index === focus.index);
        if (chosen.name === 'webgl') (chosen.renderer as WebGLRenderer).render(world.scene, cameras[index]);
      }
      guest?.removeFromParent();
      full = false;
      if (warmFrames > 0) warmFrames--;
      chosen.finish(quality, offscreen);
      // M-028: a recap moment is due: copy its room's tile right after the wall was drawn (same task, so the
      // drawing buffer still holds it).
      const moment = shot ? undefined : recorder?.due(now);
      if (moment !== undefined) {
        recorder!.take(canvas, regions[moment], now);
        const costs = recorder!.costs();
        canvas.dataset.recapMs = Math.max(...costs).toFixed(2);
        captured = true;
      }
      // M-029: the red room (someone alone in it) or Sebi on a ceiling, shown large.
      shades.frame(canvas, regions);
      omens.frame(canvas, regions);
      if (shot) inset.clear(); else inset.frame(state, canvas, regions);
      bar.frame(state.moment, !!shotOf(state, state.tick, true));
      chase.frame(buttonOf(chaseOf(state.moment), state), state.tick);
      pulse.frame(now, chaseOf(state.moment), state.tick);
      canvas.dataset.insetMs = inset.cost().toFixed(2);
      paint(state, !!shot);
      canvas.dataset.frame = String(++frames);
      canvas.dataset.calls = String(chosen.calls());
      // Main-thread ms per frame spent drawing the wall (mean of the last 60 frames): the TV's CPU cost.
      const spent = performance.now() - begin;
      cpuSum += spent;
      windowCpu += spent;
      // M-028: the whole frame's CPU time on a frame that took a recap still, against the running mean (review).
      if (captured) { canvas.dataset.recapFrameMs = spent.toFixed(2); captured = false; }
      if (frames % 60 === 0) { canvas.dataset.cpu = (cpuSum / 60).toFixed(2); cpuSum = 0; }
    };
    // M-144: behind the loading screen nobody sees the wall: on WebGPU its half-loaded flat is not drawn, that only held up the
    // loading by 3 s. A round that begins before the wall is ready starts it (resume).
    if (live || chosen.name === 'webgl') chosen.renderer.setAnimationLoop(loop);
    // M-076: the scene is over: this wall as the round finds it on its first frame.
    resume = () => {
      aimedAct = 0;
      settledAt = windowStart = slow = window_.length = 0;
      warmFrames = 2;
      resize();
      if (!held) chosen.renderer.setAnimationLoop(loop);
    };
    // Dev only: the perf runs read the renderer's counters (draw calls, triangles, textures).
    // (M-147: and compare what makes a frame cheaper, on one page: __speed('none'), __speed('bundles'), __speed('all').)
    if (import.meta.env?.DEV) { const off = [hook('__renderer', chosen.renderer), hook('__speed', speed), hook('__still', chosen.still)]; unhook = () => { for (const it of off) it(); }; }
  }, (error: unknown) => {
    console.error('monitor: no renderer', error);
    app.textContent = controls.noGraphics;
  });

  let horror = first.act === 3;
  host.classList.toggle('horror', horror);
  if (redBlood(location.search)) { host.classList.add('redblood'); host.insertAdjacentHTML('beforeend', redFilter()); }
  if (import.meta.env?.DEV) (globalThis as Record<string, unknown>).__takenStage = takenStage;
  return { update(state: Snapshot) {
    stats?.snapshot();
    latest = state;
    if (adita) state = adita.filter(state);
    cast?.want(state.players.map((p) => p.character), all([]));
    clock.push(state);
    banner.update(state);
    sign.update(state);
    announcer.update(state, !!state.vote);
    const puzzle = state.stairs?.puzzle;
    host.classList.toggle('lamplight', puzzle?.kind === 'lamp' && !puzzle.open);
    if ((state.act === 3) !== horror) host.classList.toggle('horror', horror = state.act === 3);
  }, /** M-033 B: a scare or a false alarm of the wall's. */ omen(it: Omen) { if (!filming) omens.tell(it); },
  shade(it: Shade) { if (!filming) shades.tell(it); },
  quiet() { omens.clear(); shades.clear(); },
  sting(calm: boolean) { void snow.play(ACTS.stingMs, calm); },
  /** M-031: the TV's voice started a line: Sebi's mouth follows the sound. */
  heard(id: string, horror: boolean, seconds: number) { world.sebi?.heard(id, horror, seconds); },
  /** M-037: the win scene can play now, with everybody in `who`. */
  filmReady(who: readonly Character[], win: boolean) { return !gone && !disposed && !!backend && !!world.model && !!world.sebi?.ready && !!cast?.ready(win ? all(who) : who, win); },
  film, /** M-083: a lost round, with the same people as film(). */ lament, dispose,
  /** M-123, a lost round: nothing is drawn until begin(); `usable`: it can go on here. */ idle, get usable() { return !gone && !disposed && !!backend; }, element: host, /** M-076: true once the opening scene can play, false when it will not. */ curtain, playOpening, begin };

  /** One picture from the living room's camera over the whole screen, wherever a scene has put it. */
  function screenful(chosen: Backend) {
    const camera = cameras[LIVING];
    // Framed for 16:9: a narrower screen sees the same width.
    camera.aspect = innerWidth / innerHeight;
    if (camera.aspect < 16 / 9) camera.fov = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * 16 / 9 / camera.aspect) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    chosen.renderer.info.reset();
    world.scene.updateMatrixWorld();
    const offscreen = chosen.keeps(quality, true), region = regions[LIVING];
    chosen.lens(camera, region.h);
    chosen.draw(LIVING, region, offscreen, true);
    if (chosen.name === 'webgl') (chosen.renderer as WebGLRenderer).render(world.scene, camera);
    chosen.finish(quality, offscreen);
    canvas.dataset.calls = String(chosen.calls());
  }

  // ── M-076: the opening scene, before the round (host/opening/flow.ts) ──
  /** Load its people and draw every shot once, behind the loading screen. */
  async function rehearse(chosen: Backend, who: readonly Character[]) {
    const transcoder = apartmentSources('tv')?.transcoder;
    if (!transcoder || !world.model || attempt >= 2 || quality.name === 'low') return false;
    chosen.renderer.setAnimationLoop(null);
    await world.sebi?.loaded;
    // M-101: a later try may bring him.
    for (let i = 0; i < 80 && !world.sebi?.ready && !live && !disposed; i++) await new Promise((next) => setTimeout(next, 250));
    if (live || disposed) return false;
    const people = cast = createCast(chosen.renderer, transcoder);
    await Promise.all([people.hurry(who, () => live || disposed), loadScore()]);
    if (live || disposed) return false;
    const loan = world.borrow();
    if (!loan) throw new Error('no flat or no Sebi');
    filming = true;
    resize();
    show = createOpeningScene({ host, scene: world.scene, camera: cameras[LIVING], loan, people: people.people() }, who);
    rehearsed = await show.rehearse(() => screenful(chosen));
    return rehearsed;
  }
  function playOpening(events: OpeningEvents): Playing {
    const chosen = backend!;
    return show!.play({ canvas, lost(callback) { filmLost = callback; }, start(frame) {
      chosen.renderer.setAnimationLoop((now: number) => {
        frame(now);
        if (disposed || live) return;
        try { screenful(chosen); } catch (error) { filmLost?.(error); }
      });
    } }, { ...events, onEnd() { chosen.renderer.setAnimationLoop(null); events.onEnd(); }, onFail(t) { chosen.renderer.setAnimationLoop(null); events.onFail(t); } });
  }
  function closeOpening() {
    show?.dispose();
    show = undefined;
    filming = false;
    filmLost = undefined;
    dropScore();
  }
  /** The round begins on this wall, or goes on (M-123). */
  function begin(state: Snapshot, drunk?: AditaShow) {
    adita = drunk;
    if (adita) state = adita.filter(state);
    latest = state;
    clock = timeline(state);
    live = true;
    closeOpening();
    banner.update(state);
    host.classList.toggle('horror', horror = state.act === 3);
    // M-123: after a losing scene, which took it.
    if (canvas.parentElement !== host) host.prepend(canvas);
    story = createStory();
    idling = false;
    resume();
    startRound();
    guests();
  }

  /** M-123: the round is lost: nothing is drawn or heard here until begin(), also when the wall is still loading. */
  function idle() {
    muffle(1);
    idling = true;
    world.hush();
    omens.clear();
    shades.clear();
    inset.clear();
    // M-128: no frame comes any more that would take it away.
    chase.frame(undefined, 0);
    pulse.rest();
  }

  /** The film camera of the ending lets go of the screen. */
  function calm() { shot = undefined; solo = -1; host.classList.remove('film', 'possessed', 'blackout'); }
  // M-095, dev only: the people and the hall for tools/snatch, which films the snatch one picture at a time.
  async function takenStage() {
    const chosen = backend!, loan = world.borrow();
    if (!loan || !cast) throw new Error('not ready');
    chosen.renderer.setAnimationLoop(null);
    filming = true;
    resize();
    for (const it of [snow, banner, inset, bar, chase, omens, shades, sign, announcer]) it.dispose();
    const { createTaken } = await import('../tools/snatch/scene.ts');
    const stage = createTaken({ scene: world.scene, camera: cameras[LIVING], loan, light: world.keyLight, people: cast.mourn() });
    return { stage, canvas, draw: () => screenful(chosen) };
  }
  /** M-204: in the new ending all four are there, however few played (the rendered films have always shown four). */
  function all(who: readonly Character[]) { return freshEnding() ? LINE : who; }
  /** M-037: the round is won: this wall's renderer, flat and Sebi become the win scene, full screen in `panel`. The
   *  wall itself is over and frees everything when the scene ends, fails or is stopped. */
  function film(panel: HTMLElement, who: readonly Character[], options: SceneOptions, onEnd: () => void, onFail: (t: number) => void) {
    return over((screen, people) => playScene(panel, screen, people.take(), all(who), options, onEnd, onFail));
  }
  /** M-083: the round is lost: the same, for the losing scene. M-123: this wall stays; begin() goes on with the round on it. */
  function lament(panel: HTMLElement, who: readonly Character[], options: LossOptions, onEnd: () => void, onFail: (t: number) => void) {
    const chosen = backend!;
    chosen.renderer.setAnimationLoop(null);
    idle();
    const set = cast && world.lend();
    if (!set || !cast) throw new Error('the scene is not ready');
    const people = cast.mourn();
    filming = true;
    calm();
    resize();
    let lent = lamenting = true;
    const giveBackAll = () => {
      if (!lent) return;
      lent = lamenting = false;
      chosen.renderer.setAnimationLoop(null);
      people.back();
      set.back();
      filming = false;
      filmLost = undefined;
      // The film's colours (losing/look.ts).
      canvas.style.removeProperty('filter');
      if (!disposed && !gone) resize();
    };
    try {
      return playLoss(panel, { canvas, scene: world.scene, camera: cameras[LIVING], set, lost(callback) { filmLost = callback; }, dispose: giveBackAll,
        start(frame) {
          chosen.renderer.setAnimationLoop((now: number) => {
            frame(now);
            if (!lent || disposed) return;
            try { screenful(chosen); } catch (error) { filmLost?.(error); }
          });
        } }, people, who, options, onEnd, onFail);
    } catch (error) {
      giveBackAll();
      throw error;
    }
  }
  function over(play: (screen: Screen, people: Cast) => Playing): Playing {
    const chosen = backend!, camera = cameras[LIVING], draw = () => screenful(chosen);
    try {
      chosen.renderer.setAnimationLoop(null);
      const set = world.strike();
      if (!set || !cast) throw new Error('the scene is not ready');
      filming = true;
      calm();
      snow.dispose();
      banner.dispose();
      inset.dispose();
      bar.dispose();
      chase.dispose();
      omens.dispose();
      shades.dispose();
      sign.dispose();
      announcer.dispose();
      resize();
      return play({ canvas, scene: world.scene, camera, set, lost(callback) { filmLost = callback; }, dispose,
        start(frame) {
          chosen.renderer.setAnimationLoop((now: number) => {
            frame(now);
            if (disposed) return;
            try { draw(); } catch (error) { filmLost?.(error); }
          });
        } }, cast);
    } catch (error) {
      // Nobody else holds this wall any more.
      dispose();
      throw error;
    }
  }

  function dispose() {
    muffle(1);
    if (disposed) return;
    disposed = true;
    clearTimeout(drunkTimer);
    // The losing scene ends with its wall, or the result would never come. (The win scene lets go of the wall itself.)
    if (lamenting) filmLost?.('the wall is gone');
    raised(false);
    if (opening && !live) closeOpening();
    cast?.dispose();
    snow.dispose();
    banner.dispose();
    inset.dispose();
    bar.dispose();
    chase.dispose();
    omens.dispose();
    shades.dispose();
    sign.dispose();
    announcer.dispose();
    window.removeEventListener('resize', resize);
    if (backend) {
      backend.renderer.setAnimationLoop(null);
      backend.dispose();
    }
    unhook?.();
    world.dispose();
  }
}
