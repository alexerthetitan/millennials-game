// M-110: what the items do, seen in the room itself (no text says it): steam over the radiator with the wrench on it, sparks at
// the fuse box, the spray's cloud, stars round Sebi's head while something has him, his tea and the magazine in his hands.
// One set of sprites, made once: nothing compiles mid-round.
import * as THREE from 'three';
import { HZ } from './constants.ts';
import { heaters, roomAt, type RoomId } from './level/apartment.ts';
import { itemModel } from './items/models.ts';
import { fusePoint } from './level/items.ts';
import type { Snapshot } from './protocol.ts';

/** Seconds: the burst when the wrench goes on, the sparks at the fuse box, the cloud of the spray. */
const BURST = 2.5, SPARKS = 1.6, CLOUD = 1.8;
const STEAM = 9, STARS = 14, PUFFS = 7;
const COLOURS = { fuse: '#ffe45c', glitter: '#ff7ad9', oil: '#ffd23f' } as const;

/** A small white picture out of `level(x, y)`, each from -1 to 1. (No canvas: the node tests have none.) */
export function picture(level: (x: number, y: number) => number, size = 32) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = Math.max(0, Math.min(1, level((x + .5) / size * 2 - 1, (y + .5) / size * 2 - 1)));
    data.set([255, 255, 255, Math.round(a * 255)], (y * size + x) * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
/** A steady "random" number for the `i`th of something. */
export const some = (i: number, k = 1) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return n - Math.floor(n); };

