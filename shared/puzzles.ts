// M-042: what the floors' puzzles look like. Built when the flat loads and only shown or moved later. The TV and the
// phones draw the same things; what one phone alone knows (tell) is drawn on that phone only.
import { roundNow } from './pause.ts';
import * as THREE from 'three';
import { PUZZLE } from './constants.ts';
import { mountPoint, mounts, type RoomId } from './level/apartment.ts';
import { containerById, frontPoint } from './level/items.ts';
import { GRANNY, PADLOCK } from './level/stairs.ts';
import { ball, NIGHT_TV, solid } from './lowpoly.ts';
import type { PuzzleView, SecretView, Snapshot } from './protocol.ts';
import { canvas, prop } from './redroom.ts';

type Ctx = CanvasRenderingContext2D;
/** Two people in a drawing room, blue and a little blurred. */
function soap(c: Ctx) {
  c.fillStyle = '#6f9db8'; c.fillRect(0, 0, 128, 96);
  c.fillStyle = '#4b7894'; c.fillRect(0, 62, 128, 34); c.fillStyle = '#a9cbd8'; c.fillRect(48, 12, 32, 34);
  for (const [x, color] of [[36, '#26384f'], [92, '#5a3346']] as [number, string][]) {
    c.fillStyle = color; c.beginPath(); c.arc(x, 44, 14, 0, 7); c.fill(); c.fillRect(x - 19, 58, 38, 38);
  }
  for (let y = 0; y < 96; y += 3) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, y, 128, 1); }
}
function advert(c: Ctx) {
  c.fillStyle = '#ffd21f'; c.fillRect(0, 0, 128, 96);
  c.fillStyle = '#ff3b1f'; c.beginPath();
  for (let i = 0; i < 24; i++) { const r = i % 2 ? 40 : 62, a = i * Math.PI / 12; c.lineTo(64 + r * Math.cos(a), 48 + r * .74 * Math.sin(a)); }
  c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'center';
  c.font = '900 19px system-ui, sans-serif'; c.fillText('REDUCERI', 64, 44);
  c.font = '900 28px system-ui, sans-serif'; c.fillText('-50%', 64, 70);
}

