// M-049: Bunica's corner of the living room on floor 2: her armchair, her old TV with the two films on it, the light they
// and her candle give, and herself once her model is in. Everything goes by the server's ticks (act.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRANNY } from '../level/stairs.ts';
import { furniture, TV_OFF } from '../level/apartment.ts';
import type { PictureId } from '../decor/pictures.ts';
import { frozen, roundNow } from '../pause.ts';
import type { Player, Snapshot } from '../protocol.ts';
import { AERIAL, GRANNY_FILMS, GRANNY_TIMES as T, HZ } from '../constants.ts';
import { FILM, hersOf, momentsOf, ss, type Moment } from './attack.ts';
import { createGrapple, type Them } from './grapple.ts';
import { candle, glancing, hopping, keyAt, laughing, straining, running, SWAP, BLACK, heldFor, filmAt, lampLevel, pose, possessed, tickClock, torchLevel, trembling, type Adverts, type Clip } from './act.ts';
import { glassFish, shine } from './fish.ts';
import { aerial, armchair, key, radio, runner, SET_SCREEN, stand, television, tuner, TUNER, wool } from './furniture.ts';
import { GRANNY_LAMP, grannyLight, litBy } from './light.ts';
import { DOORSTEP, loudAt } from './door.ts';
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
const WHITE = new THREE.Color(1, 1, 1), CANDLE = new THREE.Color(1, .6, .3), warmth = new THREE.Color();
/** How strong each is. `lamp`, `tv`, `candle`: at the lamp; `fill`: everywhere. */
const LIGHT = { phone: { lamp: 2.1, tv: 1.5, candle: 1.1, fill: .16, dark: .012, glass: 1, screen: 1, glow: .3 }, tv: { lamp: 1.1, tv: 1.6, candle: 1.3, fill: .14, dark: .035, glass: .8, screen: .8, glow: .3 } } as const;

