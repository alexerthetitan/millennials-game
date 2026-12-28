// M-026: the radiators and the thermostat's other walls, as drawn on every screen. The five radiators under the
// windows are the Blender shell's; this adds the three it lacks (a towel rail in each bathroom, a panel in the hall),
// a valve knob on all eight that glows when the radiator is open, a faint warm strip over an open one, and the tape
// Sebi sticks over the thermostat. Colours and opacities change, never materials: nothing compiles mid-round.
import * as THREE from 'three';
import { heaters, mountPoint, mounts, type RoomId } from './level/apartment.ts';
import { WET } from './level/look.ts';
import type { Snapshot } from './protocol.ts';

const WHITE = '#e2e1dc', HOT = '#ff5a1f', NIGHT_METAL = .4, DARK_METAL = .015;
const knobOpen = new THREE.Color(HOT), knobShut = new THREE.Color('#c9ccd1');

/** Along-the-wall axis and length of a footprint, and its front face centre (the side facing into the room). */
function frame(h: typeof heaters[number]) {
  const { box: b, normal: n } = h;
  const alongX = Math.abs(n.z) > .5;
  const length = alongX ? b.w : b.d;
  const front = { x: b.x + b.w / 2 + n.x * (alongX ? 0 : b.w / 2), z: b.z + b.d / 2 + n.z * (alongX ? b.d / 2 : 0) };
  return { alongX, length, front };
}

