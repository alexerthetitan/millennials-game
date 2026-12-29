// What is behind the red door (gameplay v2 §7, M-117): a copy of Sebi's room RED.dx metres east of the flat, with a smiley in
// blood on each scroll, knee-high red fog and the thermostat in a block of ice on the dresser. The copy reuses the
// real room's meshes and materials (no new textures to download).
import { onCase } from './level/motion.ts';
import { createWreck } from './wreck.ts';
import { ANVIL, FINALE, flying } from './finale.ts';
import * as THREE from 'three';
import { frozen } from './fx/ice.ts';
import { eyesKit } from './level/eyes.ts';
import { createRedBed } from './redbed.ts';
import { HZ, REDROOM } from './constants.ts';
import { BALCONY, RED, fromRed, mountPoint, mounts, toRed, type RoomId } from './level/apartment.ts';
import { dimOwnLight, ownLightKey, torchPatch, type ApartmentModel } from './level/model.ts';
import { eyesNight } from './level/look.ts';
import { hinges } from './level/swing.ts';
import { nooks, redPoints, type NookId } from './level/red.ts';
import { TOP } from './level/stairs.ts';
import { key as brassKey } from './granny/furniture.ts';
import { KEY_LIES, RED_KEY } from './rhythm.ts';
import type { RedState, Snapshot } from './protocol.ts';

export function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** M-041: the wrong scrolls, left to right: a smiley painted in blood. TV and phone pictures. */
const SMILEYS = [
  [new URL('./redroom/smiley_scroll_1.jpg', import.meta.url).href, new URL('./redroom/smiley_scroll_1_phone.jpg', import.meta.url).href],
  [new URL('./redroom/smiley_scroll_2.jpg', import.meta.url).href, new URL('./redroom/smiley_scroll_2_phone.jpg', import.meta.url).href],
  [new URL('./redroom/smiley_scroll_3.jpg', import.meta.url).href, new URL('./redroom/smiley_scroll_3_phone.jpg', import.meta.url).href],
];

