// M-030 step 10: the item picked in the bag, held low on the right of the view. Its own little scene and camera,
// drawn after the flat over a cleared depth buffer, so a wall up close never cuts into it.
import * as THREE from 'three';
import { itemModel, saxophone } from '../shared/items/models.ts';
import { handleModel } from '../shared/lamp.ts';
import type { ItemKind } from '../shared/level/items.ts';
import { TONE } from '../shared/level/look.ts';

/** Where an item is held: size across its longest side (metres, least and most), tilted to show its top and a side, how low. */
interface Hold { least: number; most: number; tilt: readonly [number, number, number]; y: number }
const HELD: Hold = { least: .07, most: .11, tilt: [.5, -.6, .08], y: -.1 };
/** M-059: the folded clothes, smaller and lower, clear of USE and the bag. */
const CLOTHES: Hold = { least: .07, most: .078, tilt: [.6, -.35, .05], y: -.14 };

/** M-126: the saxophone hangs from the hand; played, it comes up before their mouth. Its height here, and both places. */
const SAX = { high: .27, tilt: [.25, -.9, -.4], y: -.13 } as const, PLAYED = { x: .03, y: -.13, z: -.36, tilt: [-.35, -.5, -.12] } as const, RAISE_MS = 350;
function hornModel() {
  const horn = saxophone();
  if (!horn) return undefined;
  const model = new THREE.Group().add(horn), { min, max } = new THREE.Box3().setFromObject(horn);
  model.scale.setScalar(SAX.high / (max.y - min.y));
  return model;
}
const FOV = 50, AWAY = .46, RIGHT = .2;
export interface Button { left: number; right: number; top: number; bottom: number }
/** M-059: where the clothes are held on a screen of `width` x `height` with these buttons on it: as low on the right as
 *  the card has them, else a little beside that, else above the bag. Metres in the hand's own view. */
export function clearSpot(width: number, height: number, buttons: readonly Button[]) {
  const px = height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / AWAY;
  // Half the stack as it is seen, with the walk's sway, and a few pixels of air.
  const w = .038 * px + 4, h = .04 * px + 4;
  for (const y of [CLOTHES.y, -.11, -.1, -.09, -.08, -.07, -.05]) for (const x of [RIGHT, .21, .22, .23, .24, .19, .18, .17, .16, .15, .14, .13]) {
    const cx = width / 2 + x * px, cy = height / 2 - y * px;
    if (cx + w > width || cy + h > height) continue;
    if (!buttons.some((b) => b.right > b.left && b.left < cx + w && b.right > cx - w && b.top < cy + h && b.bottom > cy - h)) return { x, y };
  }
  return { x: RIGHT, y: CLOTHES.y };
}

