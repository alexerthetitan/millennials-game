// M-058: the slap clips (shared/players/slap/<id>.glb, packed by tools/players/pack.mjs slap): fetched behind a round that is
// already running, the same file for the TV and the phones. Skeletons without a mesh; the rig lays them over its own clips
// bone by bone (rig.ts), so nothing here touches a model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { elbowsOut } from '../act2/elbows.ts';
import { moveClips } from '../characters/moves.ts';
import type { Character } from '../constants.ts';
import { lyingFile } from '../friends.ts';
import type { SlapSide } from './slap/table.ts';

export const SLAP_FILES: Record<Character, string> = {
  alex: new URL('./slap/alex.glb', import.meta.url).href,
  rada: new URL('./slap/rada.glb', import.meta.url).href,
  marica: new URL('./slap/marica.glb', import.meta.url).href,
  klax: new URL('./slap/klax.glb', import.meta.url).href,
};

/** M-166: chase 8's (tools/moves/stairs). */
export const STAIRS_FILES: Record<Catcher, string> = {
  sebi: new URL('../act4/moves/sebi.glb', import.meta.url).href,
  alex: new URL('../act4/moves/alex.glb', import.meta.url).href,
  rada: new URL('../act4/moves/rada.glb', import.meta.url).href,
  marica: new URL('../act4/moves/marica.glb', import.meta.url).href,
  klax: new URL('../act4/moves/klax.glb', import.meta.url).href,
};
/** M-192: over the Santas (tools/santas/feast.ts). */
const FEAST_FILE = new URL('../santas/sebi.glb', import.meta.url).href;
/** M-168: chase 10's (tools/moves/rail). */
export const RAIL_FILES: Record<Catcher, string> = {
  sebi: new URL('../rail/moves/sebi.glb', import.meta.url).href,
  alex: new URL('../rail/moves/alex.glb', import.meta.url).href,
  rada: new URL('../rail/moves/rada.glb', import.meta.url).href,
  marica: new URL('../rail/moves/marica.glb', import.meta.url).href,
  klax: new URL('../rail/moves/klax.glb', import.meta.url).href,
};
/** M-165: chase 12's (tools/moves/ankle). */
export const ANKLE_FILES: Partial<Record<Catcher, string>> = {
  sebi: new URL('../act5/moves/sebi.glb', import.meta.url).href,
  alex: new URL('../act5/moves/alex.glb', import.meta.url).href,
  rada: new URL('../act5/moves/rada.glb', import.meta.url).href,
  marica: new URL('../act5/moves/marica.glb', import.meta.url).href,
  klax: new URL('../act5/moves/klax.glb', import.meta.url).href,
};

