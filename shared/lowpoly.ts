// Small things built from boxes when the flat loads (M-032, M-042).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The TV's night grade brightens every feed: unlit pictures go in much darker than on the phones. */
export const NIGHT_TV = .24;

/** Boxes with a fixed shade per side, merged into one mesh. */
export function solid(parts: { at: [number, number, number]; size: [number, number, number]; color: string; tilt?: number }[]) {
  const shade = [.62, .62, 1, .4, .78, .78], color = new THREE.Color();
  return mergeGeometries(parts.map(({ at, size, color: base, tilt = 0 }) => {
    const g = new THREE.BoxGeometry(...size), n = g.getAttribute('position').count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.set(base).multiplyScalar(shade[Math.floor(i / 4)]).toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (tilt) g.rotateZ(tilt);
    return g.translate(...at);
  }))!;
}
