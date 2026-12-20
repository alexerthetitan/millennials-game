// M-024 step 9, Sebi's voice (gameplay v2 §15, vault "Sebi - voice and lines"): every line the server can say has a
// recording (normal + horror, Ogg + AAC), the server's line lengths match the manifest, he never talks over himself
// (quiet for the line's length + 0.4 s), each line carries a count and its start tick, the page picks the horror take
// in act 3, and the subtitles come from shared/strings.ro.ts.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { Sebi } from '../server/sebi.ts';
import { CHARACTERS, HZ } from '../shared/constants.ts';
import { voice } from '../shared/strings.ro.ts';
import { LINE_SECONDS } from '../shared/voice-lines.ts';

const dir = 'shared/audio/sebi/';
type Line = { id: string; text: string; duration_s: number;
  files: { ogg: string; m4a: string; horror: { ogg: string; m4a: string } } };
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8')) as { lines: Line[] };
const byId = new Map(manifest.lines.map((line) => [line.id, line]));
/** Lines that are subtitle-only on purpose (no recording yet). */
const TEXT_ONLY = new Set(['W01']);

/** Every line id the server can say: literal ids in server/, plus the catch line per character. */
function spoken() {
  const ids = new Set<string>();
  for (const file of readdirSync('server').filter((f) => f.endsWith('.ts'))) {
    const code = readFileSync('server/' + file, 'utf8');
    for (const [, id] of code.matchAll(/'((?:L|W)\d\d)'/g)) ids.add(id);
    if (code.includes('`L17_${')) for (const c of CHARACTERS) ids.add('L17_' + c);
  }
  return ids;
}

test('every line the server can say has a normal and a horror recording, Ogg and AAC, on disk', () => {
  const ids = spoken();
  assert.ok(ids.size >= 25, 'found the line ids in server/: ' + [...ids].join());
  const missing = [...ids].filter((id) => !byId.has(id));
  assert.deepEqual(missing.filter((id) => !TEXT_ONLY.has(id)), [], 'ids with no recording');
  assert.deepEqual(missing, [...TEXT_ONLY], 'W01 (water lure) is the only text-only line');
  for (const id of ids) {
    const line = byId.get(id);
    if (!line) continue;
    for (const file of [line.files.ogg, line.files.m4a, line.files.horror.ogg, line.files.horror.m4a]) {
      assert.ok(existsSync(dir + file), id + ': ' + file);
    }
    // voice.ts builds the path from the id: <horror/>{ogg,m4a}/<id>.<ext>.
    assert.equal(line.files.ogg, `ogg/${id}.ogg`);
    assert.equal(line.files.horror.m4a, `horror/m4a/${id}.m4a`);
  }
  // Nothing recorded that the server can never say.
  // Line bank v2 pools are wired as they get their triggers (M-026 step 8 names every pool); until then the ids
  // not yet spoken must at least be v2 lines.
  const unsaid = manifest.lines.filter((l) => !ids.has(l.id));
  assert.deepEqual(unsaid.filter((l) => (l as { bank?: string }).bank !== 'v2').map((l) => l.id), [], 'recorded but never said');
});

test('LINE_SECONDS equals the manifest durations, id for id', () => {
  assert.equal(manifest.lines.length, 68, '27 v1 lines + 41 line bank v2 lines (M-026)');
  assert.deepEqual(Object.keys(LINE_SECONDS).sort(), manifest.lines.map((l) => l.id).sort());
  for (const line of manifest.lines) assert.equal(LINE_SECONDS[line.id], line.duration_s, line.id);
});

type Talker = { say(id: string, now: number, gap?: number): void };
const talk = (sebi: Sebi) => sebi as unknown as Talker;

