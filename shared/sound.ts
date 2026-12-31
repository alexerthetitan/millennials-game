// Every sound that is not Sebi's voice: recorded files from ./audio/sfx (AAC, mono, all at about -20 dBFS in their
// loudest 100 ms, M-032b) and the music from ./audio/music (-20 LUFS); how loud each kind plays is the MIX table. The
// files are sound-library PREVIEWS for private play only: replace them with licensed or CC0 files before any public
// release. If a file fails to load or decode, play() falls back to the synth.
// One AudioContext per page, resumed on the first tap or key (browsers start it suspended).
import { EYE_HEIGHT } from './constants.ts';
import { floorAt, type Air } from './level/air.ts';
import { freeze, frozen } from './pause.ts';
import { FOLEY, STEPS } from './sprites.ts';

let context: AudioContext | undefined;
let master: GainNode | undefined;
/** M-039: after the master, everything the game plays goes through here: shut while a scare is on. */
let house: GainNode | undefined;
/** M-098: before the master: all but the music. Shut on the TV page during an online round. */
let room: GainNode | undefined;
let apart = false;
/** M-114: the last one, for everything that is heard: the player's own sound switch. */
let exit: GainNode | undefined;
let muted = false;
/** M-128: slow motion takes the high end off everything; between the master and the last switch, only while it does. */
let dull: BiquadFilterNode | undefined;
let speed = 1;
/** What the house goes into: a player's own page has a limiter there (upClose). */
let tail: AudioNode | undefined;
/** The master's level. */
export const MASTER = .9;

