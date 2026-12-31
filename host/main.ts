import { prefetchPlayer } from '../shared/players/models.ts';
import { onTrouble } from '../shared/fetch-model.ts';
import { prefetchSebi } from '../shared/sebi/rig.ts';
import { celebrate } from './celebration.ts';
import { prefetchVideo } from './win/video.ts';
import { FILMED, LINES_AT, pickEnding, type Ending } from './win/timeline.ts';
import { lament, lossEnding, prefetchLoss } from './losing/flow.ts';
import { menuControls } from './menu.ts';
import type { Destination, Snapshot } from '../shared/protocol.ts';
import { progress } from './progress.ts';
import { heatLogo, levelScreen, resultScreen } from '../shared/levels.ts';
import '../shared/lobby.css';
import './style.css';
import { startMonitor } from './monitor.ts';
import { openingFlow } from './opening/flow.ts';
import { showRecap } from './recap.ts';
import { createRecorder } from './recorder.ts';
import { app, avatar, chevron, FACES } from '../shared/lobby.ts';
import { CHARACTERS, HZ } from '../shared/constants.ts';
import { FILM_SECONDS } from '../shared/film.ts';
import { connect, newPage } from '../shared/connection.ts';
import { ro, safety } from '../shared/strings.ro.ts';
import { roundTimeout } from '../shared/pause.ts';
import { pausePanel } from './pause.ts';
import { createWarning } from './warning.ts';
import { playIntro } from './intro.ts';
import { createSaxSound } from '../shared/saxsound.ts';
import { audio, onlyMusic, isOnlyMusic, MIX, createAmbience, createChase, createDraft, play as sound, preload, standStill } from '../shared/sound.ts';
import { chaseScore } from '../shared/chase.ts';
import { chaseOf } from '../shared/moment.ts';
import { createGrannySound } from '../shared/granny/sound.ts';
import { filmTime, snatching } from '../shared/snatch/story.ts';
import { bursting } from '../shared/reddoor/scene.ts';
import { roundNow } from '../shared/pause.ts';
import { createHauntedFilm } from '../shared/arcade/film.ts';
import { createSantasFilm } from '../shared/santas/film.ts';
import { holdToSkip, seen as watched } from './skip.ts';
import { createLids } from './lids.ts';
import { createVoice } from '../shared/voice.ts';
import { createChatter } from '../shared/chatter.ts';
import { lineSeconds } from '../shared/voice-lines.ts';
import { feedOf } from './chat.ts';
import { lateness } from '../shared/late.ts';
import { loadingScreen, modeScreen } from './stages.ts';
import { prefetchApartment } from '../shared/level/model.ts';
import { apartmentSources } from '../shared/level/sources.ts';

const lag = lateness();
import { cues, draftLevel } from '../shared/cues.ts';
import { useLayout } from '../shared/level/layout.ts';
import { createAditaShow, type AditaShow } from '../shared/adita/show.ts';
import { claims } from './claim.ts';

const check = `<svg viewBox="0 0 24 24" class="check" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="m7 12.5 3.4 3.4L17 9"/></svg>`;
/** What the player plays on, next to the name. */
const devices = {
  phone: '<svg viewBox="0 0 24 24" class="device" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
  desktop: '<svg viewBox="0 0 24 24" class="device" aria-hidden="true"><rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19.5h20"/></svg>',
};

app.innerHTML = `<section class="lobby">
  <div class="left">
    <img class="brand" src="${heatLogo}" alt="${ro.title}">
    <div class="ticket glass">
      <canvas id="qr" role="img" aria-label="${ro.scan}"></canvas>
      <div><h2>${ro.code}</h2><strong id="code"></strong><p>${ro.scanOr}<br><b id="url"></b></p></div>
    </div>
  </div>
  <div class="team glass">
    <header><h1>${ro.team}</h1><span id="count"></span></header>
    <div id="roster"></div>
    <p id="message" role="status">${ro.errors.needPlayer}</p>
    <button id="start" class="tape" disabled>${ro.start} ${chevron}</button>
    <button id="calm" type="button" role="switch" aria-checked="false"><i></i>${safety.calm}</button>
  </div>
</section>`;

