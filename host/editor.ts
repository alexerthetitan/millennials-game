// M-025 step 0: the F2 furniture editor on the TV page (dev only: host/main.ts loads this file only when
// import.meta.env.DEV, so a production build has none of it). Its own WebGL renderer and its own copy of the
// realistic apartment, loaded `editable` (pieces not merged per room); the camera wall is closed meanwhile and the
// round stands still (the `edit` command). Free-fly camera, click to pick, drag on the floor, R to turn, Ctrl+S
// saves public/levels/apartment-layout.json through the dev server (scripts/layout-endpoint.ts).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { currentLayout, LAYOUT_SPACE, parseLayout, placedBox, useLayout, defaultBox, type Layout } from '../shared/level/layout.ts';
import { EXPOSURE, TONE } from '../shared/level/look.ts';
import { loadApartment, placeGroup, type ApartmentModel, type Movable } from '../shared/level/model.ts';
import { apartmentSources } from '../shared/level/sources.ts';
import { editor as text } from '../shared/strings.ro.ts';
import { DAYLIGHT } from '../shared/world.ts';

/** scripts/layout-endpoint.ts LAYOUT_ENDPOINT (not imported: that file is Node-side). */
const ENDPOINT = '/__dev/layout';
const GRID = .05, STEP = 15;
const SPEED = 2.4, FAST = 3;
interface Pose { x: number; z: number; rot: number; hidden: boolean }

