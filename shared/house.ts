// M-112: the house's own events on a page: draws what the server says is there (shared/level/house.ts), on a phone as on each of the
// TV's cameras. The eyes are one small picture of both, which turns to whoever looks at it; Sebi's other self is shared/sebi/haunter.ts.
import * as THREE from 'three';
import { HZ } from './constants.ts';
import { roomAt, WALL_HEIGHT } from './level/apartment.ts';
import { along, EYES, eyesAt, HOUSE, PACK, PACK_NEAR, run, type HouseEvent } from './level/house.ts';
import type { Snapshot } from './protocol.ts';
import type { SebiActor } from './sebi/actor.ts';
import { createHaunter, type Haunter } from './sebi/haunter.ts';

/** Metres, both eyes: 8 cm from one to the other. */
const WIDTH = .15, HEIGHT = .056;

function picture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  for (const x of [60, 196]) {
    ctx.save();
    ctx.translate(x, 48);
    ctx.scale(1, .66);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    glow.addColorStop(0, 'rgba(214,210,196,1)'); glow.addColorStop(.35, 'rgba(170,166,150,.8)');
    glow.addColorStop(.6, 'rgba(90,88,80,.25)'); glow.addColorStop(1, 'rgba(40,40,38,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-56, -60, 112, 120);
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createHouse() {
  const group = new THREE.Group();
  group.name = 'house';
  const material = new THREE.SpriteMaterial({ map: picture(), color: '#d8d2bf', transparent: true, depthWrite: false, fog: false });
  const eyes = new THREE.Sprite(material);
  eyes.visible = false;
  eyes.position.set(HOUSE.eyes.x, EYES.height, HOUSE.eyes.z);
  group.add(eyes);
  const pack = PACK.map(({ x, y, z }) => {
    const one = new THREE.Sprite(material.clone());
    one.position.set(x, y, z);
    one.visible = false;
    group.add(one);
    return { one, open: 0, room: roomAt({ x, z }) };
  });
  let him: Haunter | undefined;
  const began: Partial<Record<HouseEvent, { since: number; from: number }>> = {}, gaze = new THREE.Vector3();
  const self = (sebi?: SebiActor) => {
    if (!him) { const one = sebi?.standIn(); if (one) { him = createHaunter(one); group.add(him.root); him.root.visible = false; } }
    return him;
  };
  return {
    group,
    /** Every frame. `now`: this page's clock of the round, ms. `eye`: this page's own eye (the TV: its room's camera). */
    update(state: Snapshot, now: number, sebi: SebiActor | undefined, eye: { x: number; y: number; z: number }) {
      const view = state.phase === 'playing' ? state.house : undefined;
      /** Seconds since it came and since it went, on this page's own clock between two snapshots. */
      const at = (event: HouseEvent) => {
        const it = view?.[event];
        if (!it) { began[event] = undefined; return; }
        if (began[event]?.since !== it.since) began[event] = { since: it.since, from: now - (state.tick - it.since) * 1000 / HZ };
        const t = (now - began[event]!.from) / 1000, gone = it.out === undefined ? undefined : Math.max(0, t - (it.out - it.since) / HZ);
        return gone !== undefined && gone >= HOUSE[event].gone ? undefined : { t, gone };
      };
      const seen = at('eyes'), open = seen ? eyesAt(seen.t, seen.gone) : 0;
      eyes.visible = open > .02;
      eyes.scale.set(WIDTH, HEIGHT * Math.max(.05, open), 1);
      material.opacity = open;
      pack.forEach((it, i) => {
        const want = i < (view?.pack ?? 0) && !!it.room && state.dark.includes(it.room) && Math.hypot(PACK[i].x - eye.x, PACK[i].z - eye.z) > PACK_NEAR ? 1 : 0;
        // Never in step: each blinks at its own time.
        it.open += (want - it.open) * .12;
        const k = Math.min(it.open, want ? eyesAt(now / 1000 + i * 1.7 + 2) : 1);
        it.one.visible = k > .03;
        it.one.scale.set(WIDTH, HEIGHT * Math.max(.05, k), 1);
        it.one.material.opacity = k;
      });
      const crawl = at('crawl'), peek = at('peek');
      if (him) him.root.visible = !!(crawl || peek);
      if (!crawl && !peek || !self(sebi)) return;
      him!.root.visible = true;
      gaze.set(eye.x, eye.y, eye.z);
      if (crawl) {
        const walked = crawl.gone === undefined ? 0 : run(crawl.gone), spot = along(walked);
        // Off he goes: he looks where he runs.
        if (walked > .4) gaze.set(spot.x + spot.way.x * 3, spot.y - .5, spot.z + spot.way.z * 3);
        him!.cling(spot, spot.way, WALL_HEIGHT, walked, gaze);
      } else {
        // Out slowly, back a little faster.
        const k = Math.min(1, peek!.t / 2.2, peek!.gone === undefined ? 1 : 1 - peek!.gone / HOUSE.peek.gone);
        him!.peek(HOUSE.peek, 1, k * k * (3 - 2 * k), gaze);
      }
    },
    /** Behind the loading screen: he is made, and all is drawn once (far under the floor). */
    prepare(sebi?: SebiActor) {
      eyes.visible = true;
      if (self(sebi)) { him!.root.visible = true; him!.root.position.y = -50; }
    },
    dispose() { him?.dispose(); for (const { one } of pack) one.material.dispose(); material.map?.dispose(); material.dispose(); },
  };
}
