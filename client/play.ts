import { PerspectiveCamera, WebGLRenderer } from 'three';
import { COLORS, EYE_HEIGHT, ROUND, TICK_MS, type Character } from '../shared/constants.ts';
import type { Connection } from '../shared/connection.ts';
import { metrics } from '../shared/metrics.ts';
import { prediction } from './prediction.ts';
import { timeline } from '../shared/interpolation.ts';
import { roomAt } from '../shared/level/apartment.ts';
import { hideSpots, targetInView } from '../shared/level/motion.ts';
import { outlineState, shapeKey, useLabel } from '../shared/highlight.ts';
import { targetShapes } from '../shared/level/blockout.ts';
import { createOutline } from './outline.ts';
import { lectureScreen } from './lecture.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { caught, controls, hiding, monitor, ro, roomNames } from '../shared/strings.ro.ts';
import { createWorld } from '../shared/world.ts';
import { startApartment } from '../shared/level/loading.ts';

async function landscape() {
  try {
    await document.documentElement.requestFullscreen();
  } catch { /* Safari and embedded browsers can decline fullscreen. */ }
  try {
    const orientation = screen.orientation as ScreenOrientation & { lock(mode: 'landscape'): Promise<void> };
    await orientation.lock('landscape');
  } catch { /* The portrait overlay remains the fallback. */ }
}

