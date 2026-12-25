// M-112: the eyes in the dark room (shared/level/house.ts): one small picture of both, which always turns to whoever looks at it, on a
// phone as on each of the TV's cameras. No light, no body.
import * as THREE from 'three';
import { HZ } from './constants.ts';
import { EYES, EYE_SPOTS, eyesAt, type EyesView } from './level/house.ts';

const WIDTH = .34, HEIGHT = .13;

function picture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  for (const x of [58, 198]) {
    ctx.save();
    ctx.translate(x, 48);
    ctx.scale(1, .72);
    // Dull, brighter in the middle, no hard edge.
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
    glow.addColorStop(0, 'rgba(236,226,190,1)'); glow.addColorStop(.3, 'rgba(206,190,140,.95)');
    glow.addColorStop(.52, 'rgba(120,104,66,.4)'); glow.addColorStop(1, 'rgba(60,50,30,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-56, -60, 112, 120);
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createEyes() {
  const material = new THREE.SpriteMaterial({ map: picture(), color: '#fff3d2', transparent: true, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'house-eyes';
  sprite.visible = false;
  let shown: number | undefined, from = 0;
  return {
    object: sprite,
    /** Every frame. `now`: this page's clock of the round, ms; `tick`: the snapshot's. */
    update(view: EyesView | undefined, tick: number, now: number) {
      const spot = view && EYE_SPOTS.find((s) => s.id === view.spot);
      if (!view || !spot) { sprite.visible = false; shown = undefined; return; }
      // The page's own clock between two snapshots, started once.
      if (shown !== view.since) { shown = view.since; from = now - (tick - view.since) * 1000 / HZ; }
      const t = (now - from) / 1000, { height, open } = eyesAt(t, view.out === undefined ? undefined : Math.max(0, t - (view.out - view.since) / HZ));
      sprite.visible = open > .02;
      sprite.position.set(spot.x, height, spot.z);
      sprite.scale.set(WIDTH, HEIGHT * Math.max(.05, open), 1);
      material.opacity = Math.min(1, open * 1.5);
    },
    dispose() { material.map?.dispose(); material.dispose(); },
  };
}
export { EYES };