export function audio() {
  if (!context) {
    // M-190: a browser that gives none (no sound device, too many of them): one that never runs, and the page goes on in silence.
    try { context = new AudioContext(); } catch { context = new OfflineAudioContext(2, 1, 44_100) as unknown as AudioContext; }
    master = context.createGain();
    master.gain.value = MASTER;
    house = context.createGain();
    exit = new GainNode(context, { gain: muted ? 0 : 1 });
    exit.connect(context.destination);
    master.connect(house).connect(exit);
    room = new GainNode(context, { gain: apart ? 0 : 1 });
    room.connect(master);
    // iPhones: play with the ringer switch on silent too (Safari 16.4+; ignored elsewhere).
    try { (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = 'playback'; } catch { /* Not there. */ }
    // M-046: whatever it is that is not `running`: after a locked screen or a call iOS says `interrupted`. In every tap,
    // and as soon as the page is seen again.
    // Not while the round is paused.
    const resume = () => { if (!frozen() && context!.state !== 'running') void context!.resume().catch(() => {}); };
    for (const type of ['pointerdown', 'keydown', 'touchend', 'click'] as const) addEventListener(type, resume, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
    addEventListener('pageshow', resume);
    if (frozen()) void context.suspend().catch(() => {}); else resume();
  }
  return { context, out: room!, music: master!, /** Past the master and every silence. */ exit: exit! };
}
/** M-114: this page's sound off, or on again. What plays goes on unheard. */
export function setMuted(on: boolean) {
  muted = on;
  if (context) glide(exit!.gain, on ? 0 : 1, .03, context.currentTime);
}
/** M-098: friends far apart hear their own pages; the TV page, over a screen share or on the same laptop, would say all of it
 *  again. On: this page plays only its music (and what a video says for itself). */
export function onlyMusic(on: boolean) {
  if (on === apart) return;
  apart = on;
  if (context) glide(room!.gain, on ? 0 : 1, .05, context.currentTime);
}
export const isOnlyMusic = () => apart;
/** The sound was on when the round was paused. */
let held = false;
/** M-046: the round is paused, or goes on. The audio clock stops with it: every line, loop and planned sound stays where
 *  it was and carries on from there. */
export function standStill(on: boolean) {
  if (!freeze(on) || !context) return;
  held = on && context.state === 'running';
  void (on ? context.suspend() : context.resume()).catch(() => {});
}
/** What starts now is heard: at once, or when the pause ends. */
export const sounding = () => audio().context.state === 'running' || frozen() && held;

function glide(param: AudioParam, to: number, seconds: number, at: number) {
  param.cancelScheduledValues(at);
  param.setValueAtTime(param.value, at);
  param.linearRampToValueAtTime(to, at + Math.max(.01, seconds));
}
/** M-039: everything out within `seconds` (or back). */
export function hush(on: boolean, seconds = .1) {
  const { context: ctx } = audio();
  glide(house!.gain, on ? 0 : 1, seconds, ctx.currentTime);
}
/** M-033 B: everything down to `level` of itself for a while (1: back). */
export function duck(level: number, seconds: number) {
  try {
    const { context: ctx } = audio();
    glide(house!.gain, level, seconds, ctx.currentTime);
  } catch { /* No audio on this page. */ }
}
/** M-128, every frame: how fast the picture runs (1: as always). The slower, the more it sounds as if from under water. */
export function muffle(rate: number) {
  if (rate === speed || !context) return;
  if (speed === 1) {
    dull ??= new BiquadFilterNode(context, { type: 'lowpass', Q: .5 });
    dull.frequency.value = CLEAR;
    house!.disconnect();
    house!.connect(dull).connect(tail ?? exit!);
  }
  speed = rate;
  // Down to MUFFLED at a quarter of the speed, by octaves.
  dull!.frequency.setTargetAtTime(CLEAR * (MUFFLED / CLEAR) ** Math.min(1, (1 - rate) / .75), context.currentTime, .02);
  if (rate === 1) { house!.disconnect(); dull!.disconnect(); house!.connect(tail ?? exit!); }
}
const CLEAR = 18000, MUFFLED = 420;

/** M-045: the same silence, written on the audio clock ahead of time (hush(false) calls it off). */
export function silence(from: number, to: number) {
  const { context: ctx } = audio(), gain = house!.gain, start = Math.max(from, ctx.currentTime);
  if (to <= start) return;
  gain.cancelScheduledValues(ctx.currentTime);
  gain.setValueAtTime(1, start);
  gain.linearRampToValueAtTime(0, start + .02);
  gain.setValueAtTime(0, to - .01);
  gain.linearRampToValueAtTime(1, to);
}

function noise(ctx: AudioContext, seconds: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  return source;
}

/** A gain that rises to `peak` in `attack` s and is silent again `seconds` after `at`. */
function envelope(ctx: AudioContext, out: AudioNode, at: number, seconds: number, peak: number, attack = .005) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(.0001, at + seconds);
  gain.connect(out);
  return gain;
}

// Four building blocks for the placeholders below.
/** Filtered noise: scrapes, cloth, water, grit. */
function grit(ctx: AudioContext, out: AudioNode, at: number, seconds: number, frequency: number, peak: number) {
  const source = noise(ctx, seconds);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 1.2;
  source.connect(filter).connect(envelope(ctx, out, at, seconds, peak, .004));
  source.start(at);
}
/** A sine that drops in pitch: thuds, steps, heartbeats. */
function thump(ctx: AudioContext, out: AudioNode, at: number, from: number, to: number, seconds: number, peak: number) {
  sweep(ctx, out, at, from, to, seconds, peak, 'sine');
}
/** A short pure tone that rings out: metal, glass, clicks. */
function ring(ctx: AudioContext, out: AudioNode, at: number, frequency: number, seconds: number, peak: number) {
  sweep(ctx, out, at, frequency, frequency, seconds, peak, 'sine');
}
function sweep(ctx: AudioContext, out: AudioNode, at: number, from: number, to: number, seconds: number, peak: number,
  type: OscillatorType) {
  const tone = ctx.createOscillator();
  tone.type = type;
  tone.frequency.setValueAtTime(from, at);
  if (to !== from) tone.frequency.exponentialRampToValueAtTime(to, at + seconds);
  tone.connect(envelope(ctx, out, at, seconds, peak, .008));
  tone.start(at);
  tone.stop(at + seconds + .02);
}

/** M-130: a sung `la`: a buzz through the two bands of an open mouth, a little unsteady. `dull`: heard through a door, nothing above it. */
function la(ctx: AudioContext, out: AudioNode, at: number, from: number, to: number, seconds: number, peak: number, dull = 1900) {
  const voice = ctx.createOscillator(), shake = ctx.createOscillator(), depth = ctx.createGain(), door = ctx.createBiquadFilter();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(from * .94, at);
  voice.frequency.exponentialRampToValueAtTime(from, at + .06);
  if (to !== from) voice.frequency.exponentialRampToValueAtTime(to, at + seconds);
  shake.frequency.value = 5.2;
  depth.gain.value = from * .012;
  shake.connect(depth).connect(voice.frequency);
  door.type = 'lowpass';
  door.frequency.value = dull;
  door.connect(envelope(ctx, out, at, seconds, peak, .05));
  for (const [band, q, k] of [[640, 5, 1], [1080, 7, .55]]) {
    const mouth = ctx.createBiquadFilter(), much = ctx.createGain();
    mouth.type = 'bandpass'; mouth.frequency.value = band; mouth.Q.value = q; much.gain.value = k * 2.2;
    voice.connect(mouth).connect(much).connect(door);
  }
  for (const one of [voice, shake]) { one.start(at); one.stop(at + seconds + .05); }
}

/** M-032b: how loud each kind of sound plays, on top of the cue's own volume (distance). Sebi's voice (about -10 dBFS in
 *  its loudest 100 ms, against the files' -20) stays above all of it. */
export const MIX = {
  doors: .45, furniture: .35, steps: .6, house: .6, events: 1,
  /** (Acts 1 and 2: .22 until M-179, 20 dB under his voice and not noticed.) */
  music: { 1: .3, 2: .3, /** (.28 until M-211: room for the scares.) */ 3: .2 }, chase: .35, chasePhone: .9, montage: .4,
  /** M-171: the song of Proprietara's flat: on the TV a little louder than act 3's music (2 dB); a player's page plays it too, as it has no other music there. */
  hers: .36, hersPhone: .45,
  /** M-092: Sebi's own TV (M-189: and the living room's), on the page of a player in that room (M-098: the TV page is silent, so this is all there is of it). */
  hisTv: .28,
  /** M-037, the win cutscene as a whole: the TV's voice level (host/main.ts), so his lines are as loud as in the round. */
  film: .7,
  /** M-095: the film of the snatch on a phone, under the TV's. */
  filmPhone: .55,
  /** M-125: Marică's PC by itself: the TV's, a phone's under it; the fingers on the one screen they are on. */
  haunted: .9, hauntedPhone: .5, fingers: 1,
} as const;
const sfx = (name: string) => new URL(`./audio/sfx/${name}.m4a`, import.meta.url).href;
/** M-116 (tools/sound/horror.py); the takes of a sprite lie in ./sprites.ts. */
const horror = (name: string) => new URL(`./audio/horror/${name}.m4a`, import.meta.url).href;
const takes = (name: string, n: number) => Array.from({ length: n }, (_, i) => sfx(`${name}-${i + 1}`));

/** Sebi's open slides on what is under them there (M-116). */
const slides = (at?: Spot): Takes => ({ wood: STEPS.sebiWood, carpet: STEPS.sebiCarpet, tile: STEPS.sebiTile, stone: STEPS.sebiStone, stair: STEPS.sebiStone })[at ? floorAt(at) : 'stone'];

type Synth = (ctx: AudioContext, out: AudioNode, at: number) => void;
/** `files`: variations, one picked at random per play (never one of the last two). */
interface Sound { synth: Synth; mix: 'doors' | 'furniture' | 'steps' | 'house' | 'events';
  file?: string; files?: readonly string[];
  /** M-130: of one `voice` only the last is heard. */
  voice?: string;
  /** M-116: what a player's page (upClose) plays in its place; `db`: how loud a volume is there (loudest 100 ms, dBFS). */
  /** M-126: a tune, never a little faster or slower. */
  steady?: true;
  /** M-211: the hit of a scare (tools/sound/strikes.py): past MIX and the master, and all the rest falls away under it. Not one with a place in the room. */
  strike?: true;
  close?: { file: string; takes?: (at?: Spot) => Takes; db?: (volume: number) => number } }
type Takes = readonly (readonly [number, number])[];

/** Without its file it is not heard. */
const silent: Synth = () => {};

const slam: Synth = (ctx, out, at) => { thump(ctx, out, at, 120, 36, .5, .9); grit(ctx, out, at, .4, 1900, .5); };

/** Sounds by name: a recorded file where there is one, the synth otherwise. Keep the names. */
export const SOUNDS = {
  /** The 1 s white-noise burst with a 60 Hz hum under the TV static at the 16 °C flip. */
  staticBurst: { mix: 'events', file: sfx('staticBurst'), synth(ctx, out, at) {
    const hiss = noise(ctx, 1);
    hiss.connect(envelope(ctx, out, at, 1, .5, .01));
    hiss.start(at);
    const hum = ctx.createOscillator();
    hum.frequency.value = 60;
    hum.connect(envelope(ctx, out, at, 1, .35, .02));
    hum.start(at);
    hum.stop(at + 1);
  } },
  /** "Clac": the fuse goes and every light dies. */
  powerCut: { mix: 'events', file: sfx('powerCut'), close: { file: horror('powerCut') }, synth(ctx, out, at) {
    const click = noise(ctx, .08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    click.connect(filter).connect(envelope(ctx, out, at, .09, .9, .002));
    click.start(at);
    const thud = ctx.createOscillator();
    thud.frequency.setValueAtTime(140, at);
    thud.frequency.exponentialRampToValueAtTime(40, at + .25);
    thud.connect(envelope(ctx, out, at, .3, .6));
    thud.start(at);
    thud.stop(at + .3);
  } },
  /** Sebi grinding his teeth, close by in the horror act. */
  teethGrind: { mix: 'events', file: sfx('teethGrind'), synth(ctx, out, at) {
    for (let i = 0; i < 5; i++) grit(ctx, out, at + i * .11, .09, 1800 + i * 90, .22);
  } },
  /** One of Sebi's steps on the parquet. */
  footstep: { mix: 'steps', files: takes('footstep', 6), close: { file: horror('steps'), takes: slides }, synth(ctx, out, at) {
    thump(ctx, out, at, 95, 48, .12, .5);
    grit(ctx, out, at, .05, 700, .12);
  } },
  /** M-053: the same steps on the stairs, the warning before he comes: over the music in every room. */
  stairStep: { mix: 'events', files: takes('footstep', 6), close: { file: horror('steps'), takes: slides, db: (volume) => -42 + 12 * volume }, synth(ctx, out, at) {
    thump(ctx, out, at, 95, 48, .12, .5);
    grit(ctx, out, at, .05, 700, .12);
  } },
  /** M-166, chase 8 on the stairs: a player's shoe on a step, run; a palm that comes down on the landing. */
  runStair: { mix: 'events', close: { file: horror('steps'), takes: () => STEPS.sneakerStair, db: (volume) => -42 + 12 * volume }, synth(ctx, out, at) { thump(ctx, out, at, 110, 60, .08, .35); grit(ctx, out, at, .05, 600, .12); } },
  palmDown: { mix: 'events', close: { file: horror('foley'), takes: () => FOLEY.bare, db: (volume) => -40 + 12 * volume }, synth(ctx, out, at) { thump(ctx, out, at, 140, 70, .08, .4); grit(ctx, out, at, .05, 500, .2); } },
  /** M-054: Sebi's fists on a door that does not open: three dull blows, the boards rattle. */
  doorBang: { mix: 'events', synth(ctx, out, at) {
    for (const [t, k] of [[0, 1], [.2, .85], [.44, 1]]) {
      thump(ctx, out, at + t, 130, 52, .18, .95 * k);
      grit(ctx, out, at + t, .07, 420, .4 * k);
      grit(ctx, out, at + t + .05, .05, 1500, .1 * k);
    }
  } },
  /** M-130: one fist on the bathroom door: dull wood, the glass in it answers low. */
  fistKnock: { mix: 'events', synth(ctx, out, at) {
    thump(ctx, out, at, 165, 78, .1, .7);
    grit(ctx, out, at, .04, 520, .3);
    grit(ctx, out, at + .02, .06, 900, .06);
  } },
  /** M-130: the song in the bathroom: la, la, laa, in a man's or a woman's low voice; with him along behind the door; and gone wrong. */
  /** What they sing in the shower (CREDITS.md), from the second the scene is at (shared/cues.ts). One voice: its next start, or a wrong note, ends it. */
  aria: { mix: 'events', voice: 'aria', file: sfx('showerAria'), synth: silent },
  /** A light switch: a click with a low body. */
  lightSwitch: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .02, 1700, .9); ring(ctx, out, at + .004, 190, .05, .6); } },
  songOff: { mix: 'events', voice: 'aria', synth(ctx, out, at) { la(ctx, out, at, 139, 104, .5, 1.5); } },
  /** M-055, locked in Baia 2: a shoulder against the door, once a second; the bolt; his breath through the wood; what he does in the
   *  light (a low growl, tools/scares/sounds.sh; Xer never wants the old screech back, M-136); a torch that dies: a click, and a hum running down. */
  doorShove: { mix: 'events', synth(ctx, out, at) {
    thump(ctx, out, at, 115, 46, .2, .85);
    grit(ctx, out, at + .01, .08, 380, .35);
    grit(ctx, out, at + .05, .09, 1700, .14);
  } },
  bolt: { mix: 'events', synth(ctx, out, at) {
    grit(ctx, out, at, .09, 1500, .3);
    ring(ctx, out, at + .1, 480, .09, .3);
    thump(ctx, out, at + .1, 210, 90, .12, .6);
  } },
  doorBreath: { mix: 'events', synth(ctx, out, at) {
    for (const [t, seconds, from, to, peak] of [[0, .75, 520, 820, .3], [.95, 1.1, 640, 330, .36]]) {
      const source = noise(ctx, seconds), band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: from, Q: .9 }), level = ctx.createGain();
      band.frequency.linearRampToValueAtTime(to, at + t + seconds);
      level.gain.setValueAtTime(0, at + t);
      level.gain.linearRampToValueAtTime(peak, at + t + seconds * .45);
      level.gain.linearRampToValueAtTime(0, at + t + seconds);
      source.connect(band).connect(level).connect(out);
      source.start(at + t);
    }
  } },
  /** M-131: it escapes them, hidden. */
  gasp: { mix: 'events', close: { file: horror('foley'), takes: () => FOLEY.gasp }, synth(ctx, out, at) { grit(ctx, out, at, .5, 600, .12); } },
  sebiGrowl: { mix: 'events', file: sfx('sebiGrowl'), synth(ctx, out, at) { sweep(ctx, out, at, 190, 95, .9, .3, 'sawtooth'); } },
  torchDies: { mix: 'events', synth(ctx, out, at) {
    grit(ctx, out, at, .02, 3600, .5);
    thump(ctx, out, at, 700, 300, .03, .3);
    sweep(ctx, out, at + .03, 210, 34, 1.5, .2, 'sawtooth');
    sweep(ctx, out, at + .03, 420, 60, 1.1, .1, 'sine');
  } },
  /** M-054: the rolling pin on Sebi's head, and what he says to that (cut from the start of U1, both takes). */
  bonk: { mix: 'events', synth(ctx, out, at) {
    thump(ctx, out, at, 330, 150, .12, .9);
    ring(ctx, out, at, 760, .09, .3);
    grit(ctx, out, at, .04, 1200, .25);
  } },
  /** M-072: a hammer on a nail in a plank: a short clink, the wood under it. */
  hammerBlow: { mix: 'events', file: sfx('hammerBlow'), synth(ctx, out, at) {
    grit(ctx, out, at, .025, 3400, .55);
    ring(ctx, out, at, 760, .08, .2);
    ring(ctx, out, at, 1180, .06, .12);
    thump(ctx, out, at, 290, 120, .1, .85);
    grit(ctx, out, at + .004, .07, 620, .4);
  } },
  /** M-115a: the radiators at full heat: water rushing through iron. */
  heatRoar: { mix: 'house', synth(ctx, out, at) { grit(ctx, out, at, 1.25, 240, .55); grit(ctx, out, at + .05, 1.15, 900, .16); for (const t of [.18, .52, .9]) ring(ctx, out, at + t, 310 + 90 * t, .16, .07); } },
  /** His hammer on the thermostat: the same iron, a table under it, plastic and a spring in between. */
  hammerSmash: { mix: 'events', file: sfx('hammerSmash'), synth(ctx, out, at) {
    grit(ctx, out, at, .04, 3000, .8);
    thump(ctx, out, at, 170, 46, .3, 1);
    thump(ctx, out, at, 420, 190, .07, .4);
    grit(ctx, out, at + .02, .22, 1500, .5);
  } },
  /** It flies; it lands in a hand; it sizzles in one. */
  throwWhoosh: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .32, 1100, .5); sweep(ctx, out, at, 260, 520, .28, .06, 'sine'); } },
  /** The push and his fall: two hands on a shirt, a wooden chair going over, a heavy man on the tiles. All of it low. */
  shoveHit: { mix: 'events', synth(ctx, out, at) { thump(ctx, out, at, 130, 52, .16, .65); grit(ctx, out, at, .06, 600, .4); } },
  chairFall: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .14, 420, .3); for (const [t, k] of [[.12, 1], [.21, .55], [.3, .3]]) { thump(ctx, out, at + t, 190, 88, .09, .45 * k); grit(ctx, out, at + t, .04, 750, .35 * k); } } },
  /** M-165: the heel on his forearm, recorded (tools/sound/ankle.py): it lands .07 s into the file, as the picture does. */
  ankleKick: { mix: 'events', file: sfx('ankleKick'), synth(ctx, out, at) { thump(ctx, out, at + .067, 110, 50, .12, .5); grit(ctx, out, at + .067, .08, 420, .3); } },
  bodyFall: { mix: 'events', synth(ctx, out, at) { thump(ctx, out, at, 96, 34, .34, .7); grit(ctx, out, at, .1, 330, .4); thump(ctx, out, at + .13, 120, 50, .16, .3); } },
  /** M-165: the thermostat along the floorboards; and somebody hauled over them on their belly. Both low. */
  floorSlide: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .75, 520, .5); grit(ctx, out, at + .03, .5, 210, .4); for (const [t, k] of [[.05, 1], [.24, .7], [.49, .45]]) thump(ctx, out, at + t, 150, 80, .06, .3 * k); } },
  floorDrag: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .7, 260, .6); grit(ctx, out, at + .12, .5, 620, .16); thump(ctx, out, at + .04, 88, 46, .2, .35); } },
  /** One slip of his teeth on each other (M-106's strokes). */
  teethSlip: { mix: 'events', files: Array.from({ length: 6 }, (_, i) => new URL(`./granny/audio/teeth-${i + 1}.m4a`, import.meta.url).href), synth(ctx, out, at) { grit(ctx, out, at, .09, 900, .4); } },
  catchIt: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .05, 1400, .6); thump(ctx, out, at, 210, 110, .08, .5); } },
  handSizzle: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .55, 2500, .26); grit(ctx, out, at + .1, .4, 1500, .16); } },
  /** M-058: a flat hand on a cheek: a dry crack, the skin under it, hardly any body. */
  slap: { mix: 'events', synth(ctx, out, at) {
    const crack = noise(ctx, .09), high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 900;
    crack.connect(high).connect(envelope(ctx, out, at, .075, 1, .001));
    crack.start(at);
    grit(ctx, out, at, .11, 1500, .9);
    grit(ctx, out, at + .012, .07, 3200, .4);
    thump(ctx, out, at, 240, 110, .07, .45);
  } },
  /** M-033: caught from 16 °C on: a heavy, wet thud (tools/scares/sounds.sh). */
  bloodHit: { mix: 'events', file: sfx('bloodHit'), close: { file: horror('bloodHit') }, synth(ctx, out, at) { thump(ctx, out, at, 110, 34, .4, .95); grit(ctx, out, at + .02, .3, 520, .4); } },
  /** M-130: held in until he was out of the room: each in their own voice, out of a line they have recorded (tools/sound/burnt.py). */
  'burnt-alex': { mix: 'events', file: sfx('burnt-alex'), synth: silent },
  'burnt-rada': { mix: 'events', file: sfx('burnt-rada'), synth: silent },
  'burnt-marica': { mix: 'events', file: sfx('burnt-marica'), synth: silent },
  'burnt-klax': { mix: 'events', file: sfx('burnt-klax'), synth: silent },
  sebiAu: { mix: 'events', file: sfx('sebiAu'), synth(ctx, out, at) { sweep(ctx, out, at + .06, 260, 170, .4, .3, 'triangle'); } },
  sebiAuHorror: { mix: 'events', file: sfx('sebiAuHorror'), synth(ctx, out, at) { sweep(ctx, out, at + .06, 130, 70, .5, .35, 'sawtooth'); } },
  /** The cockroach spray, and Sebi coughing in it. */
  sprayHiss: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .7, 2100, .3); } },
  glitter: { mix: 'events', file: sfx('glitter'), synth(ctx, out, at) { [330, 415, 495, 660].forEach((f, i) => ring(ctx, out, at + i * .07, f, .35, .2)); grit(ctx, out, at, .4, 1700, .12); } },
  cough: { mix: 'events', synth(ctx, out, at) {
    for (const [t, k] of [[0, 1], [.32, .7], [.85, .9], [1.1, .6]]) {
      grit(ctx, out, at + t, .13, 900, .5 * k);
      sweep(ctx, out, at + t, 210, 120, .12, .3 * k, 'sawtooth');
    }
  } },
  /** M-119: the key on its string slips a little further. */
  keySlip: { mix: 'events', synth: (ctx, out, at) => {
    for (const [after, f, peak] of [[0, 1040, .1], [.045, 1290, .08], [.12, 1160, .07], [.2, 1390, .04]] as const) { ring(ctx, out, at + after, f, .06, peak); grit(ctx, out, at + after, .02, 2400, peak); }
    grit(ctx, out, at, .16, 1500, .05);
  } },
  /** M-195: a drawn hint picked up. */
  paper: { mix: 'events', synth: (ctx, out, at) => { grit(ctx, out, at, .16, 900, .3); grit(ctx, out, at + .11, .1, 1300, .16); } },
  /** M-208: a notch of the dial under the thumb: low and small. */
  dialNotch: { mix: 'events', synth: (ctx, out, at) => { thump(ctx, out, at, 190, 120, .03, .3); grit(ctx, out, at, .012, 700, .25); } },
  /** M-195: her picture is whole: the set takes hold of it. Then: the aerial is about to give; and her chair, as she has felt the string. */
  pictureHolds: { mix: 'events', synth: (ctx, out, at) => { thump(ctx, out, at, 170, 82, .16, .55); grit(ctx, out, at, .03, 700, .3); ring(ctx, out, at + .07, 196, .5, .2); ring(ctx, out, at + .07, 294, .4, .1); } },
  aerialSlips: { mix: 'events', synth: (ctx, out, at) => { for (const [t, f] of [[0, 150], [.19, 132], [.33, 118]] as const) { sweep(ctx, out, at + t, f, f * .8, .13, .16, 'sawtooth'); grit(ctx, out, at + t, .07, 520, .22); } } },
  chairCreak: { mix: 'events', synth: (ctx, out, at) => { sweep(ctx, out, at, 96, 148, .3, .2, 'sawtooth'); grit(ctx, out, at + .02, .26, 380, .3); thump(ctx, out, at + .3, 90, 44, .2, .5); } },
  /** M-119: her TV goes off by itself: the switch, and the whine falling away. */
  tvOff: { mix: 'events', synth: (ctx, out, at) => {
    grit(ctx, out, at, .03, 2600, .5);
    thump(ctx, out, at, 210, 50, .12, .5);
    sweep(ctx, out, at + .02, 7200, 900, .45, .035, 'sine');
  } },
  /** M-110: the wrench on a radiator: the valve gives, steam shoots out; then a low hiss while it heats. */
  steamBurst: { mix: 'events', synth(ctx, out, at) { ring(ctx, out, at, 720, .2, .45); ring(ctx, out, at + .13, 560, .2, .4); grit(ctx, out, at + .22, 1.9, 1900, .42); grit(ctx, out, at + .22, .7, 800, .4); } },
  steamHiss: { mix: 'house', synth(ctx, out, at) { grit(ctx, out, at, 1.9, 2100, .17); } },
  /** The oil on the floor, glug by glug; Sebi flat on his back in it. */
  oilPour: { mix: 'events', synth(ctx, out, at) { for (let i = 0; i < 5; i++) sweep(ctx, out, at + i * .16, 190 + i * 22, 330 + i * 30, .11, .4, 'sine'); grit(ctx, out, at + .1, .8, 900, .18); } },
  slipThud: { mix: 'events', synth(ctx, out, at) { sweep(ctx, out, at, 380, 1250, .28, .3, 'sine'); thump(ctx, out, at + .36, 120, 34, .35, 1); grit(ctx, out, at + .36, .16, 420, .5); } },
  /** The fuse goes in: it crackles and hums up. */
  fuseZap: { mix: 'events', synth(ctx, out, at) { for (const [t, k] of [[0, 1], [.09, .6], [.2, .9], [.43, .5]]) grit(ctx, out, at + t, .06, 3800, .7 * k); sweep(ctx, out, at + .05, 60, 122, .9, .35, 'sawtooth'); } },
  /** What he does with the magazine and the tea. */
  pageRustle: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .16, 3000, .3); grit(ctx, out, at + .13, .22, 4300, .22); } },
  teaSip: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .38, 2300, .22); sweep(ctx, out, at + .5, 230, 120, .12, .25, 'sine'); } },
  /** M-118: something behind the wall: three slow blows, heavy and far down, the last one late. */
  wallKnock: { mix: 'events', synth(ctx, out, at) {
    for (const [t, k] of [[0, .85], [.68, 1], [1.62, .8]]) {
      thump(ctx, out, at + t, 96, 38, .34, .95 * k);
      thump(ctx, out, at + t, 190, 90, .09, .4 * k);
      grit(ctx, out, at + t, .06, 260, .35 * k);
      grit(ctx, out, at + t + .06, .3, 140, .16 * k);
    }
  } },
  /** A ghost knocking on a radiator: two metallic knocks. */
  radiatorKnock: { mix: 'events', file: sfx('radiatorKnock'), synth(ctx, out, at) {
    for (const t of [0, .19]) {
      ring(ctx, out, at + t, 640, .22, .5);
      ring(ctx, out, at + t, 960, .12, .25);
    }
  } },
  /** A room door opening, or shutting. */
  doorOpen: { mix: 'doors', file: sfx('doorOpen'), synth(ctx, out, at) { sweep(ctx, out, at, 210, 330, .32, .16, 'sawtooth'); } },
  doorClose: { mix: 'doors', file: sfx('doorClose'), synth(ctx, out, at) { thump(ctx, out, at, 150, 60, .2, .4); } },
  /** Furniture that slides out (drawers), and furniture with a hinged door or lid. */
  drawerOpen: { mix: 'furniture', file: sfx('drawerOpen'), synth(ctx, out, at) { grit(ctx, out, at, .3, 700, .25); } },
  drawerClose: { mix: 'furniture', files: takes('drawerClose', 2), synth(ctx, out, at) { grit(ctx, out, at, .2, 500, .3); } },
  /** M-075: the taped carton on the balcony, the first time: the tape comes off, the flaps spring open. */
  boxOpen: { mix: 'furniture', file: sfx('boxOpen'), synth(ctx, out, at) { grit(ctx, out, at, .3, 2600, .3); thump(ctx, out, at + .36, 190, 90, .1, .3); } },
  cupboardOpen: { mix: 'furniture', files: takes('cupboardOpen', 2), synth(ctx, out, at) { grit(ctx, out, at, .2, 900, .2); } },
  cupboardClose: { mix: 'furniture', files: takes('cupboardClose', 3), synth(ctx, out, at) { thump(ctx, out, at, 170, 80, .12, .4); } },
  /** Turning a radiator's valve: as long as the hold (2.5 s); the phone stops it when the hold is let go. */
  radiatorTurn: { mix: 'house', file: sfx('radiatorTurn'), synth(ctx, out, at) { for (let i = 0; i < 8; i++) grit(ctx, out, at + i * .3, .12, 1500, .15); } },
  /** The red room's door forced open from inside: long and loud. */
  redDoorCreak: { mix: 'events', file: sfx('redDoorCreak'), synth(ctx, out, at) {
    sweep(ctx, out, at, 150, 420, 1.1, .32, 'sawtooth');
    sweep(ctx, out, at + .2, 310, 190, .9, .18, 'square');
  } },
  /** The low hum of the red door, heard near it. */
  redDoorHum: { mix: 'events', file: sfx('redDoorHum'), close: { file: horror('redDoorHum') }, synth(ctx, out, at) {
    sweep(ctx, out, at, 49, 51, 2.2, .3, 'sine');
    sweep(ctx, out, at, 98.5, 97, 2.2, .12, 'sine');
  } },
  /** One crack in the ice around the thermostat. */
  iceCrack: { mix: 'events', file: sfx('iceCrack'), synth(ctx, out, at) {
    grit(ctx, out, at, .06, 2200, .5);
    ring(ctx, out, at + .02, 620, .12, .3);
  } },
  /** The ice breaks: the thermostat is free. */
  iceBreak: { mix: 'events', file: sfx('iceBreak'), synth(ctx, out, at) {
    for (let i = 0; i < 7; i++) grit(ctx, out, at + i * .045, .08, 2600 - i * 220, .45);
    ring(ctx, out, at + .1, 480, .4, .25);
  } },
  /** USE on something in the red room that is not a difference. */
  wrongTouch: { mix: 'events', file: sfx('wrongTouch'), synth(ctx, out, at) { thump(ctx, out, at, 180, 60, .35, .6); } },
  /** Sebi rips the thermostat off the wall. */
  thermostatRip: { mix: 'events', file: sfx('thermostatRip'), synth(ctx, out, at) {
    grit(ctx, out, at, .18, 1200, .5);
    thump(ctx, out, at + .05, 160, 50, .3, .5);
  } },
  /** The thermostat clicks back onto its mount. */
  thermostatHang: { mix: 'events', file: sfx('thermostatHang'), synth(ctx, out, at) {
    ring(ctx, out, at, 880, .09, .4);
    ring(ctx, out, at + .11, 1320, .2, .4);
  } },
  /** The thermostat (or anything heavy) hits the floor. */
  dropThud: { mix: 'events', file: sfx('dropThud'), synth(ctx, out, at) { thump(ctx, out, at, 120, 38, .3, .7); } },
  /** Clothes landing on the floor. */
  clothesDrop: { mix: 'house', file: sfx('clothesDrop'), synth(ctx, out, at) { grit(ctx, out, at, .22, 420, .3); } },
  /** A tap or the shower turned on. */
  waterRun: { mix: 'house', file: sfx('waterRun'), synth(ctx, out, at) { grit(ctx, out, at, 1.4, 3400, .16); } },
  /** Sebi opening a window: the latch, then the wind. */
  windowOpen: { mix: 'house', files: takes('windowOpen', 2), synth(ctx, out, at) {
    ring(ctx, out, at, 420, .08, .3);
    grit(ctx, out, at + .1, .9, 900, .14);
  } },
  /** One heartbeat while holding your breath in a hiding spot. */
  heartbeat: { mix: 'events', file: sfx('heartbeat'), close: { file: horror('heartbeat') }, synth(ctx, out, at) {
    thump(ctx, out, at, 70, 42, .16, .8);
    thump(ctx, out, at + .22, 62, 40, .18, .55);
  } },
  /** Sebi's hand closes on an ear. */
  earGrab: { mix: 'events', files: takes('earGrab', 2), synth(ctx, out, at) { sweep(ctx, out, at, 520, 180, .22, .3, 'triangle'); } },
  /** A player becomes a ghost. */
  ghostTurn: { mix: 'events', file: sfx('ghostTurn'), synth(ctx, out, at) {
    sweep(ctx, out, at, 660, 220, 1.2, .2, 'sine');
    sweep(ctx, out, at, 668, 226, 1.2, .2, 'sine');
  } },
  /** M-109: the lamp's switch; its bulb failing; an old alarm clock behind a door, two beats. */
  lampClick: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .02, 2100, .7); thump(ctx, out, at + .005, 420, 180, .05, .5); ring(ctx, out, at + .01, 2300, .05, .05); } },
  lampBuzz: { mix: 'events', synth(ctx, out, at) { for (let i = 0; i < 7; i++) { const t = at + i * .16 + Math.random() * .05; sweep(ctx, out, t, 118, 100, .07 + Math.random() * .05, .22, 'sawtooth'); grit(ctx, out, t, .05, 4200, .16); } } },
  clockTick: { mix: 'events', synth(ctx, out, at) { for (const [t, f] of [[0, 2600], [.5, 2050]] as const) { grit(ctx, out, at + t, .018, f, .8); thump(ctx, out, at + t + .002, 760, 420, .03, .3); } } },
  /** M-042: the padlock: a wrong code rattles against the doors, the right one clicks open. */
  /** M-051, floor 3: cockroaches on the wallpaper; every torch dies; a dozen rats over the parquet. */
  skitter: { mix: 'events', file: sfx('skitter'), synth(ctx, out, at) { for (let i = 0; i < 14; i++) grit(ctx, out, at + i * .055 + Math.random() * .03, .018, 5200 + Math.random() * 2600, .16); } },
  /** M-105: a cockroach over your own face, close at both ears; a rat that sniffs beside it (it squeaked: M-141). */
  faceRoach: { mix: 'events', file: sfx('faceRoach'), synth(ctx, out, at) { for (let i = 0; i < 26; i++) grit(ctx, out, at + i * .07 + Math.random() * .035, .014, 3400 + Math.random() * 3200, .1 + .14 * Math.sin(i / 26 * Math.PI)); } },
  faceRat: { mix: 'events', synth(ctx, out, at) {
    for (let i = 0; i < 12; i++) grit(ctx, out, at + .45 + i * .16 + Math.random() * .03, .06, 1900 + i % 2 * 700, .12);
    for (const t of [1.75, 1.95]) grit(ctx, out, at + t, .16, 620, .3);
  } },
  /** M-056, M-109: one foot of cloth on the floor. */
  plushSteps: { mix: 'events', close: { file: horror('steps'), takes: () => STEPS.plush, db: (volume) => -40 + 27 * volume }, synth(ctx, out, at) { const f = 330 + Math.random() * 70; grit(ctx, out, at, .12, f, .6); thump(ctx, out, at, 90, 55, .07, .22); grit(ctx, out, at + .05, .09, 1500, .07); } },
  torchOut: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .05, 2600, .4); thump(ctx, out, at + .05, 120, 50, .3, .5); } },
  /** M-129, all of it low (Xer: nothing high-pitched): the cockroaches on one's clothes, a hand that brushes them off, a rat's feet on the tiles, and the fright when it leaps out. */
  bugRustle: { mix: 'events', file: sfx('bugRustle'), synth(ctx, out, at) { for (let i = 0; i < 22; i++) grit(ctx, out, at + i * .045 + Math.random() * .03, .018, 600 + Math.random() * 900, .1 + .12 * Math.random()); } },
  brushOff: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .13, 480 + Math.random() * 160, .5); for (let i = 0; i < 2; i++) grit(ctx, out, at + .3 + Math.random() * .2, .025, 700, .2); } },
  ratPatter: { mix: 'events', file: sfx('ratPatter'), synth(ctx, out, at) { for (let i = 0; i < 9; i++) grit(ctx, out, at + i * .055 + Math.random() * .015, .03, 420 + Math.random() * 500, .22 + .1 * Math.random()); } },
  /** Both from tools/sound/washer.py: nothing over 2.5 kHz (Xer: never a high sound here). */
  laundry: { mix: 'house', file: horror('laundry'), synth(ctx, out, at) { for (let i = 0; i < 8; i++) grit(ctx, out, at + 1.4 + i * .4, .22, 380 + 90 * (i % 3), .2); } },
  /** The scare with it, sharp: Xer asked for this one, like in Until Dawn; nothing else in the game may be. */
  ratSting: { mix: 'events', file: horror('ratSting'), synth(ctx, out, at) { grit(ctx, out, at, .7, 2600, .8); thump(ctx, out, at, 160, 50, .5, .8); } },
  ratLeap: { mix: 'events', file: horror('ratLeap'), synth(ctx, out, at) { thump(ctx, out, at, 120, 30, .6, 1); grit(ctx, out, at, .25, 420, .6); } },
  ratRun: { mix: 'events', file: sfx('ratRun'), synth(ctx, out, at) {
    for (let i = 0; i < 44; i++) grit(ctx, out, at + .4 + i * .055 + Math.random() * .04, .03, 1500 + Math.random() * 1400, .1 + .16 * Math.sin(i / 44 * Math.PI));
    for (let i = 0; i < 6; i++) sweep(ctx, out, at + .6 + i * .42 + Math.random() * .15, 2900 + Math.random() * 900, 2300, .09, .06, 'triangle');
  } },
  /** M-051: the relay of a thermostat, somewhere close; somebody walking about overhead. */
  statClick: { mix: 'events', synth(ctx, out, at) { grit(ctx, out, at, .012, 3400, .5); thump(ctx, out, at + .004, 900, 500, .02, .25); grit(ctx, out, at + .09, .01, 2600, .25); } },
  stepsAbove: { mix: 'events', synth(ctx, out, at) { thump(ctx, out, at, 95, 42, .16, .75); grit(ctx, out, at + .03, .09, 240, .3); } },
  lockRattle: { mix: 'events', synth(ctx, out, at) {
    for (let i = 0; i < 5; i++) { grit(ctx, out, at + i * .07, .06, 2300 - i * 150, .5); thump(ctx, out, at + i * .07, 210, 120, .06, .45); }
  } },
  lockOpen: { mix: 'events', synth(ctx, out, at) {
    ring(ctx, out, at, 1250, .07, .4);
    grit(ctx, out, at + .06, .07, 3100, .4);
    thump(ctx, out, at + .12, 190, 90, .14, .5);
  } },
  /** M-161: their song from the shower (M-130), slow and low, through the red door. Without its file it is not heard. */
  redSong: { mix: 'events', file: sfx('redSong'), synth() {} },
  /** M-033 B: the scares (tools/scares/sounds.sh): a floorboard and a breath behind you, the hit, a hand on the wardrobe's door. */
  omenCreak: { mix: 'events', file: sfx('omenCreak'), synth(ctx, out, at) { grit(ctx, out, at, .5, 420, .12); } },
  omenBreath: { mix: 'events', file: sfx('omenBreath'), synth(ctx, out, at) { grit(ctx, out, at, .8, 1300, .08); grit(ctx, out, at + 1.2, 1.2, 700, .09); } },
  omenHit: { mix: 'events', file: horror('hit'), synth(ctx, out, at) { thump(ctx, out, at, 120, 36, .5, .9); grit(ctx, out, at, .4, 1900, .5); } },
  /** M-211, the hits of the big scares, each its own: the hiding place, the mirror (and his face in a catch), the TV's lens, a catch. Full from the first instant, held for half a second. */
  scareHit: { mix: 'events', strike: true, file: horror('hit-now'), synth: slam }, mirrorHit: { mix: 'events', strike: true, file: horror('hit-mirror'), synth: slam },
  lensHit: { mix: 'events', strike: true, file: horror('hit-lens'), synth: slam }, catchHit: { mix: 'events', strike: true, file: horror('hit-catch'), synth: slam },
  /** M-116: he stands still in front of a hiding place: his breath, and nothing else. */
  sebiBreath: { mix: 'events', close: { file: horror('foley'), takes: () => FOLEY.breath }, synth(ctx, out, at) { grit(ctx, out, at, 1.2, 700, .1); grit(ctx, out, at + 1.5, 1.4, 480, .1); } },
  omenSlam: { mix: 'events', file: sfx('omenSlam'), synth(ctx, out, at) { thump(ctx, out, at, 150, 50, .25, .9); grit(ctx, out, at, .08, 900, .5); } },
  /** M-126, the saxophone (shared/saxsound.ts): the two tunes Sebi dances to, and what is left after them. */
  saxTune1: { mix: 'events', steady: true, file: sfx('saxTune1'), synth(ctx, out, at) { [294, 330, 349, 330, 294, 262, 294].forEach((f, i) => sweep(ctx, out, at + i * .65, f, f, .6, .12, 'triangle')); } },
  saxTune2: { mix: 'events', steady: true, file: sfx('saxTune2'), synth(ctx, out, at) { [349, 330, 294, 330, 349, 392, 349].forEach((f, i) => sweep(ctx, out, at + i * .65, f, f, .6, .12, 'triangle')); } },
  saxSquawk: { mix: 'events', steady: true, file: sfx('saxSquawk'), synth(ctx, out, at) { sweep(ctx, out, at, 262, 180, .7, .14, 'triangle'); sweep(ctx, out, at + .9, 220, 130, 1.2, .14, 'triangle'); } },
  /** A ghost's ping on a red-room object. */
  ghostPing: { mix: 'events', file: sfx('ghostPing'), synth(ctx, out, at) { ring(ctx, out, at, 294, .8, .4); ring(ctx, out, at, 440, .5, .2); } },
} satisfies Record<string, Sound>;
export type SoundName = keyof typeof SOUNDS;

