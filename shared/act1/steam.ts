// M-130: the bathroom's air in its chase: steam over the hot water, and the light under the door: the room's own out on the hall's floor,
// gone when the lamp is; and in the dark the hall's, with the shadows of whoever stands before the door. Made once, nothing compiles mid-round.
import * as THREE from 'three';
import { HZ } from '../constants.ts';
import { doors, furniture, type Point } from '../level/apartment.ts';
import { picture, some } from '../reactions.ts';

const PUFFS = 14, /** Metres the light reaches over the floor. */ REACH = .5, COLUMNS = 48, ROWS = 8, /** Ticks of steam a picture may add. */ STEP = 3;
/** Half a foot across, metres; so much wider for every metre into the room. */
const FOOT = .055, SPREAD = .09;
const LAMP = new THREE.Color('#ffe2b0');

export function createBathAir() {
  const group = new THREE.Group(), { box: d } = doors.find((it) => it.id === 'bath')!, { box: tub } = furniture.find((f) => f.id === 'bathtub')!, soft = picture((x, y) => (1 - Math.hypot(x, y)) ** 1.5);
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
  // its own camera, so this is asked as it is drawn.
  const seen = new THREE.Vector3(), thick = new Float32Array(PUFFS);
  for (const [i, it] of puffs.entries()) it.onBeforeRender = (_renderer, _scene, camera) => {
    it.material.opacity = thick[i] * THREE.MathUtils.smoothstep(-seen.setFromMatrixPosition(it.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z, .35, 1.1);
  };
  let hot = 0, last = 0;

  /** `tick`: with the part between two. `feet`: his, where they stand. `head`: of the one in there. */
  function update({ on, tick, water, lit, hall, shut, feet, head }: { on: boolean; tick: number; water: boolean; lit: boolean; hall: boolean; shut: boolean; feet: readonly Point[]; head?: THREE.Vector3 }) {
    group.visible = on;
    if (!on) { last = 0; return; }
    // It is hot already as the picture comes; shut off, it hangs in the air for a while. After a slow picture it does not catch up at once.
    hot = last ? Math.max(0, Math.min(1, hot + (water ? .8 : -.35) * Math.min(STEP, Math.max(0, tick - last)) / HZ)) : 1;
    last = tick;
    pool.position.y = .32 + .002 * Math.sin(tick * .7);
    for (const [i, it] of puffs.entries()) {
      const t = (tick / HZ * (.16 + .08 * some(i)) + some(i, 5)) % 1, sway = .08 * Math.sin(t * 5 + i);
      // (Round the tap: over the rest of the tub a camera stands, and a puff before it hides everything.)
      it.position.set(tub.x + .1 + some(i, 2) * .5 + sway, .4 + t * 1.5, tub.z + .12 + some(i, 3) * (tub.d - .1) + t * .22);
      it.scale.setScalar(.22 + t * .45);
      thick[i] = Math.sin(Math.PI * t) * .12 * hot * (lit ? 1 : .15);
      // (It is flat: near a head one would see it cut through the hair.)
      if (head) thick[i] *= THREE.MathUtils.smoothstep(it.position.distanceTo(head) - it.scale.x / 2, .08, .4);
      it.material.opacity = thick[i];
      it.visible = thick[i] > .005;
    }
    const near = feet.filter((foot) => Math.abs(foot.z - middle) < 1.1);
    out(shut && lit ? (hall ? .75 : 1) : 0, []);
    into(shut && !lit ? hall ? 1 : .3 : 0, near);
  }
  return { group, update, prepare() { group.visible = true; for (const it of group.children) it.visible = true; }, dispose() { soft.dispose(); } };
}
