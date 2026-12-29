// Which sound (shared/sound.ts) plays when: worked out from two snapshots in a row, so the phone and
// the TV need no extra messages. Pure: the pages call play() with what this returns.
import { chaseSounds } from './act3/sounds.ts';
import { fridgeSounds } from './act5/fridge/sounds.ts';
import { lastSounds } from './last/sounds.ts';
import { chaseOf, hunting } from './moment.ts';
import { kneeLands } from './shouldersounds.ts';
import { onFilm } from './slowmo.ts';
import { HEARD } from './roachman/chases.ts';
import { CUTS, runAt, SQUAT, VERMIN } from './vermin.ts';
import { HZ, VISIT, LOCKUP, REDROOM, SEARCH, SHUT, type Character } from './constants.ts';
import { FILM } from './possessed.ts';
import { KICKED } from './act2/chases.ts';
import { FRONT_OPEN, frontDoor, heaters, inRed, mountPoint, onStairs, RED, roomAt, doors, taps, WELL, windows, type RoomId } from './level/apartment.ts';
import { WAYS } from './haunt.ts';
import { digitSpot } from './level/digits.ts';
import { fists, LIGHT, OPENS, sung } from './act1/bath.ts';
import { jumps } from './act1/bill.ts';
import { heard, throws } from './act1/slipper.ts';
import { ankleSounds } from './act5/sounds.ts';
import { ANKLE } from './act5/stage.ts';
import { DOOR, DOOR_ID } from './door.ts';
import { ANVIL, FINALE } from './finale.ts';
import { hideout } from './level/hideouts.ts';
import { lampSpot } from './level/lamp.ts';
import { PC_SEAT, seatById } from './level/seats.ts';
import { landing, smacked } from './level/slap.ts';
import { atHome, floorOf, TOP } from './level/stairs.ts';
import { BLOWS } from './players/acts.ts';
import { nailing } from './players/moves.ts';
import type { Snapshot } from './protocol.ts';
import { snatching } from './snatch/story.ts';
import { burstSounds } from './reddoor/sounds.ts';
import { carolOn } from './santas/story.ts';
import { CARTON, containerById, fusePoint, inHands } from './level/items.ts';
import { deciding } from './pulse.ts';
import type { SoundName, Spot } from './sound.ts';
import { KNOCKS, LANDS } from './friendplace.ts';
import { stairSounds } from './act4/stairsounds.ts';
import { railSounds } from './rail/sounds.ts';

/** M-129: the washing machine's film, by its own seconds: the door and the laundry, nothing that announces the rat; then all of it at once, and low. */
/** The pictures are two ticks behind the sounds (interpolation.ts): with the picture of the leap, not before it. */
const SCARE = CUTS.leap + .1;
const WASHER_SOUNDS: readonly (readonly [number, SoundName, number])[] = [[.1, 'clothesDrop', .4], [1.72, 'cupboardOpen', .8], [3.7, 'laundry', 1],
  [SCARE, 'ratSting', 1], [SCARE, 'ratLeap', .6], [9.2, 'footstep', .8], [9.28, 'dropThud', .35], [9.31, 'ratPatter', .8], [9.43, 'footstep', .8], [9.85, 'footstep', .6], [9.95, 'ratPatter', .5], [10.55, 'ratPatter', .7]];
export interface Cue { name: SoundName; volume: number; /** M-055: where from. */ spot?: Spot; /** Seconds until it is heard. */ wait?: number; /** M-130: from this second of the recording on; Infinity: it only stops. */ from?: number }

/** M-141: Sebi has somebody for good: the blood closes in on them for so long, then his face is there. */
export const CLOSING = .8;

/** How loud something at `at` is for a listener at `ear` (full volume within a metre, silent at `range`). */
export function near(ear: { x: number; z: number } | undefined, at: { x: number; z: number }, range: number) {
  if (!ear) return .5;
  return Math.max(0, Math.min(1, 1 - (Math.hypot(at.x - ear.x, at.z - ear.z) - 1) / (range - 1)));
}

const doorAt = new Map(doors.map((door) => [door.id as string, { x: door.box.x + door.box.w / 2, z: door.box.z + door.box.d / 2 }]));
// M-032: the front door is in `closed` as a token while it stands open.
const frontAt = { x: frontDoor.x + frontDoor.w / 2, z: frontDoor.z };
/** 0 to 1, the same on every page for one tick, and no rhythm in it. */
const chance = (tick: number) => { const x = Math.sin(tick * 12.9898) * 43758.5453; return x - Math.floor(x); };
const nearest = <T extends { x: number; z: number }>(ear: { x: number; z: number } | undefined, points: T[]): T | undefined =>
  ear ? [...points].sort((a, b) => Math.hypot(a.x - ear.x, a.z - ear.z) - Math.hypot(b.x - ear.x, b.z - ear.z))[0] : points[0];
const middle = (box: { x: number; z: number; w: number; d: number }) => ({ x: box.x + box.w / 2, z: box.z + box.d / 2 });
const radiatorAt = new Map(heaters.map((h) => [h.room as string, middle(h.box)]));
doorAt.set(FRONT_OPEN, { x: frontDoor.x + frontDoor.w / 2, z: frontDoor.z });
const tall = (state: Snapshot) => state.moment?.kind === 'chase' && state.moment.id === 'roachman';