const files = new Map<string, Promise<AudioBuffer | undefined>>();
const last = new Map<string, number[]>();
/** One of `n` takes, never one of the last two (M-116). */
export function draw(name: string, n: number) {
  const old = (last.get(name) ?? []).slice(-Math.min(2, n - 1)), free = Array.from({ length: n }, (_, i) => i).filter((i) => n === 1 || !old.includes(i));
  const i = free[Math.floor(Math.random() * free.length)];
  last.set(name, [...old, i]);
  return i;
}
const pick = (name: string, sound: Sound) => sound.files?.length ? sound.files[draw(name, sound.files.length)] : sound.file;

/** A file that did not come is left alone so long, ms. */
export const AGAIN_MS = 10_000;
function load(ctx: AudioContext, file: string) {
  if (!files.has(file)) {
    // M-190: one that did not come is asked for again, but not by every sound of the next moment.
    files.set(file, fetch(file).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))).then((b) => ctx.decodeAudioData(b)).catch(() => { setTimeout(() => files.delete(file), AGAIN_MS); return undefined; }));
  }
  return files.get(file)!;
}
/** Fetch and decode ahead: sounds that must start on the instant (the flip, the valve under a thumb). */
export function preload(...names: SoundName[]) {
  try {
    for (const name of names) { const sound: Sound = SOUNDS[name]; if (through && sound.close) { void load(audio().context, sound.close.file); continue; } for (const file of sound.files ?? (sound.file ? [sound.file] : [])) void load(audio().context, file); }
  } catch { /* No audio on this page. */ }
}

