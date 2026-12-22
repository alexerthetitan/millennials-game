// M-049: Bunica's corner of the living room on floor 2: her armchair, her old TV with the two films on it, the light they
// and her candle give, and herself once her model is in. Everything goes by the server's ticks (act.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRANNY } from '../level/stairs.ts';
import { solid } from '../lowpoly.ts';
import { frozen, roundNow } from '../pause.ts';
import type { Snapshot } from '../protocol.ts';
import { GRANNY_FILMS, HZ } from '../constants.ts';
import { candle, SWAP, filmAt, lampLevel, pose, possessed, tickClock, torchLevel, type Adverts, type Clip } from './act.ts';
import { grannyLight, litBy } from './light.ts';
import type { Granny } from './model.ts';

const FILMS = { show: new URL('./video/show.webm', import.meta.url).href, ad: new URL('./video/ad.webm', import.meta.url).href } as const;
type Film = keyof typeof FILMS;
/** How long after its last draw a film keeps decoding (shared/tvs.ts). */
const SEEN_MS = 700;
/** Seconds a picture may be out before it jumps. */
const DRIFT = .4;
/** Her ceiling lamp, for her own light. */
const LAMP = new THREE.Vector3(9.9, 2.3, 2.9);
const WARM = new THREE.Vector3(1, .76, .5), BLUE = new THREE.Vector3(.62, .7, 1), FLAME = new THREE.Vector3(1, .52, .2);
/** How strong each is. `lamp`, `tv`, `candle`: at the lamp; `fill`: everywhere. */
const LIGHT = { phone: { lamp: 2.1, tv: 1.5, candle: 1.1, fill: .16, dark: .012, screen: 1, glow: .3 }, tv: { lamp: 1.1, tv: 1.6, candle: 1.3, fill: .14, dark: .035, screen: .8, glow: .3 } } as const;