/** M-167: chase 9's (tools/moves/roachman). */
export const ROACH_FILES: Record<Character, string> = {
  alex: new URL('../roachman/moves/alex.glb', import.meta.url).href,
  rada: new URL('../roachman/moves/rada.glb', import.meta.url).href,
  marica: new URL('../roachman/moves/marica.glb', import.meta.url).href,
  klax: new URL('../roachman/moves/klax.glb', import.meta.url).href,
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
export function fetchClips(url: string) {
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
export const RACE = { push: 'RacePush', dive: 'RaceDive', left: 'RaceLeft', right: 'RaceRight', kick: 'RaceKick', wary: 'RaceWary', reach: 'RaceReach' } as const;
export const DOOR = { look: 'DoorLook', dive: 'DoorDive', hush: 'DoorHush', bend: 'DoorBend', grab: 'DoorGrab' } as const;
/** M-164: out of the balcony's window (shared/balcony/bodies.ts, tools/moves/balcony.mjs). */
export const BALCONY_CLIPS = { climb: 'BalconyClimb', over: 'BalconyOver', hang: 'BalconyHang' } as const;
/** M-115a: his hammer, how he goes over the chair and gets up again; theirs: the push, the hand on the thermostat, the steps back. */
export const SMASH_CLIP = 'Smash', STAGGER_CLIP = 'Stagger', FALL_CLIP = 'Topple', RISE_CLIP = 'GetUpBack', SHOVE_CLIP = 'Shove', REACH_CLIP = 'Reach', STUMBLE_CLIP = 'Stumble';
/** M-128: they sit back into it and tear their arm loose; and quick steps backwards. */
export const PULLER_CLIP = 'Tug', REEL_CLIP = 'Reel';
/** M-128: on his shoulder: they kick; down, back and round, and off; he nearly goes over with them, and folds as a knee lands (tools/moves/struggle.mjs). */
export const KICK_CLIP = 'HangKick', DROP_CLIP = 'DropOff', TURN_CLIP = 'LandTurn', OFF_CLIP = 'RunOff', SWAY_CLIP = 'LoadSway', GUT_CLIP = 'GutBend';
export const MORE = /^(Knock$|Croon$|Fume$|Sing$|Bathe$|Flush$|MxShrug$|Lift$|Toss$|Duck$|DuckRun$|Spread$|Perch$|Pull|Balcony|Door|Race|Scratch$|SlipFall(GetUp|Back)$|GetUpBack$|Dance|Ear|Smash$|Shove$|Reach$|Stumble$|Stagger$|Topple$|Tug$|Reel$|Scared$|HangKick$|DropOff$|LandTurn$|RunOff$|LoadSway$|GutBend$|Washer(Open|Search|Back)$|Brush(End)?$)/;
/** M-145: onto his shoulder and off (shared/players/carrying.ts; tools/moves/shoulder), his for each of them and theirs. */
export const SHOULDER_UP = 'ShoulderUp', SHOULDER_WALK = 'ShoulderWalk', shoulderClip = (name: string, who: Character) => `${name}_${who}`;
export const CARRY_FILES: Record<Catcher, string> = {
  sebi: new URL('./carry/sebi.glb', import.meta.url).href,
  alex: new URL('./carry/alex.glb', import.meta.url).href,
  rada: new URL('./carry/rada.glb', import.meta.url).href,
  marica: new URL('./carry/marica.glb', import.meta.url).href,
  klax: new URL('./carry/klax.glb', import.meta.url).href,
};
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
  const [slap, moves, carry, act1] = await Promise.all([fetchClips(CATCH_FILES[who]), moveClips(who), fetchClips(CARRY_FILES[who]).catch(() => []), fetchClips(ACT1_FILES[who]).catch(() => [])]);
  // His attacks hold them both for a second: without them nothing would show.
  if (who === 'sebi' && !moves.some((clip) => clip.name === SCRATCH_CLIP)) throw new Error('no attack clips');
  return new Map([...slap, ...carry, ...readClips(moves.filter((clip) => MORE.test(clip.name)).map((clip) => who === 'sebi' ? elbowsOut(clip) : clip)), ...act1]);
};

/** M-145: the bookcase's chase (shared/act3/bookcase.ts), in files of its own: asked for shortly before it can come. */
export const BOOK_FILES: Record<Catcher, string> = {
  sebi: new URL('../act3/moves/sebi.glb', import.meta.url).href,
  alex: new URL('../act3/moves/alex.glb', import.meta.url).href,
  rada: new URL('../act3/moves/rada.glb', import.meta.url).href,
  marica: new URL('../act3/moves/marica.glb', import.meta.url).href,
  klax: new URL('../act3/moves/klax.glb', import.meta.url).href,
};
export const createBookClips = (load = (who: Catcher) => fetchClips(BOOK_FILES[who])) => createClips<Catcher>(load, 'no clips for the bookcase, they walk and run through it');

/** One round's: who has theirs. */
export const createSlapClips = (load = (who: Character) => fetchClips(SLAP_FILES[who])) => createClips<Character>(load, 'no slap clips, nobody slaps with them');
/** M-061. `failed`: one of them is not coming: this round's catches go without the slap. */
export const createCatchClips = (failed: () => void, load = catches) => createClips<Catcher>(load, 'no catch clip, he catches without a slap', failed);

/** M-200: a friend in bed (tools/moves/friends.mjs). */
export const createFriendClips = (load = (who: Character) => fetchClips(lyingFile(who))) => createClips<Character>(load, 'no clip for the bed, they are not in it');
export const createRailClips = (load = (who: Catcher) => fetchClips(RAIL_FILES[who])) => createClips<Catcher>(load, 'no clips for the banister');
export const createStairsClips = (load = (who: Catcher) => fetchClips(STAIRS_FILES[who])) => createClips<Catcher>(load, 'no clips for the stairs');
export const createFeastClips = (load = () => fetchClips(FEAST_FILE)) => createClips<'sebi'>(load, 'no clip for the Santas, he only runs off');
export const createAnkleClips = (load = (who: Catcher) => ANKLE_FILES[who] ? fetchClips(ANKLE_FILES[who]) : Promise.resolve<SlapClips>(new Map())) => createClips<Catcher>(load, 'no clips for the ankle');
export const createRoachClips = (load = (who: Character) => fetchClips(ROACH_FILES[who])) => createClips<Character>(load, 'no clips for the man of cockroaches');

export function createClips<Who extends string>(load: (who: Who) => Promise<SlapClips>, without: string, failed?: () => void) {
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