/** M-055: where a sound comes from (its loudness is in the volume already, this is left and right), and whether a shut door is
 *  between: only what is under `DULL` Hz comes through. The listener is where voice.ts put it. M-116: `air`: how it gets here, where the
 *  page does not work it out itself; `own`: from the player's own body, so from no side. */
export interface Spot { x: number; z: number; dull?: boolean; air?: Air; own?: boolean }
export const DULL = 620;
export function dulled(ctx: AudioContext) { return new BiquadFilterNode(ctx, { type: 'lowpass', frequency: DULL, Q: .4 }); }

// ── M-116: a player's own page (phone or laptop): sounds have a place, walls, a room's echo and a ceiling. The TV page has none of it.
let through: ((at: Spot) => Air) | undefined;
const echoes = new Map<Air['echo'], AudioNode>();
/** `dB` for a file at -20 dBFS (loudest 100 ms), as it leaves the page. */
export const level = (db: number) => 10 ** ((db + 20) / 20) / MASTER;
/** Steady up to -2 dBFS, never over -1: two loud sounds at once do not crackle. */
export const ceiling = (x: number) => { const a = Math.abs(x), knee = .794, top = .891; return a <= knee ? x : Math.sign(x) * (knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); };
/** An echo's recording, scaled so that as much comes out as goes in. */
export function evenEcho(echo: AudioBuffer) {
  const parts = Array.from({ length: echo.numberOfChannels }, (_, c) => echo.getChannelData(c));
  const scale = 1 / Math.sqrt(parts.reduce((sum, data) => sum + data.reduce((a, v) => a + v * v, 0), 0) / parts.length);
  for (const data of parts) for (let i = 0; i < data.length; i++) data[i] *= scale;
  return echo;
}
/** This page is a player's: `air` says how a sound at a spot reaches them. */
export function upClose(air: (at: Spot) => Air) {
  const first = !through;
  through = air;
  if (!first) return;
  try {
    const { context: ctx, out } = audio();
    // The curve's input ends at 1: halved before it, so that it holds up to +6 dB.
    const before = new GainNode(ctx, { gain: .5 }), curve = Float32Array.from({ length: 4097 }, (_, i) => ceiling((i / 2048 - 1) * 2));
    tail = before;
    before.connect(new WaveShaperNode(ctx, { curve })).connect(exit!);
    if (speed < 1) { dull!.disconnect(); dull!.connect(before); } else { house!.disconnect(); house!.connect(before); }
    // The browser fetches its ears with the first one.
    new PannerNode(ctx, { panningModel: 'HRTF' });
    for (const kind of ['hall', 'room', 'bathroom'] as const) {
      const into = ctx.createGain();
      echoes.set(kind, into);
      void load(ctx, horror(`echo-${kind}`)).then((buffer) => {
        if (!buffer) return;
        const node = new ConvolverNode(ctx, { disableNormalization: true });
        node.buffer = evenEcho(buffer);
        into.connect(node).connect(out);
      });
    }
  } catch { /* No audio on this page. */ }
}