export function createParlour(phone: boolean) {
  const group = new THREE.Group(), level = LIGHT[phone ? 'phone' : 'tv'];
  group.name = 'parlour';
  const light = grannyLight(), geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T) => { geometries.push(g); return g; };
  const wool = litBy(new THREE.MeshStandardMaterial({ vertexColors: true, color: '#d2c6b6', roughness: .95, metalness: 0 }), light);
  materials.push(wool);

  // The armchair: the card's own (she was animated in it).
  const G = '#4b5a3a', chair = new THREE.Mesh(geo(solid([
    { at: [0, .36, 0], size: [.62, .18, .56], color: G }, { at: [0, .16, -.02], size: [.66, .3, .5], color: '#424f33' },
    { at: [0, .68, -.36], size: [.7, .62, .16], color: G }, { at: [-.4, .45, 0], size: [.12, .34, .6], color: '#53633f' }, { at: [.4, .45, 0], size: [.12, .34, .6], color: '#53633f' },
    { at: [-.4, .15, 0], size: [.12, .26, .58], color: '#424f33' }, { at: [.4, .15, 0], size: [.12, .26, .58], color: '#424f33' },
    // A crocheted cloth over the back.
    { at: [0, .93, -.36], size: [.42, .09, .175], color: '#d9cfb8' }, { at: [0, .82, -.36], size: [.3, .14, .172], color: '#cfc4ab' }])), wool);
  chair.position.set(GRANNY.x, 0, GRANNY.z);
  chair.rotation.y = GRANNY.yaw;
  // The TV: a wooden box with a deep back, on a small cupboard.
  const top = GRANNY.set.y, set = new THREE.Group(), W = '#6b4327';
  set.position.set(GRANNY.set.x, 0, GRANNY.set.z);
  set.rotation.y = GRANNY.set.yaw;
  const box = new THREE.Mesh(geo(mergeGeometries([solid([
    { at: [0, top - .02, 0], size: [.54, .04, .42], color: '#7a4e2d' }, { at: [0, .27, 0], size: [.48, .42, .36], color: '#5a3820' }, { at: [0, .3, .182], size: [.01, .3, .01], color: '#2a1a10' },
    ...[[-.2, -.14], [.2, -.14], [-.2, .14], [.2, .14]].map(([x, z]) => ({ at: [x, .03, z] as [number, number, number], size: [.04, .06, .04] as [number, number, number], color: '#2a1a10' })),
    // The frame stands 1 cm in front of the glass.
    { at: [0, top + .22, -.02], size: [.56, .44, .34], color: W }, { at: [0, top + .2, -.22], size: [.36, .3, .1], color: '#1d1a18' },
    { at: [-.255, top + .22, .155], size: [.05, .44, .03], color: W }, { at: [.245, top + .22, .155], size: [.07, .44, .03], color: W },
    { at: [-.0125, top + .4175, .155], size: [.46, .045, .03], color: W }, { at: [-.0125, top + .0375, .155], size: [.46, .075, .03], color: W },
    { at: [.245, top + .3, .175], size: [.035, .035, .015], color: '#b9b09a' }, { at: [.245, top + .23, .175], size: [.035, .035, .015], color: '#b9b09a' },
    { at: [.09, top + .58, -.05], size: [.01, .32, .01], color: '#b9b9b9', tilt: -.5 }, { at: [-.09, top + .58, -.05], size: [.01, .32, .01], color: '#b9b9b9', tilt: .5 }])])!), wool);
  set.add(box);
  group.add(chair, set);

  // ── The films ──────────────────────────────────────────────────────────────────────────────────────────────────
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.colorSpace = THREE.SRGBColorSpace;
  blank.needsUpdate = true;
  const picture = new THREE.MeshBasicMaterial({ map: blank, toneMapped: false, fog: false });
  // WebGL decodes a video's sRGB in the shader, and builds that shader for the black texel: said here, or the film is washed out.
  picture.defines = { ...picture.defines, DECODE_VIDEO_TEXTURE: '' };
  const screen = new THREE.Mesh(geo(new THREE.PlaneGeometry(.43, .3225)), picture);
  screen.name = 'tv-screen__bunica';
  screen.position.set(-.0125, top + .235, .1515);
  set.add(screen);
  let drawnAt = -1e9;
  screen.onBeforeRender = () => { drawnAt = performance.now(); };
  // Pages only (the node tests stub a bare document).
  const dom = typeof document !== 'undefined' && !!document.body && typeof HTMLVideoElement !== 'undefined';
  const shelf = dom ? document.createElement('div') : undefined;
  if (shelf) { shelf.hidden = true; shelf.className = 'tv-videos'; document.body.append(shelf); }
  const reel = (name: Film) => {
    const video = document.createElement('video');
    video.dataset.tv = 'bunica-' + name;
    // The picture only: the sound is shared/granny/sound.ts.
    video.muted = video.defaultMuted = video.playsInline = video.loop = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.preload = 'none';
    video.crossOrigin = 'anonymous';
    shelf!.append(video);
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { video, texture, retryAt: 0, soughtAt: -1e9, seen: false };
  };
  const reels = dom ? { show: reel('show'), ad: reel('ad') } : undefined;
  const hold = () => { if (reels) for (const { video } of Object.values(reels)) if (!video.paused) video.pause(); };
  function drive(p: Adverts | undefined, t: number) {
    if (!reels) return;
    const now = performance.now();
    if (!p || frozen()) { hold(); return; }
    const on = filmAt(p, t), r = reels[on.film], other = reels[on.film === 'show' ? 'ad' : 'show'];
    // Both from the moment somebody comes to this floor: no break waits for its film.
    for (const [name, { video }] of Object.entries(reels) as [Film, typeof r][]) if (!video.src) { video.preload = 'auto'; video.src = FILMS[name]; }
    if (!other.video.paused) other.video.pause();
    // The next break's first second lies ready while the show runs.
    const next = GRANNY_FILMS.ads[p.breaks % GRANNY_FILMS.ads.length];
    if (on.film === 'show' && other.video.readyState >= 1 && !other.video.seeking && Math.abs(other.video.currentTime - next) > .1) other.video.currentTime = next;
    if (r.video.readyState >= 1 && !r.video.seeking) {
      const long = GRANNY_FILMS[on.film], off = Math.abs(r.video.currentTime - on.at), away = Math.min(off, long - off);
      if (away > DRIFT && now - r.soughtAt > 2000) { r.soughtAt = now; r.video.currentTime = on.at; }
    }
    // Black until this film has a picture; then its last one, whatever it is loading.
    if (r.video.readyState >= 2) r.seen = true;
    const map = r.seen ? r.texture : blank;
    if (picture.map !== map) picture.map = map;
    if (now - drawnAt > SEEN_MS) { if (!r.video.paused) r.video.pause(); return; }
    if (r.video.paused && now >= r.retryAt) {
      r.retryAt = now + 3000;
      r.video.play().then(() => { r.retryAt = 0; }, () => {});
    }
  }

  // ── The light on the floor: the TV's in front of it, the candle's around her ───────────────────────────────────
  const soft = (() => {
    const n = 64, data = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = Math.max(0, 1 - Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / (n / 2)) ** 2 * 255;
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
    const map = new THREE.DataTexture(data, n, n);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  })();
  const pool = (w: number, d: number) => {
    const material = new THREE.MeshBasicMaterial({ map: soft, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    const mesh = new THREE.Mesh(geo(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)), material);
    mesh.position.y = .013;
    mesh.renderOrder = 1;
    materials.push(material);
    group.add(mesh);
    return mesh;
  };
  const cold = pool(2.6, 2.6), warm = pool(2.2, 2.2);
  cold.position.set(GRANNY.set.x + .7 * Math.sin(GRANNY.set.yaw), .013, GRANNY.set.z + .7 * Math.cos(GRANNY.set.yaw));

  // ── Herself ────────────────────────────────────────────────────────────────────────────────────────────────────
  let granny: Granny | undefined, p: Adverts | undefined, lamp: number | undefined, torch = 1;
  const clock = tickClock(), at = { x: 0, z: 0, yaw: 0, set: false };
  let now: { clip: Clip; time: number; seat: number } | undefined, from: typeof now, changed = 0, last = 0, wasDark = false;
  const spot = new THREE.Vector3(), glass = new THREE.Vector3(GRANNY.set.x + .3 * Math.sin(GRANNY.set.yaw), top + .25, GRANNY.set.z + .3 * Math.cos(GRANNY.set.yaw));
  function shine(to: typeof light, on: number, tv: number, flame: number) {
    to.at[0].copy(LAMP); to.at[1].copy(glass); to.at[2].copy(spot);
    to.colour[0].copy(WARM).multiplyScalar(level.lamp * on);
    to.colour[1].copy(BLUE).multiplyScalar(level.tv * tv);
    to.colour[2].copy(FLAME).multiplyScalar(level.candle * flame);
    to.fill.copy(WARM).multiplyScalar(level.fill * on);
    to.fill.x += level.dark; to.fill.y += level.dark; to.fill.z += level.dark * 1.3;
  }

  function update(state: Snapshot) {
    const puzzle = state.phase === 'playing' ? state.stairs?.puzzle : undefined;
    p = puzzle?.kind === 'adverts' ? puzzle : undefined;
    lamp = undefined;
    torch = 1;
    const ms = roundNow(), dt = Math.min(.1, (ms - last) / 1000);
    last = ms;
    if (!p) { drive(undefined, 0); now = from = undefined; at.set = false; return; }
    const s = clock(state.tick, ms), t = Math.max(0, s - p.since / HZ), g = p.granny, dark = possessed(p, t), on = lampLevel(p, t, state.calm);
    if (on < 1) lamp = on;
    torch = torchLevel(p, t, state.calm);
    drive(p, s - p.film.at / HZ);
    // The films' own brightness, seen on her and on the floor: it moves a little, never in jumps.
    const tv = on * (.86 + .14 * Math.sin(s * 2.3) * Math.sin(s * 1.1 + 1)), 
      // The candle catches as the dark ends: what it lights first is already the other one.
      flame = dark && !(p.tv === 'warn' && t < SWAP + .08) ? candle(s) : 0;
    picture.color.setScalar(level.screen * Math.min(1, on * 1.1));
    if (!at.set) Object.assign(at, { x: g.x, z: g.z, yaw: g.yaw, set: true });
    const k = 1 - Math.exp(-dt * 14), turn = Math.atan2(Math.sin(g.yaw - at.yaw), Math.cos(g.yaw - at.yaw));
    at.x += (g.x - at.x) * k; at.z += (g.z - at.z) * k; at.yaw += turn * k;
    if (granny) {
      const next = pose(p, t, Math.max(0, s - g.since / HZ));
      if (now && next.clip !== now.clip) { from = now; changed = s; }
      // In the dark of the blink she simply is another: nothing in between.
      if (dark !== wasDark) from = undefined;
      wasDark = dark;
      const f = from ? Math.min(1, Math.max(0, (s - changed) / .22)) : 1, w = f * f * (3 - 2 * f);
      if (f >= 1) from = undefined;
      now = next;
      granny.root.position.set(at.x, 0, at.z);
      granny.root.rotation.y = at.yaw;
      granny.pose(from ? [{ ...from, weight: 1 - w }, { ...next, weight: w }] : [{ ...next, weight: 1 }],
        GRANNY.reach * (from ? from.seat + (next.seat - from.seat) * w : next.seat));
      granny.face(dark, flame, s);
      granny.flame(spot);
      shine(granny.light, p.tv === 'adverts' ? 0 : on, tv, flame);
    } else spot.set(GRANNY.x, 1, GRANNY.z);
    shine(light, p.tv === 'adverts' ? 0 : on, tv, granny ? flame : 0);
    (cold.material as THREE.MeshBasicMaterial).color.setRGB(BLUE.x, BLUE.y, BLUE.z).multiplyScalar(level.glow * tv * (p.tv === 'adverts' ? 1 : .35));
    warm.visible = dark && !!granny;
    warm.position.set(spot.x, .014, spot.z);
    (warm.material as THREE.MeshBasicMaterial).color.setRGB(FLAME.x, FLAME.y, FLAME.z).multiplyScalar(level.glow * .8 * flame);
  }
  /** `seen`: the rooms in this camera's picture (undefined: the phone, everything). */
  function show(seen: ReadonlySet<string> | undefined) { group.visible = !!p && (!seen || seen.has('living')); }

  function dispose() {
    granny?.dispose();
    granny = undefined;
    if (reels) for (const { video, texture } of Object.values(reels)) { video.pause(); video.removeAttribute('src'); video.load(); texture.dispose(); }
    shelf?.remove();
    for (const it of [...geometries, ...materials, picture, blank, soft]) it.dispose();
  }
  return {
    group, textures: [blank, soft] as THREE.Texture[], update, show, dispose,
    /** Her lamp's level while it fails, undefined when it is steady. */
    get lamp() { return lamp; },
    /** What is left of the torches near her, 0 to 1. */
    get torch() { return torch; },
    /** Her model, once it has been drawn (world.ts useGranny). */
    seat(it: Granny) { granny = it; group.add(it.root); },
  };
}
