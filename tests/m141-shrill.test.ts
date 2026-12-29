// M-141: Xer can't stand high, squeaky sounds. A sound that measures shrill does not come into the game: neither a file nor a synth.
// What is measured, and how: tools/sound/shrill.ts. A new or changed file: run `node tools/sound/shrill.ts`, then this.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { MASTER, MIX, SOUNDS } from '../shared/sound.ts';
import { draw } from '../tools/sound/offline.ts';
import { hashOf, LIST, measure, soundFiles, weight, type Entry, type Measure } from '../tools/sound/shrill.ts';

/** A tone above 1.5 kHz: 0 is a tenth of a second as loud as the loudest moment, -15 so much quieter or shorter. */
const TONE = -15;
/** A quick squeak: seconds. */
const CHIRP = .05;
/** Most of it above 2 kHz, for this long: a hiss in the ears. Quieter than `HEARD` (dBFS, as it is played) it is a rustle. */
const BRIGHT = { share: .8, seconds: .6 }, HEARD = -34;
/** People talking have clear high overtones, and s and ș: only a real shriek counts. */
const VOICES = /^shared\/(audio\/(players|sebi)\/|adita\/audio\/A|granny\/audio\/(voice|door|giggle|grumble)|audio\/phone_message|audio\/tv\/)|^host\/win\/wake\/audio\/P/, VOICE_TONE = 0;

/** The same weight for a thin steady tone above 8 kHz, up to the end of hearing: voices and exceptions of `TONE` too (M-129 found them). */
const WHINE = -25;

const OLD = 'Xer listened to both and wanted the old one back (clip 22, 26 Dec 2026)';
const CHOSEN = 'Xer chose it by ear (clip 25, 27 Dec 2026)';
/** By file or by name in `SOUNDS`, each with its reason. Take a line out when its sound is changed. */
const ALLOWED: Record<string, string> = {
  'shared/adita/audio/A01_buna_dimineata.m4a': 'Adiță\'s own voice, sung out; Xer approved his lines',
  'shared/adita/audio/S01_scare_hit.m4a': 'approved by Xer (M-116)',
  'host/win/audio/win-song.m4a': 'a song with singing, Xer\'s pick', 'host/win/audio/credits-song.m4a': 'a song with singing, Xer\'s pick',
  'host/win/audio/party-song.m4a': 'a song with singing, Xer\'s pick (M-159)',
  'host/win/win-cutscene.mp4': 'the same songs', 'client/film/win.m4a': 'the same songs',
  'shared/granny/audio/show.m4a': 'her TV show: people singing and talking; its single high tones are out',
  'shared/audio/arcade/tune.m4a': 'the old PC game\'s tune (M-125): its first note is 1.56 kHz for .18 s',
  'shared/audio/sfx/thermostatRip.m4a': OLD, 'shared/audio/sfx/radiatorTurn.m4a': OLD, 'shared/audio/sfx/doorOpen.m4a': OLD, ratRun: OLD, tvOff: OLD,
  'shared/audio/horror/ratSting.m4a': 'the washing machine\'s rat (M-129): Xer chose the sharp one, for this scare only',
  'shared/audio/sfx/saxTune1.m4a': 'the saxophone, approved by Xer (M-126)', 'shared/audio/sfx/saxTune2.m4a': 'the first tune is in it too (M-192)', 'shared/audio/sfx/saxSquawk.m4a': 'the saxophone, approved by Xer (M-126)',
  'shared/audio/sfx/faceRoach.m4a': CHOSEN, 'shared/audio/sfx/skitter.m4a': CHOSEN, 'shared/audio/sfx/bugRustle.m4a': CHOSEN,
  'shared/santas/film/sound.m4a': 'the carol, approved by Xer (M-127)',
};

function shrill(m: Measure, voice = false, played = 0) {
  const found: string[] = [];
  for (const tone of m.tones) if (weight(tone) > (voice ? VOICE_TONE : TONE)) found.push(`${tone.hz} Hz for ${tone.seconds} s at ${tone.at} s`);
  if (!voice && m.chirp > CHIRP) found.push(`a squeak at ${m.chirpHz} Hz, ${m.chirp} s`);
  if (!voice && m.high > BRIGHT.share && m.seconds > BRIGHT.seconds && played > HEARD) found.push(`${Math.round(m.high * 100)} % of it above 2 kHz for ${m.seconds} s`);
  if (m.whine && m.loud > -80 && weight(m.whine) > WHINE) found.push(`a thin whine at ${m.whine.hz} Hz, ${m.whine.seconds} s`);
  return found;
}

test('every sound file is measured, as it is now', () => {
  const list = JSON.parse(readFileSync(LIST, 'utf8')) as Record<string, Entry>, files = soundFiles();
  assert.deepEqual(files.filter((f) => list[f]?.hash !== hashOf(f)), [], 'new or changed: run node tools/sound/shrill.ts');
  assert.deepEqual(Object.keys(ALLOWED).filter((f) => !files.includes(f) && !(f in SOUNDS)), [], 'an exception for a file that is gone');
});

test('no sound file is shrill', () => {
  const list = JSON.parse(readFileSync(LIST, 'utf8')) as Record<string, Entry>, bad: Record<string, string[]> = {};
  for (const [file, m] of Object.entries(list)) {
    if ('silent' in m) continue;
    const found = shrill(m, VOICES.test(file)).filter((f) => !ALLOWED[file] || f.includes('whine'));
    if (found.length) bad[file] = found;
  }
  assert.deepEqual(bad, {});
});

test('no sound made in code is shrill, the stand-ins for files that do not load included', () => {
  const bad: Record<string, string[]> = {};
  for (const [name, sound] of Object.entries(SOUNDS)) {
    const m = measure(draw(sound.synth)), found = shrill(m, false, m.loud + 20 * Math.log10(MIX[sound.mix] * MASTER));
    if (found.length && !ALLOWED[name]) bad[name] = found;
  }
  assert.deepEqual(bad, {});
});

test('it would have caught what Xer heard: a squeal, a whistle under other sounds, a rat, a hiss', () => {
  const tone = (from: number, to: number, seconds: number, peak = .5) => (ctx: AudioContext, out: AudioNode, at: number) => {
    const it = ctx.createOscillator(), gain = ctx.createGain();
    it.frequency.setValueAtTime(from, at); it.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.value = peak; it.connect(gain).connect(out); it.start(at); it.stop(at + seconds);
  };
  const thud = SOUNDS.dropThud.synth;
  assert.ok(shrill(measure(draw(tone(4200, 3900, .24)))).length, 'the red door\'s old creak');
  assert.ok(shrill(measure(draw((c, o, t) => { thud(c, o, t); tone(5200, 5200, .4, .15)(c, o, t); }))).length, 'under a thud');
  assert.ok(shrill(measure(draw((c, o, t) => { thud(c, o, t); tone(15600, 15600, .8, .03)(c, o, t); }))).length, 'a whine only the young hear, under a thud');
  assert.ok(shrill(measure(draw(tone(2700, 3500, .09)))).length, 'a rat');
  assert.deepEqual(shrill(measure(draw(tone(180, 120, .5)))), []);
  assert.deepEqual(shrill(measure(draw(thud))), []);
});
