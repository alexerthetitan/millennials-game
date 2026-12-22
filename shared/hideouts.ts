// M-051: the three places where the thermostat is not (shared/level/hideouts.ts), on both screens: frost and a cold light
// while they are shut; the mark it left and Sebi's note once they are open. Built when the flat loads, only shown later.
import * as THREE from 'three';
import { HZ, SNATCH } from './constants.ts';
import { hideout, type Hideout, type Panel } from './level/hideouts.ts';
import { FLOORS, floorOf } from './level/stairs.ts';
import { NIGHT_TV } from './lowpoly.ts';
import { canvas, prop } from './redroom.ts';
import { stairwell as text } from './strings.ro.ts';
import type { RoomId } from './level/apartment.ts';
import type { Snapshot } from './protocol.ts';

type Ctx = CanvasRenderingContext2D;
/** Ice from the edges inwards. */
function frost(c: Ctx) {
  let seed = 11;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    const side = Math.floor(random() * 4), along = random() * 256, deep = random() ** 2.6 * 92;
    const x = side === 0 ? deep : side === 1 ? 256 - deep : along, y = side === 2 ? deep : side === 3 ? 256 - deep : along;
    c.strokeStyle = `rgba(214,240,255,${(.75 * (1 - deep / 100)).toFixed(2)})`;
    c.lineWidth = .6 + random() * 1.6;
    const turn = random() * 6.3, long = 5 + random() * 16;
    for (const branch of [0, 1.05, -1.05]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(turn + branch) * long, y + Math.sin(turn + branch) * long); c.stroke(); }
  }
}
/** The light that comes out: strongest at the bottom of the picture. */
function spill(c: Ctx) {
  for (let y = 0; y < 64; y++) for (let k = 0; k < 32; k++) {
    const down = y / 63, across = 1 - Math.abs(k - 15.5) / 16;
    c.fillStyle = `rgba(90,190,255,${(down * down * Math.min(1, across * 2.2) * .95).toFixed(3)})`;
    c.fillRect(k * 4, y * 4, 4, 4);
  }
}
/** The clean patch a thermostat leaves, and two holes. */
function mark(c: Ctx) {
  c.fillStyle = 'rgba(120,96,70,.35)'; c.fillRect(0, 0, 96, 128);
  c.fillStyle = '#f3ead2'; c.fillRect(7, 7, 82, 114);
  for (const y of [34, 94]) { c.fillStyle = '#1b1410'; c.beginPath(); c.arc(48, y, 7, 0, 7); c.fill(); c.fillStyle = '#6b5a48'; c.beginPath(); c.arc(50, y - 2, 2.4, 0, 7); c.fill(); }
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
  const ice = new THREE.MeshBasicMaterial({ map: picture(256, 256, frost), ...over });
  const light = new THREE.MeshBasicMaterial({ map: picture(128, 256, spill), ...over, blending: THREE.AdditiveBlending });
  const strip = new THREE.MeshBasicMaterial({ color: '#8fdcff' });
  const pale = prop({ map: picture(96, 128, mark), ...over }, phone, .4);
  if (!phone) for (const material of [ice, light, strip]) material.color.multiplyScalar(NIGHT_TV * 1.6);
  const lay = (mesh: THREE.Mesh, at: Panel, off: number) => {
    mesh.position.set(at.x + at.normal.x * off, at.y, at.z + at.normal.z * off);
    mesh.rotation.y = Math.atan2(at.normal.x, at.normal.z);
  };
  const places = FLOORS.map(({ id }) => {
    const sign = new THREE.Group(), left = new THREE.Group(), note = prop({ map: picture(192, 192, paper(text.notes[id])) }, phone, .45);
    group.add(sign, left);
    const meshes = { ice: put(sign, 1, 1, ice), gap: put(sign, 1, 1, strip), glow: put(sign, 1, 1, light), floor: put(sign, 1, 1, light), mark: put(left, 1, 1, pale), note: put(left, 1, 1, note) };
    let laid = '';
    return { id, sign, left, at: undefined as Hideout | undefined, note,
      /** Where the furniture is now (a new layout moves it). */
      place() {
        const at = hideout(id), key = JSON.stringify(at);
        this.at = at;
        if (key === laid) return;
        laid = key;
        const { sign: s } = at, door = s.h > 1.5;
        meshes.ice.scale.set(s.w, s.h, 1); lay(meshes.ice, s, door ? .05 : .03);
        // The gap: under a door, down the middle of two doors, along the top of a drawer.
        const slit = door ? { y: .012, w: s.w, h: .022 } : id === 'gore' ? { y: .5, w: .014, h: .72 } : { y: .41, w: s.w * .8, h: .014 };
        meshes.gap.scale.set(slit.w, slit.h, 1); lay(meshes.gap, { ...s, y: slit.y }, door ? .062 : .036);
        meshes.glow.scale.set(id === 'gore' ? .5 : s.w * 1.1, door ? .5 : .8, 1); lay(meshes.glow, { ...s, y: door ? .25 : .4 }, door ? .056 : .033);
        // On the floor, away from it.
        const long = door ? 1.1 : .8;
        meshes.floor.scale.set(s.w * 1.15, long, 1);
        meshes.floor.position.set(s.x + s.normal.x * (long / 2 + .03), .022, s.z + s.normal.z * (long / 2 + .03));
        meshes.floor.rotation.set(-Math.PI / 2, Math.atan2(s.normal.x, s.normal.z) + Math.PI, 0, 'YXZ');
        for (const [mesh, panel] of [[meshes.mark, at.mark], [meshes.note, at.note]] as const) { mesh.scale.set(panel.w, panel.h, 1); lay(mesh, panel, id === 'unicorn' ? .02 : .05); }
        meshes.note.rotation.z = .07;
      } };
  });
  const base = [ice, light, strip].map((material) => ({ material, colour: material.color.clone() }));
  let now: string | undefined, open = false, torch = 1;
  return {
    group, textures,
    /** What is left of the torches: out for a second when Sebi, busy with somebody, has it taken in the dark. */
    get torch() { return torch; },
    update(state: Snapshot, time: number) {
      const s = state.stairs;
      now = s && floorOf(s.floor)?.id;
      open = s?.done !== undefined;
      const t = s?.taken?.how === 'dark' ? time - s.taken.tick / HZ : Infinity, dark = SNATCH.darkTicks / HZ;
      torch = t < dark + .4 ? state.calm ? Math.max(0, 1 - t / .3, (t - dark) / .4) : t < dark ? 0 : 1 : 1;
      if (!now) return;
      places.find((p) => p.id === now)!.place();
      const breath = .78 + .22 * Math.sin(time * 1.7);
      for (const { material, colour } of base) material.color.copy(colour).multiplyScalar(material === ice ? .85 : breath);
    },
    show(seen: ReadonlySet<RoomId> | undefined) {
      for (const p of places) {
        const here = p.id === now && !!p.at;
        p.sign.visible = here && !open && (!seen || seen.has(p.at!.from));
        p.left.visible = here && open && (!seen || seen.has(p.at!.room));
      }
    },
    dispose() { for (const mesh of made) mesh.geometry.dispose(); for (const m of [ice, light, strip, pale, ...places.map((p) => p.note)]) m.dispose(); },
  };
}