export function openEditor(host: HTMLElement, onClose: () => void) {
  const root = document.createElement('div');
  root.className = 'layout-editor';
  Object.assign(root.style, { position: 'fixed', inset: '0', zIndex: '1000', background: '#0d141c' });
  root.innerHTML = `<canvas style="display:block;width:100%;height:100%"></canvas>
    <aside style="position:absolute;left:16px;top:16px;max-width:520px;padding:14px 16px;border-radius:12px;
      background:#162435e6;color:#fff8df;font:500 13px/1.45 system-ui;user-select:none">
      <h2 style="margin:0 0 6px;font-size:18px">${text.title}</h2>
      <ul style="margin:0 0 8px;padding-left:18px">${text.help.map((line) => `<li>${line}</li>`).join('')}</ul>
      <p style="margin:0 0 8px;color:#ffd77a">${text.bake}</p>
      <p data-k="selected" style="margin:0;font-weight:700"></p>
      <p data-k="grid" style="margin:0"></p>
      <p data-k="moved" style="margin:0"></p>
      <p data-k="status" role="status" style="margin:4px 0 8px;color:#8fe3b0">${text.loading}</p>
      <button data-k="save" class="primary" style="margin-right:8px">${text.save}</button>
      <button data-k="close" style="background:#2c4058;color:#fff8df">${text.close}</button>
    </aside>`;
  host.append(root);
  // The lobby button under the editor had the focus: Enter or Space would still press it.
  (document.activeElement as HTMLElement | null)?.blur();
  const canvas = root.querySelector('canvas')!;
  const field = (key: string) => root.querySelector<HTMLElement>(`[data-k="${key}"]`)!;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  // As the game's acts 1 and 2 (M-040).
  renderer.toneMapping = TONE.value ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = TONE.value ? EXPOSURE : 1;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(DAYLIGHT);
  const camera = new THREE.PerspectiveCamera(70, 1, .05, 60);
  // Start in the living room's doorway, looking in.
  camera.position.set(9.6, 1.7, 4.6);
  let yaw = 0, pitch = -.25;
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);

  let model: ApartmentModel | undefined;
  let disposed = false;
  const poses = new Map<Movable, Pose>();
  const defaults = new Map<Movable, Pose>();
  const owner = new Map<THREE.Object3D, Movable>();
  const undo: { piece: Movable; pose: Pose }[] = [];
  let selected: Movable | undefined;
  let snap = true;
  const bounds = new THREE.Box3();
  const outline = new THREE.Box3Helper(bounds, 0xffd23f);
  outline.visible = false;
  const footprint = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
    [0, 1, 2, 3].map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0x45d0ff }));
  footprint.visible = false;
  scene.add(outline, footprint);

  const sources = apartmentSources('tv');
  if (sources) {
    void loadApartment('tv', sources, renderer, (done) => {
      if (!model) field('status').textContent = `${text.loading} ${Math.round(done * 100)}%`;
    }, undefined, { editable: true }).then((loaded) => {
      if (disposed) { loaded.dispose(); return; }
      model = loaded;
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
      pmrem.dispose();
      // No ceilings: the flat can be seen from above, like a dollhouse (fly up with E).
      loaded.root.traverse((node) => {
        if (node instanceof THREE.Mesh && /ceiling/i.test((node.material as THREE.Material).name)) node.visible = false;
      });
      scene.add(loaded.root);
      const entries = new Map((currentLayout()?.pieces ?? []).map((piece) => [piece.id, piece]));
      for (const piece of loaded.movables) {
        const base = { x: piece.pivot.x, z: piece.pivot.z, rot: 0, hidden: false };
        defaults.set(piece, base);
        const entry = entries.get(piece.id);
        // The model applied the entry (arrangeModel moved or hid the piece): start from it.
        const applied = piece.group.position.lengthSq() > 0 || piece.group.rotation.y !== 0 || !piece.group.visible;
        poses.set(piece, entry && applied
          ? { x: entry.x, z: entry.z, rot: entry.rot, hidden: !!entry.hidden } : { ...base });
        for (const part of [piece, ...piece.riders]) part.group.traverse((node) => owner.set(node, piece));
      }
      field('status').textContent = '';
      refresh();
    }, (error: unknown) => {
      console.warn('editor: could not load the apartment', error);
      field('status').textContent = text.failed;
    });
  }

  function place(piece: Movable, pose: Pose) {
    poses.set(piece, pose);
    for (const part of [piece, ...piece.riders]) {
      placeGroup(part.group, piece.pivot, pose, pose.rot);
      part.group.visible = !pose.hidden;
    }
    refresh();
  }
  function change(piece: Movable, next: Partial<Pose>) {
    const now = poses.get(piece)!;
    undo.push({ piece, pose: { ...now } });
    place(piece, { ...now, ...next });
  }
  const changed = (piece: Movable) => {
    const a = poses.get(piece)!, b = defaults.get(piece)!;
    return a.hidden || Math.abs(a.x - b.x) > 5e-4 || Math.abs(a.z - b.z) > 5e-4 || Math.abs(a.rot % 360) > 1e-6;
  };
  function refresh() {
    const pose = selected && poses.get(selected);
    field('selected').textContent = selected && pose ? text.selected(selected.id, pose.x, pose.z, pose.rot) : text.none;
    field('grid').textContent = text.grid(snap);
    field('moved').textContent = text.moved([...poses.keys()].filter(changed).length);
    outline.visible = !!(selected && pose && !pose.hidden);
    footprint.visible = false;
    if (!selected || !pose || pose.hidden) return;
    bounds.setFromObject(selected.group);
    for (const rider of selected.riders) bounds.expandByObject(rider.group);
    // The collider the game will use (furniture only): the axis-aligned box around the turned piece.
    const box = selected.furniture ? defaultBox(selected.furniture) : undefined;
    if (box) {
      const r = placedBox(box, pose, pose.rot);
      const corners = [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]];
      const position = footprint.geometry.getAttribute('position') as THREE.BufferAttribute;
      corners.forEach(([x, z], i) => position.setXYZ(i, x, .02, z));
      position.needsUpdate = true;
      footprint.geometry.computeBoundingSphere();
      footprint.visible = true;
    }
  }

  // Picking and dragging on the floor plane.
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointer = new THREE.Vector2();
  const aim = (event: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    ray.setFromCamera(pointer, camera);
  };
  const onFloor = () => ray.ray.intersectPlane(floor, new THREE.Vector3());
  let drag: { start: THREE.Vector3; from: Pose; moved: boolean } | undefined;
  let looking = false;
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 2) { looking = true; return; }
    if (event.button !== 0 || !model) return;
    aim(event);
    const targets = [...poses.keys()].filter((piece) => !poses.get(piece)!.hidden).flatMap((piece) => [piece.group, ...piece.riders.map((r) => r.group)]);
    const hit = ray.intersectObjects(targets, true)[0];
    selected = hit ? owner.get(hit.object) : undefined;
    refresh();
    const start = onFloor();
    if (selected && start) drag = { start, from: { ...poses.get(selected)! }, moved: false };
  });
  const up = (event: MouseEvent) => {
    if (event.button === 2) looking = false;
    if (event.button === 0) drag = undefined;
  };
  addEventListener('mouseup', up);
  const move = (event: MouseEvent) => {
    if (looking) {
      yaw -= event.movementX * .004;
      pitch = Math.max(-1.5, Math.min(1.5, pitch - event.movementY * .004));
      return;
    }
    if (!drag || !selected) return;
    aim(event);
    const at = onFloor();
    if (!at) return;
    let x = drag.from.x + at.x - drag.start.x, z = drag.from.z + at.z - drag.start.z;
    if (snap) { x = Math.round(x / GRID) * GRID; z = Math.round(z / GRID) * GRID; }
    if (!drag.moved) { undo.push({ piece: selected, pose: { ...drag.from } }); drag.moved = true; }
    place(selected, { ...poses.get(selected)!, x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 });
  };
  addEventListener('mousemove', move);

  // Keys: everything stops here while the editor is open (the lobby menu underneath must not react), except F2.
  const held = new Set<string>();
  const keydown = (event: KeyboardEvent) => {
    if (event.key === 'F2') return;
    event.stopPropagation();
    // No key reaches a button or the page under the editor (Enter / Space on a focused lobby button).
    if (!(event.target instanceof HTMLButtonElement && root.contains(event.target))) event.preventDefault();
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (mod && key === 's') { event.preventDefault(); void save(); return; }
    if (mod && key === 'z') {
      event.preventDefault();
      const last = undo.pop();
      if (last) { place(last.piece, last.pose); selected = last.piece; refresh(); } else field('status').textContent = text.nothing;
      return;
    }
    if (mod) return;
    held.add(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') return;
    if (key === 'g') { snap = !snap; refresh(); return; }
    if (key === 'escape') { selected = undefined; refresh(); return; }
    if (!selected) return;
    const pose = poses.get(selected)!;
    if (key === 'r') { event.preventDefault(); change(selected, { rot: ((pose.rot + (event.shiftKey ? -STEP : STEP)) % 360 + 360) % 360 }); return; }
    if (key === 'delete' || key === 'backspace') {
      event.preventDefault();
      change(selected, { hidden: true });
      selected = undefined;
      field('status').textContent = text.hidden;
      refresh();
      return;
    }
    const nudge = event.shiftKey ? .1 : .01;
    const arrows: Record<string, [number, number]> = { arrowleft: [-nudge, 0], arrowright: [nudge, 0], arrowup: [0, -nudge], arrowdown: [0, nudge] };
    if (arrows[key]) {
      event.preventDefault();
      change(selected, { x: Math.round((pose.x + arrows[key][0]) * 1000) / 1000, z: Math.round((pose.z + arrows[key][1]) * 1000) / 1000 });
    }
  };
  const keyup = (event: KeyboardEvent) => { held.delete(event.code); if (event.key !== 'F2') event.stopPropagation(); };
  addEventListener('keydown', keydown, true);
  addEventListener('keyup', keyup, true);
  const blur = () => { held.clear(); looking = false; drag = undefined; };
  addEventListener('blur', blur);

  function layout(): Layout {
    const pieces = [...poses].filter(([piece]) => changed(piece)).map(([piece, pose]) => ({
      id: piece.id, x: pose.x, z: pose.z, rot: pose.rot, ...(pose.hidden ? { hidden: true } : {}),
      from: { x: Math.round(piece.pivot.x * 1000) / 1000, z: Math.round(piece.pivot.z * 1000) / 1000 },
    }));
    return { version: 1, space: LAYOUT_SPACE, pieces };
  }
  async function save() {
    if (!model) return;
    const next = layout();
    try {
      const response = await fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next) });
      const reply = await response.json().catch(() => ({})) as { ok?: boolean; error?: string };
      if (!response.ok || !reply.ok) { field('status').textContent = reply.error === 'remote' ? text.remote : text.failed; return; }
      // This page's own colliders now; the server sees the file and sends it to everyone else.
      // Normalised as the server will read it, so its broadcast matches and changes nothing here.
      useLayout(parseLayout(next));
      field('status').textContent = text.saved;
    } catch (error) {
      console.warn('editor: save failed', error);
      field('status').textContent = text.failed;
    }
  }
  field('save').onclick = () => void save();
  field('close').onclick = () => close();

  const forward = new THREE.Vector3(), right = new THREE.Vector3();
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const speed = SPEED * (held.has('ShiftLeft') || held.has('ShiftRight') ? FAST : 1) * dt;
    const axis = (a: string, b: string) => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
    camera.position.addScaledVector(forward, axis('KeyW', 'KeyS') * speed)
      .addScaledVector(right, axis('KeyD', 'KeyA') * speed);
    camera.position.y = Math.max(.2, Math.min(6, camera.position.y + axis('KeyE', 'KeyQ') * speed));
    renderer.render(scene, camera);
  });

  function close() {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    removeEventListener('resize', resize);
    removeEventListener('mouseup', up);
    removeEventListener('mousemove', move);
    removeEventListener('keydown', keydown, true);
    removeEventListener('keyup', keyup, true);
    removeEventListener('blur', blur);
    model?.dispose();
    scene.environment?.dispose();
    outline.dispose();
    footprint.geometry.dispose();
    (footprint.material as THREE.Material).dispose();
    renderer.dispose();
    // Give the GPU back at once: the camera wall starts again right after.
    renderer.forceContextLoss();
    root.remove();
    delete (window as unknown as { __editor?: object }).__editor;
    onClose();
  }
  // Test hook (this file only exists in dev): browser checks pick pieces by id and find them on screen.
  (window as unknown as { __editor?: object }).__editor = {
    ready: () => !!model,
    ids: () => [...poses.keys()].map((piece) => piece.id),
    select(id: string) { selected = [...poses.keys()].find((piece) => piece.id === id); refresh(); return !!selected; },
    pose: (id: string) => { const piece = [...poses.keys()].find((p) => p.id === id); return piece && { ...poses.get(piece)! }; },
    look(x: number, y: number, z: number, toX: number, toZ: number) {
      camera.position.set(x, y, z);
      yaw = Math.atan2(-(toX - x), -(toZ - z));
      pitch = -.6;
    },
    screen(x: number, y: number, z: number) {
      camera.updateMatrixWorld();
      const v = new THREE.Vector3(x, y, z).project(camera);
      return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
    },
  };
  return { close };
}