interface Voice { name: string; file?: string; takes?: Takes; synth?: Synth; gain: number; spot?: Spot; /** A little faster or slower, louder or softer each time. */ vary?: boolean; steady?: boolean; rate?: number }
function emit({ name, file, takes, synth, gain: loud, spot, vary, steady, rate = 1 }: Voice): () => void {
  try {
    const { context: ctx, out } = audio();
    // No tap or key yet on this page: the sound is dropped, not queued (they would all play at once at the first tap).
    if (ctx.state !== 'running') return () => {};
    const gain = ctx.createGain(), air = spot && through ? spot.air ?? through(spot) : undefined;
    vary = through && !steady && (vary || !!air);
    gain.gain.value = loud * (vary ? 10 ** ((Math.random() * 3 - 1.5) / 20) : 1);
    if (spot && air) {
      let last: AudioNode = gain;
      const top = spot.dull ? Math.min(DULL, air.top) : air.top;
      if (top < 18000) last = last.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: top, Q: .5 }));
      const into = echoes.get(air.echo);
      // The trials' share: 5 dB under what it is called.
      if (into) last.connect(new GainNode(ctx, { gain: 10 ** ((air.wet - 5) / 20) })).connect(into);
      if (spot.own) last.connect(out);
      // (Chrome's ears keep a step within 2 dB of its level from every side: measured.)
      else last.connect(new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', rolloffFactor: 0, positionX: spot.x, positionY: EYE_HEIGHT, positionZ: spot.z })).connect(out);
    } else if (spot) {
      const side = new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', rolloffFactor: 0, positionX: spot.x, positionY: EYE_HEIGHT, positionZ: spot.z });
      (spot.dull ? gain.connect(dulled(ctx)) : gain).connect(side).connect(out);
    } else gain.connect(out);
    let stopped = false;
    let source: AudioBufferSourceNode | undefined;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      gain.gain.setTargetAtTime(0, ctx.currentTime, .03);
      try { source?.stop(ctx.currentTime + .2); } catch { /* Ended. */ }
    };
    if (!file) { synth?.(ctx, gain, ctx.currentTime + .005); return stop; }
    const take = takes && takes[draw(name, takes.length)];
    void load(ctx, file).then((buffer) => {
      if (stopped) return;
      if (!buffer) { synth?.(ctx, gain, ctx.currentTime + .005); return; }
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate * (vary ? .95 + Math.random() * .1 : 1);
      source.connect(gain);
      // (The silence between two takes covers a decoder that starts 21 ms late.)
      if (take) source.start(0, take[0], take[1] + .035); else source.start();
    });
    return stop;
  } catch { return () => {}; /* No audio on this page. */ }
}

