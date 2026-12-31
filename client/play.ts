import { blurGuard } from './blur.ts';
import { helpButton, helpSheet } from './help.ts';
import { Vector3, WebGLRenderer } from 'three';
import { CHARACTERS, EYE_HEIGHT, ROUND, TICK_MS, type Character } from '../shared/constants.ts';
import type { Connection } from '../shared/connection.ts';
import { metrics } from '../shared/metrics.ts';
import { createHolds } from './hold.ts';
import { prediction } from './prediction.ts';
import { timeline } from '../shared/interpolation.ts';
import { radiators, roomAt } from '../shared/level/apartment.ts';
import { hideSpots, onCase, personInView, targetInView } from '../shared/level/motion.ts';
import { placeShut } from '../shared/level/places.ts';
import { AERIAL_ID, allTargets, chainOn, ICONS, placeOf, type ItemKind } from '../shared/level/items.ts';
import { keptSeats } from '../shared/friends.ts';
import { maySit, PCS, SEAT, seatBefore, seatById, seatInView, takenSeats } from '../shared/level/seats.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { createAnnouncer, playing } from '../shared/announce.ts';
import { landing, maySlap, smacked } from '../shared/level/slap.ts';
import { RED_KEY } from '../shared/rhythm.ts';
import { absent, approachable, helpOf, helpReady, lockedDoor, outlineState, shapeKey, useLabel } from '../shared/highlight.ts';
import { createWindowNews, currentGoal, goalHint, lectureLine, radiatorCount, thermostatWarning, windowCount } from '../shared/goal.ts';
import { targetShapes } from '../shared/level/blockout.ts';
import { FINALE } from '../shared/finale.ts';
import { fridgeBlack } from '../shared/act5/fridge/stage.ts';
import { lastBlack } from '../shared/last/scene.ts';
import { buttonOf } from '../shared/friends.ts';
import { aim as aimFilm, blackOut, chaseOf, flowing, shotOf } from '../shared/moment.ts';
import { hammerOf } from '../shared/players/moves.ts';
import { turnOf } from '../shared/chases.ts';
import { createMomentBar } from '../shared/momentbar.ts';
import { BENT, bentAt, CUTS, DRUM_LOOK, flinchAt, flowTick, leanAt, LANDS, VERMIN } from '../shared/vermin.ts';
import { listening } from '../shared/door.ts';
import { watchStill } from './still.ts';
import { createChaseBar } from '../shared/chasebar.ts';
import { catcher } from '../shared/level/throw.ts';
import { createOutline, createPeopleOutline, PEOPLE_LAYER } from './outline.ts';
import { createTilt } from './hits.ts';
import { BLOOD, createBlood, grabbed } from './blood.ts';
import { createDark, FLOOR, floorEye, toDoor, toFront } from './dark.ts';
import { createDarkSound } from './darksound.ts';
import { createHideaway } from './hideaway.ts';
import { cord, wheeling } from './cord.ts';
import { createCrawl } from './crawl.ts';
import { createOmens, HIT } from './omens.ts';
import { createShades } from './shades.ts';
import { asSeen, barred as inTheirWay } from '../shared/granny/attack.ts';
import { createThroat } from './throat.ts';
import { roundNow, roundTimeout } from '../shared/pause.ts';
import { stairsBlack } from '../shared/act4/stage.ts';
import { railBlack } from '../shared/rail/stage.ts';
import { drawSlow, onFilm } from '../shared/slowmo.ts';
import { lectureScreen } from './lecture.ts';
import { keypad } from './keypad.ts';
import { tuner } from './tuner.ts';
import { GRANNY } from '../shared/level/stairs.ts';
import { paperScreen } from './paper.ts';
import { WHOLE } from '../shared/granny/act.ts';
import type { PaperId } from '../shared/level/papers.ts';
import { pageScreen } from './page.ts';
import { pcScreen } from './pc.ts';
import { pollCard } from './poll.ts';
import type { Omen, PageView, Player, Shade, Snapshot } from '../shared/protocol.ts';
import { caught, chaseWords, controls, goals, desktop as keyboard, hiding, hints, itemNames, lockup, monitor, notebook, papers as drawings, quest, redDoor, ro, roomNames, stairwell } from '../shared/strings.ro.ts';
import { createWorld } from '../shared/world.ts';
import { startApartment, studio } from '../shared/level/loading.ts';
import { tone, useTone } from '../shared/level/tone.ts';
import { createHand } from './hand.ts';
import { createSweater } from './sweater.ts';
import { lagview } from './lag.ts';
import { createLighter, createPace, LIGHTER } from './lighter.ts';
import { DETAIL, GLOSS } from '../shared/level/look.ts';
import { itemIcons } from '../shared/items/models.ts';
import { ACTS, HABIT, HZ, ITEMS, KEY, LOCKUP, NOTEBOOK, RATS, REDROOM, RUN, WALK } from '../shared/constants.ts';
import { inRed, RED } from '../shared/level/apartment.ts';
import { CAMERA, feeds, feedView } from '../shared/level/cameras.ts';
import { fell } from '../shared/quest.ts';
import { heightOn, HOME, lanes, PUZZLE_ROOM } from '../shared/level/stairs.ts';
import { standStill } from '../shared/adita/story.ts';
import { darkRooms } from '../shared/level/plush.ts';
import { createSteps } from '../shared/plush/steps.ts';
import { FRONT_OPEN, NO_DOORS, onStairs } from '../shared/level/apartment.ts';
import { createGrannySound } from '../shared/granny/sound.ts';
import { createTvSound } from '../shared/tv-sound.ts';
import { createVoice } from '../shared/voice.ts';
import { snatching } from '../shared/snatch/story.ts';
import { bursting } from '../shared/reddoor/scene.ts';
import { createFingers, createHauntedFilm } from '../shared/arcade/film.ts';
import { createSantasFilm } from '../shared/santas/film.ts';
import { aditaSays, createCarol } from '../shared/santas/carol.ts';
import { carolOn } from '../shared/santas/story.ts';
import { fetchGently } from './reels.ts';
import { createChatter } from '../shared/chatter.ts';
import { lateness } from '../shared/late.ts';
import { settings, type Device } from './device.ts';
import { createCamera, NEAR, createStage, dropStage, fullRatio, takeLight, takeStage, type LightStage } from './stage.ts';
import { closeGpu, failed, gpu, tooSlow } from './graphics.ts';
import type { ThreeRenderer } from '../shared/level/model.ts';
import { hook } from '../shared/hooks.ts';
import { cues, draftLevel } from '../shared/cues.ts';
import { createSaxSound } from '../shared/saxsound.ts';
import { audio, createChase, createDraft, foley, MIX, muffle, play as sound, preload, step, upClose } from '../shared/sound.ts';
import { air } from '../shared/level/air.ts';
import { createBackdrop } from './backdrop.ts';
import { createHaunt } from './haunt.ts';
import { createHouseSound } from './house.ts';
import { createTread } from './tread.ts';
import { chaseEdge, chaseScore } from '../shared/chase.ts';
import { createPulse } from '../shared/pulse.ts';
import { createStatic } from '../shared/static.ts';
import { DAYLIGHT, NIGHT } from '../shared/world.ts';
import { Color } from 'three';
import type { AditaShow } from '../shared/adita/show.ts';
import { apartmentSources } from '../shared/level/sources.ts';
import { freeCast } from '../shared/level/cast.ts';

/** M-039: ms from the flat being in to loading Adiță. */
const ADITA_AFTER = 4000;
/** M-190: without a word from the server for so long nobody walks, ms; and then the page says so. */
const SILENT = { stand: 400, say: 1500 };
/** A new goal is up this long (Xer: at most 3 s). A closed radiator looked at this long, with none opened, says how. */
const GOAL_MS = 3000, ASK_MS = 6000, STUCK_MS = 8000;

async function landscape() {
  try {
    await document.documentElement.requestFullscreen();
  } catch { /* Safari and embedded browsers can decline fullscreen. */ }
  try {
    const orientation = screen.orientation as ScreenOrientation & { lock(mode: 'landscape'): Promise<void> };
    await orientation.lock('landscape');
  } catch { /* The portrait overlay remains the fallback. */ }
}

/** `quit`: the menu's "Ieși din cameră" (M-030), handled by the page (main.ts). */
/** M-104: a new ghost's rule cannot be tapped away sooner. */
const SPIRIT_MS = 1000;
/** M-098: how long the line with the keys stays (a laptop). */
const KEYS_MS = 8000;
/** M-203: the round is over: what still sounds is heard from where they stood. (Out here, so that it does not keep the round and its flat in memory.) */
const heardFrom = (ear: Parameters<typeof air>[1], closed: Parameters<typeof air>[2]) => upClose((at) => air(at, ear, closed));

