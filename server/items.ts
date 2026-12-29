// M-027: the state of the flat's furniture and items for one round. The Room applies what they do (lures, noises, Sebi); this
// keeps what is where.
import { ITEMS, SEBI_TV } from '../shared/constants.ts';
import { CARTON, containerById, containers, isTop, onTop, pagePlaces, pageSlot, slotIn, type Container, type ItemKind } from '../shared/level/items.ts';
import type { ItemsView, PageThing, SebiTvView, Thing } from '../shared/protocol.ts';
import type { Point, RoomId } from '../shared/level/apartment.ts';

interface Placed extends Omit<Thing, 'thrown'> { place?: string; thrownAt?: number }

export class Items {
  readonly open = new Set<string>();
  private openedAt = new Map<string, number>();
  things: Placed[] = [];
  private next = 1;
  /** The living-room TV: on since this tick (a lure), or undefined. M-121: a player's USE on it, or the horror act by itself. */
  tvSince?: number;
  /** M-189: the clip it goes on with, one further each time: 5, 1, 2. Never the third or fourth: the one dies away, the other is nearly silent for 10 s. */
  private tvClip = 4;
  switchTv(now: number) {
    if (this.tvSince !== undefined) { this.tvSince = undefined; this.tvClip = this.tvClip === 1 ? 4 : (this.tvClip + 1) % SEBI_TV.clips.length; } else this.tvSince = now;
  }
  /** M-092: Sebi's own TV, once a player has turned it on. Each time it goes on with the next clip. */
  sebiTv?: SebiTvView;
  private clip?: number;
  switchSebiTv(now: number) {
    if (this.sebiTv) { this.sebiTv = undefined; return; }
    this.clip = ((this.clip ?? Math.floor(Math.random() * SEBI_TV.clips.length)) + 1) % SEBI_TV.clips.length;
    this.sebiTv = { since: now, clip: this.clip };
  }
  slam?: { id: string; tick: number };
  /** M-075: the balcony's carton has been opened: its tape is off for good. */
  private untaped = false;
  drop?: { x: number; z: number; tick: number };
  /** Every light on until this tick (the fuse), and the dark rooms to put back then. */
  /** The fuse in: until when, the rooms dark before it, the rooms switched by hand since. */
  fuse?: { until: number; dark: RoomId[]; lit: RoomId[] };

  /** M-054: the bicycle chain; what the screens hear of the pin and the spray. */
  chain?: { door: string; until: number };
  hit?: { x: number; z: number; tick: number };
  spray?: { x: number; z: number; tick: number; cough?: boolean };
  /** M-110: the radiator the wrench is on; what has just got Sebi, for the screens to show. */
  hot?: { room: RoomId; tick: number };
  dazed?: { by: 'fuse' | 'glitter' | 'oil'; tick: number; until: number };


  /** M-126: somebody plays the saxophone. */
  tune?: NonNullable<ItemsView['tune']>;
  /** M-192: what is left of it. */
  broken?: NonNullable<ItemsView['broken']>;

  /** M-044: the notebook pages still lying in the furniture. `key`: which one it is, for the Notebook. */
  pages: (PageThing & { key: string })[] = [];

  /** `lying`: what is in this flat and where (level/items.ts `scatter`; on a floor, its finds). */
  constructor(lying: readonly (readonly [ItemKind, string])[] = []) {
    const lay = (kind: ItemKind, place: string) => {
      if (isTop(place)) {
        const at = onTop(place, this.things.filter((t) => t.place === place).length);
        if (at) this.things.push({ id: this.next++, kind, place, ...at });
      } else if (containerById(place)) this.things.push({ id: this.next++, kind, in: place, x: 0, z: 0, y: 0 });
    };
    for (const [kind, place] of lying) lay(kind, place);
    this.arrange();
  }

  /** Put the items that are in furniture (or on top of a piece) where that piece is now. The room calls it when a new
   *  furniture layout is applied (Room.relayout): no listener of its own, so nothing leaks with a dropped room. */
  arrange() {
    for (const c of containers) {
      const inside = this.things.filter((t) => t.in === c.id);
      inside.forEach((t, i) => Object.assign(t, slotIn(c, i, inside.length)));
      for (const page of this.pages) if (page.in === c.id) Object.assign(page, pageSlot(c));
    }
    const tops = new Map<string, number>();
    for (const t of this.things) {
      if (!t.place || t.in) continue;
      const index = tops.get(t.place) ?? 0;
      tops.set(t.place, index + 1);
      const at = onTop(t.place, index);
      if (at) Object.assign(t, at);
    }
  }

  /** Open or shut. A shut within ITEMS.slamTicks of opening it, or while running, is a slam. */
  toggle(id: string, now: number, running: boolean): 'open' | 'shut' | 'slam' | undefined {
    if (!containerById(id)) return undefined;
    if (!this.open.has(id)) {
      this.open.add(id);
      if (id === CARTON) this.untaped = true;
      this.openedAt.set(id, now);
      return 'open';
    }
    this.open.delete(id);
    const slam = running || now - (this.openedAt.get(id) ?? -Infinity) < ITEMS.slamTicks;
    if (slam) this.slam = { id, tick: now };
    return slam ? 'slam' : 'shut';
  }

