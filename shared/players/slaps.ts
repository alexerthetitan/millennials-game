// M-058: the slap clips (shared/players/slap/<id>.glb, packed by tools/players/pack.mjs slap): fetched behind a round that is
// already running, the same file for the TV and the phones. Skeletons without a mesh; the rig lays them over its own clips
// bone by bone (rig.ts), so nothing here touches a model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { moveClips } from '../characters/moves.ts';
import type { Character } from '../constants.ts';
import type { SlapSide } from './slap/table.ts';

export const SLAP_FILES: Record<Character, string> = {
  alex: new URL('./slap/alex.glb', import.meta.url).href,
  rada: new URL('./slap/rada.glb', import.meta.url).href,
  marica: new URL('./slap/marica.glb', import.meta.url).href,
  klax: new URL('./slap/klax.glb', import.meta.url).href,
};

/** One clip as it is read: each bone's turn (and the hips' place) at a time. */
export interface SlapTrack { bone: string; what: 'quaternion' | 'position'; at: (t: number) => ArrayLike<number> }
export type SlapClip = readonly SlapTrack[];
export type SlapClips = ReadonlyMap<string, SlapClip>;

/** M-061: Sebi's slap when he catches somebody: his four clips (one per victim), and each player's one. */
export type Catcher = Character | 'sebi';
export const CATCH_FILES: Record<Catcher, string> = {
  sebi: new URL('../sebi/catch.glb', import.meta.url).href,
  alex: new URL('./catch/alex.glb', import.meta.url).href,
  rada: new URL('./catch/rada.glb', import.meta.url).href,
  marica: new URL('./catch/marica.glb', import.meta.url).href,
  klax: new URL('./catch/klax.glb', import.meta.url).href,
};
export const catchClip = (who: Character) => `CatchSlap_${who}`, CAUGHT_CLIP = 'CatchSlapHit';