/** A scroll with Sebi's face: the stairwell's portrait, and here a scroll whose picture did not load. */
export function face(c: CanvasRenderingContext2D) {
  c.fillStyle = '#d9cfb4';
  c.fillRect(0, 0, 128, 288);
  c.fillStyle = '#5a1712';
  c.fillRect(0, 0, 128, 14);
  c.fillRect(0, 274, 128, 14);
  c.fillStyle = '#e8dccb';
  c.beginPath();
  c.ellipse(64, 138, 40, 54, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#17120f';
  c.beginPath();
  c.ellipse(64, 96, 43, 26, 0, Math.PI, 0);
  c.fill();
  for (const x of [46, 82]) {
    c.beginPath();
    c.ellipse(x, 130, 8, 11, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#17120f';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(64, 150, 26, .15 * Math.PI, .85 * Math.PI);
  c.stroke();
}

/** Black letters on the wall. */
function sign(c: CanvasRenderingContext2D) {
  c.textAlign = 'center';
  c.font = '700 54px Georgia, serif';
  c.fillStyle = '#15100d';
  ['LIVE', 'LAUGH', 'LOVE'].forEach((word, i) => c.fillText(word, 128, 58 + 66 * i));
}

/** Lit only by the torch on phones (like the rest of the dark flat); a dim picture of itself on the TV. */
export function prop(options: THREE.MeshBasicMaterialParameters, phone: boolean, glow = .16) {
  const eyes = phone && eyesKit();
  if (eyes) return eyes.plain(options, () => glow * eyesNight('props'));
  const material = new THREE.MeshBasicMaterial(options);
  if (phone) {
    material.onBeforeCompile = (shader) => {
      torchPatch(shader);
      dimOwnLight(shader, { get value() { return glow * eyesNight('props'); } });
    };
    material.customProgramCacheKey = () => ownLightKey();
  } else material.color.multiplyScalar(.55);
  return material;
}

/** `small`: the phones' smaller pictures (M-062: a laptop sees by its torch like a phone, with the TV's pictures). */
export function createRedRoom(model: ApartmentModel, phone: boolean, small = phone) {
  const holder = new THREE.Group();
  holder.name = 'red';
  holder.visible = false;
  // Everything below is placed in the real room's coordinates and moved east as one.
  const shift = new THREE.Group();
  shift.position.x = RED.dx;
  holder.add(shift);
  const thermostats = new Set(model.thermostat);
  const copies: THREE.Object3D[] = [];
  for (const node of model.byRoom.get('sebi') ?? []) {
    if (thermostats.has(node as THREE.Mesh)) continue;
    const copy = node.clone(true);
    copy.visible = true;
    // No thermostat on this wall: it is in the ice.
    const gone: THREE.Object3D[] = [];
    copy.traverse((part) => { if (/thermostat/i.test(part.name)) gone.push(part); });
    for (const part of gone) part.removeFromParent();
    copy.updateMatrixWorld(true);
    copies.push(copy);
  }
  for (const copy of copies) shift.add(copy);
  const leaf = model.leaves.get('sebi')?.clone(true);
  if (leaf) {
    leaf.visible = true;
    shift.add(leaf);
  }
  // M-075: its balcony door stands open, always.
  const balcony = model.leaves.get(BALCONY)?.clone(true), hinge = hinges.get(BALCONY)!;
  if (balcony) {
    const pivot = new THREE.Group();
    pivot.position.set(hinge.x, 0, hinge.z);
    balcony.applyMatrix4(new THREE.Matrix4().makeTranslation(-hinge.x, 0, -hinge.z));
    pivot.rotation.y = Math.PI / 2;
    pivot.add(balcony);
    shift.add(pivot);
  }
  const made: (THREE.Mesh | THREE.LineSegments)[] = [];
  const add = <T extends THREE.Mesh | THREE.LineSegments>(mesh: T, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    shift.add(mesh);
    made.push(mesh);
    return mesh;
  };
  const plane = (w: number, h: number, material: THREE.Material) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);

  // The three scrolls over the bed: a smiley in blood on each (M-041).
  let disposed = false;
  const loading: Promise<void>[] = [];
  for (const [i, x] of [2.47, 2.89, 3.31].entries()) {
    const scroll = prop({ map: canvas(128, 288, face) }, phone);
    scroll.polygonOffset = true;
    scroll.polygonOffsetFactor = scroll.polygonOffsetUnits = -4;
    if (typeof Image !== 'undefined') loading.push(new Promise((done) => {
      const image = new Image();
      image.onload = () => {
        if (!disposed) {
          const picture = new THREE.Texture(image);
          picture.colorSpace = THREE.SRGBColorSpace;
          picture.needsUpdate = true;
          scroll.map?.dispose();
          scroll.map = picture;
        }
        done();
      };
      image.onerror = () => done();
      image.src = SMILEYS[i][small ? 1 : 0];
    }));
    add(plane(.36, .79, scroll), x, 1.665, .535);
  }
  // LIVE LAUGH LOVE, on the wall by the door, here and in the real room.
  const love = add(plane(.62, .5, prop({ map: canvas(256, 208, sign), transparent: true }, phone, .3)), 4.765, 1.95, 2.65);
  love.rotation.y = -Math.PI / 2;
  const loveAtHome = love.clone();
  loveAtHome.userData.room = 'sebi';
  // Before the stains that floor 3 of the climb has on this wall.
  loveAtHome.renderOrder = -1;
  model.root.add(loveAtHome);
  model.byRoom.get('sebi')?.push(loveAtHome);
  // Knee-high red fog over the whole floor.
  // Low over the floor: seen from standing height it reads as a red glow on the floor, not a band across the room.
  const haze = add(plane(3.9, 4.3, new THREE.MeshBasicMaterial({ color: '#8a0d14', transparent: true, opacity: .2,
    depthWrite: false, side: THREE.DoubleSide })), 2.85, .07, 2.65);
  haze.rotation.x = -Math.PI / 2;
  haze.renderOrder = 2;

  // The ice block on the dresser, the cracks on its face, and the thermostat (which later travels: in a hand,
  // on the floor).
  const ice = fromRed(redPoints.ice);
  const winter = model.fx && frozen(model.fx, !phone);
  if (winter) {
    add(winter.block, ice.x, .97, ice.z);
    add(winter.frost, ice.x - .10, .803, ice.z);
    add(winter.steam, ice.x, .825, ice.z - .19);
  }
  const original = winter ? undefined : plainIce();
  function plainIce() {
    const block = add(new THREE.Mesh(new THREE.BoxGeometry(.38, .34, .3), new THREE.MeshBasicMaterial({ color: '#a9dcff',
      transparent: true, opacity: .5, depthWrite: false })), ice.x, .97, ice.z);
    block.renderOrder = 3;
    const lines: number[] = [];
    const zig = (x: number, y: number, steps: [number, number][]) => {
      for (const [dx, dy] of steps) {
        lines.push(x, y, 0, x + dx, y + dy, 0);
        x += dx;
        y += dy;
      }
    };
    const perCrack = 5;
    zig(-.17, .12, [[.06, -.05], [.03, .04], [.05, -.09], [.04, .03], [.05, -.06]]);
    zig(.16, .15, [[-.05, -.07], [.03, -.04], [-.07, -.05], [-.02, -.06], [-.06, -.03]]);
    zig(-.02, -.16, [[.03, .07], [-.05, .05], [.04, .06], [-.03, .05], [.05, .04]]);
    const cracks = add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',
      new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: '#ffffff' })), ice.x, .97, ice.z - .153);
    cracks.renderOrder = 4;
    cracks.geometry.setDrawRange(0, 0);
    return { block, cracks, perCrack };
  }

  // The thermostat itself: dark body, lit display. Not under `shift`: it leaves the red room.
  // M-026: its face is drawn (plastic body, display, dial) so it reads as a thermostat on any wall; the display is lit
  // while it is on. Two textures on one material: switching swaps the map, never the program.
  // M-115a: `cracks`: how often the hammer has hit it; `glow`: what it shines by itself on the TV, where it is lit like everything else.
  const dialFace = (lit: boolean, cracks = 0, glow = false) => canvas(136, 96, (c) => {
    c.fillStyle = '#ddd7cb';
    c.fillRect(0, 0, 136, 96);
    c.fillStyle = '#b9b2a4';
    c.fillRect(0, 88, 136, 8);
    c.fillStyle = lit ? '#ff8a1e' : '#2a2420';
    c.fillRect(14, 14, 70, 36);
    if (lit) {
      c.fillStyle = '#3a1a05';
      c.font = 'bold 26px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('23°', 49, 33);
    }
    c.fillStyle = '#8f887a';
    c.beginPath();
    c.arc(108, 32, 16, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5d574c';
    for (let k = 0; k < 4; k++) c.fillRect(16 + k * 18, 64, 12, 12);
    // From where the hammer came down: rays, each broken twice, more of them with every blow.
    const rays = cracks * 5;
    for (let k = 0; k < rays; k++) {
      const way = k * 2.4 + .3, far = (22 + (k * 37 % 23)) * (.7 + cracks * .22);
      c.strokeStyle = k % 3 ? '#191410' : '#f6f1e6'; c.lineWidth = k % 3 ? 1.6 : .9;
      c.beginPath(); c.moveTo(60, 36);
      c.lineTo(60 + Math.cos(way) * far * .45, 36 + Math.sin(way) * far * .45);
      c.lineTo(60 + Math.cos(way + .28) * far * .75, 36 + Math.sin(way + .28) * far * .75);
      c.lineTo(60 + Math.cos(way - .1) * far, 36 + Math.sin(way - .1) * far); c.stroke();
    }
    if (cracks) { c.fillStyle = '#191410'; c.beginPath(); c.arc(60, 36, 2 + cracks * 1.5, 0, 7); c.fill(); }
    // All of it at a fifth, but for the display.
    if (glow) { const screen = c.getImageData(14, 14, 70, 36); c.fillStyle = 'rgba(0, 0, 0, .82)'; c.fillRect(0, 0, 136, 96); if (lit) c.putImageData(screen, 14, 14); }
  });
  const HITS = 4, pictures = (glow: boolean) => ({ on: Array.from({ length: HITS }, (_, n) => dialFace(true, n, glow)), off: Array.from({ length: HITS + 1 }, (_, n) => dialFace(false, n, glow)) });
  const faces = pictures(false), glows = phone ? undefined : pictures(true);
  const plastic = () => phone ? new THREE.MeshBasicMaterial({ color: '#c9c2b4' }) : new THREE.MeshStandardMaterial({ color: '#c9c2b4', roughness: .6, emissive: '#c9c2b4', emissiveIntensity: .06 });
  const front = phone ? new THREE.MeshBasicMaterial({ map: faces.on[0] }) : new THREE.MeshStandardMaterial({ map: faces.on[0], roughness: .6, emissive: '#ffffff', emissiveMap: glows!.on[0], emissiveIntensity: .8 });
  const thermostat = new THREE.Mesh(new THREE.BoxGeometry(.17, .12, .05), [
    ...Array.from({ length: 4 }, plastic),
    front, plastic(),
  ]);
  thermostat.visible = false;
  const struck = { hits: 0, at: -1e9 };
  const wreck = createWreck(faces.off[HITS], !phone);
  // M-117: what a searched place looks like: a drawer left open, soil dug out of the pot, a box dragged from under the bed. (The curtain
  // hangs as before.)
  const wood = prop({ color: '#8d7a63' }, phone), inner = prop({ color: '#2b231c' }, phone), soil = prop({ color: '#33261b' }, phone), card = prop({ color: '#8a6f4d' }, phone);
  const left = new Map<NookId, THREE.Group>();
  const leave = (id: NookId, x: number, y: number, z: number, turn: number, parts: [w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material][]) => {
    const it = new THREE.Group();
    it.position.set(x, y, z);
    it.rotation.y = turn;
    for (const [w, h, d, px, py, pz, material] of parts) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(px, py, pz);
      made.push(mesh);
      it.add(mesh);
    }
    it.visible = false;
    shift.add(it);
    left.set(id, it);
  };
  const tray = (w: number, h: number, d: number, face: THREE.Material): Parameters<typeof leave>[5] => [[w, h, .018, 0, 0, d / 2, face], [.014, h * .8, d, -w / 2 + .02, 0, 0, face], [.014, h * .8, d, w / 2 - .02, 0, 0, face],
    [w - .05, .01, d, 0, -h * .3, 0, inner]];
  leave('nightstand', 3.985, .38, 1.03, 0, tray(.36, .15, .2, wood));
  leave('dresser', 1.95, .62, 4.34, Math.PI, tray(.62, .17, .24, wood));
  leave('plant', 1.45, .012, 3.72, .4, [[.24, .02, .17, 0, 0, 0, soil], [.12, .035, .1, .1, .01, .06, soil], [.05, .04, .05, -.17, .01, .05, soil], [.04, .03, .04, .06, .01, -.14, soil]]);
  leave('bed', 2.66, .065, 2.74, .25, [[.36, .13, .012, 0, 0, .12, card], [.36, .13, .012, 0, 0, -.12, card], [.012, .13, .24, .175, 0, 0, card], [.012, .13, .24, -.175, 0, 0, card], [.34, .012, .23, 0, -.05, 0, inner],
    [.38, .012, .26, .34, -.05, .1, card]]);
  const bed = createRedBed(phone);
  shift.add(bed.group);
  // M-180: the red door's own key, large enough to be seen by a torch.
  const redKey = new THREE.Mesh(brassKey(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .4, emissive: '#5a3a10' }));
  redKey.name = 'redKey';
  redKey.scale.setScalar(1.7);
  redKey.visible = false;
  // The hammer's place after a while, or when a ghost shows it: a glint.
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(.035), new THREE.MeshBasicMaterial({ color: '#fff3c4',
    transparent: true, opacity: .9, depthTest: false }));
  mark.renderOrder = 6;
  mark.visible = false;
  holder.add(mark);

  // Outline shapes for USE targets, in world space, keyed like shapeKey() in highlight.ts.
  const shapes = new Map<string, THREE.BufferGeometry>();
  const moved = (key: string, dx: number) => {
    const geometry = model.shapes.get(key)?.clone();
    geometry?.translate(dx, 0, 0);
    return geometry;
  };
  const sizes: Record<NookId, [number, number, number]> = { nightstand: [.44, .5, .44], dresser: [.8, .7, .46], plant: [.42, .5, .42], curtain: [.3, 2.1, .6], bed: [1.5, .34, .1] };
  for (const nook of nooks) shapes.set(`rummage:${nook.id}`, new THREE.BoxGeometry(...sizes[nook.id]).translate(nook.x, nook.y, nook.id === 'nightstand' ? toRed({ x: 0, z: .742 }).z : nook.id === 'dresser' ? 4.675 : nook.z));
  shapes.set('ice:ice', new THREE.BoxGeometry(.4, .36, .32).translate(redPoints.ice.x, .97, redPoints.ice.z));
  shapes.set('take:' + RED_KEY, new THREE.BoxGeometry(.17, .05, .16).translate(KEY_LIES.x + .035, KEY_LIES.y + .025, KEY_LIES.z + .03));
  shapes.set('take:thermostat', new THREE.BoxGeometry(.4, .36, .32).translate(redPoints.ice.x, .97, redPoints.ice.z));
  const door = moved('door:sebi:closed', RED.dx);
  if (door) shapes.set('exit:red', door);
  const redDoor = model.shapes.get(`door:${RED.door}:closed`);
  if (redDoor) shapes.set(`red:${RED.door}`, redDoor.clone());
  const mount = model.shapes.get('thermostat:sebi');
  if (mount) shapes.set('hang:sebi', mount.clone());

  // The red door itself: Andrei's door leaf, repainted from the flip on. Its own materials change colour (the
  // leaves have one material set per door): no new material, so nothing compiles at the flip.
  let painted = false, filmed = false;

  let shown = -1;
  /** `eye`: the phone's own player (their thermostat-in-hand is not drawn, the HUD says it). `time` in ms. */
  function update(state: { act?: number; dark?: Snapshot['dark']; closed?: readonly string[]; red?: RedState; sebi?: { x: number; z: number; yaw: number }; heat?: Snapshot['heat']; stairs?: Snapshot['stairs'];
    finale?: Snapshot['finale']; moment?: Snapshot['moment']; tick?: number; phase?: string; calm?: boolean; players: { character: string; x: number; z: number; yaw: number; carrying?: string; ghost?: boolean }[] },
  eye: string | undefined, time: number) {
    const red = state.red;
    // While a scene is filmed it has the scene's light: with its own on top the leaf was one flat red, without grain or shadow.
    if (!!red !== painted || !!state.moment !== filmed) {
      painted = !!red;
      filmed = !!state.moment;
      model.paintDoor(RED.door, painted ? '#b3121c' : undefined, filmed ? .06 : 1);
    }
    // M-026: on a wall (before the flip, or hung again) it may hang in another room than Sebi's, or be in his hands.
    const stat = state.heat?.thermostat;
    const onWall = !red || red.thermostat === 'wall' || red.thermostat === 'hung';
    // M-191: or in a player's, or on the floor, before 16 °C.
    const off = onWall && !!(stat?.by || stat?.at);
    const elsewhere = onWall && !off && !!stat && !stat.carried && stat.room !== 'sebi' && stat.room in mounts;
    const moving = onWall && !!stat?.carried;
    // M-051: on floor 23 it hangs on Sebi's wall again, until the last find.
    const last = red?.thermostat === 'hidden' && state.stairs?.floor === TOP;
    for (const mesh of model.thermostat) mesh.visible = last || onWall && !off && !elsewhere && !moving;
    const found = red?.hits ?? 0;
    const frozenNow = !!red && found < REDROOM.blows && red.thermostat === 'ice';
    winter?.update(frozenNow, found, state.dark?.includes('sebi') ?? true);
    if (original) {
      const { block, cracks, perCrack } = original;
      if (found !== shown) {
        shown = found;
        cracks.geometry.setDrawRange(0, Math.min(found, REDROOM.blows - 1) * perCrack * 2);
      }
      block.visible = frozenNow;
      cracks.visible = block.visible && found > 0;
    }
    const place = red?.thermostat;
    const carrier = place === 'carried' || off && stat!.by ? state.players.find((p) => p.carrying === 'thermostat') : undefined;
    const hand = place === 'sebi' || moving ? state.sebi : carrier;
// M-169: nobody has a hand for it while both of them push.
        // (M-191: nor in the scenes that begin with it in their hands.)
        thermostat.visible = !(state.moment?.kind === 'chase' && (state.moment.id === 'fridge' || state.moment.id === 'pass' || off && !stat!.at)) && (off && !!stat!.at || place === 'ice' || place === 'floor' || place === 'table' || place === 'air' && !!state.finale?.air || elsewhere || !!hand && (place === 'sebi' || moving || carrier?.character !== eye));
    // M-115a: each blow leaves a crack and makes the light fail for a moment; the one that ends the round puts it out.
    const hits = state.finale?.blows ?? 0, broken = place === 'table' && !!red?.broken;
    if (hits !== struck.hits) { if (hits > struck.hits) struck.at = time; struck.hits = hits; }
    const since = time - struck.at, fails = place === 'table' && since < 900 && Math.sin(since * .021 + Math.sin(since * .009) * 3) > (state.calm ? 1 : -.1);
    const out = broken || fails || stat && !stat.on && onWall, n = broken ? HITS : Math.min(HITS - 1, hits), set = out ? 'off' : 'on';
    wreck.update(broken, time, !!state.calm);
    if (broken) thermostat.visible = false;
    front.map = faces[set][n];
    if (glows) (front as THREE.MeshStandardMaterial).emissiveMap = glows[set][n];
    if (off && stat!.at) {
      thermostat.position.set(stat!.at.x, .05 + .02 * Math.sin(time / 300), stat!.at.z);
      thermostat.rotation.set(-Math.PI / 2, 0, time / 900);
    } else if (elsewhere) {
      const at = mountPoint(stat.room as RoomId), n = mounts[stat.room as RoomId].normal;
      thermostat.position.set(at.x + n.x * .025, 1.45, at.z + n.z * .025);
      thermostat.rotation.set(0, Math.atan2(n.x, n.z), 0);
    } else if (place === 'ice') {
      thermostat.position.set(redPoints.ice.x, .97, redPoints.ice.z);
      thermostat.rotation.set(0, Math.PI, 0);
    } else if (place === 'table') {
      // M-115a: on its back under the hammer; every blow makes it jump.
      const since = state.finale?.next === undefined ? 1 : Math.max(0, ((state.finale.alone ? FINALE.soloBlowTicks : FINALE.blowTicks) - (state.finale.next - (state.tick ?? 0))) / HZ), jump = state.finale!.blows ? Math.max(0, 1 - since * 5) : 0;
      thermostat.position.set(ANVIL.x, ANVIL.y + .03 + .05 * jump, ANVIL.z);
      thermostat.rotation.set(-Math.PI / 2, .3 * jump, -Math.PI / 2 + .12 * (state.finale?.blows ?? 0));
    } else if (place === 'air' && state.finale?.air) {
      const at = flying(state.finale.air, state.tick ?? 0);
      thermostat.position.set(at.x, at.y, at.z);
      thermostat.rotation.set(time / 90, time / 160, 0);
    } else if (place === 'floor' && red?.at) {
      thermostat.position.set(red.at.x, .05 + onCase(red.at, state.closed ?? []) + .02 * Math.sin(time / 300), red.at.z);
      thermostat.rotation.set(-Math.PI / 2, 0, time / 900);
    } else if (hand) {
      thermostat.position.set(hand.x - Math.sin(hand.yaw) * .32, 1.05, hand.z - Math.cos(hand.yaw) * .32);
      thermostat.rotation.set(0, hand.yaw + Math.PI, 0);
    }
    redKey.visible = red?.key?.x !== undefined && !state.stairs;
    if (red?.key?.x !== undefined) { redKey.position.set(red.key.x, red.key.y + .012, red.key.z); redKey.rotation.set(Math.PI / 2, 0, .7); }
    for (const [id, it] of left) it.visible = !!red?.searched?.includes(id);
    const glint = red?.glint && nooks.find((nook) => nook.id === red.glint);
    const me = state.players.find((p) => p.character === eye);
    mark.visible = !!glint && !!me && !me.ghost;
    if (glint) mark.position.set(glint.x, glint.y + .12, glint.z);
    mark.scale.setScalar(.6 + .4 * Math.sin(time / 260));
    mark.rotation.y = time / 500;
    return thermostat.visible ? { x: thermostat.position.x, z: thermostat.position.z } : undefined;
  }

  function dispose() {
    disposed = true;
    bed.dispose();
    for (const mesh of [...made, thermostat, mark]) {
      mesh.geometry.dispose();
      for (const material of [mesh.material].flat()) {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
    }
    wreck.dispose();
    for (const all of [faces, glows]) if (all) for (const face of [...all.on, ...all.off]) face.dispose();
    if (painted) model.paintDoor(RED.door);
    for (const shape of shapes.values()) shape.dispose();
  }
  // The pictures of the wrong objects are uploaded at load too: a round's draw must not wait for one.
  return { holder, redKey, /** What hangs in here is placed in the real room's coordinates. */ inside: shift, bed, thermostat, /** What his last blow leaves of it. */ wreck: wreck.group, shapes, update, dispose, pictures: Promise.all(loading),
    get textures() { return made.flatMap((mesh) => (mesh.material as THREE.MeshBasicMaterial).map ?? []); } };
}
