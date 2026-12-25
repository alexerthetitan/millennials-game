// M-027: the state of the flat's furniture and items for one round. The Room applies what they do (lures, noises, Sebi); this
// keeps what is where.
import { ITEMS, SEBI_TV } from '../shared/constants.ts';
import { CARTON, containerById, containers, isTop, onTop, pagePlaces, pageSlot, slotIn, SPAWNS, TWICE, type ItemKind } from '../shared/level/items.ts';
import type { ItemsView, PageThing, SebiTvView, Thing } from '../shared/protocol.ts';
import type { RoomId } from '../shared/level/apartment.ts';

/** M-110: what there are two of in this flat. */
export const doublesFor = (players: number): readonly ItemKind[] => players > 2 ? TWICE : [];

interface Placed extends Omit<Thing, 'thrown'> { place?: string; thrownAt?: number }

export class Items {
  readonly open = new Set<string>();
  private openedAt = new Map<string, number>();
  things: Placed[] = [];
  private next = 1;
  /** The living-room TV: on since this tick (a lure), or undefined. M-121: a player's USE on it, or the horror act by itself. */
  tvSince?: number;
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
  /** Items that work once per run and have been used (Sebi's clothes, the fuse). */
  readonly spent = new Set<ItemKind>();

  /** M-054: the bicycle chain; what the screens hear of the pin and the spray. */
  chain?: { door: string; until: number };
  hit?: { x: number; z: number; tick: number };
  spray?: { x: number; z: number; tick: number; cough?: boolean };
  /** M-110: the radiator the wrench is on; what has just got Sebi, for the screens to show. */
  hot?: { room: RoomId; tick: number };
  dazed?: { by: 'fuse' | 'glitter' | 'oil'; tick: number; until: number };

  /** M-032: a TV the grandmother's remote switched on somewhere (a lure). */
  oldTv?: { x: number; z: number; since: number };

  /** M-044: the notebook pages still lying in the furniture. */
  pages: PageThing[] = [];

  /** `spawns`: what is in this flat and where it may be; `twice`: what there are two of, each in a place of its own. */
  constructor(random: () => number = Math.random, spawns: Partial<Record<ItemKind, readonly string[]>> = SPAWNS, twice: readonly ItemKind[] = []) {
    const lay = (kind: ItemKind, place: string) => {
      if (isTop(place)) {
        const at = onTop(place, this.things.filter((t) => t.place === place).length);
        if (at) this.things.push({ id: this.next++, kind, place, ...at });
      } else if (containerById(place)) this.things.push({ id: this.next++, kind, in: place, x: 0, z: 0, y: 0 });
    };
    for (const [kind, places] of Object.entries(spawns) as [ItemKind, readonly string[]][]) {
      const n = Math.floor(random() * places.length) % places.length;
      lay(kind, places[n]);
      if (twice.includes(kind)) lay(kind, places[(n + 1) % places.length]);
    }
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

  /** Take an item out of the flat (into an inventory). */
  take(id: number): Placed | undefined {
    const thing = this.things.find((t) => t.id === id);
    // A thrown lure stays where it lies until Sebi has dealt with it (picked back up it would lure for ever).
    if (!thing || thing.thrownAt !== undefined || thing.in && !this.open.has(thing.in)) return undefined;
    this.things = this.things.filter((t) => t !== thing);
    this.arrange();
    return thing;
  }

  /** M-044: `count` notebook pages into the furniture, each in another room. The items stay as they were drawn. */
  hide(count: number, random: () => number = Math.random) {
    const places = pagePlaces(), rooms = [...new Set(places.map((c) => c.room))];
    this.pages = [];
    while (this.pages.length < count && rooms.length) {
      const [room] = rooms.splice(Math.floor(random() * rooms.length), 1);
      const pieces = places.filter((c) => c.room === room), c = pieces[Math.floor(random() * pieces.length)];
      this.pages.push({ id: this.pages.length + 1, in: c.id, ...pageSlot(c) });
    }
  }

  /** Take a page out of an open piece. */
  takePage(id: number): PageThing | undefined {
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
      ...(this.pages.length ? { pages: this.pages.map((page) => ({ ...page })) } : {}),
      tv: { living: this.tvSince !== undefined, ...(this.sebiTv ? { sebi: { ...this.sebiTv } } : {}) },
      ...(this.oldTv ? { oldTv: { x: this.oldTv.x, z: this.oldTv.z } } : {}),
      ...(this.untaped ? { untaped: true as const } : {}),
      ...(this.slam ? { slam: this.slam } : {}),
      ...(this.drop ? { drop: this.drop } : {}),
      ...(this.chain && this.chain.until > now ? { chain: { ...this.chain } } : {}), ...(this.hit ? { hit: this.hit } : {}), ...(this.spray ? { spray: this.spray } : {}),
      ...(this.hot ? { hot: this.hot } : {}), ...(this.dazed && this.dazed.until > now ? { dazed: this.dazed } : {}),
      ...(this.fuse && this.fuse.until > now ? { fuse: this.fuse.until } : {}),
    };
  }
}