/** Play a named sound now, at `volume` 0..1 (times its kind's MIX gain). Never throws: a page without audio just stays
 *  silent. Returns a stop (a quick fade), for the sounds that end with what the player does. */
export function play(name: SoundName, volume = 1, spot?: Spot, /** M-130: from this second of its file on; Infinity: its voice only stops. */ from?: number): () => void {
  const sound: Sound = SOUNDS[name], near = through && sound.close, gain = volume * MIX[sound.mix];
  if (near) return emit({ name, file: near.file, takes: near.takes?.(spot), synth: sound.synth, gain: near.db ? level(near.db(volume)) : gain, spot, vary: !!near.takes });
  if (sound.strike && !spot) return strike(sound, volume);
  if (sound.voice) voices.get(sound.voice)?.();
  if (from === Infinity) return () => {};
  const stop = emit({ name, file: pick(name, sound), ...(from === undefined ? {} : { takes: [[from, 60]] as Takes }), synth: sound.synth, gain, spot, steady: sound.steady });
  if (sound.voice) voices.set(sound.voice, stop);
  return stop;
}
/** M-211. The files stand at -4.2 dBFS, 1.5 dB under Adiță's: nothing else in the game comes near. What plays through the master is at UNDER within 10 ms and back in the next second:
 *  a voice or a song never lies over the hit, and nothing went quiet before it. */
