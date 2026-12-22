// M-051, floor 1: the squares of the rainbow floor and the unicorn on both screens. The rules are in server/puzzles.ts
// (Rainbow).
import * as THREE from 'three';
import type { PuzzleView } from './protocol.ts';
import { canvas, prop } from './redroom.ts';
import { ball } from './lowpoly.ts';
import { COLOURS } from './rainbow.ts';

const MOST = 20, CELL = 128, SIDE = .86, HIGH = .03;
const GREY = COLOURS.length;
type Rainbow = Extract<PuzzleView, { kind: 'rainbow' }>;

/** The squares in their own light, and the plush unicorn at the end of the hall. */
export function createRainbow(phone: boolean) {
  const group = new THREE.Group();
  group.name = 'rainbow';
  const atlas = canvas(CELL * (GREY + 1), CELL, (c) => {
    for (let i = 0; i <= GREY; i++) {
      c.fillStyle = i === GREY ? '#3a3f4a' : '#ffffff';
      c.fillRect(i * CELL, 0, CELL, CELL);
      c.fillStyle = i === GREY ? '#6d7480' : COLOURS[i].css;
      c.fillRect(i * CELL + 5, 5, CELL - 10, CELL - 10);
      if (i === GREY || typeof Path2D === 'undefined') continue;
      c.save();
      c.translate(i * CELL + 24, 24);
      c.scale(.8, .8);
      c.fillStyle = '#ffffff';
      c.fill(new Path2D(COLOURS[i].path));
      c.restore();
    }
  });
  const geometry = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(MOST * 12), 3), uv = new THREE.BufferAttribute(new Float32Array(MOST * 8), 2);
  geometry.setAttribute('position', at);
  geometry.setAttribute('uv', uv);
  geometry.setIndex(Array.from({ length: MOST }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)).flat());
  const material = new THREE.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, opacity: .92 });
  if (!phone) material.color.setScalar(TV);
  const floor = new THREE.Mesh(geometry, material);
  floor.frustumCulled = false;
  floor.renderOrder = 1;
  group.add(floor);
  // The unicorn: M-042's plush toy, grown up.
  const legs = [[-.05, -.032], [-.05, .032], [.05, -.032], [.05, .032]].map(([x, z]) =>
    ({ at: [x, .028, z] as [number, number, number], size: [.02, .034, .02] as [number, number, number], color: '#ffc4e6' }));
  const mane = ['#ff5d7a', '#ffb03c', '#5bd68a', '#5aa9ff'].map((color, i) =>
    ({ at: [.052 - i * .016, .215 - i * .03, 0] as [number, number, number], size: [.026, .03, .026] as [number, number, number], color }));
  const plush = new THREE.Mesh(ball([
    { at: [0, .09, 0], size: [.09, .05, .05], color: '#ffffff' }, { at: [.068, .135, 0], size: [.032, .05, .03], color: '#ffffff' },
    { at: [.095, .185, 0], size: [.05, .043, .042], color: '#ffffff' }, { at: [.138, .172, 0], size: [.026, .024, .028], color: '#ffc4e6' },
    { at: [.112, .245, 0], size: [.011, .045, .011], color: '#ffd23c' }, { at: [.075, .23, .026], size: [.012, .02, .008], color: '#ffc4e6' },
    { at: [.075, .23, -.026], size: [.012, .02, .008], color: '#ffc4e6' }, { at: [.122, .195, .034], size: [.009, .012, .008], color: '#1a1020' },
    { at: [.122, .195, -.034], size: [.009, .012, .008], color: '#1a1020' }, { at: [-.098, .09, 0], size: [.026, .045, .02], color: '#c86bff' },
    ...mane, ...legs]), prop({ vertexColors: true }, phone, .75));
  plush.position.set(UNICORN.x, 0, UNICORN.z);
  plush.rotation.y = Math.PI / 2;
  plush.scale.setScalar(3.4);
  group.add(plush);

  let laid: readonly number[] | undefined, shown = '', puzzle: Rainbow | undefined;
  function update(view: PuzzleView | undefined, tick: number) {
    puzzle = view?.kind === 'rainbow' ? view : undefined;
    if (!puzzle) return;
    if (puzzle.squares !== laid) {
      laid = puzzle.squares;
      const n = Math.min(MOST, laid.length / 2), h = SIDE / 2;
      for (let i = 0; i < n; i++) {
        const x = laid[i * 2] / 100, z = laid[i * 2 + 1] / 100;
        [[-h, -h], [-h, h], [h, -h], [h, h]].forEach(([dx, dz], k) => at.setXYZ(i * 4 + k, x + dx, HIGH, z + dz));
      }
      at.needsUpdate = true;
      geometry.setDrawRange(0, n * 6);
    }
    const colours = puzzle.colours, key = colours?.join() ?? '';
    if (key !== shown || !colours) {
      if (key !== shown || shown === '') for (let i = 0; i < MOST; i++) {
        const cell = colours?.[i] ?? GREY;
        [[0, 1], [0, 0], [1, 1], [1, 0]].forEach(([u, v], k) => uv.setXY(i * 4 + k, (cell + .01 + u * .98) / (GREY + 1), v));
      }
      shown = key;
      uv.needsUpdate = true;
    }
    // It hops when it calls a colour, and sways while it waits.
    const t = tick / 20;
    plush.position.y = puzzle.phase === 'call' ? Math.abs(Math.sin(t * 6)) * .16 : 0;
    plush.rotation.z = Math.sin(t * 1.6) * .05;
  }
  return {
    group, texture: atlas, update,
    show(seen: ReadonlySet<string> | undefined) { group.visible = !!puzzle && !puzzle.open && (!seen || seen.has('hall')); },
    dispose() { for (const mesh of [floor, plush]) { mesh.geometry.dispose(); mesh.material.dispose(); } },
  };
}
/** The TV brightens every feed in act 3 (style.css, .horror): with this the squares keep their colours there. */
const TV = .3;
/** At the far end of the hall, where its camera sees it. It has no collider. */
const UNICORN = { x: 5.97, z: 10.08 };
