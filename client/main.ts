import { askMotion } from './still.ts';
import { createAditaShow, type AditaShow } from '../shared/adita/show.ts';
import { prefetchPlayer } from '../shared/players/models.ts';
import { prefetchSebi } from '../shared/sebi/rig.ts';
import { heatLogo, resultScreen } from '../shared/levels.ts';
import '../shared/lobby.css';
import './style.css';
import './glass.css';
import './page.css';
import { setupInstall } from './install.ts';
import { play } from './play.ts';
import { keepAwake } from './awake.ts';
import { noZoom } from './zoom.ts';
import { helpButton, helpSheet, setCalm, setPages, type Sheet } from './help.ts';
import { device, force, forced, watchInput } from './device.ts';
import { closeGpu, decideAgain, failed, gpu as gpuNow, gpuKnown, graphics, openGpu } from './graphics.ts';
import type { Eyes } from '../shared/gpu/eyes.ts';
import { buildAhead, buildLight, dropLight, dropStage, hasLight, hasStage, staleStage } from './stage.ts';
import { app, avatar, brandLogo, chevron } from '../shared/lobby.ts';
import { CHARACTERS, COLORS, type Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { connect, newPage } from '../shared/connection.ts';
import { standStill } from '../shared/sound.ts';
import { expectMessage, openingScreen } from './message.ts';
import { createFilms } from './film.ts';
import { downloadGame } from './download.ts';
import { createSeat } from './seat.ts';
import { startSound } from './soundbutton.ts';
import { loading, pause as paused, ro } from '../shared/strings.ro.ts';
import { dropPreloaded, preloadApartment } from '../shared/level/model.ts';
import { howTo } from '../shared/howto.ts';
import { itemIcons } from '../shared/items/models.ts';
import { apartmentSources } from '../shared/level/sources.ts';
import { useLayout } from '../shared/level/layout.ts';

/** The longest a laptop's shaders may hold the loading screen; then they go on behind the round's own bar. */
const STAGE_MS = 60000;

app.innerHTML = `<section class="phone"><img class="brand" alt=""><div id="panel"></div><div id="download" hidden><span></span><i role="progressbar" aria-label="${ro.download.title}"></i></div><p role="alert" id="error"></p></section>`;
setupInstall(app.querySelector('.phone')!);
const panel = document.querySelector('#panel')!;
const brand = app.querySelector<HTMLImageElement>('.brand')!;
/** The whole game's logo until the player is in a room, then the logo of the room's game. */
function showLogo(inRoom: boolean) {
  brand.alt = inRoom ? ro.title : ro.brand;
  brand.src = inRoom ? heatLogo : brandLogo;
}
showLogo(false);
const error = document.querySelector('#error')!;

const lobby = app.firstElementChild!;
const saved = createSeat();
const awake = keepAwake();
noZoom();
startSound();
// M-181: a phone gets the whole game first; a laptop draws from other files, which come with the loading screen.
const box = document.querySelector<HTMLElement>('#download')!, bar = box.querySelector('i')!, line = box.querySelector('span')!;
// M-190: the files that did not come are asked for again by a tap, or when the network is back.
addEventListener('online', () => { void game?.then((it) => it?.retry()); });
box.onclick = () => { if (box.classList.contains('missing')) void game?.then((it) => it?.retry()); };
const mb = (bytes: number) => Math.round(bytes / 1e6);
const game = graphics() === 'full' ? undefined : downloadGame(({ done, total, stuck, over, missing, loose }) => {
  // It was all there already: nothing to say.
  if (over && !missing && box.hidden) return;
  box.hidden = false;
  box.classList.toggle('over', over && !missing);
  box.classList.toggle('missing', over && !!missing);
  const percent = over && !missing ? 100 : Math.min(99, Math.floor(done / total * 100));
  box.style.setProperty('--done', `${percent}%`);
  bar.setAttribute('aria-valuenow', String(percent));
  line.textContent = over ? missing ? ro.download.missing(missing) : loose ? ro.download.loose : ro.download.over : stuck ? ro.download.stuck : ro.download.now(mb(done), mb(total));
});
/** M-114: the TV's scenes, on this page. */
const films = createFilms();
connect((socket) => {
  let code = saved.room();
  let me: Character | null = null;
  let receive: ReturnType<typeof play> | undefined;
  /** M-203: the losing screen: whether this phone is ready for another try; the TV's button waits for it. */
  let another: { ready: boolean } | undefined;
  /** Which try the screen shows (snapshot.again). */
  let tries: number | undefined;
  let relabel = () => {};
  // What the player really uses decides the layout, until the round starts.
  watchInput(() => { relabel(); if (code) socket.emit('device', device()); });
  function showForm() {
    showLogo(false);
    shown = '';
    panel.innerHTML = `<form><label for="code">${ro.code}</label>
      <input id="code" maxlength="4" autocapitalize="characters" spellcheck="false" autocomplete="off">
      <button class="tape" disabled>${ro.join} ${chevron}</button>${import.meta.env?.VITE_ONLINE ? '' : `<p>${ro.wifi}</p>`}
      <button type="button" class="device"></button></form>`;
    const toggle = panel.querySelector<HTMLButtonElement>('.device')!;
    const label = () => {
      toggle.textContent = ro.device.label + ': ' + ro.device[device()] + (forced() ? '' : ' (' + ro.device.auto + ')');
    };
    // One switch, three positions: automatic → the other one → back to automatic.
    toggle.onclick = () => {
      force(forced() ? undefined : device() === 'phone' ? 'desktop' : 'phone');
      label();
    };
    relabel = label;
    label();
    const input = panel.querySelector('input')!;
    input.oninput = () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '');
      panel.querySelector('button')!.disabled = input.value.length !== 4;
    };
    panel.querySelector('form')!.onsubmit = (event) => {
      event.preventDefault();
      input.blur();
      join(input.value);
    };
  }

  function join(value: string, remembered = false) {
    socket.emit('join', value, saved.token(value), (result) => {
      if (!result.ok) {
        saved.forget();
        films.stop();
        if (receive) { location.reload(); return; }
        if (!app.contains(lobby)) app.replaceChildren(lobby);
        code = '';
        showForm();
        // A remembered code from an old server is not the player's mistake.
        error.textContent = remembered && result.error === 'wrongCode' ? '' : ro.errors[result.error];
        return;
      }
      ousted = false;
      me = result.character;
      code = value;
      awake.start();
      showLogo(true);
      socket.emit('device', device());
      adita?.announce();
      unsaved = saved.keep(code, result.token) ? '' : ro.unsaved;
      error.textContent = unsaved;
    });
  }

  /** What the panel shows: drawn again only when that changes (the faces are pictures; a redraw could also eat a tap). */
  let shown = '';
  /** The face tapped so far; "Intră în joc" takes it. */
  let wish: Character | undefined;
  function choose(state: Snapshot) {
    const free = CHARACTERS.filter((key) => !state.players.some((player) => player.character === key));
    if (wish && !free.includes(wish)) wish = undefined;
    const next = 'choose ' + free.join();
    if (next === shown && panel.querySelector('.choices')) return;
    shown = next;
    panel.innerHTML = `<h1>${ro.choose}</h1><div class="choices">${CHARACTERS.map((key) => `<button class="glass" data-pick="${key}"
      ${free.includes(key) ? '' : 'disabled'}>${avatar(key)}<b>${ro.characters[key]}</b><small></small></button>`).join('')}</div>
      <button class="tape enter">${ro.join} ${chevron}</button>`;
    const enter = panel.querySelector<HTMLButtonElement>('.enter')!;
    const buttons = [...panel.querySelectorAll<HTMLButtonElement>('[data-pick]')];
    const mark = () => {
      for (const button of buttons) {
        const mine = button.dataset.pick === wish;
        button.setAttribute('aria-pressed', String(mine));
        button.querySelector('small')!.textContent = button.disabled ? ro.takenLabel : mine ? ro.chosen : ro.empty;
      }
      enter.disabled = !wish;
    };
    for (const button of buttons) button.onclick = () => { wish = button.dataset.pick as Character; error.textContent = unsaved; mark(); };
    enter.onclick = () => {
      const key = wish;
      if (!key) return;
      askMotion();
      socket.emit('pick', key, (result) => {
        if (result.ok) me = key;
        error.textContent = result.ok ? unsaved : ro.errors[result.error];
      });
    };
    mark();
  }

  // M-030 step 11: the loading screen. The how-to pages (short, paged on this phone); the flat loads meanwhile and
  // READY lights once it has. A READY lost in a reconnect is said again.
  let loaded: Promise<unknown> | undefined;
  let percent = 0;
  let pressed = false;
  /** M-190: which loading screen all this is for: the one before may have gone by while the line was dead. */
  let load: number | undefined;
  let pager: ReturnType<typeof howTo> | undefined;
  /** M-076: the opening scene is on the TV. */
  let film: ReturnType<typeof openingScreen> | undefined;
  /** M-114: this page cannot play it: the words about it instead, from the newest state of it on. */
  let filmless = false, intro: { state: Snapshot; since: number } | undefined;
  function words() {
    filmless = true;
    const at = intro?.state.opening?.at;
    if (!intro || at === undefined) return;
    if (!film) { shown = ''; film = openingScreen(panel as HTMLElement); }
    film.update({ ...intro.state, opening: { ...intro.state.opening!, at: at + performance.now() - intro.since } });
  }
  /** Each loading screen's own callbacks: an older one's late progress or end is ignored. */
  let generation = 0;
  /** M-203: the round before its first second: a phone's flat is built from this one, also for another try. */
  let fresh: Snapshot | undefined, phase: Snapshot['phase'] | undefined;
  function showLoading(state: Snapshot, character: Character) {
    const ready = !!state.players.find((p) => p.character === character)?.ready;
    let button = panel.querySelector<HTMLButtonElement>('.loading-phone .ready');
    if (!button) {
      pager?.dispose();
      pager = howTo('phone', { laptop: device() === 'desktop', calm: !!state.calm });
      panel.innerHTML = `<div class="loading-phone"></div>`;
      const box = panel.querySelector('.loading-phone')!;
      box.append(pager.element);
      pager.element.querySelector('.howto-nav')!.insertAdjacentHTML('beforeend', `<button class="tape ready" disabled><span></span></button>`);
      button = box.querySelector<HTMLButtonElement>('.ready')!;
      const press = button;
      press.onclick = () => { pressed = true; expectMessage(); paint(); socket.emit('ready', load); };
    }
    if (!loaded || state.load !== load) {
      load = state.load;
      if (decideAgain() || staleStage(state, character)) { dropPreloaded(); dropStage(); closeGpu(); }
      if (graphics() === 'full') dropLight();
      fresh = state;
      const full = graphics() === 'full', files = full ? 'tv' : 'phone', sources = apartmentSources(files);
      percent = 0;
      pressed = false;
      const mine = ++generation;
      // The bag's pictures are drawn here too, not in the round's first second.
      void itemIcons(files);
      // M-031: Sebi's model downloads on the loading screen too.
      void prefetchSebi(files).catch(() => {});
      // M-038: and all four, played or not (M-200), their own too (the bathroom mirrors).
      for (const who of CHARACTERS) void prefetchPlayer(who, files).catch(() => {});
      // No packed flat (a dev checkout): nothing to wait for. A failed load lights the button too (the round keeps
      // the blockout, as before). Back to the lobby and START again: the same load carries on (preloadApartment
      // hands it back with this screen's progress).
      const progress = (done: number) => { if (mine === generation) { percent = Math.min(99, Math.round(done * 100)); paint(); } };
      // How long a laptop's shaders take nobody can say: the bar slows down towards the end, and never holds the room for good.
      const build = (eyes?: Eyes) => {
        const from = performance.now(), creep = setInterval(() => progress(1 - .6 * Math.exp((from - performance.now()) / 9000)), 250);
        // M-203: a phone's too (stage.ts), and Adiță's face and sounds.
        const built = eyes ? buildAhead(eyes, state, character).ready : phoneReady(state, character);
        return Promise.race([built, new Promise((done) => setTimeout(done, STAGE_MS))]).finally(() => clearInterval(creep));
      };
      loaded = sources ? openGpu().then((gpu) => {
        if (gpu === 'closed') return;
        if (gpu && gpu === gpuNow() && hasStage(gpu)) return build(gpu);
        if (!full && hasLight(state, character)) return build();
        return preloadApartment(files, sources, (done) => progress(gpu || !full ? done * .4 : done), { eyes: full, kit: gpu?.kit }).then(() => {
          if (!full && mine === generation && !receive) return build();
          // Left meanwhile, started again (that loading builds it, for whoever plays now), or in the round already.
          if (gpu && gpu === gpuNow() && mine === generation && !receive) return build(gpu);
        });
      }).catch((e: unknown) => {
        console.warn('apartment: preload failed', e);
        // M-062: the detailed files did not come: the light ones, before the round starts.
        const light = full && mine === generation ? apartmentSources('phone') : undefined;
        if (!light) return;
        failed();
        dropStage();
        closeGpu();
        return Promise.all([preloadApartment('phone', light, progress), prefetchSebi('phone'), ...CHARACTERS.map((who) => prefetchPlayer(who, 'phone'))]).then(() => mine === generation && !receive ? build() : undefined).catch((again: unknown) => console.warn('apartment: preload failed', again));
      }) : Promise.resolve();
      void loaded.then(() => { if (mine === generation) { percent = 100; paint(); socket.emit('loaded', load); } });
    }
    // A READY the server has not got (a reconnect lost it): said again on every such state (it ignores repeats).
    // The same for "loaded", which the TV shows as "apasă READY": first, or the READY does not count.
    if (percent >= 100 && !state.players.find((p) => p.character === character)?.loaded) socket.emit('loaded', load);
    if (pressed && !ready && percent >= 100) socket.emit('ready', load);
    paint();
    function paint() {
      const b = panel.querySelector<HTMLButtonElement>('.loading-phone .ready');
      if (!b) return;
      const waiting = pressed || ready;
      b.disabled = waiting || percent < 100;
      b.classList.toggle('waiting', waiting);
      b.style.setProperty('--done', `${percent}%`);
      b.querySelector('span')!.textContent = waiting ? state.players.filter((p) => p.connected).length > 1 ? loading.waitOthers : loading.starting : percent < 100 ? loading.readying(percent) : loading.ready;
    }
  }

  // M-030 step 4: "Ieși din cameră". The lobby frees the character at once (the server forgets the seat); in a round the
  // seat waits as for a dropped phone, and the saved token brings the player back to it with the same code.
  /** This page is on the screen, or is again. */
  const seen = () => new Promise<void>((done) => {
    const look = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', look); done(); };
    document.addEventListener('visibilitychange', look);
    look();
  });
  function phoneReady(state: Snapshot, who: Character) {
    const it = buildLight(state, who), transcoder = apartmentSources('phone')?.transcoder;
    return it?.guests.then(() => { if (transcoder && me && !receive && hasLight(state, who)) return show().prime(transcoder); }).catch((e: unknown) => console.warn('graphics: not built ahead', e));
  }
  function quit() {
    socket.emit('quit');
    out();
    saved.forget();
    showForm();
  }
  /** Nothing of the room is left on this page. */
  function out() {
    films.stop();
    awake.stop();
    coming = undefined;
    receive?.dispose();
    receive = undefined;
    sober();
    dropPreloaded();
    dropStage();
    dropLight();
    closeGpu();
    fresh = undefined;
    generation++;
    loaded = undefined;
    film?.dispose();
    film = undefined;
    code = '';
    me = null;
    lobbyHelp?.close();
    afterHelp?.close();
    pages = 0;
    setPages([]);
    lobbyButton.hidden = true;
    if (!app.contains(lobby)) app.replaceChildren(lobby);
  }
  // M-190: this player goes on in another tab: here nothing answers any more, so the page says so, and takes them back only when asked.
  let ousted = false;
  /** What stays under everything while this phone cannot keep its seat. */
  let unsaved = '';
  function elsewhere() {
    showLogo(false);
    error.textContent = '';
    shown = '';
    panel.innerHTML = `<div class="mine glass elsewhere"><p>${ro.elsewhere}</p><button class="tape">${ro.playHere}</button></div>`;
    panel.querySelector('button')!.onclick = () => join(saved.room());
  }
  socket.on('replaced', () => { ousted = true; out(); elsewhere(); });
  // The lobby's own menu (how to play, controls, leave), once joined.
  let lobbyHelp: Sheet | undefined;
  const lobbyButton = helpButton(() => {
    lobbyHelp ??= helpSheet(lobby as HTMLElement, { desktop: device() === 'desktop', inRound: false, onQuit: quit });
    lobbyHelp.open();
  });
  lobbyButton.classList.add('lobby-help');
  lobbyButton.hidden = true;
  lobby.append(lobbyButton);

  // M-044: the result screen's own menu: the pages found so far are read again there. It stays while the screen under it
  // is drawn anew.
  const after = document.createElement('div');
  after.className = 'phone after';
  let afterHelp: Sheet | undefined;
  let pages = 0;
  const afterButton = helpButton(() => {
    afterHelp ??= helpSheet(after, { desktop: device() === 'desktop', inRound: false, onQuit: quit });
    afterHelp.open(pages ? 'pages' : undefined);
  });
  afterButton.classList.add('lobby-help');
  after.append(afterButton);
  socket.on('pages', (texts) => {
    pages = texts.length;
    setPages(texts);
    for (const menu of [lobbyHelp, afterHelp, receive && { refresh: receive.pages }]) menu?.refresh();
  });

  socket.on('connect', () => ousted ? elsewhere() : code ? join(code, true) : showForm());
  // M-190: the server was started again under this page (another evening, a new build): its files may be gone, so the page comes anew first.
  let run: string | undefined;
  socket.on('run', (id) => {
    if (run && run !== id) void newPage();
    run = id;
  });
  // M-039: Adiță's face and sounds.
  let adita: AditaShow | undefined;
  function sober() { adita?.dispose(); adita = undefined; }
  const show = () => adita ??= createAditaShow({ profile: graphics() === 'full' ? 'tv' : 'phone', phone: true, tell: (ready) => socket.emit('adita', ready) });
  // The furniture layout (M-025) comes first on connection. A new one saved mid-round (the TV's F2 editor, dev only):
  // this phone's flat was built with the old one, so the page starts again (it rejoins the same seat).
  socket.on('layout', (layout) => {
    if (useLayout(layout) && receive) location.reload();
  });
  /** The newest state of a round this page is still getting ready for. */
  let coming: Snapshot | undefined;
  function begin(state: Snapshot, who: Character) {
    socket.emit('device', device());
    lobbyHelp?.close();
    receive = play(app, socket, who, state, device(), quit, show(), graphics() === 'full');
  }
  // The round stands still: the TV paused it (M-046), or is in the F2 editor. Nothing under this takes a tap meanwhile.
  const pause = document.createElement('div');
  pause.className = 'paused';
  pause.hidden = true;
  pause.append(document.createElement('p'));
  document.body.append(pause);
  socket.on('state', (state) => {
    // The editor may be open outside a round too: then it only says so, and the phones go on.
    const round = state.phase === 'playing', was = phase;
    phase = state.phase;
    void game?.then((it) => { if (it) it.calm = round; });
    standStill(!!state.paused && round);
    pause.classList.toggle('through', !round);
    pause.hidden = !state.paused || !code;
    pause.classList.toggle('menu', state.paused === 'menu');
    pause.classList.toggle('horror', state.act === 3);
    pause.firstElementChild!.textContent = state.paused === 'menu' ? paused.title : ro.paused;
    if (!code) return;
    // Out of the loading screen: a round takes the flat loaded ahead (play.ts); anything else lets it go.
    if (state.phase !== 'intro') { film?.dispose(); film = undefined; filmless = false; intro = undefined; }
    else intro = { state, since: performance.now() };
    // M-076: what was loaded waits for the end of the opening scene.
    if (state.phase !== 'loading' && state.phase !== 'intro' && loaded) {
      // Back in the lobby the load carries on for the next START; leaving the room (quit) lets it go.
      generation++;
      loaded = undefined;
      pager?.dispose();
      pager = undefined;
    }
    setCalm(!!state.calm);
    if (me) films.ahead(state);
    if (state.phase !== 'lost') another = undefined;
    if (state.phase === 'playing') {
      afterHelp?.close();
      // M-123: asleep through the whole losing screen: what this page still shows is another try.
      if (receive && state.again !== tries) { receive.dispose(); receive = undefined; }
      tries = state.again;
      films.update(state);
      if (!me) { app.innerHTML = `<h1>${ro.errors.started}</h1>`; return; }
      if (!receive) {
        // M-062: a laptop that comes back into a round: its renderer first (moments), then the round, from the state of then.
        coming = state;
        if (!gpuKnown()) { void openGpu().then((gpu) => { const now = coming; if (gpu !== 'closed' && now && me && !receive) begin(now, me); }); return; }
        begin(state, me);
      } else receive.update(state);
      return;
    }
    coming = undefined;
    // M-114: his last lines are in the film.
    const played = !!receive;
    receive?.dispose(state.phase === 'won' && !state.film ? state : undefined);
    receive = undefined;
    // (M-203: on the loading screen his face is made ready.)
    if (played || !['loading', 'intro', 'lost'].includes(state.phase)) sober();
    if (state.phase === 'won' || state.phase === 'mode' || state.phase === 'lobby' && was === 'lost') dropLight();
    // M-203: they may try again in a moment: the phone's flat is built anew behind the losing screen, once its film is on.
    if (state.phase === 'lost') {
      if (!another) {
        const mine: { ready: boolean } = another = { ready: true };
        if (me && graphics() === 'light') {
          // (M-206: a page that was loaded again in the round has none from before it: as the flat is now.)
          const from: Snapshot = fresh ?? { ...state, phase: 'loading' }, who = me, now = generation, still = () => me === who && another === mine && now === generation && !receive;
          mine.ready = false;
          // M-206: a page that nobody looks at builds nothing, and says so only once it has: the TV waits for it 10 s at most.
          setTimeout(() => void seen().then(() => still() ? phoneReady(from, who) : undefined).then(() => { mine.ready = true; if (another === mine) socket.emit('loaded'); }), 1500);
        }
      }
      // (Said again after a reconnect.)
      if (another.ready && me && !state.players.find((p) => p.character === me)?.loaded) socket.emit('loaded');
    }
    films.update(state, words);
    if (state.phase === 'won' || state.phase === 'lost') {
      // The open menu stays in place (its scroll, a tap on its way) when only the screen under it changes.
      const screen = resultScreen(state);
      if (after.parentNode === app) for (const old of [...app.childNodes]) { if (old !== after) old.remove(); }
      else app.replaceChildren(after);
      app.prepend(screen);
      return;
    }
    afterHelp?.close();
    if (!app.contains(lobby)) app.replaceChildren(lobby);
    lobbyButton.hidden = false;
    if (state.phase === 'loading' && me) { showLoading(state, me); return; }
    if (state.phase === 'intro' && me) {
      lobbyHelp?.close();
      // Until it begins on the TV the loading screen stays.
      if (filmless) words();
      return;
    }
    if (!me) {
      if (state.phase === 'lobby') choose(state);
      else panel.textContent = ro.waiting;
      return;
    }
    const next = 'mine ' + me;
    if (next === shown && panel.querySelector('.mine')) return;
    shown = next;
    panel.innerHTML = `<div class="mine glass">${avatar(me)}<h1 style="background:${COLORS[me]}">${ro.characters[me]}</h1><p>${ro.waiting}</p></div>`;
  });
});
