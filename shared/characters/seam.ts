// M-131: the sprint has 11 poses, 24 a second, and its first follows on its last. Packed, there is no time for that step: the clip ends
// on its last pose (or a little later, by the fingers), and every round began with a jump, 16° in the left foot. Here each bone gets
// one more key, its first pose, a step after its last: by how fast each joint goes before and after, that is the step that was left out.
// The poses stay as they are, but for the wrists: their first one stuck out by a few degrees and now lies between its neighbours.
import * as THREE from 'three';

/** Seconds to where a clip begins again. */
export const ROUNDS: Record<string, number> = { Sprint: 11 / 24 };
/** The fingers' keys go to the end of the packed clip and are a round already: only spread over the longer one. */
const POSES = .42;
const done = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>();

export function closed(clip: THREE.AnimationClip): THREE.AnimationClip {
  const long = ROUNDS[clip.name];
  if (!long) return clip;
  const have = done.get(clip);
  if (have) return have;
  const it = clip.clone();
  for (const track of it.tracks) {
    const size = track.getValueSize(), last = track.times.at(-1)!;
    if (track.times.length < 2) continue;
    if (last > POSES) { track.times = track.times.map((t) => t * long / last); continue; }
    if (/Hand\.quaternion$/.test(track.name)) {
      const q = new THREE.Quaternion().fromArray(track.values, track.values.length - size);
      track.values = track.values.slice();
      q.slerp(new THREE.Quaternion().fromArray(track.values, size), .5).toArray(track.values, 0);
    }
    track.times = new Float32Array([...track.times, long]);
    track.values = new Float32Array([...track.values, ...track.values.slice(0, size)]);
  }
  it.duration = long;
  done.set(clip, it);
  return it;
}