export function play(app: HTMLElement, socket: Connection, me: Character, first: Snapshot) {
  document.body.classList.add('in-game');
  const rotation = document.createElement('div');
  rotation.id = 'rotate';
  rotation.innerHTML = `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="5"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="14" y="37" width="68" height="39" rx="8"/><path d="M22 51v11M24 25C34 7 61 6 73 24M72 12l2 13-13 1"/>
    </svg><strong>${ro.rotate}</strong>`;
  document.body.append(rotation);
  void landscape();
  function leave() {
    rotation.remove();
    document.body.classList.remove('in-game');
    try { screen.orientation.unlock(); } catch { /* Optional API. */ }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }
  app.innerHTML = `<div class="play">
    <div class="location"><b style="background:${COLORS[me]}">${ro.characters[me]}</b><span></span></div>
    <div id="look" aria-label="${controls.look}"></div>
    <div id="stick" aria-label="${controls.move}"><i></i></div>
    <div class="temperature" aria-label="${monitor.temperature}"><b></b>
      <span class="scale"><i></i></span><strong>${monitor.degrees(ROUND.target)}</strong></div>
    <button id="use" disabled>${controls.use}</button>
    <div id="hiding" role="status" hidden><strong></strong><span>${hiding.detail}</span></div>
    <div id="caught" role="alert" hidden><strong>${caught.ear}</strong><span>${caught.earDetail}</span></div>
  </div>`;
  const root = app.querySelector<HTMLElement>('.play')!;
  const label = root.querySelector('.location span')!;
  const use = root.querySelector<HTMLButtonElement>('#use')!;
  const reading = root.querySelector('.temperature b')!;
  const notice = root.querySelector<HTMLElement>('#caught')!;
  const sermon = lectureScreen(root, socket);
  socket.on('lecture', sermon.show);
  let held = false;
  let hidden: string | undefined;
  let inside: ReturnType<typeof targetInView> | undefined;
  const shelter = root.querySelector<HTMLElement>('#hiding')!;
  const gauge = root.querySelector<HTMLElement>('.scale i')!;
  let selected: ReturnType<typeof targetInView> | undefined;
  const aimed: { key?: string; state?: string; closed?: boolean; hidden?: string } = { state: 'none' };
  const joystick = root.querySelector<HTMLElement>('#stick')!;
  const handle = joystick.querySelector('i')!;
  const look = root.querySelector<HTMLElement>('#look')!;
  const stats = metrics(root, socket);
  const clock = timeline(first);
  const camera = new PerspectiveCamera(66, 1, .035, 24);
  const controller = new AbortController();
  let disposed = false;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, stencil: true }); // stencil: the target outline mask
  } catch {
    root.textContent = controls.noGraphics;
    return { update() {}, dispose: leave };
  }
  root.prepend(renderer.domElement);
  // A lost GPU context (memory pressure on a phone) leaves a frozen picture: reload, the saved token rejoins the seat.
  // At most once per 30 s, so a GPU that keeps dropping the context never loops: then it says there is no graphics.
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    if (disposed) return;
    event.preventDefault();
    const last = Number(sessionStorage.getItem('contextReload') ?? 0);
    if (Date.now() - last < 30_000) { root.textContent = controls.noGraphics; return; }
    sessionStorage.setItem('contextReload', String(Date.now()));
    setTimeout(() => location.reload(), 300);
  }, { once: true, signal: controller.signal });
  const world = createWorld();
  let outline = createOutline(targetShapes());
  world.scene.add(outline.mesh);
  // The realistic apartment loads in the background; its real meshes then become the outline shapes
  // (the blockout's stay for anything the model does not name).
  // Shaders (the probe reflections of step 6 included) compile behind the loading bar, not at first sight.
  void startApartment('phone', renderer, world, root, undefined,
    () => world.prepare(renderer, camera, null)).then((model) => {
    if (!model || disposed) return;
    world.scene.remove(outline.mesh);
    outline.dispose();
    outline = createOutline(new Map([...targetShapes(), ...model.shapes]));
    world.scene.add(outline.mesh);
    aimed.key = undefined;
  });
  function resize() {
    const { clientWidth: w, clientHeight: h } = root;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(root);

  const self = first.players.find((p) => p.character === me)!;
  const local = prediction(self);
  let sequence = 0;
  let latest = first;
  let yaw = self.yaw;
  let pitch = -.13;
  let strafe = 0;
  let forward = 0;
  let finger: number | null = null;
  let pointer: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let online = true;
  const portrait = matchMedia('(orientation: portrait)');
  const keys = new Set<string>();
  const pressed = (key: string, arrow: string) => Number(keys.has(key) || keys.has(arrow));

  function intent() {
    if (!online || held || hidden || portrait.matches || document.hidden) return { x: 0, z: 0, yaw };
    const u = strafe + pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
    const v = forward + pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown');
    const x = u * Math.cos(yaw) - v * Math.sin(yaw);
    const z = -u * Math.sin(yaw) - v * Math.cos(yaw);
    return { x, z, yaw };
  }
  function send() {
    if (!online) return;
    local.sent(++sequence, performance.now());
    socket.emit('input', { ...intent(), seq: sequence });
  }

  function stick(e: PointerEvent) {
    if (e.pointerId !== finger) return;
    const { left, top, width } = joystick.getBoundingClientRect();
    const x = e.clientX - left - width / 2;
    const y = e.clientY - top - width / 2;
    const radius = width * .32;
    const scale = Math.max(radius, Math.hypot(x, y));
    strafe = x / scale;
    forward = -y / scale;
    handle.style.transform = 'translate(' + strafe * radius + 'px,' + -forward * radius + 'px)';
  }
  function reset() {
    keys.clear();
    strafe = forward = 0;
    finger = pointer = null;
    handle.style.transform = '';
    send();
  }
  joystick.onpointerdown = (e) => {
    if (finger !== null) return;
    finger = e.pointerId;
    joystick.setPointerCapture(finger);
    stick(e);
    send();
  };
  joystick.onpointermove = (e) => { if (finger === e.pointerId) { stick(e); send(); } };
  joystick.onlostpointercapture = (e) => {
    if (e.pointerId !== finger) return;
    finger = null;
    strafe = forward = 0;
    handle.style.transform = '';
    send();
  };
  look.onpointerdown = (e) => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    look.setPointerCapture(pointer);
    lastX = e.clientX;
    lastY = e.clientY;
  };
  look.onpointermove = (e) => {
    if (e.pointerId !== pointer) return;
    yaw -= (e.clientX - lastX) * .008;
    pitch = Math.max(-1.22, Math.min(1.15, pitch - (e.clientY - lastY) * .006));
    lastX = e.clientX;
    lastY = e.clientY;
    send();
  };
  look.onlostpointercapture = () => { pointer = null; };
  const options = { signal: controller.signal };
  window.addEventListener('keydown', (e) => { if (!e.repeat) { keys.add(e.code); send(); } }, options);
  window.addEventListener('keyup', (e) => { keys.delete(e.code); send(); }, options);
  window.addEventListener('blur', reset, options);
  portrait.addEventListener('change', reset, options);
  document.addEventListener('visibilitychange', reset, options);
  function offline() { online = false; reset(); }
  socket.on('disconnect', offline);
  use.onclick = () => {
    if (online && !held && selected) socket.emit('interact', { kind: selected.kind, yaw, id: selected.id });
  };
  const interval = setInterval(send, TICK_MS);

  function receive(state: Snapshot) {
    if (state.tick < latest.tick) return;
    stats?.snapshot();
    online = true;
    latest = state;
    clock.push(state);
    const player = state.players.find((p) => p.character === me)!;
    if (held !== !!player.held || notice.hidden === (player.held === 'ear')) {
      held = !!player.held;
      notice.hidden = player.held !== 'ear';
      root.classList.toggle('held', held);
    }
    if (hidden !== player.hidden) {
      hidden = player.hidden;
      shelter.hidden = !hidden;
      shelter.querySelector('strong')!.textContent = hideSpots.find((s) => s.id === hidden)?.kind === 'wardrobe' ? hiding.wardrobe : hiding.bed;
      inside = hidden ? { kind: 'hide', id: hidden, distance: 0, score: 0 } : undefined;
      root.classList.toggle('hiding', !!hidden);
    }
    local.reconcile(player, state.closed, performance.now());
    const degrees = monitor.degrees(state.temperature);
    if (reading.textContent !== degrees) {
      reading.textContent = degrees;
      gauge.style.width = 100 * state.temperature / ROUND.target + '%';
    }
  }
  function updateAim(player: { x: number; z: number }, now: number) {
    const room = roomNames[roomAt(player)];
    if (label.textContent !== room) label.textContent = room;
    // No aim point: the target is the nearest usable object in front. Hidden, the only action is to come out:
    // no outline, USE stays live.
    selected = held ? undefined : inside ?? targetInView(player, yaw);
    const state = selected ? outlineState(selected.kind, selected.id, latest) : undefined;
    const key = selected && !hidden ? shapeKey(selected.kind, selected.id, latest.closed) : undefined;
    outline.show(key, state ?? 'neutral', now, renderer);
    const closed = !!selected && latest.closed.includes(selected.id);
    if (key === aimed.key && state === aimed.state && closed === aimed.closed && hidden === aimed.hidden) return;
    Object.assign(aimed, { key, state, closed, hidden });
    const text = useLabel(selected, !!hidden);
    if (use.textContent !== text) use.textContent = text;
    use.classList.toggle('long', text.length > 5); // 'Ascunde-te' fits on one line in the round button
    // The action stays available to screen readers; the screen only shows the outline.
    use.setAttribute('aria-label', !selected ? controls.use : selected.kind === 'thermostat'
      ? state === 'on' ? controls.heatOff : controls.heatOn
      : selected.kind === 'light' ? state === 'off' ? controls.on : controls.off
      : selected.kind === 'hide' ? hidden ? controls.unhide : controls.hide
      : closed ? controls.open : controls.close);
    root.dataset.target = selected ? selected.kind + ':' + selected.id + ':' + state : '';
    use.disabled = !selected;
  }
  receive(first);
  renderer.setAnimationLoop((now) => {
    if (portrait.matches || document.hidden) return;
    stats?.frame(now);
    const state = clock.sample(now);
    const player = local.frame(intent(), latest.closed, now);
    camera.position.set(player.x, EYE_HEIGHT, player.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    updateAim(player, now);
    world.update(state, me);
    renderer.render(world.scene, camera);
  });
  return { update: receive, dispose() {
    disposed = true;
    online = false;
    controller.abort();
    socket.off('disconnect', offline);
    socket.off('lecture', sermon.show);
    sermon.dispose();
    clearInterval(interval);
    observer.disconnect();
    renderer.setAnimationLoop(null);
    outline.dispose();
    world.dispose();
    renderer.dispose();
    leave();
  } };
}
