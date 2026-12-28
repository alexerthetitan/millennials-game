// M-076: when the opening scene is on the TV. The camera wall is built in the wings while the phones load, with the scene on it;
// once everybody is READY it plays, and then the same wall is the round's. Without a scene: the video, when all four play (it shows
// all four), or nothing. Whatever happens the server hears that it is over, and the round starts.
import type { Character } from '../../shared/constants.ts';
import { openingPlan } from '../../shared/opening.ts';
import type { Connection } from '../../shared/connection.ts';
import type { Snapshot } from '../../shared/protocol.ts';
import { holdToSkip, seen } from '../skip.ts';
import type { startMonitor } from '../monitor.ts';
import { createVideo, type Playing } from '../win/video.ts';

type Wall = ReturnType<typeof startMonitor>;
const EVERYBODY = 4;
/** READY came before the scene was: the loading screen stays this much longer, ms. Fewer than all four have no video to fall back on, and loading
 *  takes about 20 s; under the time after which the server goes on by itself (server/room.ts, `until`). */
export const patience = (players: number) => players < EVERYBODY ? 25_000 : 8000;

/** `open`: builds a wall in `box`. `onLoss`: the GPU went away under it before the round. */
export function openingFlow(app: HTMLElement, socket: Connection, open: (box: HTMLElement, state: Snapshot, lost: () => void) => Wall, onLoss: () => void) {
  // v4, rendered with the final characters.
  const video = createVideo('opening', new URL('./intro_fallback.mp4', import.meta.url).href, () => undefined);
  let wall: Wall | undefined, wings: HTMLElement | undefined, cast: readonly Character[] = [];
  /** Whose the wall is when its GPU goes away: ours, then the round's. */
  let lost = () => {};
  let begun = false, playing: Playing | undefined, panel: HTMLElement | undefined;
  const name = (who: readonly Character[]) => [...who].sort().join();

  let release = () => {};
  function listen(on: boolean) {
    release();
    release = on ? holdToSkip('opening', () => socket.emit('opening', 'skip')) : () => {};
  }
  /** The scene and the video are off; the wall stays. */
  function end() {
    listen(false);
    playing?.stop();
    playing = undefined;
    panel?.remove();
    panel = undefined;
    begun = false;
  }
  function drop() {
    end();
    wall?.dispose();
    wall = undefined;
    wings?.remove();
    wings = undefined;
  }
  async function begin(since?: number) {
    begun = true;
    const over = () => { if (begun) socket.emit('opening', 'over'); };
    const whole = () => { if (begun) seen.add('opening'); over(); };
    // M-114: nobody sees this page (an online game, played in another tab): no picture is drawn here, the players' pages show it.
    if (document.hidden) {
      // A moment for another TV page that is seen.
      let timer = setTimeout(() => { socket.emit('opening', 'started'); timer = setTimeout(over, openingPlan(cast).seconds * 1000); }, 1000);
      playing = { skip() {}, stop() { clearTimeout(timer); } };
      return;
    }
    // This page came in the middle of it (a reload): nothing to show. M-190: the players' phones play it: their film is not cut short, here it is
    // dark until the round (by its own time, or somebody's skip).
    if (!wall && since !== undefined) {
      listen(true);
      panel = document.createElement('section');
      panel.className = 'cinematic';
      panel.dataset.ending = 'video';
      app.replaceChildren(panel);
      const timer = setTimeout(over, Math.max(0, openingPlan(cast).seconds * 1000 - since));
      playing = { skip() {}, stop() { clearTimeout(timer); } };
      return;
    }
    if (!wall) { over(); return; }
    // Until something plays the loading screen is still there, with its way back to the lobby.
    const instead = (t: number) => {
      if (!begun) return;
      if (cast.length < EVERYBODY || !video.ready()) { over(); return; }
      listen(true);
      panel = document.createElement('section');
      panel.className = 'cinematic';
      panel.dataset.ending = 'video';
      app.replaceChildren(panel);
      socket.emit('opening', 'started');
      playing = video.play(panel, t, whole, over);
    };
    const mine = wall, ready = await Promise.race([mine.curtain, new Promise<false>((done) => setTimeout(() => done(false), patience(cast.length)))]);
    if (!begun || wall !== mine && wall) return;
    if (!ready || !wall) { instead(0); return; }
    playing = mine.playOpening({
      onStart() {
        listen(true);
        socket.emit('opening', 'started');
        app.replaceChildren(wings!);
        wings!.classList.remove('wings');
      },
      onEnd: whole, onFail: instead,
    });
  }
  return {
    /** The loading screen is on: get it ready. */
    loading(state: Snapshot) {
      const who = state.opening?.cast ?? [];
      if (!who.length) { drop(); return; }
      if (wall && name(who) === name(cast)) return;
      drop();
      cast = who;
      if (who.length === EVERYBODY) void video.prefetch();
      const box = wings = document.createElement('div');
      box.className = 'wings';
      document.body.append(box);
      lost = () => {
        // monitor.ts has told the scene already. The round gets a new wall.
        onLoss();
        wall?.dispose();
        wall = undefined;
        box.remove();
      };
      wall = open(box, state, () => lost());
    },
    intro(state?: Snapshot) {
      if (begun) return;
      if (!wall && state?.opening) cast = state.opening.cast;
      void begin(state?.opening?.at);
    },
    /** The round begins: its wall, if it was built for these players (one may have left since). */
    take(state: Snapshot, onLost: () => void): Wall | undefined {
      end();
      video.drop();
      if (!wall || !wings || state.players.some((p) => !cast.includes(p.character))) { drop(); return undefined; }
      const mine = wall;
      wings.classList.remove('wings');
      if (!app.contains(wings)) app.replaceChildren(wings);
      wall = wings = undefined;
      lost = onLost;
      return mine;
    },
    /** Another screen. */
    drop,
  };
}