  /** M-100: shut by something else than a hand: never a slam. */
  shutAway(id: string) { this.open.delete(id); }

  /** M-169: it has gone over and nobody opens it again: its things lie on the floor (`where`: the nth of them), its page is in the next piece of that room. */
  spill(id: string, where: (nth: number) => Point) {
    this.open.delete(id);
    this.things.filter((t) => t.in === id).forEach((t, n) => { const { x, z } = where(n); Object.assign(t, { in: undefined, place: undefined, x, z, y: 0 }); });
    const next = pagePlaces().find((c) => c.id !== id && c.room === containerById(id)?.room) ?? pagePlaces().find((c) => c.id !== id);
    if (next) for (const page of this.pages) if (page.in === id) Object.assign(page, { in: next.id, ...pageSlot(next) });
  }

  /** Take an item out of the flat (into an inventory). */
  take(id: number): Placed | undefined {
    const thing = this.things.find((t) => t.id === id);
    // A thrown lure stays where it lies until Sebi has dealt with it (picked back up it would lure for ever).
    if (!thing || thing.thrownAt !== undefined || thing.in && !this.open.has(thing.in)) return undefined;
    this.things = this.things.filter((t) => t !== thing);
    this.arrange();
    return thing;
  }

  /** M-044: a notebook page for each of `keys` into the furniture `allowed`, each in another room. The items stay as they were drawn. */
  hide(keys: readonly string[], allowed: (c: Container) => boolean = () => true, random: () => number = Math.random) {
    const places = pagePlaces().filter(allowed), rooms = [...new Set(places.map((c) => c.room))];
    this.pages = [];
    for (const key of keys) {
      if (!rooms.length) return;
      const [room] = rooms.splice(Math.floor(random() * rooms.length), 1);
      const pieces = places.filter((c) => c.room === room);
      this.lay(key, pieces[Math.floor(random() * pieces.length)].id);
    }
  }
  /** M-123: a page into this piece. `open`: for everybody to see. */
  lay(key: string, id: string, open = false) {
    this.pages.push({ id: Math.max(0, ...this.pages.map((p) => p.id)) + 1, key, in: id, ...pageSlot(containerById(id)!) });
    if (open) this.open.add(id);
  }

  /** M-123, a checkpoint: what lies where and what is open; nothing that was just happening. */
  copy(): Items {
    const copy = new Items();
    copy.things = this.things.map((t) => ({ ...t, thrownAt: undefined }));
    for (const id of this.open) copy.open.add(id);
    copy.pages = this.pages.map((page) => ({ ...page }));
    copy.next = this.next;
    copy.clip = this.clip;
    copy.untaped = this.untaped;
    copy.hot = this.hot;
    copy.broken = this.broken;
    return copy;
  }

  /** Take a page out of an open piece. */
  takePage(id: number) {
    const page = this.pages.find((p) => p.id === id && this.open.has(p.in));
    if (page) this.pages = this.pages.filter((p) => p !== page);
    return page;
  }

  /** Lay an item on the floor at `at` (dropped, or thrown as a lure). */
  put(kind: ItemKind, at: { x: number; z: number }, now: number, thrown: boolean) {
    const thing: Placed = { id: this.next++, kind, x: at.x, z: at.z, y: .02, ...(thrown ? { thrownAt: now } : {}) };
    this.things.push(thing);
    if (!thrown) this.drop = { x: at.x, z: at.z, tick: now };
    return thing;
  }

  remove(id: number) { this.things = this.things.filter((t) => t.id !== id); }

  /** Every door something holds shut now. */
  shut(now: number) { return this.chain && this.chain.until > now ? [this.chain.door] : []; }
  /** The chain on `door` gives (on any door without it). */
  unlock(door?: string) { if (!door || this.chain?.door === door) this.chain = undefined; }

  view(now: number): ItemsView {
    return {
      open: [...this.open],
      things: this.things.map(({ id, kind, in: inside, x, z, y, thrownAt }) => ({ id, kind, ...(inside ? { in: inside } : {}),
        ...(thrownAt !== undefined ? { thrown: true } : {}), x, z, y })),
      ...(this.pages.length ? { pages: this.pages.map(({ id, in: inside, x, z, y }) => ({ id, in: inside, x, z, y })) } : {}),
      tv: { living: this.tvSince !== undefined, ...(this.tvSince !== undefined ? { film: { since: this.tvSince, clip: this.tvClip } } : {}), ...(this.sebiTv ? { sebi: { ...this.sebiTv } } : {}) },
      ...(this.untaped ? { untaped: true as const } : {}),
      ...(this.slam ? { slam: this.slam } : {}),
      ...(this.drop ? { drop: this.drop } : {}),
      ...(this.chain && this.chain.until > now ? { chain: { ...this.chain } } : {}), ...(this.hit ? { hit: this.hit } : {}), ...(this.spray ? { spray: this.spray } : {}),
      ...(this.hot ? { hot: this.hot } : {}), ...(this.dazed && this.dazed.until > now ? { dazed: this.dazed } : {}),
      ...(this.broken ? { broken: this.broken } : {}),
      ...(this.tune && this.tune.until > now ? { tune: { ...this.tune } } : {}), ...(this.fuse && this.fuse.until > now ? { fuse: this.fuse.until } : {}),
    };
  }
}