test('after a line he is quiet for its length + 0.4 s: two triggers in a row give one line', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  talk(sebi).say('L01', 100);
  talk(sebi).say('L02', 101);
  assert.equal(sebi.snapshot().say?.id, 'L01', 'the second trigger is dropped, not queued');
  const quiet = Math.ceil((LINE_SECONDS.L01 + .4) * HZ);
  talk(sebi).say('L02', 100 + quiet - 1);
  assert.equal(sebi.snapshot().say?.id, 'L01', 'still within L01 + 0.4 s');
  talk(sebi).say('L02', 100 + quiet);
  assert.equal(sebi.snapshot().say?.id, 'L02', 'right after the window');
  // The window follows the line: L13 (2.23 s) is short.
  const short = new Sebi(0, { freeTalk: true });
  talk(short).say('L13', 0);
  talk(short).say('L02', Math.ceil((2.23 + .4) * HZ));
  assert.equal(short.snapshot().say?.id, 'L02');
});

test('the same line is not repeated within its gap, another line can be', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  talk(sebi).say('L07', 0, 15);
  talk(sebi).say('L07', 10 * HZ, 15);
  assert.equal(sebi.snapshot().say?.n, 1, 'L07 again after 10 s: no');
  talk(sebi).say('L07', 15 * HZ, 15);
  assert.equal(sebi.snapshot().say?.n, 2, 'after 15 s: yes');
});

test('W01 (no recording) is a subtitle only and does not silence him', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  talk(sebi).say('W01', 0);
  talk(sebi).say('L02', 1);
  assert.equal(sebi.snapshot().say?.id, 'L02');
});

test('say.n counts up and say.tick is the tick the line started', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const seen: { id: string; n: number; tick: number }[] = [];
  let at = 40;
  for (const id of ['L01', 'L02', 'L03', 'L04']) {
    talk(sebi).say(id, at);
    seen.push(sebi.snapshot().say!);
    at += Math.ceil((LINE_SECONDS[id] + .4) * HZ);
  }
  assert.deepEqual(seen.map((s) => s.n), [1, 2, 3, 4]);
  assert.deepEqual(seen.map((s) => s.tick), [40, 40 + 127, 40 + 127 + 107, 40 + 127 + 107 + 89]);
  // The snapshot keeps the latest line (with its old tick) after it ended: pages use n, not presence.
  assert.equal(sebi.snapshot().say?.tick, seen[3].tick);
});

test('priority: only the win line (concede) cuts in; a catch (L17) or stare line during a line is dropped', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  talk(sebi).say('L14', 0);
  talk(sebi).say('L17_alex', 5, 12);
  assert.equal(sebi.snapshot().say?.id, 'L14', 'the catch line waits for nothing: it is lost (no priority in say())');
  sebi.concede(6);
  assert.deepEqual(sebi.snapshot().say, { id: 'L24', n: 2, tick: 6 }, 'L24 over anything he was saying');
});

test('act 3 plays the horror take (L24 always normal); Ogg first, AAC fallback (voice.ts, source level)', () => {
  // voice.ts uses import.meta.glob (Vite only), so this checks the rule in its source; the browser test checks the URLs.
  const code = readFileSync('shared/voice.ts', 'utf8');
  assert.match(code, /const horror = state\.act === 3;/);
  assert.match(code, /ALWAYS_NORMAL = new Set\(\['L24'\]\)/);
  assert.match(code, /`\.\/audio\/sebi\/\$\{horror && !ALWAYS_NORMAL\.has\(id\) \? 'horror\/' : ''\}\$\{format\}\/\$\{id\}\.\$\{format\}`/);
  assert.match(code, /canPlayType\('audio\/ogg; codecs="opus"'\) \? 'ogg' : 'm4a'/);
  // A line that started more than 1.5 s ago is not played late; each n once.
  assert.match(code, /state\.tick - say\.tick <= 1\.5 \* HZ/);
  assert.match(code, /if \(say\.n === heard\) return;/);
});