export function createPuzzles(phone: boolean) {
  const group = new THREE.Group();
  group.name = 'puzzles';
  const textures: THREE.Texture[] = [];
  const made: THREE.Mesh[] = [];
  const keep = <T extends THREE.Mesh>(mesh: T) => { made.push(mesh); return mesh; };
  /** Lit by the phone's torch like the rest of the dark flat; a dim picture of itself on the TV. */
  const matter = (options: THREE.MeshBasicMaterialParameters, glow: number) => {
    const material = prop(options, phone, glow);
    if (!phone) material.color.multiplyScalar(NIGHT_TV);
    return material;
  };

  // ── Toys: little plush unicorns, all alike ─────────────────────────────────────────────────────────────────────
  const legs = [[-.05, -.03], [-.05, .03], [.05, -.03], [.05, .03]].map(([x, z]) =>
    ({ at: [x, .025, z] as [number, number, number], size: [.03, .05, .03] as [number, number, number], color: '#ffd9f0' }));
  const toys = keep(new THREE.InstancedMesh(solid([
    { at: [0, .085, 0], size: [.17, .08, .09], color: '#ffffff' }, { at: [.09, .16, 0], size: [.09, .085, .075], color: '#ffffff' },
    { at: [.1, .235, 0], size: [.018, .08, .018], color: '#ffd23c' }, { at: [.045, .165, 0], size: [.035, .12, .06], color: '#c86bff' },
    { at: [-.1, .09, 0], size: [.04, .1, .04], color: '#ff8fd0' }, ...legs]), matter({ vertexColors: true }, .3), PUZZLE.toys));
  // What the guide alone sees: a red ring under each toy that squeaks. Its own light: it reads in the dark.
  const rings = phone ? keep(new THREE.InstancedMesh(new THREE.RingGeometry(.13, .2, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ff2a3c', transparent: true, opacity: .9, depthWrite: false }), PUZZLE.toys)) : undefined;
  for (const mesh of [toys, rings]) if (mesh) { mesh.frustumCulled = false; group.add(mesh); }

  // ── Bunica on her chair, and her TV ────────────────────────────────────────────────────────────────────────────
  const parlour = new THREE.Group();
  group.add(parlour);
  const wool = matter({ vertexColors: true }, .3), put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = keep(new THREE.Mesh(geometry, material));
    parent.add(mesh);
    return mesh;
  };
  const chair = new THREE.Group();
  chair.position.set(GRANNY.x, 0, GRANNY.z);
  chair.rotation.y = GRANNY.yaw + Math.PI;
  parlour.add(chair);
  // The chair, her skirt and slippers: these stay as they are. She faces away from the door (-z).
  put(chair, solid([{ at: [0, .42, 0], size: [.5, .06, .48], color: '#6b4327' }, { at: [0, .8, .24], size: [.5, .7, .05], color: '#7a4e2d' },
    ...[[-.22, -.2], [.22, -.2], [-.22, .22], [.22, .22]].map(([x, z]) => ({ at: [x, .2, z] as [number, number, number], size: [.05, .4, .05] as [number, number, number], color: '#4a2d19' })),
    { at: [0, .5, -.1], size: [.4, .14, .44], color: '#3c3550' }, { at: [0, .27, -.3], size: [.38, .46, .1], color: '#3c3550' },
    { at: [-.09, .04, -.36], size: [.1, .08, .2], color: '#8a5a66' }, { at: [.09, .04, -.36], size: [.1, .08, .2], color: '#8a5a66' }]), wool);
  // What turns: her back, the shawl, the grey bun; and the face one would rather not see.
  const bust = new THREE.Group();
  bust.position.set(0, .56, .02);
  chair.add(bust);
  put(bust, solid([{ at: [0, .2, 0], size: [.34, .42, .24], color: '#3c3550' }, { at: [0, .33, .01], size: [.46, .2, .32], color: '#9b2f3f' },
    { at: [0, .18, .07], size: [.3, .16, .24], color: '#8a2837' }, { at: [-.2, .16, -.12], size: [.09, .1, .26], color: '#9b2f3f' }, { at: [.2, .16, -.12], size: [.09, .1, .26], color: '#9b2f3f' },
    { at: [0, .11, -.26], size: [.14, .08, .08], color: '#c9a98f' }]), wool);
  put(bust, ball([{ at: [0, .56, 0], size: [.12, .14, .125], color: '#c9b09c' }, { at: [0, .6, .03], size: [.135, .125, .125], color: '#a7a7ad' },
    { at: [0, .7, .1], size: [.07, .065, .07], color: '#b9b9c0' }]), wool);
  put(bust, solid([{ at: [-.048, .575, -.115], size: [.05, .04, .02], color: '#120b0b' }, { at: [.048, .575, -.115], size: [.05, .04, .02], color: '#120b0b' },
    { at: [0, .485, -.112], size: [.075, .016, .02], color: '#3a1417' }, { at: [0, .54, -.13], size: [.022, .045, .03], color: '#b89a86' }]), wool);
  const stare = new THREE.MeshBasicMaterial({ color: '#ffe7a0' });
  if (!phone) stare.color.multiplyScalar(.5);
  const eyes = put(bust, solid([{ at: [-.048, .575, -.128], size: [.013, .013, .006], color: '#ffffff' }, { at: [.048, .575, -.128], size: [.013, .013, .006], color: '#ffffff' }]), stare);
  const set = new THREE.Group();
  set.position.set(GRANNY.set.x, GRANNY.set.y, GRANNY.set.z);
  set.rotation.y = GRANNY.set.yaw;
  parlour.add(set);
  put(set, solid([{ at: [0, .25, 0], size: [.52, .42, .36], color: '#6b4327' }, { at: [0, .02, 0], size: [.4, .05, .3], color: '#2a1a10' },
    { at: [.12, .6, 0], size: [.015, .32, .015], color: '#b9b9b9', tilt: -.5 }, { at: [-.12, .6, 0], size: [.015, .32, .015], color: '#b9b9b9', tilt: .5 }]), wool);
  const screens = [soap, advert].map((draw) => {
    const map = canvas(128, 96, draw), material = new THREE.MeshBasicMaterial({ map });
    if (!phone) material.color.multiplyScalar(.6);
    textures.push(map);
    return put(set, new THREE.PlaneGeometry(.42, .31).translate(0, .26, .184), material);
  });
  // ── The padlock on its cupboard, and the digits on the walls (each drawn only on the phone that sees it) ───────
  const cupboard = containerById(PADLOCK), padlock = put(group, solid([{ at: [0, 0, 0], size: [.035, .12, .13], color: '#d7a63a' }, { at: [0, .1, -.042], size: [.018, .1, .018], color: '#c9ced4' },
    { at: [0, .1, .042], size: [.018, .1, .018], color: '#c9ced4' }, { at: [0, .15, 0], size: [.018, .018, .1], color: '#c9ced4' },
    ...[-.035, 0, .035].map((z) => ({ at: [.018, 0, z] as [number, number, number], size: [.012, .05, .024] as [number, number, number], color: '#1c1a18' }))]), matter({ vertexColors: true }, .3));
  if (cupboard) { const at = frontPoint(cupboard); padlock.position.set(at.x + .03, .62, at.z); padlock.scale.setScalar(1.3); }
  const digits = !phone ? [] : [1, 2, 3].map(() => {
    const map = canvas(192, 256, () => {});
    textures.push(map);
    return { map, room: undefined as RoomId | undefined, mesh: put(group, new THREE.PlaneGeometry(.42, .56),
      prop({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }, phone, .5)) };
  });
  for (const { mesh } of digits) mesh.renderOrder = 1;
  let written = '';
  /** Pale chalk with a dark edge: it reads on the wallpaper and on the red stains, close up and across a room. */
  function write() {
    const mine = secret?.kind === 'lock' ? secret.digits : [], key = JSON.stringify(mine);
    if (key === written) return;
    written = key;
    digits.forEach((spot, i) => {
      const d = mine[i];
      spot.room = d?.room;
      if (!d) return;
      const c = (spot.map.image as HTMLCanvasElement).getContext('2d')!;
      c.clearRect(0, 0, 192, 256);
      c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#150406'; c.fillStyle = '#fff4d8';
      c.font = '900 200px system-ui, sans-serif'; c.lineWidth = 26;
      c.strokeText(String(d.digit), 96, 176); c.fillText(String(d.digit), 96, 176);
      for (let k = 0; k < d.place; k++) {
        c.beginPath(); c.arc(96 + (k - (d.place - 1) / 2) * 46, 226, 13, 0, 7); c.lineWidth = 14; c.stroke(); c.fill();
      }
      spot.map.needsUpdate = true;
      const at = mountPoint(d.room), n = mounts[d.room].normal, living = d.room === 'living';
      // The living room's bit of wall is behind a shelf: over the TV unit instead, as with the floors' pictures.
      // In the small bathroom it hangs above the shelf with the bottles.
      spot.mesh.position.set(at.x + n.x * .045 + (living ? 1.47 : 0), living ? 1.72 : d.room === 'bath2' ? 1.95 : 1.5, at.z + n.z * .045);
      spot.mesh.rotation.y = Math.atan2(n.x, n.z);
    });
  }

  let turned = 0, drawn = 0;
  function sit(now: number) {
    if (puzzle?.kind !== 'adverts') { turned = 0; return; }
    const dt = Math.min(.1, (now - drawn) / 1000);
    drawn = now;
    turned = Math.max(0, Math.min(1, turned + (puzzle.tv === 'adverts' ? dt : -dt) / .3));
    bust.rotation.y = puzzle.granny.look * turned * turned * (3 - 2 * turned);
  }

  let puzzle: PuzzleView | undefined, secret: SecretView | null = null, laid = '', marked = '';
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  // Every frame comes by here: only a new snapshot or secret is worth a look.
  let seenToys: readonly number[] | undefined, seenSecret: SecretView | null | undefined;
  function lay() {
    if (puzzle?.kind !== 'toys' || puzzle.toys === seenToys && secret === seenSecret) return;
    seenToys = puzzle.toys; seenSecret = secret;
    const spots = puzzle.toys, key = spots.join();
    if (key !== laid) {
      laid = key;
      for (let i = 0; i < PUZZLE.toys; i++) {
        at.set(spots[i * 2] / 100, spots[i * 2] === undefined ? -9 : 0, (spots[i * 2 + 1] ?? 0) / 100);
        if (spots[i * 2] === undefined) at.x = 0;
        toys.setMatrixAt(i, matrix.compose(at, turn.setFromAxisAngle(up, i * 2.4), one));
      }
      toys.instanceMatrix.needsUpdate = true;
    }
    const loud = secret?.kind === 'toys' ? secret.squeaky : [], mark = key + '|' + loud.join();
    if (!rings || mark === marked) return;
    marked = mark;
    turn.identity();
    loud.forEach((i, n) => rings.setMatrixAt(n, matrix.compose(at.set(spots[i * 2] / 100, .02, spots[i * 2 + 1] / 100), turn, one)));
    rings.count = loud.length;
    rings.instanceMatrix.needsUpdate = true;
  }

  function update(state: Snapshot) {
    puzzle = state.stairs?.puzzle;
    lay();
    sit(roundNow());
  }
  /** What this phone alone knows. */
  function tell(view: SecretView | null) { secret = view; lay(); write(); }
  /** `seen`: the rooms in this camera's picture (undefined: the phone, everything). */
  function show(seen: ReadonlySet<RoomId> | undefined) {
    toys.visible = puzzle?.kind === 'toys' && (!seen || seen.has('hall'));
    parlour.visible = puzzle?.kind === 'adverts' && (!seen || seen.has('living'));
    if (puzzle?.kind === 'adverts') {
      // The warning: the picture jumps between the two.
      const loud = puzzle.tv === 'adverts' || puzzle.tv === 'warn' && roundNow() % 160 < 80;
      screens[0].visible = !loud;
      screens[1].visible = loud;
      eyes.visible = turned > .5;
    }
    padlock.visible = puzzle?.kind === 'lock' && !puzzle.open && (!seen || seen.has('hall'));
    for (const { mesh, room } of digits) mesh.visible = puzzle?.kind === 'lock' && secret?.kind === 'lock' && !!room;
    if (rings) rings.visible = toys.visible && secret?.kind === 'toys';
  }
  function dispose() {
    for (const mesh of made) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); if (mesh instanceof THREE.InstancedMesh) mesh.dispose(); }
  }
  return { group, textures, update, tell, show, dispose };
}
