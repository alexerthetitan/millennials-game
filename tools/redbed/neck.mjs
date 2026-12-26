// M-117: how the one in the bed holds its head, all four, the whole film: node neck.mjs [FILM]. Against the chest: turn, nod, tilt.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createLook } from '../../shared/bedlook.ts';
import { readFilm } from '../../shared/redbed.ts';
const bytes = readFileSync(process.argv[2] ?? new URL('../../shared/redbed/film.bin', import.meta.url)), film = readFilm(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const DEG = 180 / Math.PI, places = { ice: [3.6, 1.6, 3.95], door: [4.3, 1.6, 4.33] };
if (process.env.PLACES) Object.assign(places, JSON.parse(process.env.PLACES));
for (const [k, who] of film.who.entries()) {
  const file = readFileSync(new URL(`../../shared/players/tv/${who}.glb`, import.meta.url)), j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
  const nodes = j.nodes.map((n) => { const o = new THREE.Object3D(); o.name = n.name ?? ''; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
  j.nodes.forEach((n, i) => { for (const c of n.children ?? []) nodes[i].add(nodes[c]); });
  const root = new THREE.Group(); for (const i of j.scenes[j.scene ?? 0].nodes) root.add(nodes[i]);
  root.updateMatrixWorld(true);
  const by = Object.fromEntries(nodes.map((o) => [o.name, o])), look = createLook(by), v = new THREE.Vector3(), gaze = new THREE.Vector3(), chest = new THREE.Quaternion(), rest = by.UpperChest.getWorldQuaternion(new THREE.Quaternion()).invert();
  for (let t = 7; t <= 20.4; t += .8) {
    const f = Math.round(t * film.fps);
    film.bones.forEach((name, i) => by[name]?.quaternion.fromArray(film.turns[k], (f * film.bones.length + i) * 4).normalize()); by.Hips.position.fromArray(film.hips[k], f * 3);
    root.updateMatrixWorld(true);
    const say = (e) => [e.y, e.x, e.z].map((x) => (x * DEG).toFixed(0).padStart(4)).join(' ');
    let line = `${who} ${t.toFixed(1)}  film ${say(look.held())}`;
    const saved = [by.Neck, by.Head].map((b) => b.quaternion.clone());
    for (const [name, at] of Object.entries(places)) {
      [by.Neck, by.Head].forEach((b, i) => b.quaternion.copy(saved[i])); root.updateMatrixWorld(true);
      gaze.fromArray(at).sub(by.Head.getWorldPosition(v)); by.UpperChest.getWorldQuaternion(chest).multiply(rest);
      const g = gaze.clone().normalize().applyQuaternion(chest.invert()), need = [Math.atan2(g.x, g.z), -Math.asin(g.y)].map((x) => (x * DEG).toFixed(0).padStart(4)).join(' ');
      look.turn(gaze, 1, 9); line += `  | ${name} wants ${need} gets ${say(look.held())}`;
    }
    console.log(line);
  }
}
