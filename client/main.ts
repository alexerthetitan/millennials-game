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
import { helpButton, helpSheet, setCalm, setPages, type Sheet } from './help.ts';
import { device, force, forced, watchInput } from './device.ts';
import { app, avatar, brandLogo, chevron } from '../shared/lobby.ts';
import { CHARACTERS, COLORS, type Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { connect } from '../shared/connection.ts';
import { standStill } from '../shared/sound.ts';
import { loading, pause as paused, ro } from '../shared/strings.ro.ts';
import { dropPreloaded, preloadApartment } from '../shared/level/model.ts';
import { howTo } from '../shared/howto.ts';
import { itemIcons } from '../shared/items/models.ts';
import { apartmentSources } from '../shared/level/sources.ts';
import { useLayout } from '../shared/level/layout.ts';

app.innerHTML = `<section class="phone"><img class="brand" alt=""><div id="panel"></div><p role="alert" id="error"></p></section>`;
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
// localStorage survives closing the tab or the Home Screen app, so a relaunch rejoins the same seat.
const saved = {
  room: () => localStorage.getItem('room') ?? '',
  token: (room: string) => localStorage.getItem('token-' + room),
  keep(room: string, token: string) {
    for (const key of Object.keys(localStorage)) if (key.startsWith('token-') && key !== 'token-' + room) localStorage.removeItem(key);
    localStorage.setItem('room', room);
    localStorage.setItem('token-' + room, token);
  },
  forget() { localStorage.removeItem('room'); },
};
const awake = keepAwake();
connect((socket) => {
  let code = saved.room();
  let me: Character | null = null;
  let receive: ReturnType<typeof play> | undefined;
  let relabel = () => {};
  // What the player really uses decides the layout, until the round starts.
  watchInput(() => { relabel(); if (code) socket.emit('device', device()); });
  function showForm() {
    showLogo(false);
    shown = '';
    panel.innerHTML = `<form><label for="code">${ro.code}</label>
      <input id="code" maxlength="4" autocapitalize="characters" spellcheck="false" autocomplete="off">
      <button class="tape" disabled>${ro.join} ${chevron}</button><p>${ro.wifi}</p>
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
        if (receive) { location.reload(); return; }
        if (!app.contains(lobby)) app.replaceChildren(lobby);
        code = '';
        showForm();
        // A remembered code from an old server is not the player's mistake.
        error.textContent = remembered && result.error === 'wrongCode' ? '' : ro.errors[result.error];
        return;
      }
      me = result.character;
      code = value;
      awake.start();
      showLogo(true);
      socket.emit('device', device());
      adita?.announce();
      saved.keep(code, result.token);
      error.textContent = '';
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
    for (const button of buttons) button.onclick = () => { wish = button.dataset.pick as Character; error.textContent = ''; mark(); };
    enter.onclick = () => {
      const key = wish;
      if (!key) return;
      socket.emit('pick', key, (result) => {
        if (result.ok) me = key;
        error.textContent = result.ok ? '' : ro.errors[result.error];
      });
    };
    mark();
  }

  // M-030 step 11: the loading screen. The how-to pages (short, paged on this phone); the flat loads meanwhile and
  // READY lights once it has. A READY lost in a reconnect is said again.
  let loaded: Promise<unknown> | undefined;
  let percent = 0;
  let pressed = false;
  let pager: ReturnType<typeof howTo> | undefined;
  /** Each loading screen's own callbacks: an older one's late progress or end is ignored. */
  let generation = 0;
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
      press.onclick = () => { pressed = true; paint(); socket.emit('ready'); };
    }
    const sources = apartmentSources('phone');
    if (!loaded) {
      percent = 0;
      pressed = false;
      const mine = ++generation;
      // The bag's pictures are drawn here too, not in the round's first second.
      void itemIcons();
      // M-031: Sebi's model downloads on the loading screen too.
      void prefetchSebi('phone').catch(() => {});
      // M-038: and the players', their own too (the bathroom mirrors).
      for (const player of state.players) void prefetchPlayer(player.character, 'phone').catch(() => {});
      // No packed flat (a dev checkout): nothing to wait for. A failed load lights the button too (the round keeps
      // the blockout, as before). Back to the lobby and START again: the same load carries on (preloadApartment
      // hands it back with this screen's progress).
      loaded = sources ? preloadApartment('phone', sources, (done) => {
        if (mine === generation) { percent = Math.min(99, Math.round(done * 100)); paint(); }
      }).catch((e: unknown) => console.warn('apartment: preload failed', e)) : Promise.resolve();
      void loaded.then(() => { if (mine === generation) { percent = 100; paint(); socket.emit('loaded'); } });
    }
    // A READY the server has not got (a reconnect lost it): said again on every such state (it ignores repeats).
    if (pressed && !ready && percent >= 100) socket.emit('ready');
    // The same for "loaded", which the TV shows as "apasă READY".
    if (percent >= 100 && !state.players.find((p) => p.character === character)?.loaded) socket.emit('loaded');
    paint();
    function paint() {
      const b = panel.querySelector<HTMLButtonElement>('.loading-phone .ready');
      if (!b) return;
      const waiting = pressed || ready;
      b.disabled = waiting || percent < 100;
      b.classList.toggle('waiting', waiting);
      b.style.setProperty('--done', `${percent}%`);
      b.querySelector('span')!.textContent = waiting ? loading.waitOthers : percent < 100 ? loading.readying(percent) : loading.ready;
    }
  }

  // M-030 step 4: "Ieși din cameră". The lobby frees the character at once (the server forgets the seat); in a round the
  // seat waits as for a dropped phone, and the saved token brings the player back to it with the same code.
  function quit() {
    socket.emit('quit');
    awake.stop();
    receive?.dispose();
    receive = undefined;
    sober();
    dropPreloaded();
    generation++;
    loaded = undefined;
    saved.forget();
    code = '';
    me = null;
    lobbyHelp?.close();
    afterHelp?.close();
    pages = 0;
    setPages([]);
    lobbyButton.hidden = true;
    if (!app.contains(lobby)) app.replaceChildren(lobby);
    showForm();
  }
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

  socket.on('connect', () => code ? join(code, true) : showForm());
  // M-039: Adiță's face and sounds, from the round to the recap after a win (the fourth ending comes there).
  let adita: AditaShow | undefined;
  function sober() { adita?.dispose(); adita = undefined; }
  let calm = false, over = false;
  socket.on('scare', (plan) => { if (over) adita?.encore(plan, calm); });
  // The furniture layout (M-025) comes first on connection. A new one saved mid-round (the TV's F2 editor, dev only):
  // this phone's flat was built with the old one, so the page starts again (it rejoins the same seat).
  socket.on('layout', (layout) => {
    if (useLayout(layout) && receive) location.reload();
  });
  // The round stands still: the TV paused it (M-046), or is in the F2 editor. Nothing under this takes a tap meanwhile.
  const pause = document.createElement('div');
  pause.className = 'paused';
  pause.hidden = true;
  pause.append(document.createElement('p'));
  document.body.append(pause);
  socket.on('state', (state) => {
    // The editor may be open outside a round too: then it only says so, and the phones go on.
    const round = state.phase === 'playing';
    standStill(!!state.paused && round);
    pause.classList.toggle('through', !round);
    pause.hidden = !state.paused || !code;
    pause.classList.toggle('menu', state.paused === 'menu');
    pause.classList.toggle('horror', state.act === 3);
    pause.firstElementChild!.textContent = state.paused === 'menu' ? paused.title : ro.paused;
    if (!code) return;
    // Out of the loading screen: a round takes the flat loaded ahead (play.ts); anything else lets it go.
    if (state.phase !== 'loading' && loaded) {
      // Back in the lobby the load carries on for the next START; leaving the room (quit) lets it go.
      generation++;
      loaded = undefined;
      pager?.dispose();
      pager = undefined;
    }
    setCalm(calm = !!state.calm);
    over = state.phase === 'won';
    if (state.phase === 'playing') {
      if (!me) { app.innerHTML = `<h1>${ro.errors.started}</h1>`; return; }
      if (!receive) {
        socket.emit('device', device());
        lobbyHelp?.close();
        adita ??= createAditaShow({ profile: 'phone', tell: (ready) => socket.emit('adita', ready) });
        receive = play(app, socket, me, state, device(), quit, adita);
      } else receive.update(state);
      return;
    }
    receive?.dispose(state.phase === 'won' ? state : undefined);
    receive = undefined;
    if (!over) sober();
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
