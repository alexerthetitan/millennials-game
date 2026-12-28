// M-131: the man filmed running round corners (RaceLeft, RaceRight) is thin: on Sebi his forearms went through the belly and came out
// of the shirt. Each joint of his arms is turned by one amount over the whole clip, so that on average it is where his own run has it;
// the swing of the footage stays. The turns (in the parent bone's axes) are the mean of his Run times the mean of the clip, undone.
import * as THREE from 'three';

type Turn = readonly [number, number, number, number];
const TURNS: Record<string, Record<string, Turn>> = {
  RaceLeft: {
    LeftShoulder: [-.0075, -.0398, -.04, .9984], LeftUpperArm: [.3346, -.249, .1132, .9018], LeftLowerArm: [.2188, -.0031, -.5968, -.7719], LeftHand: [.1197, -.2745, -.0977, .9491],
    RightShoulder: [-.0072, .0398, .0382, .9985], RightUpperArm: [-.3974, -.1481, .2313, -.8756], RightLowerArm: [-.2074, -.0056, -.5181, .8298], RightHand: [.0735, .1277, .0831, .9856],
  },
  RaceRight: {
    LeftShoulder: [-.0075, -.0398, -.04, .9984], LeftUpperArm: [-.3982, .162, -.2095, -.8782], LeftLowerArm: [.214, -.0047, -.557, -.8024], LeftHand: [.0708, -.0995, -.0851, .9889],
    RightShoulder: [-.0072, .0398, .0382, .9985], RightUpperArm: [.3357, .2371, -.1363, .9014], RightLowerArm: [-.2128, -.0041, -.5584, .8018], RightHand: [.1227, .3015, .0943, .9408],
  },
};

export function elbowsOut(clip: THREE.AnimationClip): THREE.AnimationClip {
  const turns = TURNS[clip.name];
  if (!turns) return clip;
  const it = clip.clone(), turn = new THREE.Quaternion(), key = new THREE.Quaternion();
  for (const track of it.tracks) {
    const by = track.name.endsWith('.quaternion') ? turns[track.name.slice(0, -11)] : undefined;
    if (!by) continue;
    track.values = track.values.slice();
    for (let i = 0; i < track.values.length; i += 4) key.fromArray(track.values, i).premultiply(turn.set(...by)).normalize().toArray(track.values, i);
  }
  return it;
}
