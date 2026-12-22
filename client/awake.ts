// M-046: the phone's screen stays on while its player is in a room. The page is plain http on the LAN, where browsers
// have no Wake Lock API: there a tiny silent video plays instead (public/still.mp4, black, 20 s). Safari keeps the
// screen on only for a video that has sound, is not muted and has no `loop`: so its track is silence, and it is wound
// back by hand. Everything here may fail without a word: the phone then locks as it always did.
export function keepAwake() {
  let on = true;
  let lock: WakeLockSentinel | undefined;
  let asking = false;
  let video: HTMLVideoElement | undefined;

  function play() {
    if (!video) {
      video = document.createElement('video');
      video.src = '/still.mp4';
      video.title = document.title;
      video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      // Chrome does not count a video smaller than a fifth of the page, or one that is not on it.
      video.style.cssText = 'position:fixed;left:0;top:0;width:50vw;height:50vh;opacity:.01;z-index:-1;pointer-events:none;object-fit:fill';
      const again = video;
      video.ontimeupdate = () => { if (again.currentTime > 15) again.currentTime = 0; };
      video.onended = () => { if (on && !document.hidden) start(); };
      document.body.append(video);
    }
    void video.play().catch(() => {});
  }
  function start() {
    if (!on || document.hidden) return;
    try {
      if (!navigator.wakeLock) { if (!video || video.paused) play(); return; }
      if (asking || lock && !lock.released) return;
      asking = true;
      navigator.wakeLock.request('screen').then((got) => {
        lock = got;
        if (!on) void got.release().catch(() => {});
      }).catch(() => {}).finally(() => { asking = false; });
    } catch { /* The phone locks when it wants to. */ }
  }
  // A video with sound starts only in a tap: every tap is a new try (a call or a lock may have stopped it).
  for (const type of ['touchend', 'click', 'keydown'] as const) addEventListener(type, start, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (lock || video) start(); });
  return {
    /** In a room again: from the next tap on. */
    start() { on = true; },
    /** The player left the room. */
    stop() {
      on = false;
      video?.pause();
      void lock?.release().catch(() => {});
      lock = undefined;
    },
  };
}
