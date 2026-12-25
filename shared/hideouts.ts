// M-051: the three places where the thermostat is not (shared/level/hideouts.ts), on both screens: frost and a cold light
// while they are shut (coldspot.ts); the mark it left and Sebi's note once they are open. Built when the flat loads, only shown later.
import * as THREE from 'three';
import { hideout, type Hideout, type Panel } from './level/hideouts.ts';
import { COLD, coldShapes, frost, slit } from './coldspot.ts';
import { FLOORS, floorOf } from './level/stairs.ts';
import { NIGHT_TV } from './lowpoly.ts';
import { canvas, prop } from './redroom.ts';
import { stairwell as text } from './strings.ro.ts';
import type { RoomId } from './level/apartment.ts';
import type { Snapshot } from './protocol.ts';

type Ctx = CanvasRenderingContext2D;
/** The clean patch a thermostat leaves, and two holes. */
function mark(c: Ctx) {
  c.fillStyle = 'rgba(120,96,70,.35)'; c.fillRect(0, 0, 96, 128);
  c.fillStyle = '#f3ead2'; c.fillRect(7, 7, 82, 114);
  for (const y of [34, 94]) { c.fillStyle = '#1b1410'; c.beginPath(); c.arc(48, y, 7, 0, 7); c.fill(); c.fillStyle = '#6b5a48'; c.beginPath(); c.arc(50, y - 2, 2.4, 0, 7); c.fill(); }
}
/** M-109, floor 1: an old wall clock, stopped at five to eleven but for its ticking. */
function clock(c: Ctx) {
  const disc = (r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(128, 128, r, 0, 7); c.fill(); };
  disc(126, '#20120b'); disc(119, '#6e4526'); disc(108, '#2a180e'); disc(102, '#e9ddbd');
  const stain = c.createRadialGradient(150, 160, 10, 128, 128, 102);
  stain.addColorStop(0, 'rgba(120,80,30,.05)'); stain.addColorStop(1, 'rgba(90,55,20,.5)');
  c.fillStyle = stain; c.beginPath(); c.arc(128, 128, 102, 0, 7); c.fill();
  c.fillStyle = c.strokeStyle = '#1d140c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 23px Georgia, serif';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i * Math.PI / 6; c.fillText(n, 128 + Math.sin(a) * 80, 129 - Math.cos(a) * 80); });
  c.lineCap = 'round';
  for (const [a, long, w] of [[10.92 / 6 * Math.PI, 46, 8], [55 / 30 * Math.PI, 72, 5]]) { c.lineWidth = w; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.sin(a) * long, 128 - Math.cos(a) * long); c.stroke(); }
  disc(7, '#1d140c');
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(70, 60); c.lineTo(110, 104); c.lineTo(98, 150); c.stroke();
}
const paper = (line: string) => (c: Ctx) => {
  c.fillStyle = '#ffe773'; c.fillRect(0, 0, 192, 192);
  c.fillStyle = 'rgba(120,90,0,.16)'; c.fillRect(0, 0, 192, 26);
  c.fillStyle = '#20180a'; c.textAlign = 'center';
  const words = line.split(' '), rows: string[] = [];
  for (const word of words) if (rows.length && (rows.at(-1) + ' ' + word).length < 11) rows[rows.length - 1] += ' ' + word; else rows.push(word);
  const px = rows.length > 2 ? 34 : 48;
  c.font = `700 ${px}px "Marker Felt", "Comic Sans MS", cursive, system-ui`;
  rows.forEach((row, i) => c.fillText(row, 96, 92 + (i - (rows.length - 1) / 2) * px * 1.08));
  c.font = '700 26px "Marker Felt", "Comic Sans MS", cursive, system-ui';
  c.fillText('— ' + text.noteBy, 128, 174);
};