test('subtitles come from strings.ro.ts, one per line, same text as the recording', () => {
  for (const id of [...byId.keys(), ...TEXT_ONLY]) assert.ok(voice[id], 'subtitle for ' + id);
  const differ = manifest.lines.filter((l) => voice[l.id] !== l.text).map((l) => l.id);
  assert.deepEqual(differ, [], 'subtitle text differs from the manifest (the recording)');
});

test('no Romanian text in game code outside shared/strings.ro.ts (comments and the take deck data excepted)', () => {
  const files: string[] = [];
  const walk = (path: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = path + '/' + entry.name;
      if (entry.isDirectory()) { if (!['node_modules', 'dist', 'audio', 'data'].includes(entry.name)) walk(full); }
      else if (/\.ts$/.test(entry.name) && !full.endsWith('strings.ro.ts')) files.push(full);
    }
  };
  for (const root of ['server', 'shared', 'client', 'host']) walk(root);
  const bad: string[] = [];
  for (const file of files) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    code.split('\n').forEach((line, n) => { if (/[ăâîșțĂÂÎȘȚşţ]/.test(line)) bad.push(`${file}:${n + 1}: ${line.trim()}`); });
  }
  assert.deepEqual(bad, []);
});

// ── The "found you" line after a hiding check (L16) ──
import { ThermalRound } from '../server/thermal.ts';
import { SEBI } from '../shared/constants.ts';
import { standSpot } from '../shared/level/motion.ts';
import type { World } from '../server/sebi.ts';
import type { Player } from '../shared/protocol.ts';

/** Sebi at a hiding spot with Alex inside, not holding breath: the lines he says through the check. */
function checkLines(act: 2 | 3, spot: string) {
  const sebi = new Sebi(0, { freeTalk: true });
  const round = new ThermalRound();
  Object.assign(round as unknown as { act: number; temperature: number }, { act, temperature: act === 2 ? 11 : 17 });
  (sebi as unknown as { alerts: number }).alerts = SEBI.alerts.filter((t) => t <= round.temperature).length;
  const at = standSpot(spot, { x: 3, z: 3 });
  const alex: Player = { character: 'alex', connected: true, x: at.x, z: at.z, yaw: 0, hidden: spot };
  const inner = sebi as unknown as { pose: { x: number; z: number; yaw: number }; state: string; path: unknown[]; act: number;
    check?: { spot: string; ticks: number; queue: string[] } };
  inner.pose = { ...at, yaw: 0 };
  inner.act = act;
  inner.state = 'Check';
  inner.path = [];
  inner.check = { spot, ticks: 0, queue: [] };
  const w: World = { round, closed: [], dark: [], windows: [], burned: [], noises: [], lures: [], fix: () => {},
    // As in the Room: a hidden player is not among the people he can see.
    players: [],
    found: (id: string) => id === spot ? [alex] : [], hiding: () => undefined,
    red: { thermostat: act === 3 ? 'ice' : 'hung', cracks: 0, alarm: false, rip: () => {}, place: () => {} } } as unknown as World;
  const lines: string[] = [];
  let caught = false;
  for (let i = 0; i < 6 * HZ; i++) {
    round.tick();
    sebi.tick(w);
    const id = sebi.snapshot().say?.id;
    if (id && !lines.includes(id)) lines.push(id);
    caught ||= sebi.snapshot().target === 'alex';
  }
  return { lines, caught };
}

test('he says "found you" over his own check line (urgent lines ignore the quiet window)', () => {
  // CHECK = 1 s warn + 3 s hold = 80 ticks; L15 + 0.4 s = 86 ticks, L20 + 0.4 s = 99 ticks: L16 lands in that window, so it is urgent.
  const two = checkLines(2, 'sebiBed'), three = checkLines(3, 'sebiBed');
  assert.ok(two.caught && three.caught, 'he found and grabbed Alex both times');
  assert.deepEqual(two.lines, ['L15', 'L16'], 'act 2');
  assert.deepEqual(three.lines, ['L20', 'L16'], 'act 3');
});