export function play(app: HTMLElement, socket: Connection, me: Character, first: Snapshot, kind: Device = 'phone', quit?: () => void, adita?: AditaShow, full = false) {
  // M-062: `full`: the TV's files and lit materials (graphics.ts), seen by a player: torch, mirrors, outlines.
  const files = full ? 'tv' : 'phone';
  if (adita) first = adita.filter(first);
  // M-023: a laptop or PC player. Same page, same messages; keyboard and mouse instead of joystick and USE button.
  const desktop = kind === 'desktop';
  document.body.classList.add('in-game');
  document.body.classList.toggle('desktop', desktop);
  const rotation = document.createElement('div');
  rotation.id = 'rotate';
  rotation.innerHTML = `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="5"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="14" y="37" width="68" height="39" rx="8"/><path d="M22 51v11M24 25C34 7 61 6 73 24M72 12l2 13-13 1"/>
    </svg><strong>${ro.rotate}</strong>`;
  document.body.append(rotation);
  if (!desktop) void landscape();
  function leave() {
    rotation.remove();
    document.body.classList.remove('in-game', 'desktop');
    if (document.pointerLockElement) document.exitPointerLock();
    try { screen.orientation.unlock(); } catch { /* Optional API. */ }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }
  app.innerHTML = `<div class="play${desktop ? ' desktop' : ''}">
    <div class="vignette"></div><div id="chased" aria-hidden="true"></div><div id="hot" aria-hidden="true"></div><div id="dot" aria-hidden="true"></div>
    <div id="look" aria-label="${controls.look}"></div>
    <div id="stick" aria-label="${controls.move}"><i></i><b class="run"></b></div>
    <div id="runhint" role="status" hidden>${goals.run}</div>
    <div class="temperature" aria-label="${monitor.temperature}"><b></b>
      <span class="scale"><i></i></span><strong>${monitor.degrees(ROUND.target)}</strong></div>
    <button id="use" disabled>${controls.use}</button>
    <button id="throw" data-key="${controls.throwKey}" aria-label="${controls.throwAria}" hidden>${controls.throw}</button>
    <div id="bag" role="toolbar" aria-label="${controls.inventory}"></div>
    <div id="hiding" role="status" hidden><strong></strong><span>${desktop ? hiding.detailKey : hiding.detail}</span></div>
    <div id="breath" role="alert" hidden><i></i><strong>${hiding.breathWarn}</strong><span>${desktop ? hiding.breathKey : hiding.breath}</span></div>
    <div id="sweater" role="status" hidden></div>
    <div id="redbusy" role="status" hidden></div>
    <div id="tip" role="status" hidden></div>
    <div id="carry" role="status" hidden>${hiding.carrying}</div>
    <div id="corner"><button id="ask" type="button" aria-label="${hints.ask}" hidden>${desktop ? 'Q' : '!'}</button><div id="count" role="img" hidden></div><div id="panes" role="img" hidden></div><div id="alarm" role="alert" hidden></div>
      <div id="quest" role="status" hidden></div><div id="hint" role="status" hidden></div><div id="other" hidden></div></div>
    <div id="keys" hidden></div>
    <div id="lock" hidden>${keyboard.click}</div>
    <div id="menu" hidden><h2>${keyboard.paused}</h2><span class="help-slot"></span>
      <label>${keyboard.sensitivity}<input type="range" min="0.2" max="3" step="0.1"></label>
      <label><input type="checkbox"> ${keyboard.invert}</label>
      <button class="resume">${keyboard.resume}</button><small>${keyboard.note}</small></div>
    <div id="ice" role="status" hidden></div>
    <div id="cut" hidden></div>
    <div id="ghost" role="status" hidden><strong>${caught.ghost}</strong><span>${caught.ghostDetail}</span></div>
    <div id="spirit" hidden>
      <button class="prev" aria-label="${caught.previous}">◀</button>
      <div class="where"><b></b><span></span></div>
      <button class="next" aria-label="${caught.next}">▶</button>
      <button class="knock"></button><button class="ping"></button><button class="help"></button>
    </div>
  </div>`;
  const root = app.querySelector<HTMLElement>('.play')!;
  // M-062: a laptop's flat is drawn by WebGPU where there is one (`eyes`), on a canvas under this one; `renderer` then only draws
  // the hand, the sweater and the blood. (M-190: first of all: where there is none, nothing listens behind the message.)
  const eyes = full ? gpu() : undefined;
  // M-203: a phone's flat was built ahead with its renderer (stage.ts).
  let renderer: WebGLRenderer, light: LightStage | undefined;
  try {
    light = full ? undefined : takeLight(first, me);
    renderer = light?.renderer ?? new WebGLRenderer({ antialias: true, stencil: !eyes, alpha: !!eyes }); // stencil: the target outline mask
  } catch {
    root.textContent = controls.noGraphics;
    return { update() {}, pages() {}, dispose: () => leave() };
  }
  const use = root.querySelector<HTMLButtonElement>('#use')!;
  const reading = root.querySelector('.temperature b')!;
  const sermon = lectureScreen(root, socket);
  // Laptop: when the lecture sheet came up (the letter keys wait a moment, A is also "walk left").
  let sheetAt = 0, sheetOpen = false;
  const preach = (view: Parameters<typeof sermon.show>[0]) => {
    if (view && !sheetOpen) sheetAt = performance.now();
    sheetOpen = !!view;
    sermon.show(view);
  };
  socket.on('lecture', preach);
  const pad = keypad(root, socket);
  /** M-195: a drawn hint they look at. */
  const drawing = paperScreen(root, desktop);
  /** M-208: the dial of Proprietara's TV. */
  const dial = tuner(root, desktop, { closed() { for (const key of ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight']) keys.delete(key); send(); }, notch() { sound('dialNotch', .5); navigator.vibrate?.(6); }, busy: (text) => toast(text) });
  const announcer = createAnnouncer(root);
  // M-044: a page of Sebi's notebook, on its finder's phone only. The player stands still while reading.
  const leaf = pageScreen(root, socket, desktop);
  // A USE still held down lets go: the page is over the button.
  const read = (view: PageView | null) => { if (view) release(); leaf.show(view); };
  socket.on('page', read);
  // M-073: Marică's PC, for who sits at it.
  const pc = pcScreen(root, socket, desktop, { yaw: () => yaw, gone: (at) => fingers.soon(at), stick: () => {
    const x = strafe + pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft'), y = pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp') - forward, far = Math.max(1, Math.hypot(x, y));
    return online && !latest.paused && menu.hidden && !document.hidden ? { x: x / far, y: y / far } : { x: 0, y: 0 };
  } });
  // M-028: "Cine a fost?" (the laptop's digits vote while it is up).
  const ballot = pollCard(root, socket, me);
  let pollOpen = false;
  // Sebi's voice comes from where he stands; in your own lecture he talks straight at you.
  const bunica = createGrannySound({ positional: true }), tvSound = createTvSound();
  const voice = createVoice({ positional: true, volume: 1,
    onStart: (id, horror, seconds) => world.sebi?.heard(id, horror, seconds) });
  // M-085: the players' own voices, from where they stand.
  const chatter = createChatter({ positional: true, volume: 1 });
  const chase = createChase({ mix: MIX.chasePhone }), breeze = createDraft(), sax = createSaxSound(me);
  // M-090: and the edges of the screen beat red, faster as he comes closer; steady with the calm switch on.
  const chased = root.querySelector<HTMLElement>('#chased')!;
  const beating = chased.animate([{ opacity: 1 }, { opacity: .25 }, { opacity: 1 }], { duration: 1000, iterations: Infinity, easing: 'ease-in-out' });
  beating.cancel();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function edge(strength: number, beat = 1, calm = false) {
    chased.style.setProperty('--chased', String(strength));
    if (!strength || calm || still.matches) { if (beating.playState !== 'idle') beating.cancel(); return; }
    if (beating.playState !== 'running') beating.play();
    beating.updatePlaybackRate(beat);
  }
  // M-116: sounds have a place here, walls, an echo.
  upClose((at) => air(at, ear, latest.closed));
  const eerie = createHaunt(), house = createHouseSound(), backdrop = createBackdrop(), pulse = createPulse();
  /** M-116: where this page's ear is drawn. */
  let ear = { x: 0, z: 0 };
  preload('powerCut', 'staticBurst', 'radiatorTurn', 'sebiGrowl', 'bloodHit', 'ankleKick', 'heartbeat', 'omenCreak', 'omenBreath', 'omenHit', 'scareHit', 'mirrorHit', 'lensHit', 'catchHit', 'omenSlam', 'doorOpen', 'doorClose', 'dropThud', 'clothesDrop', 'footstep', 'teethGrind', 'saxTune1', 'saxTune2', 'saxSquawk', 'hammerBlow', 'hammerSmash', 'ghostPing', 'glitter', 'skitter', 'faceRoach', 'ratRun', 'bugRustle', 'ratPatter', 'aria', 'burnt-alex', 'burnt-rada', 'burnt-marica', 'burnt-klax');
  /** M-032b: the valve's sound while this player turns it. */
  let turning: (() => void) | undefined;
  let held = false;
  /** Why this player is held (M-030: the USE button says so). */
  let heldBy: Player['held'];
  let hidden: string | undefined;
  let inside: ReturnType<typeof targetInView> | undefined;
  /** M-073: the seat they are on, and the way of their eyes to it or up from it: from `x`, `z` off, `low` before (1: sitting). `turn`:
   *  what is left of the turn out of the seat; a look of their own ends it. */
  let seat: string | undefined;
  const gaze = { x: 0, z: 0, low: 0, since: -Infinity, turn: 0, k: 1, atX: 0, atZ: 0 };
  const shelter = root.querySelector<HTMLElement>('#hiding')!;
  let shelteredAt = 0;
  // Hold your breath: while Sebi checks this hiding spot the thumb must rest still on the circle (or Space held).
  const lungs = root.querySelector<HTMLElement>('#breath')!;
  const circle = lungs.querySelector<HTMLElement>('i')!;
  const sweater = root.querySelector<HTMLElement>('#sweater')!;
  const redBusy = root.querySelector<HTMLElement>('#redbusy')!;
  let breathing = false;
  let slowed = false;
  /** M-054: the sweater is on (undefined: this page has not heard yet). */
  let dressed: boolean | undefined;
  const wool = light?.wool ?? createSweater();
  /** M-033: he has got this player in the horror act. */
  const blood = light?.blood ?? createBlood();
  /** M-199: how often they have torn loose from his shoulder, as far as this page knows. */
  let wounded: number | undefined;
  /** M-081: and then they see nothing until they wake up in Baia 2. */
  const dark = createDark(), gloom = createDarkSound(dark), throat = createThroat(), blind = () => throat.on || dark.blind(roundNow());
  let darkened = false;
  /** M-117: the tick of the last blow my hammer was seen to do. */
  let smashed: number | undefined;
  /** M-125: Marică's PC, on by itself; and the fingers. */
  const itself = createHauntedFilm(() => root, { volume: MIX.hauntedPhone }), fingers = createFingers(root, { volume: MIX.fingers });
  /** M-127: the film of the Santas. */
  const carolers = createCarol();
  /** The film of the Santas is on, or was a moment ago. */
  let sung = false;
  const carol = createSantasFilm(() => root, { volume: MIX.filmPhone, size: 'phone', load: (url) => fetchGently(url, () => !disposed) });
  const snatched = () => itself.on || snatching(latest.stairs?.taken, latest.tick) || carolOn(latest.stairs?.santas, latest.tick);
  const low = new Vector3();
  let rest = { x: 0, y: 0 };
  const carry = root.querySelector<HTMLElement>('#carry')!;
  // ── M-027: the inventory on the bottom bar. A tap picks a slot (USE then uses or places that item), a long press
  // drops it on the floor. The server holds the list; the pick is this phone's own.
  const bag = root.querySelector<HTMLElement>('#bag')!;
  let pocket: ItemKind[] = [];
  let picked: number | undefined;
  const lets: (() => void)[] = [];
  const slots = Array.from({ length: ITEMS.slots }, (_, i) => {
    const button = document.createElement('button');
    button.className = 'slot';
    bag.append(button);
    let timer: ReturnType<typeof setTimeout> | undefined, long = false, finger: number | undefined;
    // M-190: one finger's press, on the thing that lay there when it began.
    const stop = (e?: PointerEvent) => { if (e && e.pointerId !== finger) return; clearTimeout(timer); finger = undefined; };
    lets.push(stop);
    button.onpointerdown = (e) => {
      e.stopPropagation();
      if (finger !== undefined) return;
      long = false;
      finger = e.pointerId;
      const what = pocket[i];
      timer = setTimeout(() => { long = true; if (pocket[i] === what) discard(i); }, 550);
    };
    button.onpointerup = button.onpointercancel = button.onpointerleave = stop;
    button.onclick = () => { if (!long) choose(i); };
    button.oncontextmenu = (e) => e.preventDefault();
    return button;
  });
  // M-030 step 5: with a slot picked, DROP next to the bag drops it (the long press still works).
  const dropIt = document.createElement('button');
  dropIt.className = 'dropit';
  dropIt.hidden = true;
  dropIt.textContent = desktop ? controls.dropItKey : controls.dropIt;
  dropIt.onpointerdown = (e) => e.stopPropagation();
  dropIt.onclick = () => { if (picked !== undefined) discard(picked); };
  bag.append(dropIt);
  let bagIcons: Map<ItemKind, string> | undefined;
  void itemIcons(files).then((icons) => { if (disposed) return; bagIcons = icons; drawBag(); });
  function drawBag() {
    slots.forEach((button, i) => {
      const kind = pocket[i];
      // M-030 step 10: the model's picture once it is drawn, the emoji until then (or if items.glb fails).
      const picture = kind ? bagIcons?.get(kind) : undefined;
      const look = kind ? (picture ? 'model:' : 'emoji:') + kind : '';
      if (button.dataset.look !== look) {
        button.dataset.look = look;
        if (picture) button.innerHTML = `<img src="${picture}" alt="" draggable="false">`;
        else button.textContent = kind ? ICONS[kind] : '';
        if (desktop && kind) button.insertAdjacentHTML('afterbegin', `<kbd>${i + 1}</kbd>`);
      }
      button.classList.toggle('picked', picked === i && !!kind);
      button.disabled = !kind;
      button.setAttribute('aria-label', kind ? controls.slot(itemNames[kind]) : controls.emptySlot);
    });
    const kind = picked === undefined ? undefined : pocket[picked];
    bag.dataset.name = kind ? itemNames[kind] : '';
    dropIt.hidden = !kind;
    if (kind) dropIt.setAttribute('aria-label', controls.dropItem(itemNames[kind]));
  }
  function choose(i: number) {
    if (!pocket[i]) return;
    picked = picked === i ? undefined : i;
    aimed.what = undefined; // never equal to a fresh key ('' is "nothing aimed"): USE is redrawn (tester M-027)
    drawBag();
  }
  function discard(i: number) {
    const kind = pocket[i];
    if (!kind || !online || held) return;
    socket.emit('interact', { kind: 'discard', yaw, id: kind, slot: i });
    if (picked === i) { picked = undefined; drawBag(); }
    navigator.vibrate?.(40);
  }
  /** What USE does with the picked item here, if anything (otherwise USE works on the target as usual). */
  let action: { kind: 'item' | 'place'; text: string; aria: string; fits?: boolean } | undefined;
  /** `fits`: this is the place for it, and USE glows (M-090). What can be thrown anywhere has no place.
   *  `free`: USE has something else to say (a full bag). */
  function itemAction(target: ReturnType<typeof targetInView> | undefined, at: { x: number; z: number }, free = false): typeof action {
    const kind = picked === undefined ? undefined : pocket[picked];
    const does = kind && pickedUse(kind, target, at, aim.yaw, latest);
    // M-054: nothing to do with it here, and nothing else in front: USE asks the server for the item's line.
    if (!does) return kind && !target && !free ? { kind: 'item', text: controls.use, aria: controls.askItem(itemNames[kind]) } : undefined;
    const name = itemNames[kind], item = (text: string, aria: string, fits = true) => ({ kind: 'item' as const, text, aria, fits });
    const spot = placeOf(target?.id ?? ''), him = latest.sebi;
    switch (does) {
      case 'place': return { kind: 'place', text: controls.place, aria: spot.what === 'wrench' ? controls.onRadiator : controls.placePart(name), fits: true };
      case 'spray': return item(controls.spray, controls.sprayAria, !!him && !him.away && Math.hypot(him.x - at.x, him.z - at.z) <= ITEMS.sprayReach);
      case 'throw': return item(controls.throwIt, controls.throwItem(name), false);
      case 'pour': return item(controls.pour, controls.pourOil, false);
      case 'fuse': return item(controls.fuseIn, controls.fuse);
      // M-126: nothing says what it does.
      case 'play': return item(controls.use, controls.askItem(name), false);
      case 'give': return item(controls.give, controls.giveTea);
    }
  }
  let carrying: 'clothes' | 'thermostat' | undefined;
  /** Desktop: the mouse has been locked once (so a free mouse now means Esc, not "not started yet"). */
  let started = false;
  // M-090: top right, the radiators, the thermostat's trouble, the windows, the goal (or a window that opens) for a moment, another's lecture.
  const windowNews = createWindowNews();
  let stepSaid = '', goalLeft = 0, goalAt = 0;
  // M-196: tapped for (Q on a laptop): the goal again, with a hint under it; tapped once more, gone.
  let asked = false;
  const ask = root.querySelector<HTMLButtonElement>('#ask')!;
  const asks = () => { if (ask.hidden) return; asked = !asked; goalLeft = asked ? ASK_MS : 0; };
  ask.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); asks(); });
  const corner = Object.fromEntries(['count', 'panes', 'alarm', 'quest', 'hint', 'other'].map((id) => [id, root.querySelector<HTMLElement>('#' + id)!]));
  const tell = (id: 'count' | 'panes' | 'alarm' | 'quest' | 'hint' | 'other', text: string) => {
    if (corner[id].textContent === text) return;
    corner[id].textContent = text;
    corner[id].hidden = !text;
  };
  // M-122b: these two show the camera's icon (style.css) and the numbers; the words are only for a screen reader.
  const counted = (id: 'count' | 'panes', line: string) => { tell(id, line.match(/\d+\/\d+/)?.[0] ?? ''); corner[id].ariaLabel = line; };
  const menu = root.querySelector<HTMLElement>('#menu')!;
  // ── M-030 step 4: the menu sheet. Phone: a "?" top left opens it over the HUD (the round goes on; the stick lets
  // go). Laptop: it is part of the Esc menu, next to the mouse settings.
  const sheet = helpSheet(desktop ? menu.querySelector<HTMLElement>('.help-slot')! : root, { desktop, inRound: true, onQuit: () => quit?.() });
  if (desktop) { sheet.el.classList.add('embedded'); sheet.open(); }
  else root.append(helpButton(() => { reset(); sheet.open(); }));
  const ice = root.querySelector<HTMLElement>('#ice')!;
  const spirit = root.querySelector<HTMLElement>('#ghost')!, cutBlack = root.querySelector<HTMLElement>('#cut')!;
  let ghost = false;
  // A ghost watches the flat through the room cameras, one at a time, and does the ghost jobs from there.
  const haunt = root.querySelector<HTMLElement>('#spirit')!;
  // M-104: a tap anywhere puts the ghost's rule away (it goes by itself too), but not the taps of the last moment alive.
  let spiritAt = 0;
  root.addEventListener('pointerdown', () => { if (!spirit.hidden && performance.now() - spiritAt > SPIRIT_MS) spirit.hidden = true; }, true);
  const knock = haunt.querySelector<HTMLButtonElement>('.knock')!;
  const ping = haunt.querySelector<HTMLButtonElement>('.ping')!;
  const assist = haunt.querySelector<HTMLButtonElement>('.help')!;
  let feed = Math.max(0, feeds.findIndex((entry) => entry.id === roomAt(first.players.find((p) => p.character === me)!)));
  let haunted = '';
  /** M-046: the floor whose puzzle this ghost's camera has turned to. */
  let shownFloor: number | undefined;
  haunt.querySelector<HTMLButtonElement>('.prev')!.onclick = () => { feed = (feed + feeds.length - 1) % feeds.length; };
  haunt.querySelector<HTMLButtonElement>('.next')!.onclick = () => { feed = (feed + 1) % feeds.length; };
  knock.onclick = () => socket.emit('ghost', { kind: 'knock', room: feeds[feed].id });
  ping.onclick = () => socket.emit('ghost', { kind: 'ping' });
  assist.onclick = () => socket.emit('ghost', { kind: 'help' });
  function hauntPanel(player: Snapshot['players'][number], state: Snapshot) {
    const room = feeds[feed].id;
    const radiator = radiators.includes(room as never) && !(state.act === 3 && room === RED.door);
    // M-117: the hammer's place can be shown only to somebody who is in there and has not found it.
    const pingable = !!state.red?.bed && !state.red.hammer;
    const knockText = !radiator ? caught.noRadiator : player.knockIn ? caught.wait(caught.knock, player.knockIn) : caught.knock;
    const pingText = !pingable ? caught.pingIdle : player.pingIn ? caught.wait(caught.ping, player.pingIn) : caught.ping;
    // M-032: on the climb Andrei's camera is the stairwell's, and Sebi may be a floor below (nowhere to show).
    const name = room === RED.door && state.stairs ? stairwell.room : roomNames[room];
    const sebi = state.sebi && !state.sebi.away ? caught.ghostSebi(onStairs(state.sebi) ? stairwell.room : roomNames[roomAt(state.sebi)]) : '';
    // M-051: on a floor of the climb, one help for the living instead of the red room's.
    const help = helpOf(state), ready = !!help && !player.helped && helpReady(state);
    const key = [name, knockText, pingText, sebi, help, ready, player.helped].join('|');
    if (key === haunted) return;
    haunted = key;
    haunt.querySelector('b')!.textContent = name;
    haunt.querySelector('span')!.textContent = sebi;
    knock.textContent = knockText;
    knock.disabled = !radiator || !!player.knockIn;
    ping.textContent = pingText;
    ping.disabled = !pingable || !!player.pingIn;
    ping.hidden = !!state.stairs || !!state.finale;
    assist.hidden = !help;
    assist.textContent = !help ? '' : player.helped ? caught.helped : caught.helps[help] ?? '';
    assist.disabled = !ready;
  }
  const gauge = root.querySelector<HTMLElement>('.scale i')!;
  let selected: ReturnType<typeof targetInView> | undefined;
  const aimed: { key?: string; state?: string; closed?: boolean; hidden?: string; what?: string; tape?: string } = { state: 'none' };
  const joystick = root.querySelector<HTMLElement>('#stick')!;
  const handle = joystick.querySelector('i')!;
  const look = root.querySelector<HTMLElement>('#look')!, dot = root.querySelector<HTMLElement>('#dot')!;
  /** M-047: touches whose end the browser never reported to the control (shown with ?fps=1). */
  let lostTouches = 0;
  const stats = metrics(root, socket, desktop ? undefined : () => lostTouches);
  const clock = timeline(first);
  const controller = new AbortController();
  let disposed = false;
  useTone(renderer, 'none');
  root.prepend(renderer.domElement);
  if (eyes) { root.prepend(eyes.canvas); root.classList.add('two'); }
  root.dataset.renderer = eyes ? 'webgpu' : 'webgl';
  /** What draws the flat. */
  const main: ThreeRenderer = eyes?.renderer ?? renderer, picture = eyes?.canvas ?? renderer.domElement;
  // M-077: off again with the round, or it keeps the finished one in memory.
  const unhook = import.meta.env?.DEV ? hook('__renderer', main) : undefined;
  const stage = eyes && (takeStage(eyes) ?? createStage(eyes, first, me)), look3d = stage?.look;
  const world = stage?.world ?? light?.world ?? createWorld(false, CHARACTERS, full), camera = stage?.camera ?? light?.camera ?? createCamera();
  /** M-033 B: the scares and false alarms that are for this phone alone. */
  const crawl = createCrawl(() => world.crawlers, (name) => { sound(name, .7); navigator.vibrate?.(name === 'faceRat' ? [20, 400, 20] : [8, 90, 8, 90, 8]); });
  const omens = createOmens(root, world, camera, blood, gloom, (now) => eerie.struck(now, () => !dark.on), (now) => eerie.drains(now));
  const omen = (it: Omen) => { if (online && (!ghost || it.step === 'near')) omens.tell(it); };
  socket.on('omen', omen);
  const shades = createShades(world), shade = (it: Shade) => { if (online && !ghost) shades.tell(it); };
  socket.on('shade', shade);
  const buttons = () => {
    const { left, top } = renderer.domElement.getBoundingClientRect();
    return [use, bag, dropIt].map((button) => {
      const box = button.getBoundingClientRect();
      return { left: box.left - left, right: box.right - left, top: box.top - top, bottom: box.bottom - top };
    });
  }, hand = light?.hand ?? createHand(buttons);
  if (light) light.buttons = buttons;
  // A lost GPU context (memory pressure, a GPU process restart) freezes the picture. three restores its own state
  // when the browser hands the context back; the reflection probes were rendered into it, so they are taken again.
  // No answer within 4 s: reload, the saved token rejoins the seat. Never give up: every loss is handled the same
  // way, however many came before; only the reloads are spaced out (4 s, 8 s, ... 30 s) so a dying GPU cannot spin.
  let waiting: ReturnType<typeof setTimeout> | undefined;
  /** The saved token brings the player back to the same seat. */
  const giveUp = () => { failed(); location.reload(); };
  // A minute of steady frames: the GPU is fine again, the next loss starts from the short wait.
  let steady: ReturnType<typeof setTimeout> | undefined;
  const settle = () => {
    clearTimeout(steady);
    steady = setTimeout(() => { try { sessionStorage.removeItem('contextReloads'); } catch { /* Nothing is kept here. */ } }, 60_000);
  };
  settle();
  let losses = 0;
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    if (disposed) return;
    event.preventDefault();
    // Only the hand's: three puts it back together itself.
    if (eyes) return;
    // M-062: the second time in one round, given back or not: the light picture.
    if (full && losses++) { giveUp(); return; }
    root.dataset.context = 'lost';
    lagview?.note('graphics lost');
    let reloads = 0;
    try { reloads = Number(sessionStorage.getItem('contextReloads') ?? 0); } catch { /* Nothing is kept here. */ }
    clearTimeout(steady);
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      try { sessionStorage.setItem('contextReloads', String(reloads + 1)); } catch { /* The short wait each time. */ }
      // M-062: the second loss in a row: the light picture.
      if (full && reloads) failed();
      location.reload();
    }, Math.min(30_000, 4000 * 2 ** reloads));
  }, { signal: controller.signal });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    clearTimeout(waiting);
    root.dataset.context = 'restored';
    lagview?.note('graphics back');
    root.dataset.restores = String(Number(root.dataset.restores ?? 0) + 1);
    if (disposed || eyes) return;
    settle();
    // Not of a floor of the climb: the reflections stay for the rest of the round.
    world.undress();
    world.model?.useProbes(renderer, full ? world.scene.environment = studio(renderer) : undefined, new Color(latest.act === 3 ? NIGHT : DAYLIGHT), true);
  }, { signal: controller.signal });
  // The 16 °C sting: static and its noise burst the moment the server says so, on every screen at once.
  // The audio context is made now (the join tap is still fresh), not at the sting: iOS would start it suspended
  // there and the burst would only sound at the player's next touch.
  try { audio(); } catch { /* No audio on this page. */ }
  const snow = createStatic(root);
  const sting = (_tick: number, calm: boolean) => {
    sound('powerCut');
    if (!calm) sound('staticBurst');
    navigator.vibrate?.(200);
    void snow.play(ACTS.stingMs, calm);
  };
  socket.on('sting', sting);
  let outline = createOutline(targetShapes(), look3d?.rim);
  world.scene.add(outline.mesh);
  // M-038: the player within reach, in their colour.
  const people = stage?.people ?? light?.people ?? createPeopleOutline((who) => world.bodyOf(who));
  // A model that came after prepare() (a slow connection): its outline and shaders now, not when somebody comes close.
  let prepared = false;
  let drunkTimer: ReturnType<typeof setTimeout> | undefined;
  world.onModel = (who, group) => {
    if (!prepared || disposed) return;
    if (who !== me) people.make(who);
    if (!eyes) void renderer.compileAsync(group, camera, world.scene);
  };
  if (!eyes) camera.layers.enable(PEOPLE_LAYER);
  // The realistic apartment loads in the background; its real meshes then become the outline shapes
  // (the blockout's stay for anything the model does not name).
  // Shaders (the probe reflections of step 6 included) compile behind the loading bar, not at first sight.
  const overlay = async () => {
    hand.compile(renderer);
    wool.compile(renderer);
    await blood.compile(renderer);
  };
  const builtAhead = !!light?.done;
  if (stage || builtAhead) prepared = true;
  else if (light) void light.ready.then(() => { prepared = true; }, () => {});
  if (stage && !stage.done) root.append(stage.cover);
  // M-123: going on from a death builds this screen anew in the middle of the story: dark over the picture (not over the buttons) until the
  // flat and everybody's body are in, or the bare flat and the capsules are seen for half a second.
  const waking = first.again ? document.createElement('div') : undefined;
  if (waking) { waking.className = 'waking'; root.querySelector('.vignette')!.before(waking); }
  // (M-203: built ahead, it is there at once: the doors and the people get a moment to be where this try begins.)
  const lift = () => { waking?.classList.add('over'); setTimeout(() => waking?.remove(), 400); };
  const awake = () => builtAhead ? setTimeout(lift, 700) : requestAnimationFrame(() => requestAnimationFrame(lift));
  void (stage ? overlay().then(() => stage.ready) : light ? light.ready : startApartment(files, renderer, world, root, undefined,
    async () => {
      await overlay();
      for (const player of latest.players) if (player.character !== me) people.make(player.character);
      prepared = true;
      await world.prepare(renderer, camera, null);
    }, { bar: false, eyes: full, gone: () => disposed })).then((model) => {
    if (disposed) return;
    // The detailed files did not come: the light ones, in the same seat.
    if (!model && full && apartmentSources('phone')) { giveUp(); return; }
    if (!model) return;
    flatShown = true;
    shownAt = performance.now();
    world.scene.remove(outline.mesh);
    outline.dispose();
    outline = createOutline(new Map([...targetShapes(), ...model.shapes, ...world.redShapes ?? [], ...world.stairShapes ?? [], ...world.heatShapes, ...world.propShapes, ...world.tvShapes()]), look3d?.rim);
    world.scene.add(outline.mesh);
    aimed.key = undefined;
    // M-061: before he can catch anybody.
    world.useCatches(() => socket.emit('slapless'));
    // M-039: Adiță comes behind the round's first seconds, long before the front door opens.
    const { transcoder } = apartmentSources(files)!;
    const drunk = async () => { if (!disposed) await adita?.load(transcoder, () => light?.adita ?? world.useAdita(main, transcoder, eyes ? undefined : camera)); };
    // M-049: then Bunica; before him, and at once, on a phone that comes back while the others climb.
    const granny = async () => {
      if (!disposed) await world.useGranny(main, transcoder, eyes ? undefined : camera).catch((error) => console.warn('granny: not on this phone, her chair stays empty', error));
    };
    drunkTimer = setTimeout(() => { world.useSlaps(); void (latest.stairs ? granny().then(drunk) : drunk().then(granny)); }, latest.stairs ? 0 : ADITA_AFTER);
  }, (error: unknown) => {
    // The detailed flat came and would not go up: the light one, in the same seat.
    console.warn('apartment: the round could not be built', error);
    if (stage && !disposed) giveUp();
  }).finally(awake);
  /** The realistic flat is drawn: the loading before it does not count as slow. */
  let flatShown = false, shownAt = 0;
  // M-040: slow for three seconds: the grain goes, then the shine, then pixels. Every round starts whole.
  DETAIL.value = GLOSS.value = 1;
  // M-062: a laptop with the detailed picture gives up pixels first, and the detail from the next round on.
  // On WebGPU the reflections and the corner shadows go before the pixels.
  const extra = eyes ? 1 : 0;
  const paced = (step: number) => { if (look3d) look3d.whole = false; if (step > extra) resize(); root.dataset.lighter = String(step); };
  const lighter = full ? createPace(LIGHTER.laptop.length + extra, paced, (steady) => { if (!steady) tooSlow(); root.dataset.lighter = steady ? 'steady' : 'light'; }) : createLighter((step) => {
    if (step === 1) DETAIL.value = 0;
    else if (step === 2) GLOSS.value = 0;
    else resize();
    root.dataset.lighter = String(step);
  });
  function resize() {
    const { clientWidth: w, clientHeight: h } = root;
    if (!w || !h) return;
    const whole = fullRatio(), share = full ? LIGHTER.laptop[lighter.step - extra - 1] ?? 1 : 1;
    const ratio = full ? whole * share : Math.min(LIGHTER.ratios[lighter.step - 3] ?? 1.5, devicePixelRatio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    look3d?.resize(Math.round(w * ratio), Math.round(h * ratio));
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(root);

  const self = first.players.find((p) => p.character === me)!;
  const local = prediction(self);
  let sequence = 0;
  /** M-042: the last puzzle mistake shown. */
  let slipped = first.stairs?.mistake?.tick;
  let warned = false;
  /** M-055: who is locked in Baia 2. */
  let jailed: Character[] = first.players.filter((p) => p.locked === 'in').map((p) => p.character), cutAt: number | undefined;
  const blackout = () => { cutBlack.hidden = false; cutBlack.getAnimations().forEach((a) => a.cancel()); void cutBlack.animate([{ opacity: 1 }, { opacity: 1, offset: .45 }, { opacity: 0 }], 1100).finished.catch(() => {}).then(() => { cutBlack.hidden = true; }); };
  /** M-102: they stayed behind on the stairs: dark, and up there when it is light again. */
  let fetchedAt: number | undefined;
  const fetched = () => {
    const dark = WALK.fadeTicks / HZ * 1000, all = dark + 1000;
    cutBlack.hidden = false;
    cutBlack.getAnimations().forEach((a) => a.cancel());
    void cutBlack.animate([{ opacity: 0 }, { opacity: 1, offset: (dark - 50) / all }, { opacity: 1, offset: (dark + 400) / all }, { opacity: 0 }], all).finished.catch(() => {}).then(() => { cutBlack.hidden = true; });
  };
  /** M-044: the last page found that this phone knows of. */
  let paged = first.pages?.last?.tick;
  let felt: { whole: boolean; pull: number; glance?: number } | undefined;
  let latest = first;
  let yaw = self.yaw, fled = false;
  let pitch = -.13;
  /** Where USE aims: where they look, or during a press where they looked when the finger went down (`pin`). */
  let aim = { yaw, pitch };
  // M-074: the eye goes into the wardrobe or under the bed.
  const away = createHideaway(), hisHead = new Vector3();
  let strafe = 0;
  let forward = 0;
  let lastX = 0;
  let lastY = 0;
  let online = true;
  /** M-190: when the last snapshot came (a paused round sends none). A line can be dead long before the browser says so: nobody walks on alone meanwhile. */
  let heardAt = performance.now(), told = false;
  const silent = (ms: number) => !latest.paused && performance.now() - heardAt > ms;
  const notice = document.querySelector<HTMLElement>('#connection')!;
  const portrait = matchMedia('(orientation: portrait)');
  const keys = new Set<string>();
  const nameOf = (o: { kind: string; id: string }) => o.kind + ':' + o.id;
  const pressed = (key: string, arrow: string) => Number(keys.has(key) || keys.has(arrow));
  // A laptop window may have any shape: only phones are asked to turn.
  const upright = () => !desktop && portrait.matches;

  function intent() {
    // A ghost watches through the cameras and does not walk; an open menu (laptop) stops the keys too.
    // Paused: the TV is in its F2 furniture editor (M-025), the round stands still.
    if (!online || silent(SILENT.stand) || dial.open || held || hidden || away.busy || blind() || snatched() || ghost || leaf.open || pc.playing || latest.paused || latest.moment || latest.vermin?.film && washing() || latest.vermin?.brush && brushing() || !menu.hidden || upright() || document.hidden
      || standStill(latest.stairs?.lift, latest.tick)) return { x: 0, z: 0, yaw };
    // Keys walk quietly (just under the running tilt of the joystick); Shift runs.
    const ku = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
    const kv = pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown');
    const pace = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : RUN.threshold - .02) / (Math.hypot(ku, kv) || 1);
    const u = strafe + ku * pace;
    const v = forward + kv * pace;
    const x = u * Math.cos(yaw) - v * Math.sin(yaw);
    const z = -u * Math.sin(yaw) - v * Math.cos(yaw);
    return { x, z, yaw };
  }
  /** USE held down: a radiator's valve, the thermostat's tape (M-026), the red room's door from inside. Sent with
   *  every input, so letting go (or a dropped connection) stops the hold by itself. */
  let pressing = false;
  /** M-210: her string in their fingers; `byLook`: taken on the picture itself, not by the button. */
  const string = cord(root);
  let byLook = false;
  const wheel = wheeling();
  let byWheel = false;
  let pressAt = 0;
  /** M-054: this press began on a door that is held shut: once it gives, letting go is not a tap that shuts it again. */
  let pried = false;
  /** M-058: the friend USE would slap now (nothing else to do). */
  let cheek: Character | undefined;
  /** Who it was when this press began: a radiator that opened under the thumb does not turn into a slap on letting go. */
  let pressCheek: { who?: Character } | undefined;
  /** M-091: what USE does is fixed when the finger goes down: this, or nothing, however the view moves until it is let go.
   *  `live`: a hold: the server counts it by where they look now. */
  let pin: { yaw: number; pitch: number; top?: string; doing: string; live: boolean } | undefined;
  /** The target in front this frame, before the item in the hand, the seats and the friends; and all that USE would do. */
  let top: string | undefined, doing = '';
  const tilt = createTilt();
  /** M-140: Sebi has them by the ear: the view goes round to him (`yaw`, `pitch`: how far in all, `k`: how much of it so far), and the head
   *  goes with his hand (degrees over to it, and metres). */
  const PULLED = { roll: 9, tug: 2.5, near: .05, calm: .35 } as const;
  let drag: { yaw: number; pitch: number; k: number } | undefined;
  function press() {
    flick++;
    pressing = true;
    if (selected?.kind === 'string') string.take(0);
    pressAt = performance.now();
    pried = prying;
    pressCheek = { who: cheek };
    pin = { ...aim, top, doing, live: holding() };
  }
  /** Her string: a flick is over before it was told: pulled all the way, it is let go a little later (and not at all if they have taken it again). */
  let flick = 0;
  function letGo() {
    const mine = ++flick;
    const now = () => { if (mine !== flick) return; release(); pin = undefined; send(); };
    if (string.value >= KEY.full) setTimeout(now, 160); else now();
  }
  function release() {
    flick++;
    pressing = byLook = byWheel = false;
    string.drop();
  }
  /** The valve turns while the hold counts on a closed radiator; let go (or caught, or turned away) and it stops. */
  function valve() {
    const on = online && holding() && selected?.kind === 'radiator' && !latest.heat?.open.includes(selected.id);
    if (on === !!turning) return;
    turning?.();
    turning = on ? sound('radiatorTurn') : undefined;
  }
  // A short line above USE for a couple of seconds (the hold hint; M-030's first-round hints use it too).
  const tip = root.querySelector<HTMLElement>('#tip')!;
  let tipTimer: ReturnType<typeof setTimeout> | undefined;
  /** M-054: the door in front is chained from outside: USE is a hold. M-055: or it is Baia 2's, locked (`forcing`). */
  let prying = false, forcing = false;
  /** M-074: why nobody can go into the hiding place in front now. */
  const barred = () => selected?.kind === 'hide' && !hidden && !action ? placeShut(selected.id, latest.players, latest.rests, latest.tick) : undefined;
  /** M-054: the one thing USE does while he has this player by the ear. */
  // (While he pushes them in it is too late for it: the server's rule.)
  const swing = () => heldBy === 'ear' && latest.sebi?.state !== 'LockUp' && !ghost && pocket.includes('facalet');
  function toast(text: string, ms = 2000) {
    if (blind()) return;
    tip.textContent = text;
    tip.hidden = false;
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => { tip.hidden = true; }, ms);
  }
  // M-030 step 6: first-round hints (this phone has never finished a round): each once, when it first matters.
  const firstRound = (() => { try { return !localStorage.getItem('played'); } catch { return false; } })();
  let stuck = 0, stuckAt = 0;
  const hinted = new Set<keyof typeof controls.firstHints>();
  function hint(key: keyof typeof controls.firstHints) {
    if (!firstRound || hinted.has(key) || blind()) return;
    hinted.add(key);
    toast(controls.firstHints[key], 4000);
  }
  /** M-119: the key is in the cabinet of floor 2. */
  const unlocked = () => latest.stairs?.puzzle?.kind === 'adverts' && latest.stairs.puzzle.key.out !== undefined;
  const holding = () => pressing && !held && !hidden && !blind() && (selected?.kind === 'radiator' || prying || selected?.kind === 'exit' || selected?.kind === 'string'
    || selected?.kind === 'fit' || selected?.kind === 'rummage' || selected?.kind === 'search' && unlocked()
    || selected?.kind === 'thermostat' && !!latest.heat?.thermostat.tape || heldNow());
  /** M-182: what sets the next scene off is a hold just now. */
  const heldNow = () => !!selected && !!latest.holds?.includes(selected.kind + ':' + selected.id);
  function send() {
    if (!online) return;
    if (told !== silent(SILENT.say)) { told = !told; notice.textContent = told ? ro.disconnected : ''; }
    local.sent(++sequence, performance.now());
    socket.emit('input', { ...intent(), seq: sequence, ...(dial.open ? { hold: true, on: 'aerial:' + AERIAL_ID, dial: dial.value } : { hold: holding(), ...(holding() && selected ? { on: nameOf(selected), ...(selected.kind === 'string' ? { pull: string.value } : {}) } : {}) }), breath: breathing || keys.has('Space'), pitch, ...(document.hidden || upright() ? { away: true } : {}) });
  }

  const holds = createHolds(controller.signal, () => { lostTouches++; });
  // M-090: past the ring on the stick they run. Until this phone has run once, a word above it says so.
  const runHint = root.querySelector<HTMLElement>('#runhint')!;
  let ran = desktop || (() => { try { return !!localStorage.getItem('ran'); } catch { return false; } })();
  function pace() {
    // M-125: at the little game nobody runs.
    const running = !pc.playing && Math.hypot(strafe, forward) > RUN.threshold;
    joystick.classList.toggle('running', running);
    if (ran) return;
    if (running) { ran = true; try { localStorage.setItem('ran', '1'); } catch { /* Private mode: said again next round. */ } }
    runHint.hidden = ran || pc.playing || !strafe && !forward;
  }
  function stick(e: PointerEvent) {
    const { left, top, width } = joystick.getBoundingClientRect();
    const x = e.clientX - left - width / 2;
    const y = e.clientY - top - width / 2;
    const radius = width * .32;
    const scale = Math.max(radius, Math.hypot(x, y));
    strafe = x / scale;
    forward = -y / scale;
    handle.style.transform = 'translate(' + strafe * radius + 'px,' + -forward * radius + 'px)';
    pace();
    send();
  }
  /** M-115a: THROW is held. */
  let aiming = false;
  function reset() {
    keys.clear();
    dial.close();
    aiming = false;
    root.querySelector('#throw')!.classList.remove('aiming');
    strafe = forward = 0;
    holds.drop();
    release();
    choices.up();
    for (const stop of lets) stop();
    pin = undefined;
    breathing = false;
    lungs.classList.remove('held');
    handle.style.transform = '';
    pace();
    send();
  }
  holds.hold(joystick, { down: stick, move: stick, up() {
    strafe = forward = 0;
    handle.style.transform = '';
    pace();
    send();
  } });
  holds.hold(look, {
    down(e) {
      // M-210: a finger on her string takes the string, not the view.
      if (!desktop && selected?.kind === 'string' && (!pressing || byLook) && string.hit(camera, e.clientX, e.clientY)) { press(); string.take(e.clientY); byLook = true; send(); }
      lastX = e.clientX;
      lastY = e.clientY;
    },
    move(e) {
      // M-208: a thumb beside the knob does not turn a head nobody sees.
      if (dial.open) { lastX = e.clientX; lastY = e.clientY; return; }
      if (byLook) { string.move(e.clientY); lastX = e.clientX; lastY = e.clientY; return; }
      gaze.turn = 0;
      const across = (lastX - e.clientX) * .008, up = (lastY - e.clientY) * .006;
      dark.move(roundNow());
      if (!blind() && !away.look(across, up)) {
        yaw += across;
        pitch = Math.max(-1.22, Math.min(1.15, pitch + up));
      }
      lastX = e.clientX;
      lastY = e.clientY;
      send();
    },
    up() { if (byLook) letGo(); },
  });
  const options = { signal: controller.signal };
  // Space holds the breath: it must not also press the focused USE button (which would crawl out of the spot).
  const breathKey = (e: KeyboardEvent) => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  };
  window.addEventListener('keydown', (e) => { breathKey(e); if (!e.repeat) { keys.add(e.code); send(); } }, options);
  window.addEventListener('keyup', (e) => { breathKey(e); keys.delete(e.code); send(); }, options);
  window.addEventListener('blur', reset, options);
  portrait.addEventListener('change', reset, options);
  // M-190: the whole screen and lying down may be refused without a finger on the glass (a round that began by itself, back from another
  // app): once more with the next touch.
  let laid = desktop;
  root.addEventListener('pointerup', () => { if (laid) return; laid = true; if (!document.fullscreenElement) void landscape(); }, { ...options, capture: true });
  document.addEventListener('visibilitychange', () => { reset(); laid = desktop; if (document.hidden) { eerie.rest(); backdrop.rest(); pulse.rest(); } }, options);
  function offline() { online = told = false; wounded = undefined; reset(); chase.set(0); breeze.set(0); sax.quiet(); eerie.rest(); backdrop.rest(); pulse.rest(); edge(0); blood.clear(); fingers.clear(); dark.leave(roundNow()); gloom.stop(); omens.clear(); shades.clear(); }
  socket.on('disconnect', offline);
  let watered = false;
  const tap = () => { act(); pin = undefined; };
  function act() {
    if (!online || silent(SILENT.stand)) return;
    const { yaw } = aim;
    // M-054: by the ear, with Bunica's rolling pin in the bag.
    if (swing()) { socket.emit('interact', { kind: 'item', yaw, id: 'facalet', slot: pocket.indexOf('facalet') }); navigator.vibrate?.(60); return; }
    if (held || blind()) return;
    const broke = pried && !prying;
    pried = false;
    if (broke) return;
    // M-074: somebody is in there, or it rests: nothing that Sebi hears.
    if (barred()) { use.animate([{ translate: '0' }, { translate: '-1.2cqh' }, { translate: '1.2cqh' }, { translate: '-.7cqh' }, { translate: '0' }], 220); navigator.vibrate?.(30); return; }
    const meant = !pressCheek || pressCheek.who === cheek;
    pressCheek = undefined;
    if (cheek) { if (meant) socket.emit('interact', { kind: 'slap', yaw, id: cheek }); return; }
    if (action && picked !== undefined) {
      socket.emit('interact', { kind: action.kind, yaw, id: action.kind === 'place' ? selected!.id : pocket[picked], slot: picked, ...(action.kind === 'place' ? { item: pocket[picked] } : {}) });
      return;
    }
    // Again closes it: a laptop's mouse is locked and cannot reach the ×.
    if (selected?.kind === 'lock') { if (pad.open) pad.close(); else pad.show(); return; }
    if (selected?.kind === 'paper') { release(); sound('paper', .6); drawing.show(selected.id as PaperId); return; }
    // M-054: chained from inside: a hold, not a tap.
    if (prying) { if (performance.now() - pressAt < 600) toast(pryText()); return; }
    // M-051: a locked door only says so.
    if (selected?.kind === 'door' && lockedDoor(latest, selected.id)) { sound('lockRattle', .5); const lamp = latest.stairs?.puzzle, has = lamp?.kind === 'lamp' ? lamp.handle.by : undefined; toast(selected.id === 'bath' ? has && has !== me ? stairwell.handleWith(ro.characters[has]) : stairwell.noHandle : stairwell.locked); return; }
    // M-051: what is still missing for the stairs, and what does not come off its wall yet, only this phone says.
    const climb = latest.stairs;
    if (climb && (selected?.kind === 'up' || selected?.kind === 'down') && !climb.gate) {
      toast(selected.kind === 'up' && climb.floor && climb.done === undefined ? stairwell.notYet(climb.floor)
        : selected.kind === 'down' && climb.here === climb.all ? stairwell.withoutIt : climb.here === climb.all && latest.sebi && !latest.sebi.away && onStairs(latest.sebi) ? stairwell.blocked : stairwell.waitAll(climb.here, climb.all, absent(climb)), 2500);
      return;
    }
    // M-180: it is locked; the server knows what the try sets off.
    // (M-196: that it wants a key only once there is one to look for; who has it; and in their own hand it turns, but not yet.)
    if (selected?.kind === 'red' && latest.red?.locked) {
      const by = latest.red.key?.by;
      if (by !== me) { sound('lockRattle', .5); toast(by ? quest.keyWith(ro.characters[by]) : latest.red.thermostat === 'ice' ? stairwell.needsKey : stairwell.locked, 3500); }
      else if (latest.red.stiff) { sound('lockRattle', .35); toast(redDoor.stiff, 2500); }
    }
    // M-196: out without it the ice would be whole again: that is a hold as well (Room.leaving).
    if (selected?.kind === 'exit' && !carrying && latest.red?.thermostat === 'ice' && latest.red.hits >= REDROOM.blows) { if (performance.now() - pressAt < 600) toast(quest.take, 2500); return; }
    if (selected?.kind === 'front') { sound('lockRattle', .5); toast(stairwell.locked); return; }
    if (selected?.kind === 'take' && latest.red?.thermostat === 'hidden' && climb?.odd?.length) { toast(stairwell.holds, 2500); return; }
    if (selected?.kind === 'fit') { if (performance.now() - pressAt < 600) toast(stairwell.fitHandle); return; }
    if (selected?.kind === 'search') { if (!unlocked()) { sound('lockRattle', .5); toast(stairwell.needsKey, 3500); } return; }
    if (selected?.kind === 'rummage') { if (performance.now() - pressAt < 600) toast(controls.rummage); return; }
    if (selected?.kind === 'string') return;
    if (selected?.kind === 'aerial') {
      const by = latest.stairs?.puzzle?.kind === 'adverts' ? latest.stairs.puzzle.aerial.by : undefined;
      if (by && by !== me) toast(stairwell.dial.busy(ro.characters[by])); else { release(); pin = undefined; dial.show(latest); send(); }
      return;
    }
    if (heldNow()) { if (performance.now() - pressAt < 600) toast(controls.keepHolding); return; }
    // M-090: what the water is for, the first time this phone turns a tap on.
    if (selected?.kind === 'tap' && !watered && !(latest.stairs && latest.stairs.floor < HOME && latest.stairs.floor > 0) && !latest.water.includes(selected.id)) { watered = true; toast(goals.water, 4000); }
    if (selected && selected.kind !== 'radiator') socket.emit('interact', { kind: selected.kind, yaw, id: selected.id });
    tooSoon();
  }
  // Let go of a closed radiator too early: say that it is a hold.
  function tooSoon() {
    if (selected?.kind === 'radiator' && !latest.heat?.open.includes(selected.id) && performance.now() - pressAt < 2200) toast(controls.holdHint);
  }
  // M-091: a finger acts when it is lifted (below): with another one on the stick a phone sends no click at all. Only a click
  // without a finger (a keyboard, a screen reader) comes this way.
  use.onclick = (e) => { if (!e.detail) tap(); };
  // ── Laptop and PC (M-023): mouse look under pointer lock, E = USE (held where the phone holds), 1/2 or A/B answer
  // the lecture, Esc frees the mouse and opens a small menu. The round never pauses.
  const lockHint = root.querySelector<HTMLElement>('#lock')!;
  // M-098: the keys are said for a moment, never all the time: to who has not finished a round here yet, and to a new ghost. Esc has them.
  const keyLine = root.querySelector<HTMLElement>('#keys')!;
  let keyTimer: ReturnType<typeof setTimeout> | undefined;
  function hideKeys() { clearTimeout(keyTimer); keyLine.hidden = true; }
  function showKeys(text: string) {
    hideKeys();
    keyLine.textContent = text;
    keyLine.hidden = false;
    keyTimer = setTimeout(hideKeys, KEYS_MS);
  }
  if (desktop) {
    // M-210: her string: the mouse takes it as E does.
    document.addEventListener('mousedown', (e) => { if (e.button || document.pointerLockElement !== look || dial.open || pressing && !byLook || selected?.kind !== 'string') return; press(); byLook = true; send(); }, { signal: controller.signal });
    document.addEventListener('mouseup', () => { if (byLook) letGo(); }, { signal: controller.signal });
    // The wheel and the trackpad pull it by themselves, with nothing held; it lets go when they rest (below, every frame).
    window.addEventListener('wheel', (e) => {
      if (dial.open) { dial.wheel(e.deltaY); return; }
      if (selected?.kind !== 'string' || document.pointerLockElement !== look || pressing && !byWheel || !e.deltaY) return;
      const now = performance.now(), at = wheel.turn(e.deltaY * (e.deltaMode ? 40 : 1), now);
      if (wheel.spent) return;
      if (!byWheel) { press(); byWheel = true; }
      string.set(at);
    }, { signal: controller.signal, passive: true });
    use.dataset.key = keyboard.key;
    const slider = menu.querySelector<HTMLInputElement>('input[type=range]')!;
    const invert = menu.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    slider.value = String(settings.sensitivity);
    invert.checked = settings.invertY;
    slider.oninput = () => { settings.sensitivity = Number(slider.value); };
    invert.onchange = () => { settings.invertY = invert.checked; };
    const lock = () => { if (!ghost && !document.pointerLockElement) void Promise.resolve(look.requestPointerLock()).catch(() => {}); };
    look.addEventListener('click', lock);
    // The menu closes when the lock is really back (a browser may refuse it for a second after Esc).
    menu.querySelector<HTMLButtonElement>('.resume')!.onclick = lock;
    lockHint.hidden = false;
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === look;
      lockHint.hidden = locked || ghost;
      // Esc (or anything else that frees the mouse): keys up, menu open. Nothing in the round changes.
      if (!locked && !ghost && started) { reset(); pc.close(); menu.hidden = false; }
      if (locked && !started && firstRound) showKeys(keyboard.hints);
      if (locked) { started = true; menu.hidden = true; }
    }, { signal: controller.signal });
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== look || pc.open || blind()) return;
      if (dial.open) { if (Math.abs(e.movementX) <= 250) dial.mouse(e.movementX); return; }
      // Chrome can report one huge jump right after the lock: not a real movement.
      if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
      if (string.held) { string.mouse(e.movementY); return; }
      const speed = .0022 * settings.sensitivity;
      dark.move(roundNow());
      gaze.turn = 0;
      if (away.look(-e.movementX * speed, -e.movementY * speed * (settings.invertY ? -1 : 1))) return;
      yaw -= e.movementX * speed;
      pitch = Math.max(-1.22, Math.min(1.15, pitch - e.movementY * speed * (settings.invertY ? -1 : 1)));
    }, { signal: controller.signal });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      // M-115a: every E is a tap while the moment lasts.
      if (latest.moment) {
        if (e.code === 'KeyE') { moment.hit(); choices.hit(); } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') choices.pick(0); else if (e.code === 'KeyD' || e.code === 'ArrowRight') choices.pick(1);
        return;
      }
      if (latest.vermin?.film && washing() || latest.vermin?.brush && brushing() && !e.code.startsWith('Digit')) { if (e.code === 'KeyE') moment.hit(); return; }
      if (blind() && !(e.code === 'KeyE' && swing())) return;
      const letters = performance.now() - sheetAt > 600;
      // M-028: a vote card up (and no lecture sheet of your own): the digits vote.
      // Only when the digit names an enabled choice: otherwise it still picks a bag slot (review M-028).
      const vote = pollOpen && !sheetOpen && /^Digit[1-4]$/.test(e.code)
        ? root.querySelector<HTMLButtonElement>(`#poll:not([hidden]) button[data-poll="${e.code.slice(5)}"]:enabled`) : null;
      // M-044: E puts the page away; only a vote works over it.
      if (pc.open) { if (e.code === 'KeyE') pc.hint(); else if (e.code === 'KeyQ') pc.close(); else vote?.click(); return; }
      if (leaf.open) { if (e.code === 'KeyE') leaf.close(); else vote?.click(); return; }
      if (drawing.open && e.code === 'KeyE') { drawing.close(); return; }
      if (dial.open) { if (e.code === 'KeyE') dial.close(); return; }
      // M-042: the padlock's keypad takes the digits while it is up, before a vote card.
      if (!sheetOpen && !ghost && pad.key(e.code)) return;
      if (vote) { vote.click(); return; }
      // M-027: 1–5 pick a slot, G drops the picked item (the digits answer the lecture while its sheet is up).
      if (!sheetOpen && !ghost && /^Digit[1-5]$/.test(e.code)) { choose(Number(e.code.slice(5)) - 1); return; }
      if (!sheetOpen && !ghost && e.code === 'KeyQ') { asks(); return; }
      if (!sheetOpen && !ghost && e.code === 'KeyG' && mayThrow()) { wind(); return; }
      if (!sheetOpen && !ghost && e.code === 'KeyG' && picked !== undefined) { discard(picked); return; }
      const answer = e.code === 'Digit1' || letters && e.code === 'KeyA' ? 'A' : e.code === 'Digit2' || letters && e.code === 'KeyB' ? 'B' : '';
      if (answer) root.querySelector<HTMLButtonElement>(`#lecture:not([hidden]) .choices button[data-key="${answer}"]:enabled`)?.click();
      if (ghost) {
        if (e.code === 'ArrowLeft') haunt.querySelector<HTMLButtonElement>('.prev')!.click();
        if (e.code === 'ArrowRight') haunt.querySelector<HTMLButtonElement>('.next')!.click();
        if (e.code === 'KeyE' && !knock.disabled) knock.click();
        if (e.code === 'KeyQ' && !assist.hidden) assist.click();
        else if (e.code === 'KeyQ' && !ping.disabled) ping.click();
      } else if (e.code === 'KeyE') {
        press();
        send();
      }
    }, { signal: controller.signal });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyG') letFly(true);
      if (e.code !== 'KeyE' || !pressing) return;
      if (string.held) { letGo(); return; }
      release();
      tap();
      send();
    }, { signal: controller.signal });
  }
  // M-115a: THROW: held it lights up whoever would catch the thermostat, let go it flies.
  const throwIt = root.querySelector<HTMLButtonElement>('#throw')!, hotEdge = root.querySelector<HTMLElement>('#hot')!;
  const mayThrow = () => !!latest.finale && carrying === 'thermostat' && !held && !hidden && !blind();
  function wind() { if (mayThrow()) { aiming = true; throwIt.classList.add('aiming'); } }
  function letFly(go: boolean) {
    if (!aiming) return;
    aiming = false;
    throwIt.classList.remove('aiming');
    if (go && online && mayThrow()) { socket.emit('interact', { kind: 'throw', yaw }); navigator.vibrate?.(40); }
  }
  holds.hold(throwIt, { down: wind, move() {}, up(cancelled) { letFly(!cancelled); } });
  holds.hold(use, {
    down(e) {
      press();
      if (string.held) string.take(e.clientY);
      send();
    },
    move(e) { string.move(e.clientY); },
    up(cancelled) {
      if (!pressing) return;
      if (string.held) { letGo(); return; }
      release();
      // The end of a hold is no tap (the way out of the red room is both).
      const held = pin?.live && selected?.kind !== 'exit' && performance.now() - pressAt >= 600;
      if (held && !cancelled) tooSoon();
      if (cancelled || held || use.disabled) pin = undefined; else tap();
      send();
    },
  });
  const exhale = holds.hold(circle, {
    down(e) {
      breathing = true;
      rest = { x: e.clientX, y: e.clientY };
      lungs.classList.add('held');
      send();
    },
    // A thumb that slides off the spot it rested on lets the breath go.
    move(e) { if (Math.hypot(e.clientX - rest.x, e.clientY - rest.y) > 26) exhale(); },
    up() {
      breathing = false;
      lungs.classList.remove('held');
      send();
    },
  });
  /** M-115a: the film camera and its bar; the whole page is the button. */
  const moment = createMomentBar(root, { words: { hammer: controls.pull, door: controls.push, brush: controls.brush }, ...(desktop ? { key: 'E' } : {}), tap() { if (online) { socket.emit('tap', drawnTick); navigator.vibrate?.(12); } return online; } });
  /** The tick of the picture in front of them. */
  let drawnTick = 0;
  /** M-115b: he listens: whoever moves is heard, whoever touches the page too (the moment's own tap). */
  const listens = () => latest.moment?.kind === 'door' && !latest.moment.end && listening(latest.moment.door!, latest.tick);
  watchStill(listens, () => { if (online) socket.emit('tap', drawnTick, true); }, controller.signal, desktop);
  /** M-128: the choices and presses of a chase: this page's when its player is the one chased. */
  const choices = createChaseBar(root, chaseWords, ro.characters, { keys: desktop, send(what) { if (online) { socket.emit('chase', what); if (what.hold !== false) { navigator.vibrate?.(12); pulse.press(chaseOf(latest.moment), what.pick !== undefined); } } return online; } });
  /** M-129: the cockroaches are on this player. */
  function brushing() { const it = latest.vermin?.brush; return it?.who === me ? it : undefined; }
  /** M-129: they are at the washing machine. */
  function washing() { const it = latest.vermin?.film; return it?.who === me ? it : undefined; }
  const wrapped = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (a: number, most: number) => Math.max(-most, Math.min(most, a));
  /** Their eyes meanwhile: how far down, up again and jolted already; which way they looked as they opened it. */
  const bend = { since: -1, down: 0, up: 0, yaw: 0, pitch: 0, hit: false };
  const interval = setInterval(send, TICK_MS);

  const lag = lateness();
  function receive(state: Snapshot) {
    if (adita) state = adita.filter(state);
    if (state.tick < latest.tick) return;
    // M-119: at the end of her evening everybody has her before their own eyes.
    state = asSeen(state, me);
    // M-033 B: he has them for good; his face is first, then the ghost's screen.
    const last = omens.holds(roundNow()) && state.phase === 'playing' && state.players.some((p) => p.character === me && p.ghost);
    if (last) state = { ...state, players: state.players.map((p) => p.character === me ? { ...p, ghost: undefined, hidden: undefined, held: 'slap' } : p) };
    stats?.snapshot();
    lagview?.snapshot();
    online = true;
    heardAt = performance.now();
    // Snapshots arrive at 20 Hz but two can land in one frame: cues compare consecutive ones, never skip any.
    // Not for snapshots handled long after they were sent (the page was frozen): old news.
    const late = lag(state.tick), grab = grabbed(latest, state, me), seen = grab.caught && late < 500;
    // M-095
    const filmed = itself.on || carol.on, looked = itself.on;
    itself.update(state, late / 1000);
    carol.update(state, late / 1000);
    if (state.act === 3 || state.pc?.by === me) fingers.preload();
    if (looked && !itself.on && latest.haunted?.victim === me && state.phase === 'playing') fingers.behind(yaw, roundNow());
    // They end before the flight up.
    if (carol.on && !filmed) { yaw = -Math.PI / 2; pitch = 0; }
    // M-201: he has them by the arm: that way they look.
    if (state.sebi?.flung?.who === me && !latest.sebi?.flung && state.tick < state.sebi.flung.until) { yaw = state.sebi.flung.yaw; pitch = 0; }
    // M-192: as it ends they have Sebi before their eyes, from the door too: he is over the Santas and looks at them.
    if (sung && !carol.on && state.sebi?.feast) {
      const { x, z } = state.players.find((p) => p.character === me)!, feet = heightOn({ x, z }, state.stairs, me);
      yaw = Math.atan2(x - state.sebi.x, z - state.sebi.z); pitch = Math.atan2(.75 - feet - 1.6, Math.hypot(state.sebi.x - x, state.sebi.z - z));
    }
    sung = carol.on || sung && state.phase === 'playing' && !!state.stairs?.santas && !state.sebi?.feast && state.tick < state.stairs.santas.end + HZ;
    if ((itself.on || carol.on) && !filmed || bursting(state.moment) && !bursting(latest.moment)) { reset(); voice.hush(); fingers.clear(); if (!desktop) sheet.close(); pad.close(); drawing.close(); dial.close(); pc.clear(); tip.hidden = true; omens.clear(); shades.clear(); blood.clear(); beating.cancel(); }
    // M-115a: every screen goes to the film camera: whatever was held or open is let go.
    if (state.moment && !latest.moment || state.vermin?.film?.who === me && !washing() || state.vermin?.brush?.who === me && !brushing()) { reset(); fingers.clear(); if (!desktop) sheet.close(); pad.close(); drawing.close(); dial.close(); pc.clear(); tip.hidden = true; }
    // M-081. (His face may come before the blood.)
    if (!last) dark.update(state, me, roundNow(), { held: grab.held, at: seen ? roundNow() + (omens.bloody ? HIT.grab * 1000 : 0) : undefined, calm: !!state.calm || !!state.noScares, late: late / 1000 });
    const mine = state.players.find((p) => p.character === me)!;
    // Old news makes no sound.
    // M-115b: his shoulder, through the wood into their backs.
    const blow = state.moment?.kind === 'door' && state.moment.door!.blows.at(-1);
    if (blow && late < 500 && blow.tick > latest.tick) navigator.vibrate?.(Math.round(90 * blow.hard));
    if (late < 500) gloom.update(state, me, { x: mine.x, z: mine.z, yaw }); else gloom.stop();
    if (late < 500) for (const cue of cues(latest, state, me)) {
      if (cue.wait) roundTimeout(() => { if (!disposed && online) sound(cue.name, cue.volume, cue.spot, cue.from); }, cue.wait * 1000);
      else if (!gloom.cue(cue, roundNow())) sound(cue.name, cue.volume, cue.spot, cue.from);
    }
    if (late < 500) for (const slap of landing(latest, state)) if (slap.by === me || slap.to === me) {
      const got = slap.to === me;
      navigator.vibrate?.(got ? 70 : 30);
      if (got) tilt.got(slap.side, !!state.calm); else tilt.gave(!!state.calm);
    }
    // M-061: Sebi's hand, on whoever holds this phone.
    if (late < 500 && smacked(latest, state) === me) {
      navigator.vibrate?.(110);
      tilt.caught(!!state.calm);
    }
    if (latest.paused && !state.paused) sermon.wake();
    // M-033: from 16 °C on a catch is blood on this phone's glass, for as long as he holds them.
    if (seen) {
      const splash = () => { sound(latest.noScares || latest.calm ? 'bloodHit' : 'catchHit', omens.bloody ? .6 : 1); navigator.vibrate?.(180); };
      // His face may come before it.
      if (omens.bloody) setTimeout(() => { if (!disposed && online) splash(); }, HIT.grab * 1000);
      else { blood.hit(roundNow(), !!state.calm); splash(); }
    }
    // M-199: torn loose from his shoulder, and what stays of it.
    // A chase says nothing of it (its own pictures are on): what was known stays. New blood only for one more than we knew.
    const hurt = mine.ghost ? 0 : state.moment?.kind === 'chase' ? wounded ?? 0 : mine.hurt ?? 0;
    if (wounded !== undefined && hurt > wounded && late < 500) { blood.hit(roundNow(), !!state.calm); sound(state.noScares || state.calm ? 'bloodHit' : 'catchHit', .8); navigator.vibrate?.(180); }
    // (A page loaded in the middle of a chase does not know yet.)
    if (state.moment?.kind !== 'chase') wounded = hurt;
    blood.wounds = hurt;
    if (!grab.held && !last) blood.release(roundNow() + (grab.caught ? BLOOD.hit * 1000 : 0));
    latest = state;
    clock.push(state);
    const player = state.players.find((p) => p.character === me)!;
    voice.update(omens.muted && state.sebi?.say ? { ...state, sebi: { ...state.sebi, say: undefined } } : state, { x: player.x, z: player.z, yaw }, player.held === 'lecture', !!state.lockup?.shut && player.locked === 'in' && !!state.sebi && roomAt(state.sebi) !== LOCKUP.room);
    // After the voice: it puts the listener where the player stands.
    chatter.update(state, { ear: player, quiet: omens.muted });
    adita?.update(state, { late, ghost: !!player.ghost });
    // M-192: not over somebody's words.
    carolers.update(state, { ...player, ghost: !!player.ghost || carol.on || itself.on }, !!state.chats || !!state.sebi?.say || aditaSays(state));
    bunica.update(state, player, me);
    tvSound.update(state, player);
    pollOpen = ballot.update(state);
    if (state.sebi?.cycle?.phase === 'signs' && !ghost) hint(state.calm ? 'dim' : 'flicker');
    const [danger, away = state.act === 3 && player.held ? 1.6 : undefined, film] = chaseScore(state, me);
    chase.set(danger, away, film);
    const { strength, beat } = chaseEdge(state, me);
    edge(strength, beat, !!state.calm);
    breeze.set(draftLevel(state, me));
    sax.update(state, omens.muted || !!state.moment || late >= 500);
    heldBy = player.held;
    if (held !== !!player.held) root.classList.toggle('held', held = !!player.held);
    if (hidden !== player.hidden) {
      hidden = player.hidden;
      shelteredAt = performance.now();
      shelter.querySelector('strong')!.textContent = hidden === 'bathCurtain' || hidden === 'sebiCurtain' ? hiding[hidden]
        : hideSpots.find((s) => s.id === hidden)?.kind === 'wardrobe' ? hiding.wardrobe : hiding.bed;
      inside = hidden ? { kind: 'hide', id: hidden, distance: 0, score: 0 } : undefined;
      root.classList.toggle('hiding', !!hidden);
    }
    if (seat !== player.seat) {
      const low = lowness(), now = performance.now(), to = seatById(player.seat);
      seat = player.seat;
      Object.assign(gaze, { x: gaze.atX - player.x, z: gaze.atZ - player.z, low, since: now, k: 0, turn: to ? Math.atan2(Math.sin(to.yaw - yaw), Math.cos(to.yaw - yaw)) : 0 });
      // The red door, the stairs, his hand: not a chair's way.
      if (Math.hypot(gaze.x, gaze.z) > SEAT.out + SEAT.reach) gaze.x = gaze.z = 0;
      local.pin(player, now);
    }
    const at = state.phase === 'playing' ? [state.pc, state.laptop].find((view) => view?.by === me) : undefined;
    if (at && !pc.open) release();
    // He has them: his hand, not the screen.
    if (held) pc.clear(); else pc.show(at, state.smashed);
    const looking = state.sebi?.check;
    const check = hidden && looking && looking.phase !== 'coming' && looking.spot === hidden
      ? looking.phase : undefined;
    if (lungs.hidden === !!check) {
      lungs.hidden = !check;
      if (check) navigator.vibrate?.([90, 120, 90, 420, 90, 120, 90]);
    }
    if (check && lungs.dataset.phase !== check) lungs.dataset.phase = check;
    // The breath circle takes the place of the "press USE to come out" card: coming out now gets you found.
    // Xer (M-201): it goes after three seconds; the button says EXIT.
    const told = !hidden || !!check || performance.now() - shelteredAt > 3000;
    if (shelter.hidden !== told) shelter.hidden = told;
    // M-054: before 16 °C it is a sweater over the head; from then on only the legs are cold.
    if (player.sweater && !dressed) wool.wear(performance.now(), dressed === undefined);
    else if (!player.sweater && dressed) wool.shed(performance.now());
    dressed = !!player.sweater;
    if (player.ghost) wool.drop();
    const slow = player.sweater ? hiding.sweater : player.cold ? hiding.cold : '';
    if (slow !== sweater.textContent) sweater.textContent = slow;
    if (slowed === !slow) sweater.hidden = !(slowed = !!slow);
    const items = player.items ?? [];
    if (items.join() !== pocket.join()) {
      // The pick stays on the same item if it is still there (a slot before it may have gone).
      const kind = picked === undefined ? undefined : pocket[picked];
      pocket = [...items];
      const again = kind ? pocket.indexOf(kind) : -1;
      picked = again >= 0 ? again : undefined;
      aimed.what = undefined; // redraw USE (tester M-027)
      drawBag();
    }
    // Clothes show a chip; the thermostat is the objective line below.
    if (carrying !== player.carrying) carry.hidden = (carrying = player.carrying) !== 'clothes';
    if (throwIt.hidden === mayThrow()) { throwIt.hidden = !mayThrow(); letFly(false); }
    const heat = carrying === 'thermostat' ? Math.max(0, ((player.hot ?? 0) * FINALE.burnTicks - FINALE.glowTicks) / (FINALE.burnTicks - FINALE.glowTicks)) : 0;
    hotEdge.style.setProperty('--hot', heat ? String(.35 + .65 * heat) : '0');
    // M-051: while a floor's mini game runs its line stays, for ghosts too.
    const gone = !!player.ghost, goal: ReturnType<typeof currentGoal> = gone && !playing(state.stairs) ? { text: '' } : currentGoal(state, me);
    sheet.goal([goal.text, goal.also].filter(Boolean).join(' · '));
    counted('count', gone ? '' : radiatorCount(state, me));
    counted('panes', gone || !state.windows.length ? '' : windowCount(state, me));
    corner.panes.classList.toggle('open', !!state.windows.length);
    tell('alarm', gone ? '' : thermostatWarning(state));
    // A new goal, or its next step, is up for GOAL_MS in sight and then goes (the TV keeps it); a window that opens comes first.
    const step = goal.text + '|' + (goal.also ?? ''), now = performance.now(), news = gone ? '' : windowNews(state, me);
    if (step !== stepSaid) { stepSaid = step; goalLeft = asked ? ASK_MS : GOAL_MS; } else if (goalLeft > 0 && !news && (corner.quest.checkVisibility?.({ visibilityProperty: true }) ?? !document.hidden)) goalLeft -= Math.min(250, now - goalAt);
    goalAt = now;
    const up = !news && goalLeft > 0;
    if (goalLeft <= 0) asked = false;
    ask.hidden = !goal.text;
    ask.classList.toggle('on', asked);
    tell('hint', up && asked ? goalHint(state, me) : '');
    tell('quest', news || (up ? goal.text : ''));
    corner.quest.classList.toggle('window', !!news);
    tell('other', up && goal.also || (gone ? '' : lectureLine(state, me)));
    // M-053: it closes once as Sebi's warning begins: they have to see where they run.
    const coming = state.sebi?.sweep === 'warn';
    if (coming && !warned) { pad.close(); drawing.close(); dial.close(); }
    warned = coming;
    pad.update(state, player, held || ghost || !!hidden || state.sebi?.target === me);
    dial.update(state, player, me, held || ghost || !!hidden || !!state.moment || pollOpen || state.sebi?.target === me);
    drawing.update(state, player, held || ghost || !!hidden || !!state.moment || pollOpen || state.sebi?.target === me);
    announcer.update(state, pollOpen || pad.open || drawing.open || dial.open || sheetOpen || leaf.open || pc.open);
    const brought = state.stairs?.walk?.fetched?.[me];
    if (brought !== undefined && brought !== fetchedAt && state.tick - brought < HZ && !dark.on) fetched();
    fetchedAt = brought;
    const slip = state.stairs?.mistake;
    if (slip && slip.tick !== slipped && state.tick - slip.tick < HZ) toast(stairwell.mistakes[slip.kind] + (slip.hurry ? ' ' + stairwell.hurry : ''), 2500);
    slipped = slip?.tick;
    // M-044: somebody found a page: they read it out (on their own phone it is over this line).
    // M-055: who he has just locked in, once: on their phone and on the others'.
    const inThere = state.players.filter((p) => p.locked === 'in').map((p) => p.character), fresh = inThere.filter((c) => !jailed.includes(c));
    // M-081: whoever he brought there sees it when they wake up.
    if (fresh.length && !dark.on) toast(fresh.includes(me) ? lockup.inside : lockup.told(fresh.map((c) => ro.characters[c])), LOCKUP.sayTicks / HZ * 1000);
    jailed = inThere;
    // Too long a way there: dark, the door slams, and they are inside.
    if (state.lockup?.cut !== undefined && state.lockup.cut !== cutAt && player.locked === 'in') { cutAt = state.lockup.cut; if (state.tick - cutAt < HZ && !dark.on) blackout(); }
    const find = state.pages?.last;
    if (find && find.tick !== paged && state.tick - find.tick < HZ) {
      toast(notebook.found(ro.characters[find.character], state.pages!.found, state.pages!.total), NOTEBOOK.sayTicks / HZ * 1000);
    }
    paged = find?.tick;
    // The ice counter: only inside the red room. To the others that room is a question (Xer, 2026-12-24).
    const cracks = state.red?.thermostat === 'ice' && inRed(player)
      ? redDoor.ice(Math.min(state.red.hits, REDROOM.blows), REDROOM.blows) : '';
    if (ice.textContent !== cracks) {
      ice.textContent = cracks;
      ice.hidden = !cracks;
    }
    // The ring on USE: everything that has to be held (Room.valves, Room.leaving).
    const ring = player.exiting ?? player.valve;
    // M-195: at Proprietara's their hand feels what came of it: the picture whole, a step of the string, or her having felt it too.
    const tv = state.stairs?.puzzle?.kind === 'adverts' ? state.stairs.puzzle : undefined, whole = !!tv && tv.aerial.by === me && tv.signal >= WHOLE;
    if (whole && felt && !felt.whole) navigator.vibrate?.([30, 40, 60]);
    if (tv && felt && pressing && selected?.kind === 'string') { if (tv.key.pull > felt.pull) navigator.vibrate?.([60, 40, 60]); else if (tv.glance && tv.glance.since !== felt.glance) navigator.vibrate?.(260); }
    // M-210: with snow on the set she never laughs: a small set with snow under the handle says what is missing.
    root.classList.toggle('snowy', !!tv && tv.signal < KEY.picture);
    felt = tv && { whole, pull: tv.key.pull, glance: tv.glance?.since };
    const leaving = String(ring ?? '');
    if (use.dataset.leaving !== leaving) {
      use.dataset.leaving = leaving;
      use.style.setProperty('--leave', String(ring ?? 0));
    }
    if (ghost !== !!player.ghost) {
      ghost = !!player.ghost;
      spirit.hidden = haunt.hidden = !ghost;
      spiritAt = performance.now();
      root.classList.toggle('ghost', ghost);
      if (desktop) {
        // A ghost clicks its panel: the mouse is free, and the hints change.
        if (ghost && document.pointerLockElement) document.exitPointerLock();
        menu.hidden = true;
        if (ghost) showKeys(keyboard.ghostHints); else hideKeys();
      }
      world.setSpectator(ghost);
      if (ghost) { omens.clear(); shades.clear(); }
      if (ghost) {
        camera.fov = CAMERA.fov;
        camera.updateProjectionMatrix();
        feed = Math.max(0, feeds.findIndex((entry) => entry.id === roomAt(player)));
      }
    }
    const puzzle = ghost ? state.stairs?.puzzle : undefined;
    if (puzzle && shownFloor !== state.stairs!.floor) feed = feeds.findIndex((entry) => entry.id === PUZZLE_ROOM[puzzle.kind]);
    if (!state.stairs || puzzle) shownFloor = state.stairs?.floor;
    if (root.classList.contains('horror') !== (state.act === 3)) root.classList.toggle('horror', state.act === 3);
    if (root.classList.contains('heating') !== state.heating) root.classList.toggle('heating', state.heating);
    if (ghost) hauntPanel(player, state);
    if (!seat) local.reconcile(player, ghost ? outdoors(state) : lanes(state.closed, state.stairs, me), performance.now());
    const degrees = monitor.degrees(state.temperature);
    if (reading.textContent !== degrees) {
      reading.textContent = degrees;
      gauge.style.width = 100 * state.temperature / ROUND.target + '%';
    }
  }
  /** M-032: a ghost floats through every door, and through the front one only while it is open (like the server's). */
  const outdoors = (state: Snapshot) => state.closed.includes(FRONT_OPEN) ? [NO_DOORS, FRONT_OPEN] : [NO_DOORS];
  /** M-054: the door he and whoever is in there with him cannot open: this player is in its room. */
  const shutIn = (at: { x: number; z: number }) => selected?.kind === 'door' && !inRed(at) && !onStairs(at) && roomAt(at) === selected.id && chainOn(latest.items, selected.id);
  const pryText = () => forcing ? controls.forceDoor : controls.unchain;
  /** M-073: 0 on their feet, 1 sitting. */
  function lowness(now = performance.now()) {
    const k = Math.min(1, (now - gaze.since) / SEAT.eyesMs);
    return gaze.low + (Number(!!seat) - gaze.low) * k * k * (3 - 2 * k);
  }
  /** M-073: what USE does on a seat; or the free one in front of them. */
  function seating(player: { x: number; z: number }): typeof selected {
    const target = (kind: 'sit' | 'stand' | 'pc', id: string) => ({ kind, id, distance: 0, score: 0 });
    if (seat) return PCS[seat] && !latest.smashed?.includes(PCS[seat]!) && latest.sebi?.target !== me && (!latest.sebi || roomAt(latest.sebi) !== roomAt(player)) ? target('pc', 'on') : target('stand', seat);
    const free = maySit(latest.stairs?.floor, carrying) ? seatInView(player, aim.yaw, takenSeats([...latest.players, ...keptSeats(latest.friends)], latest.closed)) : undefined;
    return free && target('sit', free.id);
  }
  function updateAim(player: { x: number; z: number }, now: number) {
    // A page or the PC that opened under the thumb ends the press too.
    if (!pressing) pin = undefined;
    aim = pin && !pin.live ? { yaw: pin.yaw, pitch: pin.pitch } : { yaw, pitch };
    const faces = aim.yaw, chased = latest.sebi?.target === me;
    dot.hidden = held || ghost || !!hidden || !!washing();
    // The dot is the middle of the picture; the target is the best usable object around it. Hidden, the only action is to
    // come out: no outline, USE stays live.
    const kind = picked === undefined ? undefined : pocket[picked];
    const busy = latest.vermin?.film ? VERMIN.washer : undefined;
    const options = held || ghost || inside || seat || washing() ? [] : allTargets(player, faces, { pitch: aim.pitch, chased, windows: latest.windows, carrying,
      me: me ?? undefined, act: latest.act, red: latest.red, sebi: approachable(latest.sebi) && !latest.sebi?.flung && !latest.finale && !latest.players.find((p) => p.character === me)?.talkRest ? latest.sebi : undefined, heat: latest.heat,
      items: latest.items, selected: kind, full: pocket.length >= ITEMS.slots, stairs: latest.stairs, closed: latest.closed, lockup: latest.lockup, busy });
    // M-030 step 2: a held valve stays the target while it is still one in front (the server counts on it the same way).
    // M-091: and so does everything else that was pressed.
    const best = pin ? options.find((o) => nameOf(o) === pin!.top) : options[0];
    top = best && nameOf(best);
    selected = held || ghost ? undefined : inside ?? best;
    // How a radiator opens is told only to somebody who does not find out: this long in front of closed ones, with none opened.
    const closedOne = selected?.kind === 'radiator' && !latest.heat?.open.includes(selected.id), looked = performance.now();
    if (!closedOne && selected?.kind === 'radiator' && pressing && pin?.live) stuck = -Infinity;
    if (closedOne && !pressing) { stuck += Math.min(250, looked - stuckAt); if (stuck > STUCK_MS) hint('radiator'); }
    stuckAt = looked;
    if (selected?.kind === 'pick' && !brushing()) hint(desktop ? 'itemKey' : 'item');
    // M-030 step 5: a full bag in front of an item says so (it used to be a grey "USE").
    const full = !selected && !held && !ghost && !hidden && !seat && pocket.length >= ITEMS.slots
      && allTargets(player, faces, { pitch: aim.pitch, chased, windows: latest.windows, carrying, me: me ?? undefined, act: latest.act, red: latest.red, heat: latest.heat,
        items: latest.items, selected: kind, stairs: latest.stairs, closed: latest.closed, busy })[0]?.kind === 'pick';
    // M-055: Baia 2, locked: it gives from inside and from the hall.
    forcing = selected?.kind === 'door' && selected.id === LOCKUP.room && !!latest.lockup?.shut && !hidden && !held && !inRed(player) && !onStairs(player)
      && [LOCKUP.room as string, 'hall'].includes(roomAt(player));
    // M-054: a chain comes off from outside with a tap, from inside with USE held.
    const chained = selected?.kind === 'door' && chainOn(latest.items, selected.id) && !shutIn(player);
    // M-049: nor the one Bunica holds shut.
    if (selected?.kind === 'door' && selected.id === 'living' && latest.stairs?.puzzle?.kind === 'adverts' && latest.stairs.puzzle.bolted) selected = undefined;
    // M-119: her last dark: nowhere to hide.
    if (selected?.kind === 'hide' && !hidden && latest.stairs?.puzzle?.kind === 'adverts' && latest.stairs.puzzle.bolted && roomAt(player) === 'living') selected = undefined;
    prying = !!selected && !hidden && !held && (forcing || !!shutIn(player));
    action = held || ghost || hidden || seat ? undefined : itemAction(selected, player, full);
    // A picked item used where you stand: no outline (a part goes into the spot it names).
    if (action?.kind === 'item') selected = undefined;
    // M-073: looked at straight, a chair comes before the drawer or the bed next to it.
    if (!action && !held && !ghost && !hidden && !seat && maySit(latest.stairs?.floor, carrying)) {
      const chair = seatBefore(selected?.kind, player, faces, takenSeats([...latest.players, ...keptSeats(latest.friends)], latest.closed), chased);
      if (chair) selected = { kind: 'sit', id: chair.id, distance: 0, score: 0 };
    }
    const others = selected && selected.kind !== 'drop' || held || ghost || hidden || seat ? [] : latest.players.filter((p) => p.character !== me && !p.hidden && !p.ghost);
    // M-073: one who sits is not in the way of one beside them.
    const standing = personInView(player, faces, others.filter((p) => !p.seat)), friend = standing ?? personInView(player, faces, others);
    // M-058: only with nothing at all to use, nothing picked, nothing in the arms (the server asks the same).
    cheek = friend && !options.length && !selected && !action && !full && picked === undefined && !carrying && world.slapReady(me, friend.character)
      && maySlap(latest, me, { ...player, yaw: faces }, friend.character) ? friend.character : undefined;
    // M-073: last of all a seat. Not between two slaps: a friend on their feet comes before it.
    if (!options.length && !selected && !action && !full && !held && !ghost && !hidden && !standing) selected = seating(player);
    // M-129: with an arm in the washing machine there is nothing else to do.
    if (latest.vermin?.film && washing()) { selected = action = cheek = undefined; prying = forcing = false; }
    // M-091: something else than what was pressed: nothing, until the finger is up.
    const does = [selected && nameOf(selected), action?.kind, action && picked, cheek].join();
    if (!pin) doing = does;
    else if (does !== pin.doing) { selected = action = cheek = undefined; prying = forcing = false; }
    // (M-128: none of it in a film.)
    const state = selected && !latest.moment ? outlineState(selected.kind, selected.id, latest) : undefined;
    // No shape for what has no fixed place (a drop, Sebi himself, the thermostat lying on the floor).
    const loose = selected?.kind === 'drop' || selected?.kind === 'talk' || selected?.kind === 'adita' || selected?.kind === 'stand' || selected?.kind === 'pc' || selected?.kind === 'take' && (selected.id === RED_KEY ? fell(latest.red?.key) : latest.red?.thermostat === 'floor' || !!latest.heat?.thermostat.at);
    // M-051: on floor 23 it hangs on Sebi's wall.
    const key = selected?.kind === 'take' && latest.red?.thermostat === 'hidden' ? 'hang:sebi' : selected?.kind === 'take' && selected.id !== RED_KEY && latest.heat?.thermostat.loose && !latest.moment && !hidden ? 'thermostat:' + latest.heat.thermostat.room : selected && !latest.moment && !hidden && !loose ? world.outlineOf(shapeKey(selected.kind, selected.id, latest.closed), latest.items?.open.includes(selected.id)) : undefined;
    outline.show(dial.open ? undefined : key, state ?? 'neutral', now, renderer); // (M-208: at the dial the whole view is the set.)
    // Only one outline at a time: whatever USE would act on (an object, Sebi) comes first. Clothes in the arms can be
    // dropped anywhere: that is no object.
    const reached = aiming ? catcher({ ...player, yaw }, latest.players.filter((p) => p.character !== me && p.connected && !p.hidden && !p.ghost && !p.held && p.locked !== 'in'), latest.closed)?.character : undefined;
    people.show(latest.moment ? undefined : aiming ? reached : selected?.kind === 'sit' ? undefined : friend?.character, now, renderer);
    const closed = !!selected && latest.closed.includes(selected.id);
    // M-029: someone else is in the red room: its door does not open.
    // M-117: or Sebi is, for a look.
    const occupant = selected?.kind !== 'red' ? undefined : latest.red?.inside && latest.red.inside !== me ? latest.red.inside : latest.sebi && !latest.sebi.away && inRed(latest.sebi) ? 'sebi' : undefined;
    const shut = barred(), wait = shut && 'rest' in shut ? Math.ceil(shut.rest / HZ) : 0;
    const what = (selected ? selected.kind + ':' + selected.id : '') + (action ? '|' + action.text + !!action.fits : '') + (occupant ? '|busy' : '') + (shut ? '|full:' + ('by' in shut ? shut.by : wait) : '')
      + (heldBy ? '|held:' + heldBy : '') + (full ? '|full' : '')
      + (selected?.kind === 'open' ? ':' + latest.items?.open.includes(selected.id) : '') + (prying ? '|shut' : '') + (forcing ? '|force' : '') + (chained ? '|chain' : '') + (selected?.kind === 'search' && unlocked() ? '|key' : '') + (swing() ? '|hit' : '') + (heldNow() ? '|hold' : '') + (cheek ? '|slap:' + cheek : '');
    const tapeKey = String(!!latest.heat?.thermostat.tape) + String(!!latest.heat?.thermostat.on);
    if (key === aimed.key && state === aimed.state && closed === aimed.closed && hidden === aimed.hidden && what === aimed.what
      && tapeKey === aimed.tape) return;
    Object.assign(aimed, { key, state, closed, hidden, what, tape: tapeKey });
    const taped = !!latest.heat?.thermostat.tape;
    // M-030 step 3: on and untaped, the thermostat only says that it works (USE stays grey, the line says what to do).
    const working = selected?.kind === 'thermostat' && !!latest.heat?.thermostat.on && !taped;
    // M-030 step 2: held by the ear or in a lecture, the greyed button says why instead of "USE".
    const reason = swing() ? '' : heldBy === 'ear' ? controls.earHeld : heldBy === 'lecture' ? controls.lectureHeld : full && !action ? controls.bagFull : '';
    const text = swing() ? controls.hit : cheek ? controls.slap : reason || (occupant ? controls.redBusy : shut ? wait ? hiding.rest(wait) : hiding.taken : action ? action.text : selected?.kind === 'open' && !heldNow() ? latest.items?.open.includes(selected.id) ? controls.shut : controls.openUp
      : forcing ? controls.force : prying || heldNow() ? controls.hold : selected?.kind === 'pick' || selected?.kind === 'page' ? controls.pick : useLabel(selected, !!hidden, taped, working, selected?.kind === 'search' && !unlocked()));
    if (use.textContent !== text) {
      use.textContent = text;
      if (selected?.kind === 'string') use.insertAdjacentHTML('beforeend', '<span class="cord"></span><span class="down"><svg viewBox="0 0 40 44" aria-hidden="true"><path d="M6 6l14 12L34 6M6 24l14 12L34 24"/></svg></span><span class="snow"><svg viewBox="0 0 60 52" aria-hidden="true"><path d="M18 2l12 12L42 2M5 14h50v34H5z"/><path class="noise" d="M11 27l5-6 5 9 6-10 5 11 6-10 5 9 6-7M11 39l6-6 5 8 6-9 5 9 6-8 4 7 6-6"/></svg></span>');
    }
    use.classList.toggle('long', text.length > 5);
    use.classList.toggle('hit', swing());
    use.classList.toggle('fits', !!action?.fits && !swing() && !cheek && !reason);
    use.classList.toggle('shut', !!shut);
    use.setAttribute('aria-disabled', String(!!shut));
    use.classList.toggle('reason', !!reason); // the longer reasons go on two lines
    const shutText = !shut ? '' : 'by' in shut ? hiding.takenBy(ro.characters[shut.by]) : hiding.resting(wait);
    // The action stays available to screen readers; the screen only shows the outline.
    const thing = selected?.kind === 'pick' ? latest.items?.things.find((t) => String(t.id) === selected!.id) : undefined;
    use.setAttribute('aria-label', swing() ? controls.hitAria : cheek ? controls.slapAria(ro.characters[cheek]) : reason || (occupant ? controls.redBusyAria(occupant === 'sebi' ? ro.sebi : ro.characters[occupant]) : shut ? shutText : action ? action.aria : selected?.kind === 'open'
      ? latest.items?.open.includes(selected.id) ? controls.shutPiece : controls.openPiece
      : prying ? pryText() : chained ? controls.chainOff : thing ? controls.pickItem(itemNames[thing.kind]) : !selected ? controls.use : selected.kind === 'thermostat'
      ? taped ? controls.untape : working ? controls.statOnHint : controls.heat : selected.kind === 'radiator' ? controls.radiator
      : selected.kind === 'light' ? state === 'off' ? controls.on : controls.off
      : selected.kind === 'hide' ? hidden ? controls.unhide : controls.hideHere
      : selected.kind === 'window' ? controls.closeWindow : selected.kind === 'talk' ? controls.talkTo
      : selected.kind === 'adita' ? controls.talkAdita
      : selected.kind === 'lock' ? stairwell.keypad.open
      : selected.kind === 'page' ? notebook.take
      : selected.kind === 'paper' ? drawings.look
      : selected.kind === 'clothes' ? controls.takeClothes : selected.kind === 'drop' ? controls.dropClothes
      : selected.kind === 'tap' ? state === 'on' ? controls.tapOff : controls.tapOn
      : selected.kind === 'tv' ? selected.id === 'living' ? state === 'on' ? controls.livingTvOff : controls.livingTvOn : state === 'on' ? controls.sebiTvOff : controls.sebiTvOn
      : selected.kind === 'red' ? controls.redDoor : selected.kind === 'exit' ? controls.leave
      : selected.kind === 'take' ? selected.id === RED_KEY ? controls.pick : controls.takeThermostat : selected.kind === 'hang' ? controls.hangUp
      : selected.kind === 'rummage' ? controls.rummage : selected.kind === 'ice' ? controls.hitIce
      : selected.kind === 'sit' ? controls.sitHere : selected.kind === 'stand' ? controls.standUp : selected.kind === 'pc' ? controls.pcOn
      : selected.kind === 'lift' ? stairwell.openLift : selected.kind === 'up' ? stairwell.goUp : selected.kind === 'down' ? stairwell.goDown
      : selected.kind === 'lamp' ? stairwell.lamp : selected.kind === 'handle' ? stairwell.takeHandle : selected.kind === 'fit' ? stairwell.fitHandle
      : selected.kind === 'entrance' ? controls.open
      : selected.kind === 'search' ? stairwell.search : selected.kind === 'aerial' ? stairwell.aerial : selected.kind === 'string' ? stairwell.string : selected.kind === 'front' ? stairwell.frontDoor : selected.kind === 'anomaly' ? stairwell.notHome
      : closed ? controls.open : controls.close));
    root.dataset.target = action ? action.kind + ':' + (selected?.id ?? pocket[picked!]) : selected ? selected.kind + ':' + selected.id + ':' + state : cheek ? 'slap:' + cheek : '';
    use.disabled = !swing() && !cheek && !selected && !action || !!occupant || working && !action;
    // M-029: the reason, in full, above the button while you aim at the shut red door (M-030: and the working thermostat).
    redBusy.hidden = !occupant && !working && !shut;
    redBusy.classList.toggle('rest', !!shut);
    redBusy.classList.toggle('info', !occupant && working);
    if (occupant) redBusy.textContent = controls.redBusyHint(occupant === 'sebi' ? ro.sebi : ro.characters[occupant]);
    else if (shut) redBusy.textContent = shutText;
    else if (working) redBusy.textContent = controls.statOnHint;
  }
  receive(first);
  const guardBlur = blurGuard(root);
  const fabric = createSteps((spot, volume) => sound('plushSteps', volume, spot), (spot) => { if (!latest.noScares && Math.random() < .35) eerie.chuckle(spot); });
  const tread = createTread({
    step: (kind, db, spot) => step(kind, db, spot),
    // Through the dark walk's own ears too, like any cue of his.
    sebi(db, spot) { const cue = { name: 'footstep' as const, volume: 10 ** ((db + 20.9) / 20) / MIX.steps, spot }; if (!gloom.cue(cue, roundNow())) sound(cue.name, cue.volume, spot); },
    creak: (db, spot) => foley('creak', db, spot),
  });
  /** M-062: the clear canvas over the flat shows only while something is drawn on it. */
  let drawn = 0, shows = true;
  if (eyes) { const render = renderer.render; renderer.render = (...what) => { drawn++; render.apply(renderer, what); }; }
  /** M-106: where they were in the last frame. */
  let stood: { x: number; z: number } | undefined;
  /** M-115a: this page's own lens, while the film camera has the picture. */
  let lens: number | undefined;
  /** M-177: whose eyes or which camera the last picture was from. */
  let lensWas = '';
  /** M-115a: the tick the film camera is at, between two of the server's. */
  let flow = 0;
  let turnedAt = 0;
  const loop = (now: number) => {
    guardBlur(now);
    if (upright() || document.hidden) { eerie.rest(); backdrop.rest(); pulse.rest(); muffle(1); return; }
    stats?.frame(now);
    // M-062: nor do a laptop's first seconds, when every page of the room starts at once.
    if (flatShown && (!full || now - shownAt > LIGHTER.grace)) lighter.frame(now);
    const state = clock.sample(now);
    drawnTick = state.tick;
    const span = Math.min(.1, (now - turnedAt) / 1000);
    turnedAt = now;
    flow = flowing(flow, span * HZ, state.tick);
    // M-128: slow motion: the picture has its own time, the rings and everything else the real one.
    // (M-130: act 1's scenes move between two ticks by the clock itself.)
    const played = state.moment?.kind === 'chase', reel = onFilm(state, played ? chaseOf(state.moment)?.waits ? state.tick : Math.max(state.tick, clock.at) : flow);
    muffle(reel.rate);
    const wish = intent(), night = roundNow();
    if (wish.x || wish.z || pressing) dark.move(night);
    // M-106: by the throat, thrown, or in the dark on the way out: where the server has them, as smooth as the others are.
    const gripped = ghost ? undefined : throat.frame(state, me, night);
    const see = throat.over(dark.look(night)), black = dark.black(night) || see.veil >= 1 || stairsBlack(chaseOf(state.moment), state.tick) || railBlack(chaseOf(state.moment), state.tick) || fridgeBlack(chaseOf(state.moment), state.tick) || lastBlack(chaseOf(state.moment), state.tick) || state.red?.caught?.who === me && blackOut(state.red, state.tick);
    if (darkened !== blind()) root.classList.toggle('dark', darkened = !darkened);
    gloom.frame(night);
    const mine = seat && latest.players.find((p) => p.character === me);
    // (Of the picture's own state, not the latest: the cut and the bodies come together. M-201: a ghost has the TV's film of it, and so has a friend who would see him appear.)
    const torn = reel.state.sebi?.flung, when = played ? reel.tick : world.reel ?? reel.tick;
    const shot = shotOf(reel.state, when, !!torn && when >= torn.film.since && when < torn.film.until && (ghost || !!torn.eyes?.includes(me!)));
    world.clearStools(!!shot?.key.startsWith('hammer'));
    // (A ghost's own cameras are cuts too.)
    const lensNow = shot?.key ?? (ghost ? feeds[feed].id : '');
    if (lensNow !== lensWas) { lensWas = lensNow; world.cut(); }
    const brush = brushing();
    moment.frame(latest.moment ?? (brush && state.tick >= brush.since + VERMIN.climbTicks ? brush : undefined), !!shot);
    // (M-198: a friend's button is on the friend's phone.)
    const plays = chaseOf(latest.moment), button = buttonOf(plays, latest), turn = plays ? turnOf(button ?? plays) : latest.moment?.who;
    choices.frame(button, state.tick, turn === me, turn ? controls.watching(ro.characters[turn]) : '');
    pulse.frame(now, online ? plays : undefined, state.tick, turn === me);
    // M-169: they have run off down the hall: that is where they look afterwards.
    if (fled && !latest.moment) yaw = Math.PI;
    fled = latest.moment?.who === me && chaseOf(latest.moment)?.id === 'fridge' && chaseOf(latest.moment)?.part === 'out';
    if (shot ? lens === undefined : lens !== undefined) {
      root.classList.toggle('in-moment', !!shot);
      if (shot) lens = camera.fov; else { camera.fov = lens!; lens = undefined; camera.updateProjectionMatrix(); }
    }
    const atIt = state.vermin?.film?.who === me && !ghost ? state.vermin.film : undefined, theirs = atIt && state.players.find((p) => p.character === me);
    const pinned = gripped ?? mine ?? theirs ?? (shot && !ghost ? latest.players.find((p) => p.character === me)
      // The server has them at the thermostat already, the picture cuts there a moment later: until then the eye stays.
      : latest.moment?.kind === 'hammer' && latest.moment.who === me && latest.phase === 'playing' && !ghost ? stood : undefined);
    const puzzle = state.stairs?.puzzle, grip = !ghost && puzzle?.kind === 'adverts' && puzzle.granny.grip, prey = grip && state.players.find((p) => p.character === grip.who);
    const walk = state.players.some((p) => p.character === me && p.led) || prey && stood && inTheirWay(stood, wish, [puzzle.granny, prey]) ? { ...wish, x: 0, z: 0 } : wish;
    const player = stood = pinned ? local.pin(pinned, now) : local.frame(walk, ghost ? outdoors(latest) : lanes(latest.closed, latest.stairs, me), now,
      (ghost ? .7 : slowed ? HABIT.sweaterSlow : 1) * (carrying === 'thermostat' && !latest.finale?.alone ? REDROOM.carrySlow : 1));
    fabric(state, ghost || hidden ? undefined : { ...player, yaw, pitch }, now);
    ear = player;
    const heard = !ghost && !itself.on && !carol.on && online, spying = latest.sebi?.check, checked = !!hidden && spying?.phase === 'hold' && spying.spot === hidden;
    tread(state, me, player, !held && !hidden && !seat && !see.down, heard, now);
    eerie.frame(night, latest, { x: player.x, z: player.z, yaw }, heard, held || checked || !!chaseEdge(latest, me).strength || dark.on);
    house.frame(latest, heard);
    backdrop.frame(latest, heard, bunica.scored);
    // M-056: a ghost watches the TV's cameras: gone for the same moment.
    picture.style.opacity = ghost && darkRooms(state).includes(feeds[feed].id) ? '0' : '';
    // M-081: they wake up facing the door.
    if (black && dark.waking) { yaw = dark.fell ? toFront(player, latest.closed) ?? yaw : toDoor(player); pitch = FLOOR.pitch; }
    // M-073: down onto a seat and up from it.
    if (!ghost) {
      const k = Math.min(1, (now - gaze.since) / SEAT.eyesMs), way = k * k * (3 - 2 * k);
      yaw += gaze.turn * (way - gaze.k);
      gaze.k = way;
      gaze.atX = player.x + gaze.x * (1 - way);
      gaze.atZ = player.z + gaze.z * (1 - way);
    }
    const tugged = ghost || shot || atIt ? undefined : world.ear;
    if (!tugged) drag = undefined;
    else {
      if (!drag) { const off = Math.atan2(player.x - tugged.at.x, player.z - tugged.at.z) - yaw; drag = { yaw: Math.atan2(Math.sin(off), Math.cos(off)), pitch: -pitch, k: 0 };
        // Calm: a third of a half turn at most.
        if (latest.calm) drag.yaw = Math.max(-1, Math.min(1, drag.yaw)); }
      yaw += drag.yaw * (tugged.turn - drag.k);
      pitch += drag.pitch * (tugged.turn - drag.k);
      drag.k = tugged.turn;
      // He sets off: the head goes with him, whoever holds the phone may look round again a moment later.
      const off = Math.atan2(player.x - tugged.at.x, player.z - tugged.at.z) - yaw;
      yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (latest.calm ? 0 : tugged.led) * (1 - Math.exp(-span * 6));
    }
    // M-184: they run out of the room, and look where they run.
    const fleeing = !latest.moment && latest.players.find((p) => p.character === me && p.flees);
    if (fleeing) yaw += wrapped(fleeing.yaw - yaw) * (1 - Math.exp(-span * 8));
    // M-129: down to the drum with their hand in it, and up again after the rat. They still look about, a little.
    const into = atIt ? (flowTick(state.tick, night) - atIt.since) / HZ : 0, bent = atIt && bentAt(into);
    if (atIt && bend.since !== atIt.since) Object.assign(bend, { since: atIt.since, down: 0, up: 0, yaw: wrapped(DRUM_LOOK.yaw - yaw), pitch: DRUM_LOOK.pitch - pitch, hit: false });
    if (bent) {
      yaw += bend.yaw * (bent.down - bend.down) + wrapped(VERMIN.after.yaw - DRUM_LOOK.yaw) * (bent.up - bend.up);
      pitch += bend.pitch * (bent.down - bend.down) - DRUM_LOOK.pitch * (bent.up - bend.up);
      Object.assign(bend, bent);
      if (bent.down === 1 && !bent.up) { yaw = DRUM_LOOK.yaw + clamp(wrapped(yaw - DRUM_LOOK.yaw), BENT.turn); pitch = DRUM_LOOK.pitch + clamp(pitch - DRUM_LOOK.pitch, BENT.nod); }
      if (into >= CUTS.leap + LANDS && !bend.hit) { bend.hit = true; navigator.vibrate?.([160, 40, 90]); }
    }
    // It ended before the rat was gone (the line dropped, act 3 began): the head comes up again by itself.
    if (!atIt && bend.down > bend.up) { const up = Math.min(bend.down - bend.up, span * 2.5); pitch -= DRUM_LOOK.pitch * up; bend.up += up; }
    const stoop = bent ? bent.down * (1 - bent.up) : 0;
    const own = { x: gaze.atX, y: EYE_HEIGHT + (SEAT.eyes - EYE_HEIGHT) * lowness(now) + onCase(player, state.closed), z: gaze.atZ, yaw, pitch };
    // (Closer still while they search.)
    if (stoop) { const lean = leanAt(into); own.x += (BENT.x + lean - own.x) * stoop; own.y += (BENT.y - lean - own.y) * stoop; own.z += (BENT.z - own.z) * stoop; }
    // His check of this very place: the head follows his to the crack.
    const at = latest.sebi?.check, near = hidden && at && at.phase !== 'coming' && at.spot === hidden ? state.sebi : undefined;
    const den = away.frame(roundNow(), ghost ? undefined : hidden, world.nook, own,
      { calm: !!latest.calm, held, gone: ghost, sebi: near && (world.sebi?.headPoint(hisHead) ?? { x: near.x, z: near.z }), steady: omens.atCrack, pinned: latest.act === 3 && held && !gripped && !black && !latest.sebi?.flung });
    world.hide(den.nook, omens.torn ? 0 : den.cover, { spot: hidden, calm: !!latest.calm, shut: omens.slammed });
    if (ghost) {
      const { x, z, tx, tz } = feedView(feeds[feed], latest.act, !!latest.stairs);
      camera.position.set(x, CAMERA.height, z);
      camera.lookAt(tx, CAMERA.aimHeight, tz);
    } else {
      // A leaf 2 cm from the eye must not be cut open.
      const cut = den.nook || atIt ? .01 : NEAR;
      if (camera.near !== cut) { camera.near = cut; camera.updateProjectionMatrix(); }
      // M-081: pulled down by the ear; then on the floor, and up from it.
      const pull = den.nook ? 0 : see.pull;
      // M-102: on the steps, and a storey apart from the others.
      camera.position.set(den.view.x, den.view.y - FLOOR.sink * pull + heightOn(player, state.stairs, me), den.view.z);
      if (see.down) { const lie = floorEye(player); camera.position.lerp(low.set(lie.x, lie.y, lie.z), see.down); }
      const mild = latest.calm ? PULLED.calm : 1, aside = tugged ? (PULLED.roll * tugged.pull * mild + PULLED.tug * tugged.tug) * Math.PI / 180 : 0;
      if (tugged) {
        const dx = tugged.at.x - player.x, dz = tugged.at.z - player.z, by = PULLED.near * mild * (tugged.pull + tugged.tug * .3) / (Math.hypot(dx, dz) || 1);
        camera.position.x += dx * by; camera.position.z += dz * by;
      }
      const push = tilt.at(now), jolt = blood.shake(roundNow()), hit = !atIt || latest.calm ? 0 : flinchAt(into);
      camera.rotation.set(den.view.pitch * (1 - see.down) + push.pitch + jolt.pitch + hit, den.view.yaw, push.roll + jolt.roll + aside + FLOOR.pull * pull + FLOOR.roll * see.down, 'YXZ');
    }
    // M-208: at the dial they see her set from close by.
    const close = dial.frame(camera, span, pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft'), !!shot || ghost || held || !!hidden || !!gripped);
    updateAim(player, now);
    if (byWheel && wheel.over(performance.now())) { release(); pin = undefined; send(); }
    valve();
    if (shot) { world.hide(undefined, 0, { spot: undefined, calm: true, shut: false }); aimFilm(camera, shot); }
    world.look(shot);
    world.view(camera.position, ghost ? undefined : shot ? Math.atan2(shot.x - shot.tx, shot.z - shot.tz) : close ? GRANNY.set.yaw : den.view.yaw, shot ? 0 : den.view.pitch);
    drawSlow(reel.lag, () => world.update(reel.state, shot ? undefined : me, throat.eye, played ? reel.tick : undefined));
    if (latest.finale && carrying === 'thermostat' && !shot && !ghost && !held) world.inHand(camera, aiming);
    const facing = !shot && throat.look(camera, throat.eye && world.grannyHead(hisHead));
    if (facing) ({ yaw, pitch } = facing);
    const guest = black ? undefined : world.warm();
    if (guest) world.scene.add(guest);
    omens.frame(roundNow(), { x: player.x, z: player.z, yaw }, latest, held, !!hidden, den.nook?.kind);
    if (!ghost) shades.frame(roundNow(), { x: player.x, z: player.z, yaw }, latest.closed, !held && !hidden && latest.phase === 'playing' && latest.sebi?.cycle?.phase !== 'hunt');
    if (ghost || held || blind()) fingers.clear(); else fingers.frame(roundNow(), yaw, !hidden && !pc.open && !snatched() && !leaf.open && !drawing.open && !dial.open && !latest.paused && latest.sebi?.target !== me);
    tone(renderer);
    // M-105: over their own face, on floor 3.
    const taken = blind() || snatched() || pollOpen || pad.open || drawing.open || dial.open || sheetOpen || leaf.open || pc.open || held || !!hidden || announcer.open;
    crawl.frame(camera, night / 1000, { brush: brush && { on: !brush.end && state.tick - brush.since > HZ, left: 1 - brush.bar }, puzzle: latest.stairs?.floor === 3 && latest.phase === 'playing' && !latest.noScares && !ghost ? latest.stairs.puzzle : undefined, tall: latest.moment?.kind === 'chase' && latest.moment.id === 'roachman', eye: { x: player.x, z: player.z, yaw },
      free: !taken && !black && !den.nook && !latest.paused && latest.sebi?.target !== me && !(latest.stairs?.mistake?.kind === 'lock' && latest.tick - latest.stairs.mistake.tick < RATS.darkTicks) });
    if (black) { renderer.clear(); drawn = 0; } else if (look3d) { look3d.draw(); if (shows) renderer.clear(); drawn = 0; } else {
      // M-203: without what stands behind the walls (a film's camera and a ghost go through them).
      if (!shot && !ghost) world.cull(camera);
      try { renderer.render(world.scene, camera); } finally { world.uncull(); }
    }
    guest?.removeFromParent();
    if (!black) { const floor = latest.stairs?.puzzle; const act = mine ? mine.act : undefined, swung = act?.do === 'smash' ? act.tick : undefined; if (swung !== undefined && swung !== smashed) hand.strike(now); smashed = swung; hand.aimed = selected?.kind === 'ice'; hand.hold(shot || ghost || hidden || held ? undefined : hammerOf(latest.red) === me ? 'ciocan' : picked !== undefined ? pocket[picked] : floor?.kind === 'lamp' && !floor.open && floor.handle.by === me ? 'clanta' : undefined, now); hand.raise(latest.items?.tune?.by === me); }
    if (!black && !close) hand.draw(renderer, camera, now, !!(wish.x || wish.z), latest.dark.includes(roomAt(player) ?? ''));
    if (!black) wool.draw(renderer, now);
    blood.draw(renderer, night, see);
    if (eyes && shows !== drawn > 0) { shows = drawn > 0; renderer.domElement.style.visibility = shows ? '' : 'hidden'; }
  };
  // M-203: the same loop with a watch on it (?lag=1).
  let probed = 0;
  const timed = !lagview ? loop : (now: number) => {
    const from = performance.now();
    try { loop(now); } finally {
      if (upright() || document.hidden) lagview!.rest();
      else {
        const { info } = main as WebGLRenderer, moment = latest.moment;
        lagview!.frame(now, performance.now() - from, { room: latest.stairs ? 'etaj ' + latest.stairs.floor : roomAt(camera.position) ?? '-', act: latest.act, ...(moment ? { moment: 'id' in moment ? moment.kind + ' ' + String(moment.id) : moment.kind } : {}) },
          { programs: info.programs?.length ?? 0, textures: info.memory.textures, geometries: info.memory.geometries, calls: info.render.calls, triangles: info.render.triangles });
      }
      if (now - probed > 2000) { probed = now; const sent = performance.now(); socket.emit('probe', () => lagview!.ping(performance.now() - sent)); }
    }
  };
  // M-062: not while the shaders of a laptop that came back are built: that shows and hides everything there is.
  if (stage && !stage.done) void stage.ready.then(() => { if (!disposed) main.setAnimationLoop(timed); }, () => {});
  else main.setAnimationLoop(timed);
  return { update: receive, /** M-044: the menu's list of pages changed. */ pages: () => sheet.refresh(), dispose(final?: Snapshot) {
    disposed = true;
    turning?.();
    // A round played (won, lost or left): no first-round hints from now on (review M-030: a loss never reached here).
    try { localStorage.setItem('played', '1'); } catch { /* private mode */ }
    clearTimeout(tipTimer);
    clearTimeout(drunkTimer);
    adita?.leave();
    if (told) notice.textContent = '';
    online = false;
    controller.abort();
    socket.off('disconnect', offline);
    socket.off('sting', sting);
    socket.off('omen', omen);
    socket.off('shade', shade);
    shades.clear();
    omens.dispose();
    muffle(1);
    clearTimeout(waiting);
    clearTimeout(steady);
    clearTimeout(keyTimer);
    snow.dispose();
    socket.off('lecture', preach);
    socket.off('page', read);
    sermon.dispose();
    ballot.dispose();
    moment.dispose();
    choices.dispose();
    pad.dispose();
    drawing.dispose();
    dial.dispose();
    announcer.dispose();
    leaf.dispose();
    pc.dispose();
    wool.dispose();
    blood.dispose();
    gloom.stop();
    beating.cancel(); chase.dispose(); breeze.dispose(); sax.quiet(); eerie.dispose(); house.dispose(); backdrop.dispose(); pulse.rest();
    itself.dispose();
    fingers.clear();
    carol.dispose();
    carolers.dispose();
    bunica.dispose();
    tvSound.dispose();
    chatter.dispose();
    // On a win his last line is still said over the result screen.
    if (final) voice.finish(final); else voice.dispose();
    clearInterval(interval);
    observer.disconnect();
    void main.setAnimationLoop(null);
    heardFrom({ ...ear }, latest.closed);
    outline.dispose();
    people.dispose();
    hand.dispose();
    stage?.leave();
    light?.leave();
    look3d?.dispose();
    world.dispose();
    if (eyes) { dropStage(); closeGpu(); }
    freeCast();
    renderer.dispose();
    // M-123: every try has a renderer of its own; the browser keeps only so many contexts.
    renderer.forceContextLoss();
    unhook?.();
    leave();
  } };
}
