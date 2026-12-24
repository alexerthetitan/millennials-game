// M-076: what the opening scene has besides the flat and the people: four phones, Rada's mug and coffee pot, the steam and the
// breath, and the thermostat's number. Built once, then only moved and shown.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import { monitor, opening } from '../../shared/strings.ro.ts';
import { V } from '../win/puppet.ts';
import { drawn } from '../win/props.ts';

type Holder = Exclude<Character, 'alex'> | 'sebi';
const FONT = 'Arial, Helvetica, sans-serif', PINK = '#ff406e';
const SCREEN = [360, 760] as const;

/** Sebi's voice message on a phone at 23:00, or the dark glass. */
function message(c: CanvasRenderingContext2D) {
  const sky = c.createLinearGradient(0, 0, 360, 760);
  sky.addColorStop(0, '#123a5c');
  sky.addColorStop(1, '#0c1626');
  c.fillStyle = sky; c.fillRect(0, 0, 360, 760);
  c.textAlign = 'center'; c.fillStyle = '#eaf4ff'; c.font = `700 84px ${FONT}`; c.fillText('23:00', 180, 170);
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(20, 260, 320, 190, 34); c.fill();
  c.fillStyle = PINK; c.beginPath(); c.arc(74, 318, 34, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.font = `700 44px ${FONT}`; c.fillText(opening.from[0], 74, 334);
  c.textAlign = 'left'; c.fillStyle = '#14202e'; c.font = `700 38px ${FONT}`; c.fillText(opening.from, 122, 312);
  c.font = `400 23px ${FONT}`; c.fillStyle = '#51606f'; c.fillText(opening.voice + ' · 0:06', 122, 348);
  c.fillStyle = PINK; c.beginPath(); c.moveTo(48, 385); c.lineTo(78, 402); c.lineTo(48, 419); c.fill();
  for (let i = 0; i < 26; i++) {
    const h = 8 + 26 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .6));
    c.fillRect(96 + i * 8.6, 402 - h / 2, 4.5, h);
  }
}
function off(c: CanvasRenderingContext2D) { c.fillStyle = '#07080b'; c.fillRect(0, 0, ...SCREEN); }
/** The coupon Klax shows Alex: half off a pullover. */
function coupon(c: CanvasRenderingContext2D) {
  c.fillStyle = '#fff'; c.fillRect(0, 0, ...SCREEN);
  c.fillStyle = '#111'; c.textAlign = 'center'; c.font = '700 110px Georgia, serif'; c.fillText('-50%', 180, 200);
  c.font = `400 40px ${FONT}`; c.fillText(opening.coupon, 180, 270);
  c.fillStyle = '#c9c2b6'; c.fillRect(50, 330, 260, 330);
  c.fillStyle = '#6d7a86'; c.beginPath();
  for (const [x, y] of [[110, 380], [250, 380], [290, 450], [245, 470], [245, 620], [115, 620], [115, 470], [70, 450]]) c.lineTo(x, y);
  c.fill();
}
export function puffOf(c: CanvasRenderingContext2D) {
  for (let i = 0; i < 14; i++) {
    const x = 64 + Math.sin(i * 2.4) * 5.5 * Math.sqrt(i), y = 64 + Math.cos(i * 2.4) * 5.5 * Math.sqrt(i), r = 34 - i;
    const soft = c.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, 'rgba(255,255,255,.16)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = soft; c.fillRect(0, 0, 128, 128);
  }
}
/** The dial's 24 numbers on one picture, 6 by 4: only its offset changes. */
const DIGITS = { columns: 6, rows: 4, w: 256, h: 128 } as const;
function digits(c: CanvasRenderingContext2D) {
  const { columns, w, h } = DIGITS;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 90px "DejaVu Sans Mono", Menlo, Consolas, monospace';
  for (let n = 0; n < 24; n++) {
    const x = n % columns * w, y = Math.floor(n / columns) * h;
    c.fillStyle = n > 8 ? '#d3dcd4' : '#9fcbe6'; c.fillRect(x, y, w, h);
    c.fillStyle = '#16201a'; c.fillText(monitor.degrees(n).replace(' ', ''), x + w / 2, y + h * .53);
  }
}
/** The thermostat's window in Sebi's room (it faces -x). */
const DIAL = { at: [4.7493, 1.4035, 3.267], w: .124, h: .062 } as const;
/** The most puffs a picture has. */
const PUFFS = 24;