/** M-094: how loud the wind blows in through an open window: louder nearer it, even and low on the TV. */
export function draftLevel(state: Snapshot, me?: Character) {
  // M-164: whoever sees the scene out there hears it blow, wherever they are.
  if (state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'balcony' && /^(climb|over|hang|slip|leaves|drops)$/.test(state.moment.part)) return me ? .8 : .5;
  if (state.phase !== 'playing' || !state.windows.length) return 0;
  if (!me) return .3;
  const ear = state.players.find((p) => p.character === me);
  if (!ear || ear.ghost || inRed(ear) || !atHome(state.stairs?.floor, ear)) return 0;
  return Math.max(...windows.filter((w) => state.windows.includes(w.room)).map(({ box: b }) => near(ear, { x: b.x + b.w / 2, z: b.z + b.d / 2 }, 7)));
}

/** `me`: the phone's own player; without it (the TV) everything plays at an even, lower volume and footsteps,
 *  teeth and heartbeats (things you only hear in person) are left out. */
export function cues(before: Snapshot, now: Snapshot, me?: Character): Cue[] {
  const list: Cue[] = [];
  // (M-179: where shared/pulse.ts beats, for a choice or a slow ring, a chase's own heart keeps still.)
  const beats = deciding(chaseOf(now.moment), now.tick) !== undefined;
  const add = (name: SoundName, volume = 1, spot?: Spot) => { if (volume > .02 && !(beats && name === 'heartbeat')) list.push({ name, volume: Math.min(1, volume), ...(spot ? { spot } : {}) }); };
  if (now.phase !== 'playing' || before.phase !== 'playing') return list;
  // After a gap (a reconnect, a sleeping tab) the changes are old news: no burst of late sounds.
  if (now.tick - before.tick > 3) return list;
  // M-095: the film has its own sound.
  if (snatching(now.stairs?.taken, now.tick) || carolOn(now.stairs?.santas, now.tick) || now.haunted) return list;
  const mine = me && now.players.find((p) => p.character === me);
  // M-098: the same tick can come twice (somebody joins or drops out between two ticks): what is heard every so often is heard once.
  const every = (ticks: number, tick = now.tick) => now.tick !== before.tick && tick % ticks === 0;
  const ear = mine && !mine.ghost ? mine : undefined;
  const personal = !!me;
  // M-055: while somebody is locked in, or not free yet, he is heard from where he is: left, right, and dull through the door.
  const jail = now.lockup, boxed = !!jail?.shut && mine?.locked === 'in';
  // M-116: and from 16 °C on everything that belongs to a place, for whoever has ears.
  const from = (at: { x: number; z: number }): Spot | undefined => personal && (jail || ear && now.act === 3) ? { x: at.x, z: at.z, ...(boxed && roomAt(at) !== LOCKUP.room ? { dull: true } : {}) } : undefined;

  // M-116: on the stairs: slaps up a stairwell, clearer as he comes.
  const stairwell = (near: number): Spot | undefined => personal && ear ? { x: WELL.x, z: WELL.middle, air: { top: onStairs(ear) ? 5000 : 700 + 1300 * near, wet: 1, echo: 'hall' } } : undefined;

  if (now.knock && now.knock.tick !== before.knock?.tick) {
    // M-098: what belongs to a place is heard near it; the TV has it even.
    const at = heaters.find((h) => h.room === now.knock!.room)?.box;
    add('radiatorKnock', personal && at ? near(ear, middle(at), 9) : .9, at && from(middle(at)));
  }
  // M-118: from behind a door, dull; everybody hears it, wherever they are.
  if (now.firstKnock !== undefined && now.firstKnock !== before.firstKnock) {
    const at = doorAt.get(RED.door)!;
    add('wallKnock', personal ? Math.max(.4, near(ear, at, 14)) : .6, personal ? { ...at, dull: true } : undefined);
  }
  // M-161: behind the red door, for whoever is near it.
  if (now.echo && now.echo.tick !== before.echo?.tick) {
    const at = doorAt.get(RED.door)!;
    add(now.echo.what === 'song' ? 'redSong' : 'omenBreath', personal ? near(ear, at, 14) : .5, personal ? { ...at, dull: true } : undefined);
  }
  // M-032: up a flight is another flat: its doors and furniture did not just move.
  // M-102: it becomes the next one while they are on the stairs; the door that opens for them up there is heard.
  const arrived = !!now.stairs?.floor && now.stairs.floor !== before.stairs?.floor;
  if (!arrived) for (const id of new Set([...now.closed, ...before.closed])) {
    const shut = now.closed.includes(id), at = doorAt.get(id);
    if (shut === before.closed.includes(id) || !at) continue;
    // M-145: it has its door's sounds itself.
    if (id === 'gaming' && now.moment?.kind === 'chase' && now.moment.id === 'bookcase') continue;
    // The front door (its token means open) is heard through the whole flat.
    // (M-167: the picture cuts to that chase and back: the door did not move just then.)
    if (id === FRONT_OPEN) { if (tall(now) === tall(before)) add(shut ? 'redDoorCreak' : 'doorClose', shut ? .9 : 1, from(at)); }
    // M-049: Bunica slams hers herself (shared/granny/sound.ts).
    else if (!(shut && now.stairs?.puzzle?.kind === 'adverts' && now.slam === id)) add(shut ? 'doorClose' : 'doorOpen', near(ear, at, 9), from(at));
  }
  if (!arrived && now.windows.length > before.windows.length) {
    const at = nearest(ear, windows.filter((w) => now.windows.includes(w.room) && !before.windows.includes(w.room)).map(({ box }) => middle(box)));
    add('windowOpen', personal && at ? near(ear, at, 8) * .9 : .5, at && from(at));
  }
  // M-090: Sebi has hung the thermostat in another room (its own wall has its own sound, below).
  if (!arrived && now.heat && before.heat && now.heat.thermostat.room !== before.heat.thermostat.room && now.red?.thermostat === before.red?.thermostat) add('thermostatHang', personal ? near(ear, mountPoint(now.heat.thermostat.room as RoomId), 8) * .9 : .8, from(mountPoint(now.heat.thermostat.room as RoomId)));
  // M-094: shut again: the sash against its frame.
  for (const { room, box: b } of windows) if (!arrived && before.windows.includes(room) && !now.windows.includes(room)) add('cupboardClose', near(ear, middle(b), 9), from(middle(b)));
  // M-096: a screen that breaks. M-125: who has won at it, and who has just seen it go on their own screen, heard that there.
  const desk = (id: string) => { const seat = seatById(id === 'andrei' ? 'andreiChair' : PC_SEAT); return seat ? near(ear, seat, 8) : 0; };
  for (const id of now.smashed ?? []) if (!before.smashed?.includes(id) && !(id === 'marica' && (before.haunted || before.pc?.by === me))) add('iceBreak', desk(id));
  // M-096: Proprietara: her knocks are just heard through the whole flat, the door itself near it (M-098).
  const call = now.visit, was96 = before.visit;
  if (call?.phase === 'knock' && Math.floor((now.tick - call.since) / VISIT.againTicks) > (was96 ? Math.floor((before.tick - call.since) / VISIT.againTicks) : -1)) add('doorBang', personal ? Math.max(.12, near(ear, frontAt, 9) * .7) : .4);
  if (call && call.phase !== was96?.phase) {
    if (call.phase === 'talk') add('redDoorCreak', personal ? near(ear, frontAt, 8) * .7 : .4);
    if (call.phase === 'bye') add('doorClose', personal ? near(ear, frontAt, 8) : .5);
    if (call.phase === 'slam') { add('doorClose', 1); add('doorShove', 1); }
  }
  if (now.water.length > before.water.length) {
    const at = nearest(ear, taps.filter((t) => now.water.includes(t.id) && !before.water.includes(t.id)).map(({ box }) => middle(box)));
    add('waterRun', personal && at ? near(ear, at, 7) * .8 : .4, at && from(at));
  }
  if (!arrived && now.clothes.length > before.clothes.length) add('clothesDrop', near(ear, now.clothes[now.clothes.length - 1], 8), from(now.clothes[now.clothes.length - 1]));
  for (const player of now.players) {
    const was = before.players.find((p) => p.character === player.character);
    // M-140: with the hand, and that has a way to go first.
    const grab = now.sebi?.grab?.who === player.character ? now.sebi.grab : undefined;
    if (player.held === 'ear' && (grab ? before.tick < grab.hand && now.tick >= grab.hand : was?.held !== 'ear' && before.sebi?.grab?.who !== player.character)) add('earGrab', near(ear, player, 10));
    // M-072: the hammer on the nail, as in the clip.
    if (player.act && nailing(player, now)) for (const [seconds, force] of BLOWS) {
      const blow = player.act.tick + Math.round(seconds * HZ);
      // The press comes between two snapshots: the first blow is as old as the one before.
      if ((before.tick < blow || before.tick === blow && was?.act?.tick !== player.act.tick) && blow <= now.tick) add('hammerBlow', near(ear, player, 12) * force);
    }
    // M-054: the sweater goes over a head: wool over the ears for the one in it.
    if (player.sweater && was && !was.sweater) add('clothesDrop', player.character === me ? 1 : near(ear, player, 8) * .6);
    // Their own screen turns after his face. The others in the room hear it with the face, not before it (M-141).
    if (player.ghost && !was?.ghost) list.push({ name: 'ghostTurn', ...(player.character === me ? { volume: 1 } : { volume: .5, wait: CLOSING }) });
    // Out of the red room before the ice broke: the door was forced. Not whoever was caught in there (M-117).
    if (was && !player.ghost && inRed(was) && !inRed(player) && !player.held && (before.red?.hits ?? 0) < REDROOM.blows && now.red?.caught?.tick === before.red?.caught?.tick) add('redDoorCreak', .9);
  }

  // M-058: a slap that met its cheek. Sebi hears nothing of it.
  for (const { to } of landing(before, now)) { const at = now.players.find((p) => p.character === to); if (at) add('slap', near(ear, at, 8)); }
  // M-061: Sebi's own, on whom he has caught.
  const caught = smacked(before, now), him = caught && now.players.find((p) => p.character === caught);
  if (him) add('slap', caught === me ? 1 : ear ? near(ear, him, 10) : .8);

  // M-201: out of their hiding place: the others hear it from where it is, the one he has feels the wood go.
  const flung = now.sebi?.flung;
  if (flung && now.tick < flung.until && before.sebi?.flung?.tick !== flung.tick) {
    if (flung.who === me) add('omenSlam', .9);
    else { const at = now.players.find((p) => p.character === flung.who)!; add('omenHit', personal ? Math.max(.12, near(ear, at, 14) * .8) : .9, from(at)); add('omenSlam', personal ? near(ear, at, 14) : .7, from(at)); }
  }

  // M-027: furniture opened or shut (a slam is loud), an item dropped on the floor.
  const items = now.items, prior = before.items;
  if (items && prior && !arrived) {
    for (const id of [...items.open.filter((c) => !prior.open.includes(c)), ...prior.open.filter((c) => !items.open.includes(c))]) {
      const piece = containerById(id);
      // M-129: the washing machine's film has its own.
      if (!piece || id === VERMIN.washer && now.vermin?.film || items.slam?.id === id && items.slam.tick !== prior.slam?.tick) continue;
      const opened = items.open.includes(id), volume = near(ear, middle(piece.box), 6), spot = from(middle(piece.box));
      if (piece.style === 'drawer') add(opened ? 'drawerOpen' : 'drawerClose', volume, spot);
      else if (opened && now.items!.untaped && !prior.untaped && id === CARTON) add('boxOpen', volume, spot);
      else add(opened ? 'cupboardOpen' : 'cupboardClose', volume, spot);
    }
    if (items.slam && items.slam.tick !== prior.slam?.tick) {
      const piece = containerById(items.slam.id);
      if (piece) add('dropThud', near(ear, middle(piece.box), 12), from(middle(piece.box)));
    }
    // M-054: the finds: the chain on or off, the rolling pin, the spray, the jar.
    if (items.chain?.door !== prior.chain?.door) { const at = doorAt.get((items.chain ?? prior.chain)!.door); if (at) add('lockRattle', near(ear, at, 9), from(at)); }
    if (items.hit && items.hit.tick !== prior.hit?.tick) {
      const volume = Math.max(.35, near(ear, items.hit, 14));
      add('bonk', volume);
      add(now.act === 3 ? 'sebiAuHorror' : 'sebiAu', volume);
    }
    if (items.spray && items.spray.tick !== prior.spray?.tick) {
      add('sprayHiss', near(ear, items.spray, 9));
      if (items.spray.cough) add('cough', Math.max(.35, near(ear, items.spray, 14)));
    }
    // M-110: what the items do is heard: the radiator's steam (and a low hiss as long as it heats), the oil poured, him on his back
    // in it, the glitter, the fuse; the pages he turns, the tea he drinks.
    if (items.hot && items.hot.tick !== prior.hot?.tick) add('steamBurst', Math.max(.35, near(ear, radiatorAt.get(items.hot.room)!, 12)), from(radiatorAt.get(items.hot.room)!));
    else if (items.hot && now.heat?.open.includes(items.hot.room) && every(2 * HZ)) add('steamHiss', personal ? near(ear, radiatorAt.get(items.hot.room)!, 5) * .6 : .1, from(radiatorAt.get(items.hot.room)!));
    for (const thing of items.things) if (thing.kind === 'ulei' && thing.thrown && !prior.things.some((t) => t.id === thing.id)) add('oilPour', near(ear, thing, 8), from(thing));
    if (items.fuse !== undefined && prior.fuse === undefined) add('fuseZap', Math.max(.35, near(ear, fusePoint(), 14)), from(fusePoint()));
    const { sebi } = now, him = sebi && !sebi.away ? sebi : undefined;
    if (him && items.dazed && items.dazed.tick !== prior.dazed?.tick) {
      const volume = Math.max(.35, near(ear, him, 14));
      if (items.dazed.by === 'glitter') add('glitter', volume, from(him));
      if (items.dazed.by === 'oil') { add('slipThud', volume, from(him)); add(now.act === 3 ? 'sebiAuHorror' : 'sebiAu', volume, from(him)); }
    }
    const has = inHands(him, before.sebi && him ? Math.hypot(him.x - before.sebi.x, him.z - before.sebi.z) * HZ : 0);
    if (has === 'zara' && every(1.5 * HZ)) add('pageRustle', near(ear, him!, 8), from(him!));
    if (has === 'ceai' && every(3 * HZ)) add('teaSip', near(ear, him!, 8), from(him!));
    if (items.drop && items.drop.tick !== prior.drop?.tick) add('dropThud', near(ear, items.drop, 8) * .6, from(items.drop));
  }

  // M-115a: the ending.
  const end = now.finale, wasEnd = before.finale;
  if (end) {
    if (end.phase === 'rush' && every(HZ)) add('heatRoar', personal ? .45 + .4 * Math.min(1, (now.tick - end.since) / (20 * HZ)) : .5);
    if (end.phase === 'chase' && wasEnd?.phase === 'rush') add('powerCut', 1);
    if (end.blows > (wasEnd?.blows ?? 0)) add('hammerSmash', personal ? Math.max(.3, near(ear, ANVIL, 14)) : .9, from(ANVIL));
    if (end.air && end.air.tick !== wasEnd?.air?.tick) add('throwWhoosh', near(ear, end.air.from, 9), from(end.air.from));
    if (wasEnd?.air && !end.air && now.red?.thermostat === 'carried') { const by = now.players.find((p) => p.carrying === 'thermostat'); if (by) add('catchIt', near(ear, by, 9), from(by)); }
    if (mine && (mine.hot ?? 0) >= FINALE.glowTicks / FINALE.burnTicks && mine.carrying && every(HZ / 2)) add('handSizzle', mine.hot!);
  }

  // M-129: the three small animals.
  const { film, brush, run } = now.vermin ?? {}, old3 = before.vermin;
  if (film) {
    const at = (s: number) => now.tick - film.since >= s * HZ && (!old3?.film || before.tick - film.since < s * HZ);
    // Whole on the TV and for whoever it jumps at; the others hear what it is from where they are, without the scare.
    const loud = !personal || film.who === me ? 1 : near(ear, SQUAT, 8) * .6;
    // Sebi is after somebody: the TV shows its cameras, not the film, and a scare without its rat is only noise.
    if (personal || !hunting(now.sebi)) for (const [s, name, volume] of WASHER_SOUNDS) if (at(s) && (loud === 1 || name !== 'ratSting')) add(name, volume * loud, loud === 1 ? undefined : from(SQUAT));
  }
  if (brush) {
    const at = now.players.find((p) => p.character === brush.who), own = brush.who === me, loud = own ? 1 : at ? near(ear, at, 8) * .7 : 0, on = now.tick - brush.since;
    if (old3?.brush?.since !== brush.since) add('dropThud', loud * .5);
    if (!brush.end && every(HZ)) add('bugRustle', loud * (on < VERMIN.climbTicks ? .9 : .9 - .6 * brush.bar), at && from(at));
    if (brush.bar > (old3?.brush?.bar ?? 0)) add('brushOff', loud * .8, at && from(at));
  }
  if (run && every(HZ / 2)) { const at = runAt((now.tick - run.since) / HZ); if (at?.moving) add('ratPatter', personal ? near(ear, at, 9) : .6, from(at)); }

  const it = now.moment, was2 = before.moment?.kind === 'chase' ? undefined : before.moment;
  if (it?.kind === 'hammer') {
    const { end } = it, at = (tick: number) => !!end && now.tick >= end.tick + tick && before.tick < end.tick + tick;
    // Pushed: the hands on him, the chair, the floor; picked up; and from down there his teeth, each time the jaw slips (sebi/rig.ts).
    if (end?.won) {
      // A phone is held at the ear's distance and has nothing else to play: his growl and teeth stood at its ceiling for three seconds.
      const close = personal ? .65 : 1;
      if (at(FINALE.meetsTicks)) add('shoveHit', .82, from(ANVIL));
      if (at(FINALE.chairTicks)) add('chairFall', .72, from(ANVIL));
      // His hammer strikes the table on its way down.
      if (at(FINALE.knockTicks)) add('hammerSmash', .25, from(ANVIL));
      if (at(FINALE.landsTicks)) add('bodyFall', .82, from(ANVIL));
      if (at(FINALE.snatchTicks)) add('catchIt', .8, from(ANVIL));
      if (at(FINALE.grindTicks[0] - 4)) add('sebiGrowl', (now.noScares ? .3 : .7) * close, from(ANVIL));
      if (FINALE.grindTicks.some(at)) add('teethSlip', close, from(ANVIL));
    }
    // The hand under it.
    if (end && it.how === 'take' && at(FINALE.strikeTicks)) add('shoveHit', .8, from(ANVIL));
  }

  // M-130: what they sing: from its start; after a wrong note from the next right one on; its last line in any case. It waits when the scene does, and ends with it.
  const sings = (state: typeof now) => { const c = state.moment; return c?.kind === 'chase' && c.id === 'bath' && !c.waits ? sung(c, state.tick - c.at) : undefined; };
  const second = sings(now), sang = sings(before), after = before.moment?.kind === 'chase' ? before.moment.part : undefined;
  if (second !== undefined && sang === undefined && (it?.kind !== 'chase' || it.part !== 'goes' || after === 'song')) list.push({ name: 'aria', volume: .7, from: second, ...(it?.kind === 'chase' && it.stand ? { spot: from(it.stand) } : {}) });
  if (second === undefined && sang !== undefined) list.push({ name: 'aria', volume: .7, from: Infinity });

  // M-115b: his shoulder against the door; then nothing but his breath and their hearts, until he has heard somebody.
  if (it?.kind === 'door') {
    const prior = was2?.kind === 'door' && was2.since === it.since ? was2.door : undefined, { blows, quiet, heard } = it.door!, wood = from(doorAt.get(DOOR_ID)!), last = blows.at(-1), hush = quiet.at(-1);
    if (!prior) add('omenSlam', .9, wood);
    if (last && last.tick !== prior?.blows.at(-1)?.tick) { add('doorShove', .55 + .45 * last.hard, wood); add('omenSlam', .45 * last.hard, wood); if (last.hard >= DOOR.heard) add('omenHit', .6, wood); }
    if (heard && heard.tick !== prior?.heard?.tick) add('sebiGrowl', .8, wood);
    if (hush && hush.to === undefined && !it.end) {
      if (quiet.length !== prior?.quiet.length) add('sebiBreath', .9, wood);
      if (every(HZ * .8, now.tick - hush.from)) add('heartbeat', personal ? .8 : .45);
    }
  }

  // M-128: how a press went; and torn loose.
  if (it?.kind === 'chase') {
    const prior = before.moment?.kind === 'chase' ? before.moment : undefined, spot = it.stand && from(it.stand);
      if (it.id !== 'bookcase') for (const mark of it.marks ?? []) if (mark.hit !== undefined && prior?.at === it.at && prior.marks?.find((m) => m.at === mark.at)?.hit === undefined && !((it.id === 'ankle' || it.id === 'struggle') && mark.hit))
        if (it.part === 'song') { if (!mark.hit) add('songOff', .9, spot); } else if (mark.hit || it.id !== 'slipper' || !throws(it.part) && it.part !== 'cut') add(mark.hit ? it.id === 'roachman' ? 'brushOff' : 'clothesDrop' : it.id === 'redDoor' ? 'gasp' : 'dropThud', .9, spot);
    if (it.id === 'struggle' && kneeLands(before, now)) add('ankleKick', 1, spot);
    if (it.part === 'loose' && prior?.part !== it.part) add('catchIt', 1, spot);
    if (it.id === 'bath' && !prior && now.water.length <= before.water.length) add('waterRun', .4, spot);
    // M-130: what happens in the picture is heard when it is seen: by the picture's time.
    const film = onFilm(now, now.tick), it2 = film.state.moment as typeof it, seen = film.tick - it2.at, reel = onFilm(before, before.tick), seenBefore = prior && prior.part === it.part ? reel.tick - (reel.state.moment as typeof it).at : -1;
    if (it.id === 'bath' && !it.waits) {
      if (it.part === 'dark' && seen >= LIGHT && seenBefore < LIGHT) add('lightSwitch', .9, spot);
      // Let go in the dark: a breath, and he has heard it.
      if ((it.part === 'dark' || it.part === 'found' || it.part === 'called') && prior?.part === 'dark' && it.closer > prior.closer) add('gasp', .5, spot);
    }
    // Sat on the hot radiator until he was gone.
    if (it.id === 'bill' && !it.waits && it.part === 'sniffs' && it.stand?.chose === 'sit' && seen >= jumps(it) && seenBefore >= 0 && seenBefore < jumps(it)) add(`burnt-${it.who}`, 1, spot);
    // M-130: the slipper lands; every step closer is a bang on the bathroom door.
    const falls = it.id === 'slipper' && !it.waits ? heard(it2) : undefined;
    if (falls !== undefined && seen >= falls && seenBefore < falls) add('dropThud', 1, spot);
    // (While it waits for their phone its clock stands still: the same knock would come again and again.)
    if (it.id === 'bath' && !it.waits && fists(it, now.tick - it.at).some((n) => it.at + n > before.tick)) add('fistKnock', .8, spot);
    if (it.id === 'bath' && !it.waits && it.part === 'caught' && now.tick - it.at >= OPENS && before.tick - it.at < OPENS) add('doorBang', 1, spot);
    // M-198: a friend's fist on the front door; their slipper on his head.
    if (it.part === 'lured' || it.part === 'fooled') for (const at of KNOCKS) if (seen >= at && seenBefore < at) add('fistKnock', .7);
    if (it.part === 'thrown' && seen >= LANDS * HZ && seenBefore < LANDS * HZ) add('bonk', 1);
    if (it.id === 'stairs') for (const [, name, volume] of stairSounds(before, now)) add(name, volume);
    if (it.id === 'rail') for (const [, name, volume] of railSounds(before, now)) add(name, volume * (name === 'sebiGrowl' && now.noScares ? .5 : 1));
    // (The miss that ends it is in the part before: it is over in the same tick.)
    if (it.id !== 'stairs' && it.id !== 'rail' && it.part === 'taken' && prior && prior.part !== it.part) add('dropThud', 1, spot);
    // M-167: their steps and the cockroaches.
    if (it.id === 'roachman') {
      // (By the part, not its start: that moves on while the scene waits for a phone.)
      const had = prior?.id === it.id && prior.part === it.part ? before.tick - prior.at : -1, has = now.tick - it.at;
      for (const [what, ticks] of Object.entries(HEARD[it.part] ?? {}) as [SoundName, readonly number[]][]) if (ticks.some((at) => had < at && has >= at)) add(what, what === 'footstep' ? .7 : .9);
      // On the phone of the one he is after, their own heart too, once he stands there.
      if (me === it.who && /^(stands|brush)$/.test(it.part) && every(HZ)) add('heartbeat', .7);
    }
    // M-131: the kick on the coffee table, and him over it and down on the other side; or his hands on their shirt.
    if (it.id === 'race' && it.part === 'grabbed' && prior?.part !== it.part) add('clothesDrop', 1);
    if (it.id === 'race' && (it.part === 'kicked' || it.part === 'out') && now.sebi) {
      const since = (view: typeof it | undefined, tick: number) => view?.part === 'kicked' ? tick - view.at : view?.part === 'out' ? KICKED + tick - view.at : -1, had = since(prior, before.tick), has = since(it, now.tick);
      for (const [at, what, loud] of [[3, 'doorShove', 1], [19, 'slipThud', 1]] as const) if (had < at && has >= at) add(what, loud, from(now.sebi));
    }
    // M-164: the pane goes aside, their clothes on the sill, a hand off the rail; their heart out there. The fall is not heard to end.
    if (it.id === 'balcony') {
      const had = prior?.part === it.part ? before.tick - prior.at : -1, has = now.tick - it.at, at = (tick: number) => had < tick && has >= tick;
      if (it.part === 'climb') { if (at(3)) add('windowOpen', .9); if (at(20)) add('clothesDrop', .8); }
      // Over the boxes and down behind them; he breathes over them, and is louder for every sound they make.
      if (it.part === 'boxes') { if (at(7)) add('dropThud', .45); if (at(16)) add('clothesDrop', .8); }
      if (it.part === 'down') { if (at(1)) add('clothesDrop', .8); if (at(8)) add('dropThud', .5); }
      if (it.part === 'low') { if (at(42)) add('sebiBreath', .8); if (every(HZ)) add('heartbeat', .8); }
      if (it.part !== 'slip' && it.closer > (prior?.closer ?? 0) && !it.end) add('gasp', .7);
      if (it.part === 'found' && at(4)) add('sebiGrowl', 1);
      if (it.part === 'slip' && at(7) || it.part === 'drops' && at(2)) add('clothesDrop', .9);
      if (/^(hang|slip)$/.test(it.part) && every(HZ)) add('heartbeat', .8);
    }
    if (it.id === 'bookcase') chaseSounds(it, now.tick, prior, before.tick, (name, volume, at) => add(name, volume, from(at)));
    // M-165: held by the ankle; and their heart while the kick is to come.
    if (it.id === 'ankle') {
      for (const [, name, volume] of ankleSounds(before, now)) add(name, volume, from(ANKLE));
      if (it.part === 'kick' && !it.waits && every(HZ * .8, now.tick - it.at)) add('heartbeat', personal ? .8 : .45);
    }
    // M-169: the fridge.
    if (it.id === 'fridge') for (const [name, volume] of fridgeSounds(it, prior?.id === it.id && prior.part === it.part ? before.tick - prior.at : -1, now.tick - it.at)) add(name, volume);
    // M-197: the throws.
    if (it.id === 'pass') for (const [name, volume] of lastSounds(it, prior?.id === it.id && prior.since === it.since && prior.part === it.part ? before.tick - prior.at : -1, now.tick - it.at)) add(name, volume);
    // M-160: the red door.
    if (it.id === 'burst') for (const [name, volume] of burstSounds(it, prior?.id === it.id ? before.tick - prior.since : -1, now.tick - it.since)) add(name, volume);
    // Into the hiding place, his face before theirs, his hands; and their heart while he is there.
    if (it.id === 'redDoor') {
      const begins = prior?.part !== it.part;
      if (begins && /^(dive|slip)$/.test(it.part)) add('clothesDrop', .8);
      if (begins && /Stare$|^found/.test(it.part)) add('sebiGrowl', it.part.startsWith('found') ? 1 : .7);
      if (begins && it.part === 'foundBehind') add('clothesDrop', 1);
      if (/^(under|behind)(Hush|Stare)?$/.test(it.part) && every(HZ)) add('heartbeat', .8);
    }
  }

  const red = now.red, old = before.red;
  if (red) {
    const inside = ear ? inRed(ear) : true;
    // M-117: a blow on the ice, a bare hand on it, and the one in the bed.
    if (red.hits > (old?.hits ?? 0)) { add('hammerBlow', inside ? 1 : .35); add(red.hits >= REDROOM.blows ? 'iceBreak' : 'iceCrack', inside ? 1 : .35); }
    if (red.knocks > (old?.knocks ?? 0)) add('dropThud', inside ? .5 : .15);
    const t = red.bed?.t ?? 0, was = old?.bed?.t ?? 0;
    if (inside && red.bed && old?.bed) {
      if (was <= 0 && t > 0) add('clothesDrop', .5);
      // M-141: once it gets up it is on its way to them, and nothing is heard of it until it has them.
      if (!red.bed.up && was < FILM.out && t >= FILM.out) add('omenBreath', .8);
      if (!red.bed.up && was < FILM.sat && t >= FILM.sat) add('omenCreak', .8);
    }
    if (red.caught && red.caught.tick !== old?.caught?.tick) add('doorShove', me && red.caught.who !== me ? .4 : 1);
    if (red.thermostat !== old?.thermostat) {
      if (red.thermostat === 'sebi') add('thermostatRip', .8);
      if (red.thermostat === 'hung') add('thermostatHang', 1);
      if (red.thermostat === 'floor') add('dropThud', .9);
    }
    if (red.glint && !old?.glint && inside) add('ghostPing', .5);
    // The red door hums for anyone standing near it in the hall.
    const door = doorAt.get(RED.door);
    if (ear && door && !inside && every(2 * HZ)) add('redDoorHum', near(ear, door, 4.5), from(door));
  }

  // M-032: up a flight.
  const stairs = now.stairs, climbed = before.stairs, tick = now.tick;
  if (stairs && !arrived && stairs.floor) {
    // The hiding place clicks like a thermostat for whoever is near; open, somebody walks about overhead.
    const theme = floorOf(stairs.floor)?.id;
    if (theme && stairs.done === undefined && personal && ear && every(SEARCH.clickTicks) && !onStairs(ear)) {
      const { sign } = hideout(theme), far = Math.hypot(sign.x - ear.x, sign.z - ear.z);
      // M-109: behind floor 1's door an old clock ticks.
      if (far < SEARCH.clickRange) add(theme === 'unicorn' ? 'clockTick' : 'statClick', .5 * (1 - far / SEARCH.clickRange) + .15, theme === 'unicorn' ? from(sign) : undefined);
    }
    if (theme && stairs.said !== undefined) {
      const t = tick - stairs.said;
      if (t >= SEARCH.noteTicks && t < SEARCH.noteTicks + 2.5 * HZ && every(9, t)) add('stepsAbove', .9);
    }
    // Floor 23: its door slams; each find breaks.
    if (stairs.floor === TOP && stairs.hello !== undefined && climbed?.hello === undefined) add('dropThud', 1);
    if (stairs.find && stairs.find.tick !== climbed?.find?.tick) add(stairs.odd?.length ? 'iceCrack' : 'iceBreak', .9);
    if (stairs.glow && !climbed?.glow) add('ghostPing', .6);
  }

  // M-042: a mistake in a floor's puzzle.
  const slip = now.stairs?.mistake;
  if (slip && slip.tick !== before.stairs?.mistake?.tick) {
    if (slip.kind === 'lock') add('lockRattle', Math.max(.45, near(ear, slip, 12)));
  }
  const tv = now.stairs?.puzzle, prev = before.stairs?.puzzle;
  // M-109: the lamp's switch, its failing, the handle off the floor and on its door.
  if (tv?.kind === 'lamp' && prev?.kind === 'lamp' && !arrived) {
    const lamp = lampSpot();
    if (tv.since !== prev.since) add('lampClick', Math.max(personal ? .25 : .5, near(ear, lamp, 9)), from(lamp));
    if (tv.flicker !== undefined && prev.flicker === undefined) add('lampBuzz', Math.max(personal ? .2 : .4, near(ear, lamp, 10)), from(lamp));
    if (tv.handle.by && !prev.handle.by) add('lockRattle', near(ear, tv.handle, 8) * .5);
    if (!tv.handle.by && prev.handle.by) add('dropThud', near(ear, tv.handle, 9) * .6);
    if (tv.open && !prev.open) add('lockOpen', .8);
  }
  // M-051: the cockroaches on a digit, for whoever is close to one: a rustle, livelier while they run from the light.
  if (personal && ear && tv?.kind === 'lock') for (const { room, spot: place, gone } of tv.digits) {
    const spot = digitSpot({ room, spot: place }), run = prev?.kind === 'lock' && gone > (prev.digits.find((d) => d.room === room)?.gone ?? gone);
    if (every(run ? HZ / 2 : HZ) && roomAt(ear) === room && !onStairs(ear)) add('skitter', near(ear, spot, 5) * (run ? .8 : .45));
  }
  if (slip?.kind === 'lock' && slip.tick !== before.stairs?.mistake?.tick) { add('torchOut', .8); if (!now.noScares && !slip.alone) add('ratRun', .8); }
  if (tv?.kind === 'lock' && tv.open && prev?.kind === 'lock' && !prev.open) add('lockOpen', .8);

  const sebi = now.sebi, was = before.sebi;
  // M-055: the bolt, the shoulder against the door, his breath behind it, what the light does to him, and to the torch.
  const door = doorAt.get(LOCKUP.room)!, old55 = before.lockup;
  if (jail?.shut && jail.since !== old55?.since) add('bolt', Math.max(personal ? .25 : .5, near(ear, door, 10)), from(door));
  if (jail?.bang !== undefined && jail.bang !== old55?.bang) add('doorShove', Math.max(personal ? .12 : .4, near(ear, door, 13)), boxed ? undefined : from(door));
  if (personal && ear && jail?.shut && sebi?.state === 'Watch' && was && Math.hypot(sebi.x - door.x, sebi.z - door.z) < .8 && Math.hypot(sebi.x - was.x, sebi.z - was.z) < .01
    && every(Math.round(2.3 * HZ))) add('doorBreath', near(ear, sebi, 4) * .9, from(sebi));
  if (sebi?.state === 'Flee' && was?.state !== 'Flee') add('sebiGrowl', (now.noScares ? .35 : 1) * Math.max(.3, near(ear, sebi, 16)), now.noScares ? { x: sebi.x, z: sebi.z, dull: true } : from(sebi));
  if (personal && mine?.blind && !before.players.find((p) => p.character === me)?.blind) add('torchDies', .9);
  // M-054: shut in, he bangs on the door: every screen hears it, near ones louder.
  if (sebi?.bang && sebi.bang !== was?.bang) add('doorBang', Math.max(SHUT.least, near(ear, sebi, SHUT.range)));
  // His steps on the stairs, in every flat and on the TV: the warning that he is almost here.
  // M-053: on the floors they come up louder and louder, and fade when he goes.
  // M-192: running up them, two steps at a time.
  if (sebi?.feast) { if (sebi.feast.runs !== undefined && every(6)) add('footstep', .9, from(sebi)); }
  else if (sebi?.state === 'Stairs' && !sebi.away) { if (every(HZ / 2)) sebi.steps === undefined ? add('footstep', .8, stairwell(.8)) : add('stairStep', sebi.steps, stairwell(sebi.steps)); }
  else if (personal && ear && sebi && was && !sebi.away && !was.away && inRed(sebi) === inRed(ear)) {
    // (His steps in the flat: M-116, client/tread.ts.) From the flip on his teeth too, now and then: every second may be it.
    if (now.act === 3 && every(HZ) && chance(now.tick) < .24) add('teethGrind', near(ear, sebi, 7), from(sebi));
  }
  // (M-141: no heartbeat and no breath while he stands at a hiding place: they told that something was coming.)
  // M-108: he is on his way, and by which door is heard from there: at the front door steps, then the lock; the red door creaks; it
  // knocks in the bathroom's pipes. Heard in the whole flat, and in the red room.
  if (sebi?.way && sebi.cycle?.phase === 'signs') {
    const { at } = WAYS[sebi.way], first = was?.cycle?.phase !== 'signs' || was.way !== sebi.way, left = sebi.cycle.left, spot = personal ? at : undefined;
    const loud = Math.max(.4, near(ear, at, 14)), again = (seconds: number) => first || every(Math.round(seconds * HZ));
    if (sebi.way === 'red') { if (again(3)) add('redDoorCreak', loud * .8, spot); }
    else if (sebi.way === 'pipes') { if (again(1.4)) add('radiatorKnock', loud, spot); }
    else if (left > 3) { if (again(.5)) add('footstep', loud * (1.1 - left * .06), spot); }
    else if (again(1)) add('lockRattle', loud, spot);
  }
  if (sebi && was && sebi.door !== was.door) {
    const at = WAYS[sebi.door ?? was.door!].at, spot = personal ? at : undefined;
    if (sebi.door) add(sebi.door === 'red' ? 'redDoorCreak' : 'doorOpen', Math.max(.35, near(ear, at, 14)), spot); else add('doorClose', Math.max(.35, near(ear, at, 14)), spot);
  }
  // While he is away: somebody behind the red door coughs, somebody walks on the stairs.
  if (sebi?.far && sebi.far.tick !== was?.far?.tick) {
    const { at } = WAYS.red;
    if (sebi.far.kind === 'cough') add('cough', Math.max(.12, near(ear, at, 12) * .5), personal ? { ...at, dull: true } : undefined);
  }
  if (sebi?.far?.kind === 'steps' && every(Math.round(.6 * HZ))) add('stepsAbove', Math.max(.15, near(ear, WAYS.front.at, 12) * .5), personal ? { ...WAYS.front.at, dull: true } : undefined);
  return list;
}
