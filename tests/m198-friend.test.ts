// M-198: in three chases a friend gets a button: in time, the chased one is saved; not in time, or nobody there, it ends as it always did.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import { Room } from '../server/room.ts';
import { STAGES } from '../server/act1.ts';
import { inDark, INSIDE, HEEDS, LEAVES, SHUTS } from '../shared/act1/bath.ts';
import { CHASES, type ChaseId, type ChaseView } from '../shared/chases.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { FRIEND, FRIENDS_TURN, friendSeen, turnOf } from '../shared/friendplace.ts';
import { roomAt } from '../shared/level/apartment.ts';

/** Every way into a rescue: the chase, the choice before it, the part in which they fail, the friend's part, the part they are caught in. */
const WAYS: [ChaseId, 0 | 1, string, string, string][] = [
  ['bath', 0, 'song', 'knocks', 'caught'], ['bath', 1, 'dark', 'called', 'found'], ['stairs', 0, 'down', 'throw', ''], ['roachman', 0, 'brush', 'beam', ''],
];
/** The chased one does nothing right in `fails` and everything right before it. */
function play(id: ChaseId, way: 0 | 1, fails: string, { helper, friend }: { helper?: () => Character | undefined; friend?: 'hit' | 'late' | 'gone' }) {
  const c = new Chase(id, 'alex', 0, { helper }), parts: string[] = [], turns = new Set<Character>();
  let now = 0, over = false, last: ChaseView = c.view();
  for (; now < 90 * HZ && !over; now++) {
    const it = last = c.view(), mine = FRIENDS_TURN.has(it.part);
    if (parts.at(-1) !== it.part) parts.push(it.part);
    if (mine) turns.add(c.turn);
    const part = CHASES[id].parts[it.part];
    if (part.do === 'choose' && it.picked === undefined && now >= it.at + 10) c.act({ part: it.part, at: now, pick: way }, now);
    const does = mine ? friend === 'hit' : it.part !== fails && it.part !== 'trip';
    if (part.do === 'hold') c.act({ part: it.part, at: now, hold: does }, now);
    if (does) for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now) c.act({ part: it.part, at: now }, now);
    over = c.tick(now, !(mine && friend === 'gone'));
  }
  return { parts, turns: [...turns], won: c.end?.won, over, last };
}

for (const [id, way, fails, saves] of WAYS) test(`${id}, ${fails}: a friend in time saves them, a friend too late does not, and alone it is as it was`, () => {
  assert.equal(CHASES[id].rescue?.[fails], saves);
  assert.ok(FRIEND[id]);
  const alone = play(id, way, fails, {}), nobody = play(id, way, fails, { helper: () => undefined });
  assert.equal(alone.over, true);
  assert.equal(alone.won, false);
  assert.ok(!alone.parts.some((part) => FRIENDS_TURN.has(part)));
  assert.deepEqual(nobody.parts, alone.parts);
  const hit = play(id, way, fails, { helper: () => 'rada', friend: 'hit' });
  assert.equal(hit.over, true);
  assert.equal(hit.won, true, hit.parts.join(' '));
  assert.ok(hit.parts.includes(saves));
  assert.deepEqual(hit.turns, ['rada'], 'the button is the friend\'s');
  const late = play(id, way, fails, { helper: () => 'rada', friend: 'late' });
  assert.equal(late.won, false);
  // Caught in the same part as ever.
  assert.equal(late.parts.at(-1), alone.parts.at(-1));
  assert.equal(late.parts.filter((part) => part === saves).length, 1, 'asked once');
  // A friend whose phone is gone does not let them die for it.
  assert.equal(play(id, way, fails, { helper: () => 'rada', friend: 'gone' }).won, true);
});

test('the friend has the button only in their own part, and is seen only while they help', () => {
  const it = { who: 'alex', friend: 'rada' } as const;
  assert.equal(turnOf({ ...it, part: 'knocks' }), 'rada');
  assert.equal(turnOf({ ...it, part: 'caught' }), 'alex');
  assert.equal(turnOf({ who: 'alex', part: 'knocks' }), 'alex');
  assert.equal(friendSeen({ ...it, part: 'lured' }), 'rada');
  assert.equal(friendSeen({ ...it, part: 'found' }), undefined);
});

test('the bathroom in the dark goes on without a jump: he stands, hears the knock, and leaves as he does when they held', () => {
  assert.equal(inDark('called', 50), inDark('fooled', 0));
  assert.ok(inDark('called', 0)! > INSIDE && inDark('called', 0)! < LEAVES);
  for (let n = 0; n < HEEDS + 30; n++) { const step = inDark('fooled', n + 1)! - inDark('fooled', n)!; assert.ok(step >= 0 && step <= 1, `${n}: ${step}`); }
  assert.equal(inDark('fooled', HEEDS), LEAVES);
  const parts = CHASES.bath.parts, dark = parts.dark, fooled = parts.fooled;
  assert.ok(dark.do === 'hold' && fooled.do === 'watch' && inDark('fooled', fooled.ticks) === dark.ticks && dark.ticks > SHUTS);
});

test('where the friend of the bathroom and of the roach man stands is the hall', () => {
  for (const id of ['bath', 'roachman'] as const) assert.equal(roomAt(FRIEND[id]!), 'hall');
  assert.ok(STAGES.bath('bath', { x: 5.6, z: 2.2 }, []).parts.fooled);
});

test('somebody already stands on the friend\'s mark: as the scene ends the friend is beside them, in the hall and not in them', () => {
  const room = new Room('TEST') as any, at = FRIEND.bath!, session = (character: Character, pose: object) => ({ character, pose: { yaw: 0, ...pose }, socket: 's', input: {}, connected: true });
  const rada = session('rada', at), klax = session('klax', { x: at.x, z: at.z });
  room.sessions = new Map([rada, klax].map((s, i) => [`${i}`, s])); room.living = () => [rada, klax];
  room.helped({ id: 'bath', who: 'alex', view: () => ({ friend: 'rada' }) });
  const { x, z } = rada.pose as unknown as { x: number; z: number };
  assert.ok(Math.hypot(x - at.x, z - at.z) >= .55 && Math.hypot(x - at.x, z - at.z) < 1.6);
  assert.equal(roomAt({ x, z }), 'hall');
  assert.deepEqual(klax.pose, { yaw: 0, x: at.x, z: at.z });
});

test('who helps: the nearest who is in the round and has a phone in the hand, and never the chased one', () => {
  const room = new Room('TEST') as any, session = (character: Character, x: number, more = {}) => ({ character, pose: { x, z: 0 }, socket: 's', input: {}, lastInput: 0, ...more });
  room.round = { ...room.round, elapsed: 5 }; room.participants = new Set(['alex', 'rada', 'marica', 'klax']);
  const alex = session('alex', 0), all = (...others: object[]) => { room.sessions = new Map([alex, ...others].map((s, i) => [`${i}`, s])); return room.helper(alex); };
  assert.equal(all(), undefined);
  assert.equal(all(session('rada', 3), session('klax', 1)), 'klax');
  assert.equal(all(session('rada', 3), session('klax', 1, { ghost: true })), 'rada');
  assert.equal(all(session('rada', 3, { socket: undefined }), session('klax', 1, { away: true }), session('marica', 2, { input: undefined })), undefined);
});