export function createProps() {
  const root = new THREE.Group();
  root.name = 'opening-props';
  const screens = { off: drawn(...SCREEN, off), message: drawn(...SCREEN, message), coupon: drawn(...SCREEN, coupon) };
  const lathe = (points: readonly (readonly [number, number])[]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 32);
  const add = (group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const shell = new THREE.MeshStandardMaterial({ color: '#15171b', roughness: .35, metalness: .2 });
  const phones = Object.fromEntries((['klax', 'rada', 'marica', 'sebi'] as const).map((who) => {
    const group = new THREE.Group();
    add(group, new THREE.BoxGeometry(.074, .152, .008), shell);
    const glass = add(group, new THREE.PlaneGeometry(.068, .144), new THREE.MeshBasicMaterial({ map: screens.off, color: '#a9a9a9', fog: false }));
    glass.castShadow = false;
    glass.position.z = .0043;
    root.add(group);
    return [who, { group, show(what: keyof typeof screens) { (glass.material as THREE.MeshBasicMaterial).map = screens[what]; group.visible = true; } }];
  })) as Record<Holder, { group: THREE.Group; show(what: keyof typeof screens): void }>;

  const mug = new THREE.Group(), clay = new THREE.MeshStandardMaterial({ color: '#c8402f', roughness: .35, side: THREE.DoubleSide });
  add(mug, lathe([[0, 0], [.036, 0], [.04, .008], [.041, .095], [.037, .095], [.036, .012], [0, .012]]), clay);
  const ear = add(mug, new THREE.TorusGeometry(.026, .006, 10, 24, Math.PI), clay);
  ear.rotation.z = -Math.PI / 2;
  ear.position.set(.04, .05, 0);
  const coffee = add(mug, new THREE.CircleGeometry(.036, 24), new THREE.MeshStandardMaterial({ color: '#1d0e06', roughness: .6 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = .082;

  const pot = new THREE.Group();
  add(pot, lathe([[0, 0], [.05, 0], [.054, .01], [.05, .05], [.036, .085], [.043, .105]]), new THREE.MeshStandardMaterial({ color: '#b0683a', roughness: .32, metalness: .75, side: THREE.DoubleSide }));
  const handle = add(pot, new THREE.CylinderGeometry(.006, .008, .15, 12), new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: .6 }));
  handle.rotation.z = -1.25;
  handle.position.set(.112, .108, 0);
  const rest = add(pot, new THREE.CircleGeometry(.037, 24), new THREE.MeshBasicMaterial({ color: '#120804', fog: false }));
  rest.rotation.x = -Math.PI / 2;
  rest.position.y = .088;
  pot.position.set(11.12, .765, 5.42);
  pot.rotation.y = .5;

  const soft = drawn(128, 128, puffOf);
  const puffs = Array.from({ length: PUFFS }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, color: '#f4f9ff', fog: false })));
  const numbers = drawn(DIGITS.columns * DIGITS.w, DIGITS.rows * DIGITS.h, digits);
  numbers.repeat.set(1 / DIGITS.columns, 1 / DIGITS.rows);
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(DIAL.w, DIAL.h), new THREE.MeshBasicMaterial({ map: numbers, fog: false }));
  dial.position.set(...DIAL.at);
  dial.rotation.y = -Math.PI / 2;
  root.add(mug, pot, dial, ...puffs);
  root.traverse((o) => { o.frustumCulled = false; });

  let used = 0;
  const puff = (at: THREE.Vector3, size: number, level: number) => {
    const sprite = puffs[used++];
    if (!sprite) return;
    sprite.visible = true;
    sprite.position.copy(at);
    sprite.scale.setScalar(size);
    sprite.material.opacity = level;
  };
  return {
    root, phones, mug, pot,
    /** Nothing in the picture but the thermostat. */
    clear() {
      used = 0;
      for (const o of [mug, pot, ...puffs, ...Object.values(phones).map(({ group }) => group)]) o.visible = false;
    },
    degrees(n: number) { numbers.offset.set(n % DIGITS.columns / DIGITS.columns, 1 - (Math.floor(n / DIGITS.columns) + 1) / DIGITS.rows); },
    /** Steam that rises from `at`. */
    steam(at: THREE.Vector3, t: number, level: number) {
      for (let i = 0; i < 9; i++) {
        const turn = t * .45 + i / 9, a = turn % 1, seed = Math.floor(turn) * 7 + i;
        puff(at.clone().add(V(Math.sin(seed * 2.3 + a * 4) * .018, a * .2, Math.cos(seed * 1.7 + a * 3) * .018)), .035 + a * .09, .17 * level * Math.sin(a * Math.PI));
      }
    },
    /** A breath in cold air from `mouth` toward `way`, every 1.3 s. */
    breath(mouth: THREE.Vector3, way: THREE.Vector3, t: number, level: number, seed: number) {
      if (level <= 0) return;
      const every = 1.3, turn = (t + seed) / every, a = turn % 1, ss = THREE.MathUtils.smoothstep;
      for (let i = 0; i < 11; i++) {
        const b = a * 1.25 - i * .035;
        if (b < 0 || b > 1) continue;
        const n = Math.floor(turn) * 13 + i;
        const at = mouth.clone().addScaledVector(way, .01 + .2 * Math.sqrt(b));
        at.add(V(Math.sin(n * 2.4) * .05 * b, .07 * b * b + Math.cos(n * 1.9) * .035 * b, Math.cos(n * 2.7) * .05 * b));
        puff(at, .03 + .13 * b, level * .34 * ss(b, .02, .3) * (1 - ss(b, .45, 1)));
      }
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
        if (o instanceof THREE.Mesh) o.geometry.dispose();
        o.material.dispose();
      });
      for (const map of [...Object.values(screens), soft, numbers]) map.dispose();
    },
  };
}
export type OpeningProps = ReturnType<typeof createProps>;
