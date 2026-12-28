// M-027 step 6: the in-game TVs play a looping muted video. Sebi's dresser TV (M-092: once a player turns it on) and the
// living-room TV on the TV unit (M-121: turned on with USE too). Every screen shows the same moment of the list, and the
// sound of both is shared/tv-sound.ts (M-189: the living room's too). M-032b: Xer's five clips one after another, each TV from its own
// place in the list; in act 3 the horror montage, looped, with its sound on the host page only (from one TV). A video decodes only while its TV is on and was drawn in the last moment (frustum and
// room visibility decide that: three skips the mesh, so onBeforeRender does not run and the video pauses).
import { floorOf } from './level/stairs.ts';
import { frozen, roundNow } from './pause.ts';
import * as THREE from 'three';
import { glow, MONTAGE, screensOff } from './level/screens.ts';
import type { Snapshot } from './protocol.ts';
import { MIX } from './sound.ts';
import { tickClock } from './granny/act.ts';
import { catchUp, filmOf } from './tv-sound.ts';

const CLIPS = [
  new URL('./video/sebi-tv-1.webm', import.meta.url).href, new URL('./video/sebi-tv-2.webm', import.meta.url).href,
  new URL('./video/sebi-tv-3.webm', import.meta.url).href, new URL('./video/sebi-tv-4.webm', import.meta.url).href,
  new URL('./video/sebi-tv-5.webm', import.meta.url).href,
];
const HORROR = new URL('./video/sebi-tv-horror.webm', import.meta.url).href;
/** How long after its last draw a video keeps decoding (a feed redraws at least this often). */
const SEEN_MS = 700;
/** A picture out of step with the round by more than this (s) jumps to its place, once that has loaded (M-121; `far` off it does not
 *  wait for that: on a slow line each jump threw away what was loading, and the screen stayed black); less, it catches up as its sound does. The next
 *  jump waits `every` ms, and twice as long each time one did not help (a slow line). */
const STEP = { off: 1, every: 3000, most: 48000, far: 8 };
/** M-121: second `at` of the clip is here already: a jump there asks the line for nothing and drops nothing that is on its way. */
const here = (video: HTMLVideoElement, at: number) => Array.from({ length: video.buffered.length }, (_, i) => i).some((i) => video.buffered.start(i) <= at && at + .3 <= video.buffered.end(i));
/** Sebi's TV screen in the model node's own frame (sebi__decor__tv, quantized positions: ±1 across the mesh). */
const SEBI_SCREEN = { width: 1.974 * .985, height: 1.13 * .98, x: 0, y: .06, z: .0089, out: .006 };
/** The living-room TV is part of the TV unit's mesh (its black glass, kit_black_glass): the screen in the frame of the
 *  unit's unnamed mesh node (the child that is not a drawer). */
// Measured in the running game (the batched glass ends at x 10.49 with the node at 9.53): the glass runs 0…+1.06
// along the node's x, not ±0.53 as the accessor bounds read, so its middle is +0.53.
const LIVING_SCREEN = { width: 1.0597 * .98, height: .6085 * .98, x: .53, y: .2951, z: .0216, out: .006 };
/** Both screens face the room on the model's -z side (no node rotation in the bake). */
const FACING = -1;

type Screen = {
  id: 'sebi' | 'living';
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  video: HTMLVideoElement;
  texture: THREE.VideoTexture;
  clip: string;
  /** Its place in CLIPS. */
  next: number;
  /** The browser refused to play it with sound: muted for good. */
  refused?: boolean;
  drawnAt: number;
  /** Back to the black texel while a new clip loads. */
  reset?: () => void;
  /** After a refused play() (autoplay blocked: iOS low power, data saver): no new try before this time. */
  retryAt: number;
  /** The last jump to its place in the round. */
  jumpedAt: number;
  wait: number;
  /** The second of the film its light is at, and when that was. */
  lit: { at: number; when: number };
  /** Drawn a moment ago, at the last look. */
  seen?: boolean;
};