export function createReactions() {
  const group = new THREE.Group();
  group.name = 'reactions';
  const soft = picture((x, y) => (1 - Math.hypot(x, y)) ** 1.5);
  const star = picture((x, y) => { const d = Math.hypot(x, y); return (1 - d) * (.04 / (Math.abs(x * y) + .03)); });
  const room = new Map<THREE.Object3D, RoomId | undefined>();
  const set = (n: number, map: THREE.Texture, additive: boolean) => Array.from({ length: n }, () => {
    const it = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, ...(additive ? { blending: THREE.AdditiveBlending } : {}) }));
    it.visible = false;
    group.add(it);
    return it;
  });
  const steam = set(STEAM, soft, false), puffs = set(PUFFS, soft, false), sparks = set(STARS, star, true), stars = set(STARS, star, true);
  const put = (it: THREE.Sprite, x: number, y: number, z: number, size: number, opacity: number, where: RoomId | undefined) => {
    it.position.set(x, y, z);
    it.scale.setScalar(size);
    it.material.opacity = opacity;
    it.visible = opacity > .01;
    room.set(it, where);
  };
  const hide = (list: THREE.Sprite[]) => { for (const it of list) it.visible = false; };
  const held = new Map<'zara' | 'ceai', THREE.Object3D>(), hand = new THREE.Vector3(), head = new THREE.Vector3();

  /** `him`: where his head and his hands are, if he is in the picture; `has`: what they hold. */
  function update(state: Snapshot, now: number, him?: { head?: THREE.Vector3; hands?: THREE.Vector3; has?: 'zara' | 'ceai'; yaw: number }) {
    const { items, tick } = state, since = (from: number) => (tick - from) / HZ, playing = state.phase === 'playing';
    // Steam: a burst out of the valve, then a steady wisp for as long as it heats.
    const at = playing && items?.hot && heaters.find((h) => h.room === items.hot!.room);
    if (at && state.heat?.open.includes(at.room)) {
      const age = since(items.hot!.tick), burst = Math.max(0, 1 - age / BURST), { box: b, normal: n } = at, wide = b.w > b.d ? b.w : b.d;
      steam.forEach((it, i) => {
        const t = (now / 1000 * (.38 + burst * .5) + i / STEAM) % 1, side = (some(i) - .5) * wide * .8, out = .1 + t * (.12 + burst * .3);
        put(it, b.x + b.w / 2 + n.x * (b.w / 2 + out) + (n.x ? 0 : side), .62 + t * (.75 + burst * .4), b.z + b.d / 2 + n.z * (b.d / 2 + out) + (n.z ? 0 : side),
          .16 + t * (.34 + burst * .3), Math.sin(Math.PI * t) * (.3 + burst * .4), at.room);
      });
    } else hide(steam);
    // The fuse box: sparks that fall.
    const dazed = playing ? items?.dazed : undefined, zap = playing && items?.fuse !== undefined ? fuseAt(tick, items.fuse) : undefined;
    if (zap !== undefined && zap < SPARKS) {
      const box = fusePoint();
      sparks.forEach((it, i) => {
        const t = Math.max(0, zap - some(i, 3) * .7), k = t / .8, out = t * (.5 + some(i));
        it.material.color.set(COLOURS.fuse);
        put(it, box.x + .06 + out, box.y + t * (some(i, 2) * 1.6) - 3.2 * t * t, box.z + (some(i, 4) - .5) * 2 * t, .14 * (1 - k * .6), t && k < 1 ? 1 - k * k : 0, 'hall');
      });
    } else hide(sparks);
    // The spray: a greenish cloud where it went.
    const spray = playing ? items?.spray : undefined, blown = spray ? since(spray.tick) : Infinity;
    if (spray && blown >= 0 && blown < CLOUD) {
      const k = blown / CLOUD;
      puffs.forEach((it, i) => {
        it.material.color.set('#d5e6b8');
        put(it, spray.x + (some(i) - .5) * (.3 + k), 1.35 + (some(i, 2) - .5) * .5 + k * .15, spray.z + (some(i, 3) - .5) * (.3 + k), .3 + k * .7, (1 - k) * .5, roomAt(spray));
      });
    } else hide(puffs);
    // Round Sebi's head; the glitter falls all over him.
    if (dazed && him?.head && tick < dazed.until) {
      const { by } = dazed, rain = by === 'glitter', here = state.sebi && roomAt(state.sebi);
      head.copy(him.head);
      stars.forEach((it, i) => {
        it.material.color.set(rain && i % 3 === 0 ? '#ffe9a8' : COLOURS[by]);
        const twinkle = .55 + .45 * Math.sin(now / 90 + i * 2.4);
        if (rain) {
          const t = (now / 1400 + some(i)) % 1, a = i * 2.399 + now / 900, r = .18 + .22 * some(i, 2);
          put(it, head.x + Math.cos(a) * r, Math.max(.05, head.y + .3 - t * 1.3), head.z + Math.sin(a) * r, .1 + .06 * twinkle, twinkle * Math.min(1, (1 - t) * 3), here);
        } else if (i < 6) {
          const a = i / 6 * Math.PI * 2 + now / 260;
          put(it, head.x + Math.cos(a) * .27, head.y + .2 + Math.sin(a * 2) * .04, head.z + Math.sin(a) * .27, .15, twinkle, here);
        } else it.visible = false;
      });
    } else hide(stars);
    // In his hands.
    for (const kind of ['zara', 'ceai'] as const) {
      let it = held.get(kind);
      if (!it) {
        it = itemModel(kind, kind === 'zara' ? .3 : .17);
        if (!it) continue;
        held.set(kind, it);
        group.add(it);
      }
      it.visible = him?.has === kind && !!him.hands;
      if (!it.visible) continue;
      hand.copy(him!.hands!);
      const dx = -Math.sin(him!.yaw), dz = -Math.cos(him!.yaw);
      it.position.set(hand.x + dx * .06, hand.y - (kind === 'zara' ? 0 : .05), hand.z + dz * .06);
      // The magazine stands up in his hands, its back to who looks at him.
      it.rotation.set(kind === 'zara' ? 1.05 : 0, him!.yaw + Math.PI, 0, 'YXZ');
      room.set(it, state.sebi && roomAt(state.sebi));
    }
    for (const it of group.children) it.userData.want = it.visible;
  }
  /** Seconds since the fuse went in; `until` is when its light ends, so it is counted from the first picture that has it. */
  let lit: { until: number; tick: number } | undefined;
  function fuseAt(tick: number, until: number) {
    if (lit?.until !== until || tick < lit.tick) lit = { until, tick };
    return (tick - lit.tick) / HZ;
  }
  return {
    group, update,
    /** TV feeds: only what is in a room the feed sees. */
    show(seen: ReadonlySet<RoomId>) { for (const it of group.children) { const where = room.get(it); it.visible = !!it.userData.want && (!where || seen.has(where)); } },
    /** Everything once, to compile it. */
    prepare() { for (const it of group.children) it.visible = true; },
    dispose() {
      for (const it of [...steam, ...puffs, ...sparks, ...stars]) it.material.dispose();
      soft.dispose();
      star.dispose();
    },
  };
}