export function createHideouts(phone: boolean) {
  const group = new THREE.Group(), textures: THREE.Texture[] = [], made: THREE.Mesh[] = [];
  group.name = 'hideouts';
  const picture = (w: number, h: number, draw: (c: Ctx) => void) => { const t = canvas(w, h, draw); textures.push(t); return t; };
  const put = (parent: THREE.Object3D, w: number, h: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    parent.add(mesh); made.push(mesh);
    return mesh;
  };
  const over = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 } as const;
  const shapes: THREE.BufferGeometry[] = [], ices: THREE.MeshBasicMaterial[] = [], gleam = slit();
  textures.push(gleam);
  const light = new THREE.MeshBasicMaterial({ map: gleam, ...over, blending: THREE.AdditiveBlending });
  const pale = prop({ map: picture(96, 128, mark), ...over }, phone, .4), dial = prop({ map: picture(256, 256, clock), ...over }, phone, .5);
  const lay = (mesh: THREE.Mesh, at: Panel, off: number) => {
    mesh.position.set(at.x + at.normal.x * off, at.y, at.z + at.normal.z * off);
    mesh.rotation.y = Math.atan2(at.normal.x, at.normal.z);
  };
  const places = FLOORS.map(({ id }) => {
    const sign = new THREE.Group(), left = new THREE.Group(), note = prop({ map: picture(192, 192, paper(text.notes[id])) }, phone, .45);
    group.add(sign, left);
    const cold = COLD[id], { ice, light: glow } = coldShapes(cold);
    for (const { w, h, shape } of ice) {
      const map = frost(w, h, cold.deep), material = new THREE.MeshBasicMaterial({ map, ...over });
      textures.push(map); ices.push(material); shapes.push(shape);
      sign.add(new THREE.Mesh(shape, material));
    }
    shapes.push(glow);
    sign.add(new THREE.Mesh(glow, light));
    const meshes = { mark: put(left, 1, 1, id === 'unicorn' ? dial : pale), note: put(left, 1, 1, note) };
    let laid = '';
    return { id, sign, left, at: undefined as Hideout | undefined, note,
      /** Where the furniture is now (a new layout moves it). */
      place() {
        const at = hideout(id), key = JSON.stringify(at);
        this.at = at;
        if (key === laid) return;
        laid = key;
        const { sign: s } = at;
        sign.position.set(s.x + s.normal.x * cold.out, 0, s.z + s.normal.z * cold.out);
        sign.rotation.y = Math.atan2(s.normal.x, s.normal.z);
        for (const [mesh, panel] of [[meshes.mark, at.mark], [meshes.note, at.note]] as const) { mesh.scale.set(panel.w, panel.h, 1); lay(mesh, panel, id === 'unicorn' ? .02 : .05); }
        meshes.note.rotation.z = .07;
      } };
  });
  const base = [...ices, light].map((material) => ({ material, colour: new THREE.Color().setScalar(phone ? 1 : NIGHT_TV * 1.6) }));
  let now: string | undefined, open = false;
  return {
    group, textures,
    update(state: Snapshot, time: number) {
      const s = state.stairs;
      now = s && floorOf(s.floor)?.id;
      open = s?.done !== undefined;
      if (!now) return;
      places.find((p) => p.id === now)!.place();
      const breath = .78 + .22 * Math.sin(time * 1.7);
      for (const { material, colour } of base) material.color.copy(colour).multiplyScalar(material === light ? breath : .85);
    },
    show(seen: ReadonlySet<RoomId> | undefined) {
      for (const p of places) {
        const here = p.id === now && !!p.at;
        // M-109: on floor 1 nothing shows at the door; one hears the clock behind it.
        p.sign.visible = here && p.id !== 'unicorn' && !open && (!seen || seen.has(p.at!.from));
        p.left.visible = here && open && (!seen || seen.has(p.at!.room));
      }
    },
    dispose() { for (const mesh of made) mesh.geometry.dispose(); for (const shape of shapes) shape.dispose(); for (const m of [...ices, light, pale, dial, ...places.map((p) => p.note)]) m.dispose(); },
  };
}
