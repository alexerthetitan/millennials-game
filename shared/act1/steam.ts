// M-130: the bathroom's air in its chase: steam over the hot water, and the light under the door: the room's own out on the hall's floor,
// gone when the lamp is; and in the dark the hall's, with the shadows of whoever stands before the door. Made once, nothing compiles mid-round.
import * as THREE from 'three';
import { HZ } from '../constants.ts';
import { doors, furniture, rooms, WALL_HEIGHT, type Point } from '../level/apartment.ts';
import { picture, some } from '../reactions.ts';

const TAP = 12, /** And in the rest of the room. */ CLOUDS = 20, PUFFS = TAP + CLOUDS, /** Metres the light reaches over the floor. */ REACH = .5, COLUMNS = 48, ROWS = 8, /** Ticks of steam a picture may add. */ STEP = 3;
/** How thick a cloud is. */
const CLOUD = .4, OVER_TAP = .2;
/** The most of a puff that may lie over the door. */
const ON_WOOD = .14;
/** Through a phone's tone curve plain white is the tiles' own grey, and it is laid over the finished picture: it takes more to be seen. */
const ON_PHONE = { bright: 3, thick: 2.4 } as const;
/** Half a foot across, metres; so much wider for every metre into the room. */
const FOOT = .055, SPREAD = .09;
const LAMP = new THREE.Color('#ffe2b0');

