// M-027: the state of the flat's furniture, items and build spots for one round. The Room applies what they do
// (lures, noises, Sebi); this keeps what is where.
import { ITEMS, SEBI_TV } from '../shared/constants.ts';
import { BUILDS, CARTON, containerById, containers, isPart, isTop, onTop, pagePlaces, pageSlot, RECIPES, slotIn, SPAWNS, type BuildId, type ItemKind } from '../shared/level/items.ts';
import type { BuildView, ItemsView, PageThing, SebiTvView, Thing } from '../shared/protocol.ts';
import type { RoomId } from '../shared/level/apartment.ts';

/** M-089: with fewer players fewer things lie in the flat: whole builds (two of them for one or two players, three for three) and,
 *  for one or two, only the finds that explain themselves. */
const FEW: { builds: readonly BuildId[]; finds?: readonly ItemKind[] }[] = [
  { builds: ['trap', 'bleed'], finds: ['lanterna', 'foarfeca', 'ceai'] },
  { builds: ['trap', 'bleed', 'jam'] },
];
export function spawnsFor(players: number): Partial<Record<ItemKind, readonly string[]>> {
  const few = players > 3 ? undefined : FEW[players > 2 ? 1 : 0];
  if (!few) return SPAWNS;
  const parts = few.builds.flatMap((id) => [...RECIPES[id]] as ItemKind[]);
  return Object.fromEntries(Object.entries(SPAWNS).filter(([kind]) => isPart(kind as ItemKind) ? parts.includes(kind as ItemKind)
    : !few.finds || few.finds.includes(kind as ItemKind)));
}
/** The builds that can be made with what lies there. */
export const buildsFor = (players: number) => BUILDS.filter((id) => RECIPES[id].every((kind) => kind in spawnsFor(players)));

interface Placed extends Omit<Thing, 'thrown'> { place?: string; thrownAt?: number }

export class Items {
  readonly open = new Set<string>();
  private openedAt = new Map<string, number>();
  things: Placed[] = [];
  private next = 1;
  /** `door`: the barricade's, from its first part on. */
  readonly builds = new Map<BuildId, { n: number; until?: number; done?: boolean; door?: string }>();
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
  clank?: { x: number; z: number; tick: number };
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

  /** M-032: a TV the grandmother's remote switched on somewhere (a lure). */
  oldTv?: { x: number; z: number; since: number };

  /** M-044: the notebook pages still lying in the furniture. */
  pages: PageThing[] = [];

  /** `spawns`: what is in this flat and where it may be (a floor of the climb has one item). */
  constructor(random: () => number = Math.random, spawns: Partial<Record<ItemKind, readonly string[]>> = SPAWNS) {
    for (const id of BUILDS) this.builds.set(id, { n: 0 });
    // M-054: one Zara lure a round, the magazine or the coupon.
    const spare = spawns.zara && spawns.cupon && (random() < .5 ? 'zara' : 'cupon');
    for (const [kind, places] of Object.entries(spawns) as [ItemKind, readonly string[]][]) {
      if (kind === spare) continue;
      const place = places[Math.floor(random() * places.length)] ?? places[0];
      if (isTop(place)) {
        const index = this.things.filter((t) => t.place === place).length;
        const at = onTop(place, index);
        if (at) this.things.push({ id: this.next++, kind, place, ...at });
      } else if (containerById(place)) {
        this.things.push({ id: this.next++, kind, in: place, x: 0, z: 0, y: 0 });
      }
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

  /** M-100: shut by something else than a hand: never a slam. */
  shutAway(id: string) { this.open.delete(id); }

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

  /** Put a part into a build spot: true when it is the next one of the recipe (it goes in); otherwise it stays with the
   *  player (M-054: only a part that does not belong there clanks, in the Room). */
  place(id: BuildId, kind: ItemKind, door?: string) {
    const build = this.builds.get(id)!;
    if (build.done || build.until !== undefined || RECIPES[id][build.n] !== kind) return false;
    if (door && build.door !== undefined && build.door !== door) return false;
    build.n++;
    if (door) build.door = door;
    return true;
  }

  /** M-054: the door the boards hold shut now. */
  boarded(now: number) { const b = this.builds.get('barricade')!; return b.until !== undefined && b.until > now ? b.door : undefined; }
  /** Every door something holds shut now. */
  shut(now: number) { const boards = this.boarded(now); return [...boards ? [boards] : [], ...this.chain && this.chain.until > now ? [this.chain.door] : []]; }
  /** A barricade begun on `door`, which takes no more boards: its parts come back out. */
  strip(door: string): ItemKind[] {
    const b = this.builds.get('barricade')!;
    if (b.door !== door || b.done || b.until !== undefined) return [];
    const parts = RECIPES.barricade.slice(0, b.n);
    b.n = 0;
    b.door = undefined;
    return parts;
  }
  /** Whatever holds `door` gives (any door without it): boards and chain. */
  unlock(door?: string) {
    if (!door || this.builds.get('barricade')!.door === door) this.unboard();
    if (!door || this.chain?.door === door) this.chain = undefined;
  }
  /** They give (their time is up, somebody broke out, the red room, the climb). */
  unboard() { const b = this.builds.get('barricade')!; if (b.until !== undefined) { b.until = undefined; b.done = true; } }
  /** The jammed thermostat: armed until Sebi tries to switch it off, then ITEMS.jamTicks. */
  fiddle(now: number) { const b = this.builds.get('jam')!; if (b.until === Number.MAX_SAFE_INTEGER) b.until = now + ITEMS.jamTicks; }
  /** Off the wall another way: what is stuck in it is spent. */
  unjam() { const b = this.builds.get('jam')!; if (b.until !== undefined) { b.until = undefined; b.done = true; } }

  /** A build whose last part just went in. */
  complete(id: BuildId) {
    const build = this.builds.get(id)!;
    return build.n >= RECIPES[id].length && !build.done && build.until === undefined;
  }

  view(now: number): ItemsView {
    return {
      open: [...this.open],
      things: this.things.map(({ id, kind, in: inside, x, z, y, thrownAt }) => ({ id, kind, ...(inside ? { in: inside } : {}),
        ...(thrownAt !== undefined ? { thrown: true } : {}), x, z, y })),
      builds: BUILDS.map((id): BuildView => {
        const b = this.builds.get(id)!;
        return { id, n: b.n, total: RECIPES[id].length, ...(b.until !== undefined && b.until > now ? { until: b.until } : {}),
          ...(b.done ? { done: true } : {}), ...(b.door ? { door: b.door } : {}) };
      }),
      ...(this.pages.length ? { pages: this.pages.map((page) => ({ ...page })) } : {}),
      tv: { living: this.tvSince !== undefined, ...(this.sebiTv ? { sebi: { ...this.sebiTv } } : {}) },
      ...(this.oldTv ? { oldTv: { x: this.oldTv.x, z: this.oldTv.z } } : {}),
      ...(this.untaped ? { untaped: true as const } : {}),
      ...(this.slam ? { slam: this.slam } : {}),
      ...(this.clank ? { clank: this.clank } : {}),
      ...(this.drop ? { drop: this.drop } : {}),
      ...(this.chain && this.chain.until > now ? { chain: { ...this.chain } } : {}), ...(this.hit ? { hit: this.hit } : {}), ...(this.spray ? { spray: this.spray } : {}),
      ...(this.fuse && this.fuse.until > now ? { fuse: this.fuse.until } : {}),
    };
  }
}