/** `buttons`: what is on the screen now, in CSS pixels of the canvas (asked when the clothes are picked, or the screen turns). */
export function createHand(buttons: () => Button[] = () => []) {
  const scene = new THREE.Scene();
  const sky = new THREE.HemisphereLight('#fff6e3', '#6f625c', 2);
  scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff4de', 1.6);
  sun.position.set(-.4, 1, .6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(FOV, 1, .01, 4);
  const holder = new THREE.Group();
  holder.position.set(RIGHT, HELD.y, -AWAY);
  scene.add(holder);
  let shown: ItemKind | 'clanta' | undefined;
  // Its own copies of the item materials: shared with the flat's items, each frame's other lights would rebuild
  // their programs (review M-030).
  const copies = new Map<THREE.Material, THREE.Material>();
  function own(model: THREE.Object3D) {
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const mine = list.map((m) => { if (!copies.has(m)) copies.set(m, m.clone()); return copies.get(m)!; });
      mesh.material = Array.isArray(mesh.material) ? mine : mine[0];
    });
  }
  const clanta = handleModel();
  own(clanta.model);
  let since = 0;
  const played = new THREE.Vector3(), turn = [0, 0, 0];
  let low = HELD.y, side = RIGHT, fitted = '';
  let raised = false, raise = 0, drawn = 0;
  return {
    /** What is held (undefined: nothing). The model comes once items.glb is in; until then nothing shows.
     *  M-109, 'clanta': the bathroom door's handle, which is in no bag. */
    hold(kind: ItemKind | 'clanta' | undefined, now: number) {
      if (kind === shown && (holder.children.length || !kind)) return;
      holder.clear();
      shown = kind;
      if (!kind) return;
      const how = kind === 'haine' ? CLOTHES : kind === 'saxofon' ? { ...HELD, tilt: SAX.tilt, y: SAX.y } : HELD;
      const model = kind === 'clanta' ? clanta.model : kind === 'saxofon' ? hornModel() : itemModel(kind, how.least, how.most);
      if (!model) return;
      if (model !== clanta.model) own(model);
      // Centred on the holder.
      model.position.set(0, 0, 0);
      const box = new THREE.Box3().setFromObject(model);
      const centre = box.getCenter(new THREE.Vector3());
      model.position.sub(centre);
      const tilt = new THREE.Group();
      tilt.rotation.set(...how.tilt);
      tilt.add(model);
      holder.add(tilt);
      since = now;
      low = how.y;
      side = RIGHT;
      fitted = '';
    },
    /** M-126: they are playing it. */
    raise(on: boolean) { raised = on; },
    /** `dark`: the player's room has its light off (the item is lit as dimly as the room). */
    draw(renderer: THREE.WebGLRenderer, view: THREE.PerspectiveCamera, now: number, moving: boolean, dark: boolean) {
      if (!holder.children.length) return;
      // M-040: the new picture's tone mapping doubles the light first.
      const share = TONE.value ? .5 : 1;
      sky.intensity = (dark ? .45 : 2) * share;
      sun.intensity = (dark ? .3 : 1.6) * share;
      if (camera.aspect !== view.aspect) { camera.aspect = view.aspect; camera.updateProjectionMatrix(); }
      const { clientWidth, clientHeight } = renderer.domElement, size = `${clientWidth}x${clientHeight}`;
      if (shown === 'haine' && fitted !== size) {
        fitted = size;
        ({ x: side, y: low } = clearSpot(clientWidth, clientHeight, buttons()));
      }
      // Comes up into view, then sways a little with the walk.
      const up = Math.min(1, (now - since) / 180);
      const sway = moving ? Math.sin(now / 160) * .006 : 0;
      holder.position.set(side, low - (1 - up) * .08 + sway, -AWAY);
      holder.rotation.y = Math.sin(now / 1400) * .05;
      const horn = shown === 'saxofon';
      raise = horn ? THREE.MathUtils.clamp(raise + (raised ? 1 : -1) * Math.min(100, now - drawn) / RAISE_MS, 0, 1) : 0;
      drawn = now;
      if (horn) {
        const k = raise * raise * (3 - 2 * raise), swing = Math.sin(now / 420) * .05 * k;
        holder.position.lerp(played.set(PLAYED.x, PLAYED.y, PLAYED.z), k);
        SAX.tilt.forEach((from, i) => { turn[i] = from + (PLAYED.tilt[i] - from) * k; });
        holder.children[0].rotation.set(turn[0], turn[1], turn[2] + swing);
      }
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = clear;
    },
    /** Compiles the hand's shader behind the loading (one item stands in for all: same kind of
     *  material; the clothes have their own). */
    compile(renderer: THREE.WebGLRenderer) {
      const samples = [...(['cheie', 'haine'] as const).map((kind) => itemModel(kind)).filter((model) => !!model), clanta.model, ...[hornModel()].filter((model) => !!model)];
      samples.forEach((model) => { if (model !== clanta.model) own(model); });
      holder.add(...samples);
      renderer.compile(scene, camera);
      holder.remove(...samples);
    },
    dispose() {
      holder.clear();
      clanta.dispose();
      for (const m of copies.values()) m.dispose();
      copies.clear();
    },
  };
}