const UNDER = .12;
function strike(sound: Sound, volume: number): () => void {
  try {
    const { context: ctx, exit } = audio();
    if (ctx.state !== 'running' || apart) return () => {};
    const gain = new GainNode(ctx, { gain: Math.min(1, volume) }); let source: AudioBufferSourceNode | undefined, stopped = false;
    // A page with a ceiling keeps it.
    gain.connect(tail ?? exit);
    void load(ctx, sound.file!).then((buffer) => {
      if (stopped) return;
      const at = ctx.currentTime, under = master!.gain;
      if (volume >= .5) { under.cancelScheduledValues(at); under.setValueAtTime(under.value, at); under.linearRampToValueAtTime(MASTER * UNDER, at + .01); under.setValueAtTime(MASTER * UNDER, at + .4); under.linearRampToValueAtTime(MASTER, at + 1.2); }
      if (!buffer) { sound.synth(ctx, gain, at + .005); return; }
      source = new AudioBufferSourceNode(ctx, { buffer }); source.connect(gain); source.start();
    });
    return () => { stopped = true; gain.gain.setTargetAtTime(0, ctx.currentTime, .03); };
  } catch { return () => {}; /* No audio on this page. */ }
}
const voices = new Map<string, () => void>();
/** M-116, a player's page only: one step of a shoe, one take of a thing in the flat, `db` loud (level()). */
export const step = (kind: keyof typeof STEPS, db: number, spot?: Spot) => through ? emit({ name: kind, file: horror('steps'), takes: STEPS[kind], gain: level(db), spot, vary: true }) : () => {};
export const foley = (kind: keyof typeof FOLEY, db: number, spot?: Spot, rate = 1) => through ? emit({ name: kind, file: horror('foley'), takes: FOLEY[kind], gain: level(db), spot, vary: true, rate }) : () => {};

const RISE = Float32Array.from({ length: 64 }, (_, i) => Math.sin(i / 63 * Math.PI / 2));
const FALL = Float32Array.from({ length: 64 }, (_, i) => Math.cos(i / 63 * Math.PI / 2));
/** Play `buffer` round and round into `out`: the next pass starts `overlap` s before the last one ends, with an
 *  equal-power seam (sine in, cosine out: a steady level, no 3 dB dip). `from`: the first pass begins there (s), at once. Returns the stop. */
function loop(ctx: AudioContext, out: AudioNode, buffer: AudioBuffer, overlap: number, from = 0, /** Where every later pass starts. */ again = 0) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Every pass not yet over: several wait in the queue when the buffer is shorter than it.
  const sources = new Set<AudioBufferSourceNode>();
  const pass = (at: number, from: number, rise = overlap) => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const part = ctx.createGain();
    const end = at + buffer.duration - from;
    part.gain.value = 0;
    part.gain.setValueCurveAtTime(RISE, at, rise);
    part.gain.setValueCurveAtTime(FALL, end - overlap, overlap);
    source.connect(part).connect(out);
    source.start(at, from);
    source.stop(end);
    sources.add(source);
    source.onended = () => { part.disconnect(); sources.delete(source); };
    const next = end - overlap;
    // Queued well ahead (a throttled tab's timers run late): the start time itself is exact on the audio clock.
    // While the audio clock stands (a pause, a locked phone) it waits: or the passes would pile up.
    const queue = () => {
      if (ctx.state === 'running') pass(Math.max(next, ctx.currentTime + .05), again);
      else timer = setTimeout(queue, 1000);
    };
    timer = setTimeout(queue, Math.max(0, (next - ctx.currentTime - 15) * 1000));
  };
  pass(ctx.currentTime + .05, Math.min(from, Math.max(0, buffer.duration - 2 * overlap)), from ? .05 : overlap);
  return () => {
    clearTimeout(timer);
    for (const source of sources) try { source.stop(); } catch { /* Ended. */ }
  };
}

/** The music under each act (TV only): one bed per act, looped; a new act crossfades beds. Levels: MIX.music. */
const music = (name: string) => new URL(`./audio/music/${name}.m4a`, import.meta.url).href;
const BEDS = { 1: music('act1'), 2: music('act2'), 3: music('act3') } as const;
/** `under`: what is left of it while a filmed chase has the music (M-179). */
export const AMBIENCE = { level: MIX.music, overlap: 2.5, fade: 2, under: .2 } as const;

export function createAmbience() {
  let current: { bed: 1 | 2 | 3; gain: GainNode; stop?: () => void } | undefined, low = false;
  function fadeOut(playing: NonNullable<typeof current>) {
    const at = playing.gain.context.currentTime;
    playing.gain.gain.cancelScheduledValues(at);
    playing.gain.gain.setValueAtTime(playing.gain.gain.value, at);
    playing.gain.gain.linearRampToValueAtTime(0, at + AMBIENCE.fade);
    setTimeout(() => { playing.stop?.(); playing.gain.disconnect(); }, AMBIENCE.fade * 1000 + 200);
  }
  function start(bed: 1 | 2 | 3) {
    if (current?.bed === bed) return;
    try {
      const { context: ctx, music: out } = audio();
      if (current) fadeOut(current);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      const playing: NonNullable<typeof current> = current = { bed, gain };
      void load(ctx, BEDS[bed]).then((buffer) => {
        if (!buffer || current !== playing) return;
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(AMBIENCE.level[bed] * (low ? AMBIENCE.under : 1), ctx.currentTime + AMBIENCE.fade);
        playing.stop = loop(ctx, gain, buffer, AMBIENCE.overlap);
      });
    } catch { /* No audio on this page. */ }
  }
  return {
    start,
    stop() { if (current) fadeOut(current); current = undefined; },
    /** M-179: a filmed chase begins, or is over. */
    under(on: boolean) {
      if (on === low) return;
      low = on;
      if (current?.stop) glide(current.gain.gain, AMBIENCE.level[current.bed] * (on ? AMBIENCE.under : 1), on ? .4 : AMBIENCE.fade, current.gain.context.currentTime);
    },
  };
}