function drawQr(matrix: string) {
  const canvas = lobby.querySelector<HTMLCanvasElement>('#qr')!;
  const rows = matrix.split('\n');
  const scale = 12;
  canvas.width = canvas.height = (rows.length + 8) * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#101b26';
  rows.forEach((row, y) => [...row].forEach((value, x) => {
    if (value === '1') ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
  }));
}

const lobby = app.firstElementChild!;
connect((socket) => {
  claims(socket);
  const start = document.querySelector<HTMLButtonElement>('#start')!;
  const message = document.querySelector('#message')!;
  let receive: ReturnType<typeof startMonitor> | undefined;
  /** M-123: the wall of the round just lost, for the next try: a new one takes half a minute. */
  let kept: typeof receive;
  const dropKept = () => { kept?.dispose(); kept = undefined; };
  /** Which try the wall shows (snapshot.again). */
  let tries: number | undefined;
  // GPU losses of the camera wall this round, and when the next start may happen (1 s, 2 s, 4 s ... 10 s apart).
  let losses = 0;
  // M-039: Adiță's face and sounds, kept from wall to wall.
  let adita: AditaShow | undefined;
  socket.on('connect', () => adita?.announce());
  let resumeAt = 0;
  const music = createAmbience();
  const chase = createChase(), breeze = createDraft(), sax = createSaxSound();
  // M-095: the eyes that open after the snatch.
  const wallBox = () => app.querySelector<HTMLElement>('.monitor') ?? app;
  const lids = createLids();
  let woke: number | undefined, bursts = false;
  // M-125: Marică's PC, on by itself.
  const haunted = createHauntedFilm(wallBox, { volume: MIX.haunted });
  // M-127: the film of the Santas, the same way.
  const carol = createSantasFilm(wallBox, { volume: MIX.film, size: 'tv' });
  let letGo: (() => void) | undefined;
  let filming = false;
  preload('powerCut', 'staticBurst', 'sebiGrowl', 'omenHit', 'scareHit', 'mirrorHit', 'lensHit', 'omenSlam', 'sebiBreath', 'ankleKick', 'heartbeat', 'saxTune1', 'saxTune2', 'saxSquawk', 'hammerBlow', 'hammerSmash', 'ghostPing', 'glitter', 'aria', 'burnt-alex', 'burnt-rada', 'burnt-marica', 'burnt-klax');
  let heard: Snapshot | undefined;
  // The TV says every line (it also shows it as a subtitle), a little under the phones.
  const bunica = createGrannySound({ positional: false });
  const voice = createVoice({ positional: false, volume: .7,
    onStart: (id, horror, seconds) => receive?.heard(id, horror, seconds) });
  // M-085: the players' own voices, from the rooms on the wall.
  const chatter = createChatter({ positional: false, volume: .7 });
  let lastWord: ReturnType<typeof setTimeout> | undefined;
  // Made at page start so its resume-on-first-key listeners are in place long before the sting.
  try { audio(); } catch { /* No audio on this page. */ }
  // M-025 step 0: F2 opens the furniture editor (dev only: the production build has no editor and no save).
  // The camera wall closes and the round stands still until F2 again; then the wall starts with the new layout.
  let editing = false;
  let closeEditor: (() => void) | undefined;
  if (import.meta.env.DEV) {
    addEventListener('keydown', (event) => {
      if (event.key !== 'F2' || event.repeat) return;
      event.preventDefault();
      if (editing) { closeEditor?.(); return; }
      editing = true;
      dropKept();
      receive?.dispose();
      receive = undefined;
      opening.drop();
      socket.emit('edit', true);
      void import('./editor.ts').then(({ openEditor }) => {
        if (!editing) return;
        closeEditor = openEditor(document.body, () => {
          editing = false;
          closeEditor = undefined;
          socket.emit('edit', false);
        }).close;
      }, (error: unknown) => {
        console.warn('editor: could not load', error);
        editing = false;
        socket.emit('edit', false);
      });
    }, true);
    // A dropped connection ends the server's pause: still editing after it comes back, so pause again.
    socket.on('connect', () => { if (editing) socket.emit('edit', true); });
  }
  // The furniture layout (M-025) comes first on connection; a change saved later restarts the camera wall with it.
  socket.on('layout', (layout) => {
    if (!useLayout(layout) || editing) return;
    // The next state builds it again with the new one.
    opening.drop();
    dropKept();
    receive?.dispose();
    receive = undefined;
  });
  socket.on('omen', (omen) => receive?.omen(omen));
  socket.on('shade', (shade) => receive?.shade(shade));
  // Whatever ends one of them would not reach this page.
  socket.on('disconnect', () => receive?.quiet());
  socket.on('sting', (_tick, still) => {
    sound('powerCut');
    if (!still) sound('staticBurst');
    receive?.sting(still);
  });
  const saved = progress();
  // M-028: the recap's moments, taken from the wall during each round.
  const recorder = createRecorder();
  let phase: Snapshot['phase'] = 'lobby';
  let cancelMovie: (() => void) | undefined;
  let result: Snapshot;
  /** M-037: how this win is shown (while its phase lasts). */
  let ending: Ending | undefined;
  /** M-083: how the round that was just lost is shown; undefined: only its recap. */
  let loss: ReturnType<typeof lossEnding>;
  /** M-114: the film of this result is over. */
  let recapped = false;
  /** M-190: dark, until a film that this page came too late for is over on the phones. */
  let awaited = false;
  /** M-203: since when the result has been on the screen. */
  let toldAt: number | undefined;
  function showResult(index: number) {
    cancelMovie = undefined;
    awaited = false;
    toldAt ??= performance.now();
    app.replaceChildren(resultScreen(result, navigate, (n) => socket.emit('again', n, () => {}), performance.now() - toldAt));
    focus(index);
  }
  function navigate(target: Destination) {
    socket.emit('navigate', target, (reply) => {
      if (!reply.ok) message.textContent = ro.errors[reply.error];
    });
  }
  // M-046: Esc or "Niveluri" in a round pauses it; the panel goes on or ends it. No round is lost to one key.
  const hold = () => { if (!editing) socket.emit('pause', true); };
  const pause = pausePanel(() => socket.emit('pause', false), () => navigate('select'));
  const focus = menuControls(app, () => {
    if (phase === 'playing') hold();
    else if (phase !== 'lobby') navigate(phase === 'select' || phase === 'loading' || phase === 'intro' ? 'lobby' : 'select');
  });
  // M-030 step 11: the mode was picked before the lobby, so START goes straight to the loading screen.
  start.onclick = () => navigate(1);
  // M-009 step 0: the warning before the first round, and the switch (the room's: every phone follows it).
  const warning = createWarning();
  // M-035: the studio's intro first; the warning waits for it.
  let seen: Snapshot['phase'] | undefined;
  const intro = playIntro(() => { if (seen) warning.update(seen); });
  const calm = lobby.querySelector<HTMLButtonElement>('#calm')!;
  calm.onclick = () => {
    const on = calm.getAttribute('aria-checked') !== 'true';
    saved.setCalm(on);
    socket.emit('calm', on);
  };
  let modes: HTMLElement | undefined;
  // M-076: the opening scene, on a wall that is built while the phones load.
  const opening = openingFlow(app, socket, (box, state, lost) => startMonitor(box, state, socket,
    { attempt: losses, recorder, opening: state.opening?.cast, lost }), () => { losses++; });
  let loader: ReturnType<typeof loadingScreen> | undefined;
  let seated = '';
  // M-101: the server was started again under this page (`npm run online`, then `npm run dev`): the files of the old build are gone, so
  // models would be missing. The new server has no round yet, nothing is lost.
  let run: string | undefined;
  socket.on('run', (id) => {
    if (run && run !== id) void newPage();
    run = id;
  });
  onTrouble((text) => socket.emit('trouble', text));
  socket.on('welcome', (code, url, qr) => {
    if (saved.restore()) socket.emit('restore');
    if (saved.calm()) socket.emit('calm', true);
    warning.room(code);
    lobby.querySelector('#code')!.textContent = code;
    lobby.querySelector('#url')!.textContent = url.replace(/^https?:\/\/|\/$/g, '');
    drawQr(qr);
  });
  socket.on('state', (state) => {
    const fresh = seen === undefined;
    seen = state.phase;
    // M-098: npm run online built this page: the players are not in this room. M-114: they hear the scenes on their own pages too.
    const over = state.phase === 'won' || state.phase === 'lost';
    if (!over) { recapped = false; toldAt = undefined; }
    // M-206: a page loaded again after the film goes straight to the result.
    const told = fresh && over && !state.film;
    if (told) recapped = true;
    // The round is over: what went on unheard is cut, not let out half-way.
    if (isOnlyMusic() && state.phase !== 'playing') { chase.set(0, .05); voice.hush(); chatter.quiet(); }
    onlyMusic(!!import.meta.env?.VITE_ONLINE && (state.phase === 'playing' || state.phase === 'intro' || over && !recapped));
    standStill(!!state.paused && state.phase === 'playing');
    pause(state.paused === 'menu', state.act === 3);
    if (state.phase === 'playing' || state.phase === 'intro') intro.end();
    if (!intro.playing) warning.update(state.phase);
    calm.setAttribute('aria-checked', String(!!state.calm));
    const oldIndex = state.phase !== 'playing' && phase === state.phase
      ? [...app.querySelectorAll('button:not(:disabled)')].findIndex((b) => b === document.activeElement) : 0;
    const newWin = state.phase === 'won' && phase !== 'won' && !told;
    // M-028: a round that just ended (won or lost) gets its recap; a new round starts a fresh recorder.
    const newEnd = (state.phase === 'won' || state.phase === 'lost') && phase === 'playing';
    if (state.phase === 'playing' && phase !== 'playing') {
      recorder.reset();
      void prefetchVideo();
      prefetchLoss(state.participants ?? state.players.map((player) => player.character), !!state.noScares || !!state.calm);
    }
    phase = state.phase;
    if (phase === 'playing') {
      adita ??= createAditaShow({ profile: 'tv', tell: (ready) => socket.emit('adita', ready) });
      state = adita.filter(state);
    } else if (phase !== 'lost') { adita?.dispose(); adita = undefined; }
    // M-123: he stays for the next try, but is not heard under the losing scene.
    else if (newEnd) adita?.leave();
    if (phase !== 'won' && phase !== 'lost' && cancelMovie) {
      cancelMovie();
      cancelMovie = undefined;
    }
    const late = lag(state.tick);
    haunted.update(state, late / 1000);
    carol.update(state, late / 1000);
    const film = haunted.on || carol.on;
    if (carol.on) letGo ??= holdToSkip('santas', () => socket.emit('santas', 'skip'));
    else if (letGo) { letGo(); letGo = undefined; if (carol.whole) watched.add('santas'); }
    if (film && !filming) { voice.hush(); chatter.quiet(); receive?.quiet(); music.stop(); }
    // M-160: nobody talks over the red door; and the dark at its end.
    const burst = bursting(state.moment), taken = state.stairs?.taken;
    if (burst && !bursts) { voice.hush(); chatter.quiet(); music.stop(); }
    bursts = burst;
    if (!taken) woke = undefined;
    else if (woke !== taken.tick) { woke = taken.tick; if (snatching(taken, state.tick)) lids.open(wallBox(), roundNow() - filmTime(taken, state.tick) * 1000 - late, !!state.calm || !!state.noScares); }
    if (phase !== 'playing') lids.stop();
    filming = film;
    if (late < 500 && heard && state.tick > heard.tick) for (const cue of cues(heard, state)) cue.wait ? roundTimeout(() => sound(cue.name, cue.volume * .6, undefined, cue.from), cue.wait * 1000) : sound(cue.name, cue.volume * .6, undefined, cue.from);
    heard = state;
    saved.observe(state.cleared);
    if (newWin) saved.record(state.recap?.stars);
    // Also on the result screen: his last line comes with the win.
    // M-037: the scene and the video say his lines themselves.
    if (newWin) {
      ending = pickEnding({ scene: !!receive?.filmReady(state.participants ?? [], true), video: true });
      if (ending !== 'drawn') voice.hush();
    } else if (state.phase !== 'won') ending = undefined;
    // M-083: so does the losing scene, and nobody else speaks over it.
    const who = state.participants ?? state.players.map((player) => player.character), spared = !!state.noScares;
    if (newEnd && state.phase === 'lost') {
      loss = lossEnding(!!receive?.filmReady(who, false), who, spared || !!state.calm);
      if (loss) voice.hush();
    } else if (state.phase !== 'lost') loss = undefined;
    // (M-206: nor over the result of a film that is over: his last line has been said.)
    if (!recapped && !loss && (!ending || ending === 'drawn')) voice.update(state);
    chatter.update(state, { on: (by, id) => feedOf(state, by, id) && 'clear' });
    if (state.phase !== 'won' && state.phase !== 'lost') { clearTimeout(lastWord); chatter.quiet(); }
    if (phase === 'playing') adita?.update(state, { late });
    bunica.update(state);
    chase.set(...chaseScore(state));
    music.under(state.phase === 'playing' && !isOnlyMusic() && !!chaseOf(state.moment));
    breeze.set(draftLevel(state));
    sax.update(state, !!state.moment || late >= 500);
    // Screens of other phases are built afresh next time (a round or the level list may have replaced them).
    if (state.phase !== 'loading' && state.phase !== 'intro' && loader) { loader.dispose(); loader = undefined; }
    if (state.phase !== 'mode') modes = undefined;
    if (state.phase === 'playing') {
      recorder.observe(state);
      if (receive && state.again !== tries) receive.begin(state, adita);
      tries = state.again;
      // M-171: her flat has its own song.
      if (!filming && !bursts) { if (bunica.scored) music.stop(); else music.start(state.act); }
      if (!receive) {
        if (Date.now() < resumeAt || editing) return;
        const lost = () => {
          receive?.dispose();
          receive = undefined;
          resumeAt = Date.now() + Math.min(10_000, 1000 * 2 ** losses);
          losses++;
        };
        receive = opening.take(state, lost);
        if (!receive && kept?.usable) {
          receive = kept;
          kept = undefined;
          receive.element.querySelector('.exit')?.remove();
          app.replaceChildren(receive.element);
        }
        dropKept();
        if (receive) receive.begin(state, adita);
        else receive = startMonitor(app, state, socket, { attempt: losses, recorder, adita, lost });
        const leave = document.createElement('button');
        leave.className = 'exit';
        leave.textContent = ro.returnLevels;
        leave.onclick = () => { leave.blur(); hold(); };
        (app.querySelector('.monitor') ?? app).append(leave);
      }
      else receive.update(state);
      return;
    }
    // M-037: the wall turns into the win scene, which frees it when it is over.
    if (state.phase === 'intro') { opening.intro(state); return; }
    if (state.phase !== 'loading') opening.drop();
    const wall = receive;
    receive = undefined;
    const filmed = newWin && ending === 'scene' || newEnd && loss === 'scene';
    if (state.phase !== 'lost') { dropKept(); if (!filmed) wall?.dispose(); }
    else if (wall) { dropKept(); kept = wall; if (!filmed) wall.idle(); }
    if (state.phase !== 'loading') losses = 0;
    resumeAt = 0;
    music.stop();
    if (state.phase === 'won' || state.phase === 'lost') {
      result = state;
      if (newEnd) recorder.end(state);
      const recap = () => {
        recapped = true;
        onlyMusic(false);
        // M-085: one of the players has the last word, a second into the recap and not over Sebi's own.
        const { recap: end, sebi } = result, say = sebi?.say, still = say ? (say.tick - result.tick) / HZ + (lineSeconds(say.id, !!say.horror) ?? 0) : 0;
        let open = false;
        clearTimeout(lastWord);
        // A win film that was skipped: he does not finish.
        if (newWin) voice.hush();
        if (end?.outro) lastWord = setTimeout(() => void chatter.say(end.outro!), Math.max(1, newEnd && !newWin && !loss ? still + .4 : 0) * 1000);
        // M-123: the story is not over: straight to where they go on from.
        if (!newWin) { showResult(0); return; }
        cancelMovie = showRecap(app, result, recorder.list(), () => {
          // Skipped, or over. A recap with nothing to show never opened: the last word is said over the result.
          if (open) { clearTimeout(lastWord); chatter.quiet(); }
          showResult(0);
        });
        open = true;
      };
      if (newWin) cancelMovie = celebrate(app, state, socket, recap, { photos: FACES, ending,
        // His line for the win, unless the scene or the video has said it already.
        onDrawn: (t) => { if (t < LINES_AT.L24 + FILMED) voice.say('L24', result); },
        scene: filmed ? (panel, options, onEnd, onFail) => wall!.film(panel, state.participants ?? [],
          { ...options, lastDeath: state.lastDeath, fallen: state.closed.includes('kitchen:fridge'), spared: !!state.noScares, onScare: () => socket.emit('scared') }, onEnd, onFail) : undefined });
      // M-083: the loss, then its recap.
      else if (newEnd && loss) cancelMovie = lament(app, loss, { who, calm: !!state.calm, spared, tell: (step) => socket.emit('film', step),
        scene: filmed ? (panel, options, onEnd, onFail) => wall!.lament(panel, who, options, onEnd, onFail) : undefined }, recap);
      else if (newEnd) recap();
      // M-190: this page came in the middle of the losing film (a reload): the phones still play it, so nothing is told here before its end.
      else if (fresh && state.phase === 'lost' && state.film) {
        const dark = document.createElement('section'), timer = setTimeout(() => showResult(0), Math.max(0, FILM_SECONDS.lost * 1000 - (state.film.at ?? 0)));
        dark.className = 'cinematic';
        dark.dataset.ending = 'video';
        app.replaceChildren(dark);
        cancelMovie = () => { clearTimeout(timer); awaited = false; };
        awaited = true;
      }
      else if (awaited && !state.film) { cancelMovie?.(); showResult(0); }
      else if (!cancelMovie) showResult(oldIndex);
      return;
    }
    if (state.phase === 'select') {
      app.replaceChildren(levelScreen(state, navigate, saved.stars()));
      focus(oldIndex);
      return;
    }
    if (state.phase === 'mode') {
      if (!modes || !app.contains(modes)) {
        const screen = modeScreen((id) => socket.emit('mode', id, (reply) => {
          if (!reply.ok) screen.querySelector('.message')!.textContent = ro.errors[reply.error];
        }));
        modes = screen;
        app.replaceChildren(screen);
        focus();
      }
      return;
    }
    if (state.phase === 'loading') {
      if (!loader || !app.contains(loader.section)) {
        loader?.dispose();
        loader = loadingScreen(() => navigate('lobby'), !!state.calm, () => socket.emit('without'));
        app.replaceChildren(loader.section);
        // The TV's own flat downloads meanwhile (its monitor then only parses it).
        const sources = apartmentSources('tv');
        if (sources) void prefetchApartment(sources).catch(() => {});
        void prefetchSebi('tv').catch(() => {});
        for (const who of CHARACTERS) void prefetchPlayer(who, 'tv').catch(() => {});
      }
      loader.update(state);
      if (!editing) opening.loading(state);
      return;
    }
    if (!app.contains(lobby)) app.replaceChildren(lobby);
    const count = state.players.filter((p) => p.connected).length;
    const min = Math.max(1, state.mode?.min ?? 1);
    start.disabled = count < min;
    if (!start.disabled && document.activeElement !== start && document.activeElement !== calm) focus();
    message.textContent = count < 1 ? ro.errors.needPlayer : '';
    document.querySelector('#count')!.textContent = count + ' / ' + (state.mode?.max ?? 4);
    const seats = CHARACTERS.map((key) => {
      const player = state.players.find((p) => p.character === key);
      const status = !player ? ro.empty : player.connected ? ro.joined
        : player.reconnect !== undefined ? ro.reconnecting(player.reconnect) : ro.offline;
      const look = player?.connected ? 'ready' : player ? 'reserved' : '';
      return `<div class="seat ${look}">${avatar(key)}
        <b>${ro.characters[key]}</b>${player?.device ? devices[player.device] : ''}<span>${look === 'ready' ? check : ''}${status}</span></div>`;
    }).join('');
    // Drawn again only when something changed: the faces are pictures now.
    if (seats !== seated) lobby.querySelector('#roster')!.innerHTML = seated = seats;
  });
});