/** `sound`: the camera wall's page (the phones' TVs are always mute). */
export function createTvs(sound = false) {
  const group = new THREE.Group();
  group.name = 'tvs';
  const geometries: THREE.BufferGeometry[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T) => { geometries.push(g); return g; };
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.colorSpace = THREE.SRGBColorSpace;
  blank.needsUpdate = true;
  // The videos live in the page, out of sight (the harness and the tests read their paused state there).
  // Pages only (the node tests stub a bare document: no TVs there).
  const dom = typeof document !== 'undefined' && !!document.body && typeof HTMLVideoElement !== 'undefined';
  const shelf = dom ? document.createElement('div') : undefined;
  if (shelf) {
    shelf.hidden = true;
    shelf.className = 'tv-videos';
    document.body.append(shelf);
  }

  function screen(id: Screen['id'], width: number, height: number, next: number): Screen {
    const video = document.createElement('video');
    video.dataset.tv = id;
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.preload = 'none';
    video.crossOrigin = 'anonymous';
    shelf?.append(video);
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    // A map from the start: adding one later would compile a new shader variant mid-round (review M-027). Until the
    // video has a frame it is a black texel (WebGPU warns when asked to copy a video with no frame yet); swapping one
    // map for another keeps the shader.
    const material = new THREE.MeshBasicMaterial({ map: blank, toneMapped: false });
    video.addEventListener('loadeddata', () => { material.map = texture; });
    const mesh = new THREE.Mesh(geo(new THREE.PlaneGeometry(width, height)), material);
    mesh.name = `tv-screen__${id}`;
    mesh.visible = false;
    const s: Screen = { id, mesh, material, video, texture, clip: '', next, drawnAt: -1e9, retryAt: 0, jumpedAt: -1e9, wait: STEP.every, lit: { at: 0, when: 0 } };
    s.reset = () => { material.map = blank; };
    // The next clip (the montage loops, so it never ends).
    video.addEventListener('ended', () => { s.next = (s.next + 1) % CLIPS.length; });
    mesh.onBeforeRender = () => { s.drawnAt = performance.now(); };
    return s;
  }

  // Each screen hangs off its model node, so it follows the room's visibility on the TV feeds and the F2 layout.
  const sebi = !dom ? undefined : screen('sebi', SEBI_SCREEN.width, SEBI_SCREEN.height, 0);
  const living = !dom ? undefined : screen('living', LIVING_SCREEN.width, LIVING_SCREEN.height, 2);

  function hang(s: Screen | undefined, node: THREE.Object3D | undefined, at: typeof SEBI_SCREEN) {
    if (!s || !node) return;
    // Just in front of the model's own (black) screen, facing the room.
    s.mesh.position.set(at.x, at.y, at.z + FACING * at.out / node.scale.z);
    s.mesh.rotation.y = FACING < 0 ? Math.PI : 0;
    node.add(s.mesh);
  }

  function attach(root: THREE.Object3D) {
    hang(sebi, root.getObjectByName('sebi__decor__tv'), SEBI_SCREEN);
    const unit = root.getObjectByName('living__livingTvUnit');
    hang(living, unit?.children.find((c) => !c.name.includes('open_drawer')), LIVING_SCREEN);
  }

  function drive(s: Screen | undefined, on: boolean, horror: boolean, loud: boolean, now: number, film?: { clip: number; at: number }) {
    if (!s) return;
    s.mesh.visible = on;
    // M-046: in a pause the picture stays, the film stops (its sound goes past the audio clock).
    if (!on || frozen()) {
      if (!s.video.paused) s.video.pause();
      return;
    }
    if (film) s.next = film.clip;
    const clip = horror ? HORROR : CLIPS[s.next];
    if (s.clip !== clip) {
      s.clip = clip;
      s.retryAt = 0;
      s.jumpedAt = -1e9;
      s.wait = STEP.every;
      s.reset?.();
      s.video.loop = horror;
      s.video.src = clip;
      s.video.load();
      // Drawn just now or not, give the new clip a first look.
      s.drawnAt = now;
    }
    const muted = !loud || !!s.refused;
    if (s.video.muted !== muted) { s.video.muted = muted; s.video.volume = MIX.montage; }
    const seen = now - s.drawnAt < SEEN_MS;
    if (film && !horror && seen) {
      // Seen again after a while: to its place at once.
      if (!s.seen) { s.jumpedAt = -1e9; s.wait = STEP.every; }
      const behind = film.at - s.video.currentTime;
      if (Math.abs(behind) <= STEP.off) {
        const rate = catchUp(behind);
        if (Math.abs(s.video.playbackRate - rate) > .005) s.video.playbackRate = rate;
        if (now - s.jumpedAt > s.wait) s.wait = STEP.every;
      } else if (!s.video.seeking && now - s.jumpedAt > s.wait && (Math.abs(behind) > STEP.far || here(s.video, film.at))) {
        s.wait = s.jumpedAt > 0 ? Math.min(STEP.most, s.wait * 2) : STEP.every;
        s.jumpedAt = now;
        s.video.currentTime = film.at;
      }
    }
    s.seen = seen;
    if (seen && s.video.paused && now >= s.retryAt) {
      // Once per refusal, then every 3 s (not every frame).
      s.retryAt = now + 3000;
      s.video.play().then(() => { s.retryAt = 0; }, (error: unknown) => {
        // Not allowed with sound (nobody has clicked on this page yet): the picture alone, right away.
        if (!s.video.muted && (error as DOMException)?.name === 'NotAllowedError') { s.refused = true; s.retryAt = 0; }
      });
    }
    else if (!seen && !s.video.paused) s.video.pause();
  }

  const clock = tickClock();
  function update(state: Snapshot, horror: boolean) {
    const now = performance.now();
    const tv = state.phase === 'playing' ? state.items?.tv : undefined;
    // M-087: the flat one is not there on the Proprietara's floor.
    const flat = !!tv?.living && !(state.stairs && floorOf(state.stairs.floor)?.id === 'bunica');
    // M-039: a video has its own volume, past the game's master: silent on Adiță's last landing, until he sleeps.
    const loud = sound && horror && !(state.stairs?.lift && !state.stairs.lift.open);
    // One of the two has the montage's sound, so it does not double.
    const s = clock(state.tick, roundNow());
    drive(living, flat, horror, loud, now, tv?.film && filmOf(tv.film, s));
    drive(sebi, !!tv?.sebi, horror, loud && !flat, now, tv?.sebi && filmOf(tv.sebi, s));
    shed(living, LIVING_SCREEN, now);
    shed(sebi, SEBI_SCREEN, now);
  }

  /** M-148: what each screen's picture gives its room, once there is one. Out of sight the video stands still, but its light goes on. */
  function shed(s: Screen | undefined, { width, height }: typeof SEBI_SCREEN, now: number) {
    if (!s?.mesh.parent) return;
    const { video, lit } = s, on = s.mesh.visible && s.material.map === s.texture;
    if (!video.paused) lit.at = video.currentTime;
    else if (!frozen()) lit.at = (lit.at + (now - lit.when) / 1000) % (video.duration || 1);
    lit.when = now;
    glow(s.id, s.mesh, width, height, on ? s.clip === HORROR ? MONTAGE : CLIPS.indexOf(s.clip) : undefined, lit.at);
  }

  /** The round is over and nothing calls update() again: both off (their sound goes past the game's master). */
  function stop() {
    for (const s of [sebi, living]) drive(s, false, false, false, 0);
    screensOff();
  }

  /** world.prepare(): drawn once while every shader is compiled, so the first TV switched on compiles nothing. */
  function prepare() {
    for (const s of [sebi, living]) if (s?.mesh.parent) s.mesh.visible = true;
  }

  function dispose() {
    screensOff();
    for (const s of [sebi, living]) {
      if (!s) continue;
      s.video.pause();
      s.video.removeAttribute('src');
      s.video.load();
      s.texture.dispose();
      s.material.dispose();
      s.mesh.removeFromParent();
    }
    shelf?.remove();
    for (const g of geometries) g.dispose();
    blank.dispose();
  }
  /** M-121: the living room's screen as an outline shape (its model is one piece with the unit; Sebi's has a node of its own). */
  function shapes() {
    const out = new Map<string, THREE.BufferGeometry>();
    if (!living?.mesh.parent) return out;
    living.mesh.updateWorldMatrix(true, false);
    // A thin box: the phones' rim is the shape's own back, pushed outwards, and a flat picture has none.
    out.set('tv:living', new THREE.BoxGeometry(LIVING_SCREEN.width, LIVING_SCREEN.height, .03).applyMatrix4(living.mesh.matrixWorld));
    return out;
  }
  return { group, attach, shapes, update, stop, prepare, dispose };
}