/** M-116: the quiet under everything on a player's page from 16 °C on: the flat, a radiator, a low tone. `set(db)`: its level (rms, dBFS;
 *  -Infinity: none), reached in about `seconds`. `file`: another quiet (CALM), at -20 dBFS rms like this one. */
export function createBed(file = horror('bed')) {
  let gain: GainNode | undefined, stop: (() => void) | undefined, sleep: ReturnType<typeof setTimeout> | undefined, on = false, now = -Infinity;
  return {
    set(db: number, seconds: number) {
      try {
        if (db === now || !on && db === -Infinity) return;
        now = db;
        const { context: ctx, out } = audio();
        if (!gain) { gain = ctx.createGain(); gain.gain.value = 0; gain.connect(out); }
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setTargetAtTime(db === -Infinity ? 0 : level(db), ctx.currentTime, seconds / 3);
        clearTimeout(sleep);
        if (db === -Infinity) { sleep = setTimeout(() => { on = false; stop?.(); stop = undefined; }, seconds * 2000 + 200); return; }
        if (on) return;
        on = true;
        const into = gain;
        void load(ctx, file).then((buffer) => { if (buffer && on && !stop) stop = loop(ctx, into, buffer, 3); });
      } catch { /* No audio on this page. */ }
    },
    dispose() { clearTimeout(sleep); on = false; stop?.(); stop = undefined; gain?.disconnect(); gain = undefined; now = -Infinity; },
  };
}

/** M-179: the quiet of acts 1 and 2 on a player's page (tools/sound/calm.py). */
export const CALM = { 1: music('calm1'), 2: music('calm2') } as const;

/** M-094: the wind through an open window, for as long as it is open. Drawn here, no file: soft noise in slow gusts, looped. */
export function createDraft() {
  const SECONDS = 9;
  let gain: GainNode | undefined, stop: (() => void) | undefined, level = 0, sleep: ReturnType<typeof setTimeout> | undefined, noise: AudioBuffer | undefined;
  function wind(ctx: AudioContext) {
    const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, rate * SECONDS, rate), data = buffer.getChannelData(0);
    let a = 0, b = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length * Math.PI * 2, gust = .55 + .27 * Math.sin(t * 2) + .18 * Math.sin(t * 5 + 1.3);
      // Two poles, opening with the gust: it whistles a little higher when it blows harder.
      const k = .02 + .05 * gust;
      a += (Math.random() * 2 - 1 - a) * k;
      b += (a - b) * k;
      data[i] = b * gust * 1.1;
    }
    return buffer;
  }
  return {
    /** 0–1, by how near the window is. */
    set(target: number) {
      try {
        if (target === level || !gain && target === 0) return;
        const { context: ctx, out } = audio();
        if (!gain) { gain = ctx.createGain(); gain.gain.value = 0; gain.connect(out); }
        if (Math.abs(target - level) < .02 && target > 0) return;
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setTargetAtTime(target * MIX.house, ctx.currentTime, target ? .5 : .15);
        level = target;
        clearTimeout(sleep);
        if (target) stop ??= loop(ctx, gain, noise ??= wind(ctx), 1.5);
        else sleep = setTimeout(() => { stop?.(); stop = undefined; }, 1500);
      } catch { /* No audio on this page. */ }
    },
    dispose() { clearTimeout(sleep); stop?.(); stop = undefined; gain?.disconnect(); gain = undefined; level = 0; },
  };
}

/** Seconds into its file: before that it only builds up (-45 dBFS at its start, -21 from 70 s on). */
const CHASE_FULL = 66;
/** Seconds in which it goes once a filmed chase is over. */
export const AFTER_FILM = 1.6;
/** The chase layer: a recorded loop. `set(level)` 0–1 follows the danger (MIX.chase at 1); going to 0 fades out over
 *  `fade` s, then the loop stops (no CPU when nothing chases). */
/** `mix`: a phone's little speaker needs it over his steps (M-090). */
export function createChase({ fade = 3, mix = MIX.chase as number } = {}) {
  let gain: GainNode | undefined;
  let level = 0, playing = false, disposed = false, filmed = false;
  let stop: (() => void) | undefined;
  let sleep: ReturnType<typeof setTimeout> | undefined;
  /** M-179: what plays goes in a moment, and the next starts afresh. */
  function drop() {
    const old = gain, end = stop;
    clearTimeout(sleep);
    gain = stop = undefined; playing = false; level = 0;
    if (!old) return;
    glide(old.gain, 0, .2, old.context.currentTime);
    setTimeout(() => { end?.(); old.disconnect(); }, 400);
  }
  /** `away`: seconds to silence, where it is not `fade`. `film`: a filmed chase is on, for so many seconds: then the loop starts where it is
   *  at its fullest, on every page at the same place. */
  function set(target: number, away: number = fade, film?: number) {
    try {
      const { context: ctx, out } = audio();
      if (film === undefined) { if (filmed) away = Math.min(away, AFTER_FILM); filmed = false; } else if (!filmed) { filmed = true; drop(); }
      if (!gain) {
        gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(out);
        // Ahead of the first hunt.
        void load(ctx, music('chase'));
      }
      target = Math.max(0, Math.min(1, target));
      if (Math.abs(target - level) < .02 && (target > 0 || level === 0)) return;
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      // Up quickly (he is coming), down slowly (he lost you): `fade` s to silence.
      if (target > level) gain.gain.setTargetAtTime(target * mix, t, .25);
      else if (target === 0) gain.gain.linearRampToValueAtTime(0, t + away);
      else gain.gain.setTargetAtTime(target * mix, t, .6);
      level = target;
      clearTimeout(sleep);
      if (target === 0) sleep = setTimeout(() => { stop?.(); stop = undefined; playing = false; }, (fade + 1) * 1000);
      else if (!playing) {
        playing = true;
        const into = gain;
        const asked = ctx.currentTime;
        void load(ctx, music('chase')).then((buffer) => {
          if (buffer && playing && gain === into && !stop && !disposed) stop = loop(ctx, into, buffer, 2, film === undefined ? 0 : CHASE_FULL + film + ctx.currentTime - asked, film === undefined ? 0 : CHASE_FULL);
        });
      }
    } catch { /* No audio on this page. */ }
  }
  return {
    set,
    dispose() { disposed = true; clearTimeout(sleep); stop?.(); stop = undefined; playing = false; gain?.disconnect(); gain = undefined; level = 0; },
  };
}

const CLOSE = { heart: horror('heartbeat'), choice: horror('choice') } as const;
/** M-179: the player's own heart and the click of a choice (shared/pulse.ts): past every silence and what slow motion dulls,
 *  but under a player's page's ceiling. Returns a stop. */
export function closeUp(name: keyof typeof CLOSE, volume: number): () => void {
  try {
    const { context: ctx, exit } = audio();
    if (ctx.state !== 'running' || apart) return () => {};
    const gain = new GainNode(ctx, { gain: volume });
    let source: AudioBufferSourceNode | undefined, stopped = false;
    gain.connect(tail ?? exit);
    void load(ctx, CLOSE[name]).then((buffer) => {
      if (!buffer || stopped) return;
      source = new AudioBufferSourceNode(ctx, { buffer });
      source.connect(gain);
      source.onended = () => gain.disconnect();
      source.start();
    });
    return () => {
      if (stopped) return;
      stopped = true;
      gain.gain.setTargetAtTime(0, ctx.currentTime, .03);
      try { source?.stop(ctx.currentTime + .2); } catch { /* Ended. */ }
    };
  } catch { return () => {}; /* No audio on this page. */ }
}
/** Loads both ahead: they must be there at once. */
export function readyCloseUp() { try { for (const file of Object.values(CLOSE)) void load(audio().context, file); } catch { /* No audio on this page. */ } }