export function createParlour(phone: boolean, picture: (id: PictureId) => THREE.Texture) {
  const group = new THREE.Group(), level = LIGHT[phone ? 'phone' : 'tv'];
  group.name = 'parlour';
  const light = grannyLight(), geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T) => { geometries.push(g); return g; };
  // ── Her things (M-087): armchair, television on its stand, the radio by the wall. What shares a material is one mesh ──
  const things = picture('parlour'), look = { map: things, vertexColors: true, roughness: .95, metalness: 0 };
  const wood = litBy(new THREE.MeshStandardMaterial(look), light), thread = litBy(new THREE.MeshStandardMaterial({ ...look, alphaTest: .45, side: THREE.DoubleSide }), light);
  const S = GRANNY.set, top = S.y, unit = furniture.find((f) => f.id === 'livingTvUnit')!.box;
  const at3 = (g: THREE.BufferGeometry, x: number, y: number, z: number, yaw: number) => g.rotateY(yaw).translate(x, y, z);
  const onUnit = (g: THREE.BufferGeometry, y: number) => at3(g, unit.x + unit.w / 2 + TV_OFF - .06, y, unit.z + unit.d / 2 - .015, Math.PI);
  const one = (parts: THREE.BufferGeometry[]) => { const g = geo(mergeGeometries(parts)!); for (const part of parts) part.dispose(); return g; };
  const chair = armchair();
  group.add(
    new THREE.Mesh(one([at3(chair.solid, GRANNY.x, 0, GRANNY.z, GRANNY.yaw), at3(television(), S.x, top, S.z, S.yaw), at3(stand(top), S.x, 0, S.z, S.yaw), onUnit(radio(), .468)]), wood),
    new THREE.Mesh(one([at3(chair.lace, GRANNY.x, 0, GRANNY.z, GRANNY.yaw), at3(runner(.42, .16, -.12, .05), S.x, top + .4475, S.z, S.yaw), onUnit(runner(1.15, .18, -.1, .07), .467)]), thread));
  // The glass fish on the television. Its clear parts do not see the room's light: update() gives it to them.
  const fish = glassFish(), shines = [shine(true), shine(false)], milk = litBy(new THREE.MeshStandardMaterial({ ...look, map: picture('fish'), side: THREE.DoubleSide }), light);
  const clear = new THREE.MeshMatcapMaterial({ matcap: shines[0], transparent: true, opacity: .5 });
  const skin = new THREE.MeshMatcapMaterial({ matcap: shines[1], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  materials.push(wood, thread, milk, clear, skin);
  [[fish.milk, milk], [fish.clear, clear], [fish.skin, skin]].forEach(([g, material], i) => {
    const mesh = new THREE.Mesh(geo(g as THREE.BufferGeometry), material as THREE.Material);
    mesh.position.set(S.x, top + .449, S.z);
    mesh.rotation.y = S.yaw + .12;
    mesh.renderOrder = i && i + 1;
    group.add(mesh);
  });
  const set = new THREE.Group();
  set.position.set(S.x, 0, S.z);
  set.rotation.y = S.yaw;
  group.add(set);

  // ── M-119: the aerial, and the key on its string from her lap to the cabinet's lock ─────────────────────────────
  const rods = new THREE.Mesh(geo(aerial()), wood), foot = new THREE.Vector3(.235, top + .449, -.03);
  rods.position.copy(foot);
  set.add(rods);
  // M-208: the knob that finds the station.
  const knob = new THREE.Mesh(geo(tuner()), wood);
  knob.position.set(TUNER.x, top + TUNER.y, TUNER.z);
  set.add(knob);
  const { lap, arm, lock } = GRANNY.string, SAG = .3;
  const { curve, thread: line } = wool([[lap.x, lap.y, lap.z], [(lap.x + arm.x) / 2, .662, (lap.z + arm.z) / 2], [arm.x, arm.y + .012, arm.z], [arm.x - .04, .5, arm.z + .12],
    [(arm.x + lock.x) / 2 - .02, SAG, (arm.z + lock.z) / 2], [lock.x, SAG + .02, lock.z - .16], [lock.x, lock.y, lock.z]], .0045, 60);
  const yarn = new THREE.Mesh(geo(line), wood), brass = new THREE.Mesh(geo(key()), wood), along = new THREE.Vector3(), tangent = new THREE.Vector3(), AHEAD = new THREE.Vector3(1, 0, 0);
  group.add(yarn, brass);
  const threads = line.index!.count;
  /** Where on the string the arm of her chair is. */
  const ON_ARM = .3;
  function string(p: Adverts, s: number) {
    // Up on her feet she has it with her: what is left hangs over the arm of the chair.
    const out = p.key.out !== undefined, gone = !out && p.granny.act !== 'sit', at = gone ? ON_ARM : Math.min(1, keyAt(p, s)), first = Math.floor(at * 60) * 30;
    line.setDrawRange(first, threads - first);
    yarn.visible = first < threads;
    brass.visible = !gone;
    curve.getPointAt(at, along); curve.getTangentAt(at, tangent);
    // In the lock it points into the cabinet.
    if (at >= 1) tangent.set(0, 0, 1);
    brass.position.copy(along);
    // M-195: it jumps with her laughs, and the string with it.
    // M-210: and shivers where it stands when it is pulled at and she does not laugh.
    const hop = hopping(p, s) + straining(p, s);
    brass.position.y += hop;
    yarn.position.y = hop;
    brass.quaternion.setFromUnitVectors(AHEAD, tangent);
  }
  const snowy = (() => {
    const w = 160, h = 120, data = new Uint8Array(w * h * 4);
    let seed = 7;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let y = 0; y < h; y++) { const band = .75 + .25 * Math.sin(y * .21) * Math.sin(y * .083 + 2); for (let x = 0; x < w; x++) { const v = 215 * random() ** 1.6 * band; data.set([v * .93, v * .97, v, 255], (y * w + x) * 4); } }
    const map = new THREE.DataTexture(data, w, h);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  })();
  const snow = new THREE.MeshBasicMaterial({ map: snowy, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const flurry = new THREE.Mesh(geo(new THREE.PlaneGeometry(.43, .3225)), snow);
  flurry.position.set(SET_SCREEN.x, top + SET_SCREEN.y, SET_SCREEN.z + .0015);
  set.add(flurry);
  materials.push(snow);
  /** Her shoulders and her head on top of the clip, and back before the next one is laid. */
  const nudged: { bone: THREE.Object3D; q: THREE.Quaternion }[] = [], step = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0), FRONT = new THREE.Vector3(0, 0, 1), axis = new THREE.Vector3(), whole = new THREE.Quaternion();
  const unlean = () => { for (const { bone, q } of nudged.splice(0)) bone.quaternion.copy(q); };
  /** `by` radians round an axis of hers (her own up, or across), not the bone's. */
  function lean(name: string, about: THREE.Vector3, by: number) {
    const bone = granny?.bones[name];
    if (!bone?.parent || !by) return;
    if (!nudged.some((it) => it.bone === bone)) nudged.push({ bone, q: bone.quaternion.clone() });
    axis.copy(about).applyQuaternion(granny!.root.getWorldQuaternion(whole)).applyQuaternion(bone.parent.getWorldQuaternion(whole).invert());
    bone.quaternion.premultiply(step.setFromAxisAngle(axis.normalize(), by));
    bone.updateWorldMatrix(false, true);
  }

  // ── The films ──────────────────────────────────────────────────────────────────────────────────────────────────
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.colorSpace = THREE.SRGBColorSpace;
  blank.needsUpdate = true;
  const film = new THREE.MeshBasicMaterial({ map: blank, toneMapped: false, fog: false });
  // WebGL decodes a video's sRGB in the shader, and builds that shader for the black texel: said here, or the film is washed out.
  film.defines = { ...film.defines, DECODE_VIDEO_TEXTURE: '' };
  const screen = new THREE.Mesh(geo(new THREE.PlaneGeometry(.43, .3225)), film);
  screen.name = 'tv-screen__bunica';
  screen.position.set(SET_SCREEN.x, top + SET_SCREEN.y, SET_SCREEN.z);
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
    if (film.map !== map) film.map = map;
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
  let now: { clip: Clip; time: number; seat: number } | undefined, lurked: string | undefined, from: typeof now, changed = 0, last = 0, wasDark = false;
  const spot = new THREE.Vector3(), glass = new THREE.Vector3(GRANNY.set.x + .3 * Math.sin(GRANNY.set.yaw), top + .25, GRANNY.set.z + .3 * Math.cos(GRANNY.set.yaw));
  function lamps(to: typeof light, on: number, tv: number, flame: number) {
    to.at[0].copy(LAMP); to.at[1].copy(glass); to.at[2].copy(spot);
    to.colour[0].copy(WARM).multiplyScalar(level.lamp * on);
    to.colour[1].copy(BLUE).multiplyScalar(level.tv * tv);
    to.colour[2].copy(FLAME).multiplyScalar(level.candle * flame);
    to.fill.copy(WARM).multiplyScalar(level.fill * on);
    to.fill.x += level.dark; to.fill.y += level.dark; to.fill.z += level.dark * 1.3;
  }

  // ── M-106: whom she has by the throat ──
  const grapple = createGrapple(), side = { f: new THREE.Vector3(), r: new THREE.Vector3() }, flown = { f: new THREE.Vector3(), r: new THREE.Vector3() }, eyeOf = new THREE.Vector3();
  /** Hers, and everybody's. `slammed`: the second the door fell to behind them. */
  let moment: Moment | undefined, all: Moment[] = [], second = 0, fierce = 1, slammed: number | undefined;
  const dropped = (who?: Player['character']) => { const m = all.find((it) => it.who === who); return m ? 1 - .85 * ss(FILM.grab, FILM.grab + .4, m.t) * (1 - ss(FILM.open, FILM.up, m.t)) : 1; };
  /** After everybody stands where they stand: the two bodies, her face, and the flame in her hand. `body`: a player's, if this page
   *  draws it; `eye`: where the player of this page sees from. */
  function seize(players: readonly Player[], body: (who: Player['character']) => Them | undefined, eye?: { x: number; y: number; z: number }, me?: Player['character']) {
    if (!granny || !p || !at.set) return;
    const { root } = granny, g = p.granny;
    side.f.set(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y));
    side.r.set(-side.f.z, 0, side.f.x);
    const her = { root, bones: granny.bones, head: granny.head };
    // Each of those thrown, with their back to the way they fly.
    for (const m of all) if (m.t >= FILM.out) {
      const it = players.find((q) => q.character === m.who), them = it && body(m.who);
      if (!them) continue;
      flown.f.set(Math.sin(it.yaw), 0, Math.cos(it.yaw)); flown.r.set(-flown.f.z, 0, flown.f.x);
      grapple.fling(them, m, second, flown);
    }
    if (moment) {
      const it = players.find((q) => q.character === moment!.who), them = it && body(it.character);
      if (!it) { granny.grind(); return; }
      if (eye && it.character === me) eyeOf.copy(eye as THREE.Vector3); else eyeOf.set(it.x, 1.53, it.z);
      granny.grind(grapple.pose(her, moment, second, side, them, eyeOf));
    } else {
      granny.grind();
      if (g.act !== 'chase') { grapple.rest(); return; }
      // Whoever is within her reach.
      let near = 0;
      for (const q of players) if (!q.ghost && !q.hidden && !q.held) {
        const x = q.x - root.position.x, z = q.z - root.position.z, far = Math.hypot(x, z);
        if (x * side.f.x + z * side.f.z > .7 * far) near = Math.max(near, 1 - ss(.62, 1.5, far));
      }
      grapple.lunge(her, near, second, side);
    }
    granny.burn();
    granny.flame(spot);
    // (By its light alone they see her: it burns higher for them than for the cameras.)
    for (const it of [granny.light, light]) { it.at[2].copy(spot); it.colour[2].multiplyScalar(fierce * (1 + .7 * (1 - dropped(me)))); }
    warm.position.set(spot.x, .014, spot.z);
  }

  let porch: THREE.Object3D | undefined, burning = 0;
  /** M-096: in the front door, on her feet, in the landing's light. */
  function visiting(state: Snapshot, s: number) {
    if (!granny || !porch) return;
    const visit = state.phase === 'playing' && state.visit?.phase !== 'knock' ? state.visit : undefined, { root } = granny;
    if (!visit) { if (root.parent === porch) { group.add(root); root.visible = true; } return; }
    if (root.parent !== porch) porch.add(root);
    root.visible = visit.phase !== 'slam';
    const line = visit.line, loud = line ? loudAt(line.id, s - line.tick / HZ) : 0;
    // The end of the clip is the only way she has of standing: a little bent.
    root.position.set(DOORSTEP.x, 0, DOORSTEP.z);
    root.rotation.y = Math.PI + .04 * Math.sin(s * .8) + .03 * loud;
    granny.pose([{ clip: 'StandUp', time: Infinity, weight: 1 }], 0);
    granny.talk(loud);
    granny.face(false, 0, s);
    lamps(granny.light, 1, 0, 0);
    granny.light.at[0].set(DOORSTEP.x + .3, 2.3, DOORSTEP.z - .9);
  }

  function update(state: Snapshot) {
    const puzzle = state.phase === 'playing' ? state.stairs?.puzzle : undefined;
    p = puzzle?.kind === 'adverts' ? puzzle : undefined;
    lamp = undefined;
    torch = 1;
    const ms = roundNow(), dt = Math.min(.1, (ms - last) / 1000);
    last = ms;
    unlean();
    if (!p) { granny?.mood('neutral'); visiting(state, clock(state.tick, ms)); }
    else if (granny && granny.root.parent !== group) { group.add(granny.root); granny.root.visible = true; }
    if (!p) { drive(undefined, 0); now = from = undefined; at.set = false; moment = slammed = undefined; all = []; granny?.grind(); return; }
    const s = clock(state.tick, ms), t = Math.max(0, s - p.since / HZ), g = p.granny, dark = possessed(p, t), on = lampLevel(p, t, state.calm);
    if (on < 1) lamp = on;
    torch = torchLevel(p, t, state.calm);
    drive(p, s - p.film.at / HZ);
    // The films' own brightness, seen on her and on the floor: it moves a little, never in jumps.
    const tv = on * (.86 + .14 * Math.sin(s * 2.3) * Math.sin(s * 1.1 + 1)), 
      // The candle catches as the dark ends: what it lights first is already the other one.
      flame = burning = dark && !(p.tv === 'warn' && t < SWAP + .08) && !(p.tv === 'off' && (g.act === 'lurk' || g.act === 'sit' || (heldFor(p, t) ?? 1) < BLACK)) ? candle(s) : 0;
    film.color.setScalar(level.screen * Math.min(1, on * 1.1));
    // M-119: snow over it, more and more; it jumps some twenty times a second (slowly for who asked for a calm picture).
    const shaky = trembling(p, s), poor = p.tv === 'show' ? Math.max(1 - p.signal, state.calm ? 0 : shaky * .2) : 0, jump = Math.floor(s * (state.calm ? 5 : 22));
    flurry.visible = poor > .02;
    snow.opacity = Math.min(.97, poor ** .75);
    snow.color.setScalar(level.screen * Math.min(1, on * 1.1) * .8);
    snowy.offset.set(jump * .377 % 1, jump * .613 % 1);
    knob.rotation.z += (-p.aerial.angle * AERIAL.sweep - knob.rotation.z) * (1 - Math.exp(-dt * 16));
    rods.rotation.z = shaky * .09 * Math.sin(s * 41);
    string(p, s);
    // In the dark she is somewhere else: nobody sees her on the way.
    const place = g.act === 'lurk' ? 'dark' : g.act === 'hold' && g.each ? 'throat:' + g.grip?.who : undefined;
    if (place && place !== lurked) at.set = false;
    lurked = place;
    if (!at.set) Object.assign(at, { x: g.x, z: g.z, yaw: g.yaw, set: true });
    all = dark ? momentsOf(p, s) : [];
    moment = dark ? hersOf(p, s) : undefined;
    second = s;
    // Her candle flares as the door falls to.
    if (g.act !== 'slam' || !state.closed.includes('living')) slammed = undefined; else slammed ??= s;
    fierce = moment && slammed !== undefined ? 1 + ss(-.1, .2, s - slammed) * (1 - ss(FILM.open, FILM.up, moment.t)) : 1;
    // Closer to whom she holds than the steps of the snapshots would leave her.
    const k = 1 - Math.exp(-dt * (moment ? 24 : 14)), turn = Math.atan2(Math.sin(g.yaw - at.yaw), Math.cos(g.yaw - at.yaw));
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
      const clips = from ? [{ ...from, weight: 1 - w }, { ...next, weight: w }] : [{ ...next, weight: 1 }];
      if (moment && moment.t < FILM.out + (T.throwTicks / HZ)) for (const it of clips) if (it.clip === 'Run') {
        const run = running(moment.t);
        clips.push({ clip: 'StandUp', time: Infinity, seat: 0, weight: it.weight * (1 - run) });
        it.weight *= run;
        break;
      }
      granny.pose(clips,
        GRANNY.reach * (from ? from.seat + (next.seat - from.seat) * w : next.seat));
      const laugh = laughing(p, s), glance = glancing(p, s);
      if (laugh) {
        // Five times a second, not quite evenly: seen from the door with the sound off.
        const beat = Math.abs(Math.sin(s * 15.5 + .8 * Math.sin(s * 3.1)));
        lean('Chest', ACROSS, laugh * (.03 + .05 * beat));
        for (const side of ['LeftShoulder', 'RightShoulder']) lean(side, FRONT, laugh * beat * (side === 'LeftShoulder' ? .13 : -.13));
        lean('Head', ACROSS, -laugh * (.1 + .05 * beat));
        granny.talk(laugh * (.25 + .7 * beat));
      } else {
        granny.talk(0);
        // A poor picture: she cranes to see it.
        if (poor > .3 && g.act === 'sit') { const cross = (poor - .3) / .7; lean('Chest', ACROSS, .07 * cross); lean('Head', FRONT, .16 * cross * Math.sin(s * 1.7)); lean('Head', UP, .12 * cross * Math.sin(s * .9 + 1)); }
      }
      if (glance) { lean('Chest', UP, glance * .18); lean('Neck', UP, glance * .35); lean('Head', UP, glance * .47); }
      // M-210: with a poor picture the mouth is shut and its corners down: bared teeth looked like a laugh, and the string gives at a laugh.
      granny.mood(laugh ? 'happy' : glance ? 'suspicious' : poor > .3 ? 'sad' : 'amused');
      granny.face(dark, flame, s);
      granny.flame(spot);
      lamps(granny.light, p.tv === 'adverts' || p.tv === 'off' ? 0 : on, tv, flame);
    } else spot.set(GRANNY.x, 1, GRANNY.z);
    lamps(light, p.tv === 'adverts' || p.tv === 'off' ? 0 : on, tv, granny ? flame : 0);
    // The glass: the lamp's light, a little of her candle's, next to nothing in the dark.
    const near = .5 * flame / (1 + GRANNY_LAMP.fall * spot.distanceToSquared(glass));
    for (const { color } of [clear, skin]) color.copy(WHITE).multiplyScalar(level.glass * (.05 + .95 * (p.tv === 'adverts' || p.tv === 'off' ? 0 : on))).add(warmth.copy(CANDLE).multiplyScalar(level.glass * near));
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
    for (const it of [...geometries, ...materials, film, blank, soft, snowy, ...shines]) it.dispose();
  }
  return {
    /** M-119: what USE outlines: her television (M-208), and the string along all that can be reached. */
    shapes: () => {
      const { x, z, yaw } = GRANNY.set, of = television().translate(0, top, 0).rotateY(yaw).translate(x, 0, z);
      const near = wool([...Array(9)].map((_, i) => { const v = curve.getPointAt(.12 + i * .085); return [v.x, v.y, v.z] as [number, number, number]; }), .011, 24).thread;
      return [['aerial:' + GRANNY.aerial, of], ['string:' + GRANNY.string.id, near]] as [string, THREE.BufferGeometry][];
    },
    group, textures: [blank, soft, snowy, ...shines] as THREE.Texture[], update, seize, show, dispose,
    /** M-106: what the torch of whoever she has still gives. */
    dropped,
    /** M-106: every bone as its clip left it, before the next clips are laid. */
    loose() { grapple.back(); },
    /** Her lamp's level while it fails, undefined when it is steady. */
    get lamp() { return lamp; },
    /** What is left of the torches near her, 0 to 1. */
    get torch() { return torch; },
    /** M-119: her candle: where the flame is, and how high (0: it does not burn). */
    candle: { at: spot, get level() { return burning; } },
    /** M-096: where she stands when she visits. */
    porch(landing: THREE.Object3D) { porch = landing; },
    /** Her model, once it has been drawn (world.ts useGranny). */
    seat(it: Granny) { granny = it; group.add(it.root); },
  };
}