export function createBathAir() {
  const group = new THREE.Group(), { box: d } = doors.find((it) => it.id === 'bath')!, { box: tub } = furniture.find((f) => f.id === 'bathtub')!, soft = picture((x, y) => (1 - Math.hypot(x, y)) ** 1.5);
  const [{ x: rx, z: rz, w: rw, d: rd }] = rooms.find((it) => it.id === 'bath')!.areas;
  const puffs = Array.from({ length: PUFFS }, () => { const it = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false })); it.material.userData.air = true; group.add(it); return it; });
  // What has run in already.
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: '#a9cbd2', roughness: .06, transparent: true, opacity: .6, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(tub.w * .41, tub.d * .36, 1);
  pool.position.set(tub.x + tub.w / 2, .32, tub.z + tub.d / 2);
  group.add(pool);
  const middle = d.z + d.d / 2, wide = d.w - .05;
  /** On the floor, away from the door to `side`, and the slit itself. */
  const strip = (side: 1 | -1) => {
    const floor = new THREE.PlaneGeometry(1, 1, COLUMNS, ROWS), slit = new THREE.PlaneGeometry(1, 1, COLUMNS, 1);
    const light = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const it of [floor, slit]) it.setAttribute('color', new THREE.BufferAttribute(new Float32Array(it.attributes.position.count * 3), 3));
    const f = floor.attributes.position, s = slit.attributes.position;
    for (let i = 0; i < f.count; i++) f.setXYZ(i, d.x + d.w / 2 + f.getX(i) * wide, .012, middle + side * (.03 + (.5 - f.getY(i)) * REACH));
    for (let i = 0; i < s.count; i++) s.setXYZ(i, d.x + d.w / 2 + s.getX(i) * wide, .017 + s.getY(i) * .032, middle + side * .024);
    const meshes = [new THREE.Mesh(floor, light()), new THREE.Mesh(slit, light())];
    for (const it of meshes) { it.frustumCulled = false; group.add(it); }
    return (bright: number, feet: readonly Point[]) => {
      for (const it of meshes) it.visible = bright > .01;
      if (bright <= .01) return;
      for (const [n, { geometry }] of meshes.entries()) {
        const at = geometry.attributes.position, colour = geometry.attributes.color;
        for (let i = 0; i < at.count; i++) {
          const x = at.getX(i), deep = n ? 0 : Math.abs(at.getZ(i) - middle), soften = .02 + deep * .12;
          let k = bright * (n ? 1 : .4 * Math.max(0, 1 - deep / (REACH + .03)) ** 2.2) * THREE.MathUtils.smoothstep(d.w / 2 - Math.abs(x - d.x - d.w / 2), .02, .07);
          for (const foot of feet) k *= 1 - .95 * (1 - THREE.MathUtils.smoothstep(Math.abs(x - foot.x), FOOT + deep * SPREAD - soften, FOOT + deep * SPREAD + soften));
          colour.setXYZ(i, LAMP.r * k, LAMP.g * k, LAMP.b * k);
        }
        colour.needsUpdate = true;
      }
    };
  };
  const out = strip(1), into = strip(-1);
  // A puff the camera goes through would fill the whole picture from one frame to the next: near the eye there is none. Every picture has
  // its own camera, so this is asked as it is drawn. And between the eye and their face it is thin.
  // Over the door too: whitened from edge to edge its wood looked like frosted glass.
  const wood = new THREE.Vector3(d.x + d.w / 2, 1, middle), leaf = new THREE.Vector3();
  const seen = new THREE.Vector3(), face = new THREE.Vector3(), thick = new Float32Array(PUFFS);
  for (const [i, it] of puffs.entries()) it.onBeforeRender = (renderer, _scene, camera) => {
    // (Not in its mirror, which has its own picture before the curve.)
    const phone = !('isWebGPURenderer' in renderer) && !renderer.getRenderTarget();
    it.material.color.setScalar(phone ? ON_PHONE.bright : 1);
    const far = -seen.setFromMatrixPosition(it.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
    let clear = 1;
    if (masked) {
      const on = face.copy(skull).applyMatrix4(camera.matrixWorldInverse), k = on.z < 0 ? far / -on.z : 1;
      const aside = THREE.MathUtils.smoothstep(Math.hypot(seen.x - on.x * k, seen.y - on.y * k) - it.scale.x / 2, -.1, .25);
      if (k < 1) clear = .2 + .8 * aside;
      // (It is flat: at their depth one would see it cut through the hair.)
      clear *= Math.max(aside, THREE.MathUtils.smoothstep(Math.abs(far + on.z), .15, .4));
    }
    const door = leaf.copy(wood).applyMatrix4(camera.matrixWorldInverse), share = far / -door.z;
    if (door.z < 0 && share < 1.05) {
      // How thick it is where it comes nearest to the door's middle (0 to 1, `soft`): no more than a breath of it on the wood, the walls keep theirs.
      const over = (1 - Math.min(1, Math.max(0, Math.abs(seen.x - door.x * share) - d.w / 2 * share) / (it.scale.x / 2))) ** 1.5;
      if (over > ON_WOOD) clear *= ON_WOOD / over;
    }
    it.material.opacity = Math.min(.8, thick[i] * (phone ? ON_PHONE.thick : 1)) * clear * THREE.MathUtils.smoothstep(far, .3, .8);
  };
  const skull = new THREE.Vector3();
  let hot = 0, last = 0, drift = 0, masked = false;

  /** `tick`: with the part between two. `feet`: his, where they stand. `head`: of the one in there. */
  function update({ on, tick, water, lit, hall, shut, feet, head }: { on: boolean; tick: number; water: boolean; lit: boolean; hall: boolean; shut: boolean; feet: readonly Point[]; head?: THREE.Vector3 }) {
    group.visible = on;
    if (!on) { last = 0; return; }
    // It is hot already as the picture comes; shut off, it hangs in the air for a while. After a slow picture it does not catch up at once.
    const step = last ? Math.min(STEP, Math.max(0, tick - last)) / HZ : 0;
    hot = last ? Math.max(0, Math.min(1, hot + (water ? .8 : -.35) * step)) : 1;
    drift = last ? drift + step : tick / HZ;
    last = tick;
    masked = !!head;
    if (head) skull.copy(head);
    pool.position.y = .32 + .002 * Math.sin(tick * .7);
    for (const [i, it] of puffs.entries()) {
      const cloud = i >= TAP, t = (drift * (cloud ? .07 + .04 * some(i) : .16 + .08 * some(i)) + some(i, 5)) % 1, sway = .08 * Math.sin(t * 5 + i);
      if (cloud) {
        // From the floor to the ceiling, all over the room.
        const up = some(i, 2), x = rx + .35 + some(i, 3) * (rw - .7), z = rz + .35 + some(i, 4) * (rd - .7);
        it.position.set(x + (t - .5) * .3 + sway, .35 + up * (WALL_HEIGHT - .7) + t * .2, z + sway);
        it.scale.setScalar(.75 + .5 * some(i, 6) + t * .35);
        thick[i] = Math.sin(Math.PI * t) * CLOUD * hot * (lit ? 1 : .05);
      } else {
      // (Round the tap: over the rest of the tub a camera stands, and a puff before it hides everything.)
      it.position.set(tub.x + .1 + some(i, 2) * .5 + sway, .4 + t * 1.5, tub.z + .12 + some(i, 3) * (tub.d - .1) + t * .22);
      it.scale.setScalar(.32 + t * .5);
      thick[i] = Math.sin(Math.PI * t) * OVER_TAP * hot * (lit ? 1 : .08);
      }
      it.material.opacity = thick[i];
      it.visible = thick[i] > .005;
    }
    const near = feet.filter((foot) => Math.abs(foot.z - middle) < 1.1);
    out(shut && lit ? (hall ? .75 : 1) : 0, []);
    into(shut && !lit ? hall ? 1 : .3 : 0, near);
  }
  return { group, update, prepare() { group.visible = true; for (const it of group.children) it.visible = true; }, dispose() { soft.dispose(); } };
}
