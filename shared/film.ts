// M-114: the end of a round as a film on every screen. The TV shows it live (or its video) and says where it is; the server keeps that
// time; the players' pages play a light film of the same scene by it. The opening scene has its own timetable (shared/opening.ts).

/** The three ways the losing scene ends (host/losing/timeline.ts). */
export const VISITS = ['side', 'low', 'over'] as const;
export type Visit = typeof VISITS[number];
/** M-159: which way a win ends, on the TV and on the phones together: from the burning and the party on (true), or as before. True once the
 *  rendered films (client/film/win.mp4, host/win/win-cutscene.mp4) show the new beginning too, and the places that count in the old film's seconds add BEFORE: host/win/video.ts, host/celebration.ts,
 *  afterFailure() in host/win/timeline.ts, client/film.ts. */
export const NEW_ENDING: boolean = false;
/** What the new beginning puts before the film from Sebi with the bill on, against the old beginning: seconds. */
export const BEFORE = 33.4;
/** How long each one lasts, seconds. */
export const FILM_SECONDS = { won: 79.433 + (NEW_ENDING ? BEFORE : 0), lost: 22.2 };
/** No TV has begun it by then (its page is in the background, or gone): the players' pages begin by themselves, ms. */
export const FILM_WAIT_MS = 1500;
/** A TV that begins later than this joins in alone: the others are not sent back to the start, ms. */
export const FILM_LATE_MS = 6000;

/** The time is said again this long into a scene: a page that was busy when it first came is put right, ms. */
export const FILM_AGAIN_MS = [700, 1500, 3000, 8000, 25_000] as const;

/** In the snapshot while the film of this result is on. `id`: another one for each result of the room. `at`: ms into it (none: it has not begun). `take`: another number: the TV has
 *  just said where it is (it began, or somebody skipped). */
export interface FilmView { id: number; at?: number; take: number; visit?: Visit }
/** From the TV: where its film is, seconds; or it was skipped to its end. */
export type FilmStep = { at: number; visit?: Visit } | 'over';

/** The server's side: one for each result. */
export function createFilmClock(kind: keyof typeof FILM_SECONDS, now: () => number, id = 0) {
  const ended = now(), length = FILM_SECONDS[kind] * 1000;
  /** When its first picture was (or would have been). */
  let zero = ended + FILM_WAIT_MS, take = 0, by: string | undefined, visit: Visit | undefined, over = false, begun = false;
  return {
    /** True when it is news. */
    step(tv: string, step: unknown) {
      // One that comes late to a film nobody began plays its own, and ends only that.
      if (over || by !== undefined && by !== tv || !begun && now() - ended > FILM_LATE_MS) return false;
      if (step === 'over') return over = true;
      const { at, visit: way } = (step ?? {}) as { at?: unknown; visit?: unknown };
      if (typeof at !== 'number' || !(at >= 0 && at * 1000 <= length)) return false;
      by = tv;
      begun = true;
      zero = now() - at * 1000;
      if (VISITS.includes(way as Visit)) visit = way as Visit;
      take++;
      return true;
    },
    /** That TV's page is gone: the film goes on, and the next one may take it over. */
    gone(tv: string) { if (by === tv) by = undefined; },
    view(): { film?: FilmView } {
      const at = now() - zero;
      if (over || at >= length) return {};
      return { film: { id, take, ...(at >= 0 ? { at } : {}), ...(visit ? { visit } : {}) } };
    },
  };
}