export function readClips(clips: readonly THREE.AnimationClip[]): SlapClips {
  return new Map(clips.map((clip) => [clip.name, clip.tracks.flatMap((track) => {
    const dot = track.name.lastIndexOf('.'), what = track.name.slice(dot + 1);
    if (what !== 'quaternion' && what !== 'position') return [];
    const reader = (track as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant();
    return [{ bone: track.name.slice(0, dot), what, at: (t: number) => reader.evaluate(t) as ArrayLike<number> } satisfies SlapTrack];
  })]));
}

/** Once per page. A fetch that failed is tried again in the next round. */
const files = new Map<string, Promise<SlapClips>>();
function fetchClips(url: string) {
  let got = files.get(url);
  if (!got) {
    got = fetch(url).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: ${r.status}`)))
      .then((bytes) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')).then((gltf) => readClips(gltf.animations));
    got.catch(() => files.delete(url));
    files.set(url, got);
  }
  return got;
}

export const slapClip = (side: SlapSide, to?: Character) => side === 'face' ? to ? `SlapFace_${to}` : 'SlapFaceHit' : to ? `SlapBack_${to}` : 'SlapBackHit';

/** M-067: from the new motion files: his attacks from 16 °C on, his fall. Without them there is only the slap. */
export const pullClip = (who: Character) => `Pull_${who[0].toUpperCase()}${who.slice(1)}`, PULLED_CLIP = 'PullVictim', SCRATCH_CLIP = 'Scratch', SLIP_CLIP = 'SlipFallGetUp';
/** M-126: his two dances to the saxophone. */
export const DANCE_CLIPS = { 1: 'DanceCalus', 2: 'DanceCalusKick' } as const;
/** M-072: the walk by the ear, his for each of them and theirs. */
export const earClip = (who: Character) => `Ear_${who[0].toUpperCase()}${who.slice(1)}`, EARWALK_CLIP = 'EarWalk';
/** M-131: the race (shared/act2/racing.ts, tools/moves/race.mjs); the red door (shared/act2/bodies.ts, tools/moves/door.mjs). */
export const RACE = { push: 'RacePush', dive: 'RaceDive', grope: 'RaceGrope' } as const;
export const DOOR = { look: 'DoorLook', dive: 'DoorDive', hush: 'DoorHush', bend: 'DoorBend', grab: 'DoorGrab' } as const;
/** M-115a: his hammer, how he goes over the chair and gets up again; theirs: the push, the hand on the thermostat, the steps back. */
export const SMASH_CLIP = 'Smash', STAGGER_CLIP = 'Stagger', FALL_CLIP = 'Topple', RISE_CLIP = 'GetUpBack', SHOVE_CLIP = 'Shove', REACH_CLIP = 'Reach', STUMBLE_CLIP = 'Stumble';
/** M-128: they sit back into it and tear their arm loose; and quick steps backwards. */
export const PULLER_CLIP = 'Tug', REEL_CLIP = 'Reel';
export const MORE = /^(Knock$|Croon$|Fume$|Sing$|Bathe$|Flush$|MxShrug$|Scared$|Lift$|Toss$|Duck$|DuckRun$|Spread$|Perch$|Pull|Door|Race|Scratch$|SlipFall(GetUp|Back)$|GetUpBack$|Dance|Ear|Smash$|Shove$|Reach$|Stumble$|Reel$|Tug$|Stagger$|Topple$|Washer(Open|Search|Back)$|Brush(End)?$)/;
/** M-130b: the slipper's chase, whole bodies (tools/moves/slipper.mjs). */
export const ACT1_FILES: Record<Catcher, string> = {
  sebi: new URL('../act1/moves/sebi.glb', import.meta.url).href,
  alex: new URL('../act1/moves/alex.glb', import.meta.url).href,
  rada: new URL('../act1/moves/rada.glb', import.meta.url).href,
  marica: new URL('../act1/moves/marica.glb', import.meta.url).href,
  klax: new URL('../act1/moves/klax.glb', import.meta.url).href,
};
const catches = async (who: Catcher): Promise<SlapClips> => {
  // (Without act 1's the slipper's chase is only walked; everything else goes on.)
  const [slap, moves, act1] = await Promise.all([fetchClips(CATCH_FILES[who]), moveClips(who), fetchClips(ACT1_FILES[who]).catch(() => new Map() as SlapClips)]);
  // His attacks hold them both for a second: without them nothing would show.
  if (who === 'sebi' && !moves.some((clip) => clip.name === SCRATCH_CLIP)) throw new Error('no attack clips');
  return new Map([...slap, ...readClips(moves.filter((clip) => MORE.test(clip.name))), ...act1]);
};

/** One round's: who has theirs. */
export const createSlapClips = (load = (who: Character) => fetchClips(SLAP_FILES[who])) => createClips<Character>(load, 'no slap clips, nobody slaps with them');
/** M-061. `failed`: one of them is not coming: this round's catches go without the slap. */
export const createCatchClips = (failed: () => void, load = catches) => createClips<Catcher>(load, 'no catch clip, he catches without a slap', failed);

function createClips<Who extends string>(load: (who: Who) => Promise<SlapClips>, without: string, failed?: () => void) {
  const have = new Map<Who, SlapClips>(), asked = new Set<Who>();
  /** One after the other: a file is unpacked between two frames, not four of them in one. */
  let line = Promise.resolve();
  return {
    want(who: Who) {
      if (asked.has(who)) return;
      asked.add(who);
      line = line.then(() => load(who)).then((clips) => { have.set(who, clips); })
        .catch((error: unknown) => { console.warn(`${who}: ${without}`, error); failed?.(); });
    },
    clip(who: Who, name: string) { return have.get(who)?.get(name); },
    /** Both are here: `by` may slap `to`. */
    ready(by: Who, to: Who) { return have.has(by) && have.has(to); },
    get settled() { return line; },
  };
}
