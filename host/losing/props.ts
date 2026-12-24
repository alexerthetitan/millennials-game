// M-083: what the losing scene has besides the flat and the people: four phones, the red clock, Sebi's tea and thermostat, the icicles,
// Adiță's bottle and what froze as it ran out of it. Built once during the round, then only moved and shown.
import * as THREE from 'three';
import { CHARACTERS, type Character } from '../../shared/constants.ts';
import { puffOf } from '../opening/props.ts';
import { V, type Puppet } from '../win/puppet.ts';
import { drawn } from '../win/props.ts';

const MONO = '"DejaVu Sans Mono", Menlo, Consolas, monospace';
/** What the clock and the thermostat show, each its own strip of one picture. */
const CLOCKS = ['23:59', '00:00', '', '07:00'] as const, DEGREES = ['−2°C', '−3°C'] as const;
const CELL = { w: 512, h: 256 } as const;
function numbers(texts: readonly string[], red: boolean) {
  const map = drawn(CELL.w, CELL.h * texts.length, (c) => texts.forEach((text, i) => {
    const y = i * CELL.h;
    c.fillStyle = red ? '#0a0405' : '#c4d6d0'; c.fillRect(0, y, CELL.w, CELL.h);
    c.save(); c.beginPath(); c.rect(0, y + 4, CELL.w, CELL.h - 8); c.clip();
    c.fillStyle = red ? '#ff1408' : '#14201c';
    c.shadowColor = '#ff1408'; c.shadowBlur = red ? 26 : 0;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 170px ${MONO}`;
    c.fillText(text, CELL.w / 2, y + 138, CELL.w - 24);
    c.restore();
  }));
  map.repeat.set(1, 1 / texts.length);
  return { map, show(i: number) { map.offset.set(0, 1 - (i + 1) / texts.length); } };
}

/** The mug, solved with the hand that holds it (grips.json): body radius, height, the bar of its handle. */
const MUG = { r: .04, h: .104, tube: .0048, bar: [[.036, .08], [.058, .081], [.071, .075], [.076, .062], [.076, .04], [.071, .023], [.058, .014], [.036, .013]] } as const;
/** Two at each nose, one a little longer: down from the tip, right of it, behind it; the length, the radius. */
const ICICLES: Record<Character, readonly (readonly [number, number])[]> = { klax: [[.062, .0055], [.035, .0048]], alex: [[.05, .0055], [.055, .0048]],
  marica: [[.07, .0055], [.03, .0048]], rada: [[.045, .0055], [.06, .0048]] };
const PUFFS = 11;

/** The tip of a nose in the head bone's own space; the puppet stands in its rest pose still. */
export function noseOf(puppet: Puppet) {
  puppet.root.updateMatrixWorld(true);
  const head = puppet.bone('Head'), at = head.getWorldPosition(V(0, 0, 0)), p = V(0, 0, 0), tip = V(at.x, at.y + .04, -9);
  for (const mesh of puppet.meshes) {
    if (!/Face|Head/.test((mesh.material as THREE.Material).name)) continue;
    const { count } = mesh.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(p.x - at.x) < .012 && p.y > at.y - .02 && p.y < at.y + .12 && p.z > tip.z) tip.copy(p);
    }
  }
  // No face by that name: about where one is.
  if (tip.z < -1) tip.set(at.x, at.y + .04, at.z + .12);
  return head.worldToLocal(tip);
}

export type LossProps = ReturnType<typeof createProps>;
export function createProps() {
  const root = new THREE.Group();
  root.name = 'losing-props';
  const add = (group: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    group.add(mesh);
    return mesh;
  };
  const group = () => { const it = new THREE.Group(); root.add(it); return it; };
  const matt = (color: string, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
  const lathe = (points: readonly (readonly [number, number])[], round: number) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round);

  const shell = matt('#15171b', .35, { metalness: .2 }), glass = matt('#8fb4c9', .5);
  const slab = new THREE.BoxGeometry(.074, .152, .008), pane = new THREE.PlaneGeometry(.068, .144);
  const phones = Object.fromEntries(CHARACTERS.map((who) => {
    const phone = group();
    add(phone, slab, shell);
    add(phone, pane, glass, false).position.z = .0043;
    return [who, phone];
  })) as unknown as Record<Character, THREE.Group>;

  const mug = group(), clay = matt('#c8402f', .35, { side: THREE.DoubleSide }), { r, h } = MUG;
  add(mug, lathe([[0, 0], [r - .004, 0], [r - .001, .006], [r, .012], [r, h], [r - .004, h], [r - .005, .012], [0, .012]], 40), clay);
  add(mug, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(MUG.bar.map(([x, y]) => V(x, y, 0)), false, 'centripetal'), 40, MUG.tube, 12), clay);
  const tea = add(mug, new THREE.CircleGeometry(r - .0045, 28), matt('#5a2a0c', .3), false);
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = h - .013;

  const stat = group(), degrees = numbers(DEGREES, false);
  add(stat, new THREE.BoxGeometry(.072, .1, .016), matt('#eef0ee', .45));
  add(stat, new THREE.PlaneGeometry(.058, .034), new THREE.MeshBasicMaterial({ map: degrees.map, color: '#c9c9c9', fog: false }), false).position.set(0, .024, .0083);
  const button = new THREE.CylinderGeometry(.009, .009, .003, 24);
  for (const [x, colour] of [[-.016, '#3b7fd0'], [.016, '#d0553b']] as const) {
    const knob = add(stat, button, matt(colour, .5), false);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(x, -.02, .0085);
  }

  const clock = group(), time = numbers(CLOCKS, true);
  add(clock, new THREE.BoxGeometry(.2, .095, .07), matt('#17181b', .4)).position.y = .0475;
  add(clock, new THREE.PlaneGeometry(.165, .07), new THREE.MeshBasicMaterial({ map: time.map, color: '#b4b4b4', fog: false }), false).position.set(0, .049, .0352);
  clock.position.set(10, .452, 2.08);
  clock.rotation.y = .12;

  const frozen = matt('#cfeaff', .12, { transparent: true, opacity: .82, envMapIntensity: 2.6, emissive: '#35607c', emissiveIntensity: .35 });
  const icicles = Object.fromEntries(CHARACTERS.map((who, n) => {
    const both = group();
    ICICLES[who].forEach(([long, wide], i) => {
      const points = Array.from({ length: 13 }, (_, k) => [wide * (1 - k / 12) ** .8 * (1 + .14 * Math.sin(k / 12 * 19 + n * 3 + i * 4)) + .0001, -long * k / 12] as const);
      add(both, lathe([[0, 0], ...points], 14), frozen).position.set(i ? -.007 : .006, -.008, i ? -.011 : -.01);
    });
    return [who, both];
  })) as unknown as Record<Character, THREE.Group>;

  // Adiță's: it rolled out of his hand, and what ran out of it is ice.
  const spill = group(), bottle = new THREE.Group();
  add(bottle, lathe([[0, 0], [.034, 0], [.034, .15], [.014, .2], [.013, .255], [0, .255]], 28), matt('#2f7a35', .32, { envMapIntensity: 1.6 }));
  add(bottle, new THREE.CylinderGeometry(.0348, .0348, .07, 28, 1, true), matt('#f1ead6', .8), false).position.y = .085;
  bottle.rotation.x = Math.PI / 2;
  bottle.position.y = .035;
  const edge = new THREE.Shape(Array.from({ length: 40 }, (_, i) => {
    const a = i / 40 * Math.PI * 2, far = .085 + .022 * Math.sin(a * 3 + 1) + .012 * Math.sin(a * 5);
    return new THREE.Vector2(Math.cos(a) * far, Math.sin(a) * far * 1.3);
  }));
  const puddle = add(spill, new THREE.ExtrudeGeometry(edge, { depth: .003, bevelEnabled: true, bevelSize: .006, bevelThickness: .004, bevelSegments: 3 }),
    matt('#e6d9a8', .12, { transparent: true, opacity: .72, envMapIntensity: 2.4 }), false);
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0, .004, .33);
  spill.add(bottle);
  spill.position.set(9.66, .018, 3.1);
  spill.rotation.y = 262 * Math.PI / 180;

  const soft = drawn(128, 128, puffOf);
  const puffs = Array.from({ length: PUFFS }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, color: '#f4f9ff', fog: false })));
  root.add(...puffs);
  const loose = [...Object.values(phones), ...Object.values(icicles), mug, stat, spill, ...puffs];

  return {
    root, phones, mug, stat, clock, icicles, spill,
    /** Nothing in the picture but the clock; each shot shows what it needs. */
    clear() { for (const o of loose) o.visible = false; },
    /** The clock's text and the thermostat's, by their place in CLOCKS and DEGREES. */
    time: time.show, degrees: degrees.show,
    /** Steam that rises from `at`, `thick` of it. */
    steam(at: THREE.Vector3, t: number, thick: number) {
      puffs.forEach((puff, i) => {
        const turn = t * .45 + i / PUFFS, a = turn % 1, seed = Math.floor(turn) * 7 + i;
        puff.visible = true;
        puff.position.copy(at).add(V(Math.sin(seed * 2.3 + a * 4) * .018, a * .24, Math.cos(seed * 1.7 + a * 3) * .018));
        puff.scale.setScalar(.04 + a * .1);
        puff.material.opacity = .22 * thick * Math.sin(a * Math.PI);
      });
    },
    dispose() {
      root.removeFromParent();
      const materials = new Set<THREE.Material>();
      root.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) materials.add(o.material);
      });
      for (const material of materials) material.dispose();
      for (const map of [soft, time.map, degrees.map]) map.dispose();
    },
  };
}