export function createHeaters() {
  const group = new THREE.Group();
  group.name = 'heaters';
  const made: THREE.Mesh[] = [];
  const add = <T extends THREE.Mesh>(mesh: T) => { made.push(mesh); group.add(mesh); return mesh; };
  /** One for each room with one: they go dark with it. */
  const metals = new Map<RoomId, THREE.MeshStandardMaterial>();
  const parts = new Map<string, { knob: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial; room: RoomId }>();
  // Alpha ramp for the glow: 0 at the top and the bottom edge, strongest a third of the way up (16 rows, green channel).
  const rows = 16, data = new Uint8Array(rows * 4);
  for (let y = 0; y < rows; y++) {
    const t = y / (rows - 1), v = Math.round(255 * Math.min(1, t * 3) * (1 - t) ** 1.5);
    data.set([v, v, v, 255], y * 4);
  }
  const ramp = new THREE.DataTexture(data, 1, rows);
  ramp.magFilter = ramp.minFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;
  const shapes = new Map<string, THREE.BufferGeometry>();
  for (const h of heaters) {
    const { alongX, length, front } = frame(h);
    const yaw = Math.atan2(h.normal.x, h.normal.z);
    // Panel or towel rail where the shell has none.
    let top = .67;
    if (!h.shell) {
      const metal = new THREE.MeshStandardMaterial({ color: WHITE, roughness: .45, metalness: .1 });
      metals.set(h.room, metal);
      const towel = h.room !== 'hall';
      const low = towel ? .45 : .14;
      top = towel ? 1.25 : .7;
      const body = new THREE.Group();
      if (towel) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, top - low, 10), metal);
          post.position.set(side * (length / 2 - .02), (low + top) / 2, 0);
          body.add(post);
        }
        for (let y = low + .05; y < top - .02; y += .085) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, length - .04, 8), metal);
          bar.rotation.z = Math.PI / 2;
          bar.position.set(0, y, 0);
          body.add(bar);
        }
      } else {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(length, top - low, .07), metal);
        panel.position.set(0, (low + top) / 2, 0);
        body.add(panel);
        for (let k = 0; k < Math.floor(length / .06); k++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(.018, top - low - .04, .012), metal);
          rib.position.set(-length / 2 + .03 + k * .06, (low + top) / 2, .041);
          body.add(rib);
        }
      }
      body.position.set(front.x - h.normal.x * .04, 0, front.z - h.normal.z * .04);
      body.rotation.y = yaw;
      for (const mesh of body.children as THREE.Mesh[]) made.push(mesh);
      group.add(body);
      const outline = new THREE.BoxGeometry(alongX ? length : .08, top - low, alongX ? .08 : length)
        .translate(front.x - h.normal.x * .04, (low + top) / 2, front.z - h.normal.z * .04);
      shapes.set(`radiator:${h.room}`, outline);
    }
    // The valve knob at one end of the top, and a warm strip along the top edge.
    // A towel rail is thin and stands back from its front: its knob sits on the end post, not in the air before it.
    const onPost = !h.shell && h.room !== 'hall';
    const end = length / 2 - (onPost ? .02 : .03), depth = onPost ? -.04 : .02;
    const side = alongX ? { x: end, z: 0 } : { x: 0, z: end };
    const knobMaterial = new THREE.MeshStandardMaterial({ color: knobShut.clone(), roughness: .5, emissive: new THREE.Color('#000000') });
    const knob = add(new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, .05, 14), knobMaterial));
    knob.position.set(front.x + side.x + h.normal.x * depth, top + (onPost ? .02 : .03), front.z + side.z + h.normal.z * depth);
    // A warm haze over the radiator's face that fades out upward (alpha ramp), not a flat pane.
    const glowMaterial = new THREE.MeshBasicMaterial({ color: '#ff7a30', transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false, alphaMap: ramp });
    const glow = add(new THREE.Mesh(new THREE.PlaneGeometry(length * .92, .42), glowMaterial));
    glow.position.set(front.x + h.normal.x * .06, top - .05, front.z + h.normal.z * .06);
    glow.rotation.y = yaw;
    glow.renderOrder = 3;
    parts.set(h.room, { knob: knobMaterial, glow: glowMaterial, room: h.room });
  }
  // Outline shapes for the thermostat on any wall but Sebi's (his is the model's own mesh).
  for (const [room, mount] of Object.entries(mounts) as [RoomId, typeof mounts[RoomId]][]) {
    if (room === 'sebi') continue;
    const at = mountPoint(room);
    shapes.set(`thermostat:${room}`, new THREE.BoxGeometry(Math.abs(mount.normal.x) > .5 ? .06 : .2, .16,
      Math.abs(mount.normal.x) > .5 ? .2 : .06).translate(at.x, 1.45, at.z));
  }
  // Sebi's tape: two crossed strips over the thermostat.
  const tape = new THREE.Group();
  const tapeMaterial = new THREE.MeshStandardMaterial({ color: '#d8c79a', roughness: .8 });
  for (const turn of [-.6, .6]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.3, .045, .006), tapeMaterial);
    strip.rotation.z = turn;
    tape.add(strip);
    made.push(strip);
  }
  tape.visible = false;
  group.add(tape);

  let key = '';
  function update(state: Pick<Snapshot, 'heat' | 'act' | 'items'> & Partial<Pick<Snapshot, 'dark'>>, time: number) {
    // The studio light that shades the enamel doesn't know about the power cut.
    // Nor about a lamp that is out in one room (M-130).
    for (const [room, metal] of metals) metal.color.set(WHITE).multiplyScalar(WET.value ? NIGHT_METAL : state.dark?.includes(room) ? DARK_METAL : 1);
    const heat = state.heat;
    const stat = heat?.thermostat;
    // M-110: the one with the wrench on it glows hotter, and pulses.
    const hot = state.items?.hot?.room;
    const now = (heat?.open.join() ?? '') + '|' + (hot ?? '') + '|' + (stat ? `${stat.room}:${stat.tape ? 1 : 0}:${stat.carried ? 1 : 0}` : '');
    // The glow breathes a little; everything else only changes with the state.
    for (const { knob, glow, room } of parts.values()) {
      const open = !!heat?.open.includes(room);
      glow.opacity = !open ? 0 : room === hot ? 1.05 + .25 * Math.sin(time / 170) : .5 + .12 * Math.sin(time / 420 + room.length);
      if (now === key) continue;
      knob.color.copy(open ? knobOpen : knobShut);
      knob.emissive.set(open ? HOT : '#000000').multiplyScalar(!open ? 0 : room === hot ? 2 : .9);
      glow.color.set(room === hot ? '#ff4a14' : '#ff7a30');
    }
    if (now === key) return;
    key = now;
    tape.visible = !!stat?.tape && !stat.carried;
    if (stat && tape.visible) {
      const room = stat.room as RoomId;
      const at = mountPoint(room), n = mounts[room].normal;
      tape.position.set(at.x + n.x * .045, 1.45, at.z + n.z * .045);
      // Sebi's own mount sits a little lower on the wall.
      if (room === 'sebi') tape.position.y = 1.36;
      tape.rotation.set(0, Math.atan2(n.x, n.z), 0);
    }
  }

  function dispose() {
    for (const mesh of made) mesh.geometry.dispose();
    for (const metal of metals.values()) metal.dispose();
    tapeMaterial.dispose();
    for (const { knob, glow } of parts.values()) { knob.dispose(); glow.dispose(); }
    ramp.dispose();
    for (const shape of shapes.values()) shape.dispose();
  }
  return { group, shapes, update, dispose };
}
