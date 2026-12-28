// Fixed contacts on the 170 x 120 x 50 mm case, measured against the
// skinned TV hands in HandGrip. All distances below are in metres.
import * as THREE from 'three';
import type { Body } from '../../host/opening/body.ts';

export function fingers(alex: boolean) {
  const grip = ['HandGrip', alex ? .75 : .15] as const;
  return { left: grip, right: grip };
}

const fits = {
  sides: { half: .085, wrist: [-.09536, -.04914, -.03107], tilt: new THREE.Euler(-.20064, .14892, -.23009) },
  ends: { half: .060, wrist: [-.11061, -.05890, -.03984], tilt: new THREE.Euler(-.26177, .01080, -.16444) },
};

/** Metres the turned lower hand lies below the case: its thumb crosses the edge there. */
const THUMB = .0085;

// The attachment frames mirror each other. Move clear along the edge
// normal before releasing the contact back to the underlying performance.
// `slew`: degrees each hand comes in from its own side, turned on the flat
// face it lies on, the elbows down beside the body: the wrists stay straight.
// `hug`: how far the forearms lie back along the body, for the case held against the chest.
export function hold(body: Body, box: THREE.Object3D, alex: boolean, gap = 0, share = 1, clearance = 0, slew = 0, hug = 0) {
  if (share <= 0) return;
  const { half, wrist: [x, y, z], tilt } = alex ? fits.sides : fits.ends;
  for (const side of ['Left', 'Right'] as const) {
    const sign = side === 'Left' ? 1 : -1;
    const across = new THREE.Vector3(0, 0, alex ? 1 : -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), sign * slew * Math.PI / 180);
    const inward = alex ? new THREE.Vector3(-sign, 0, 0) : new THREE.Vector3(0, sign, 0);
    const thumb = across.clone().cross(inward).multiplyScalar(-sign);
    const axes = new THREE.Matrix4().makeBasis(across, inward, thumb);
    const position = new THREE.Vector3(x - clearance, y - half - gap - (side === 'Left' ? THUMB * Math.abs(slew) / 24 : 0), z).applyMatrix4(axes)
      .applyQuaternion(box.quaternion).add(box.position);
    const direction = (u: number, v: number) => new THREE.Vector3(u, v, 0)
      .applyEuler(tilt).applyMatrix4(axes).applyQuaternion(box.quaternion);
    // Elbow guides from the TV snatch. The incoming clip supplies the free arm.
    const shoulder = body.spot(side + 'UpperArm');
    const pole = slew ? shoulder.add(side === 'Left' ? body.way(.2, -.6, -.15) : body.way(-.5, -.2, -.1))
      : !alex && side === 'Right' ? body.at(-.75, .95, -.25) : body.at(sign * .62, .75, .02);
    // Against his chest: the elbows down and back, a forearm along each side.
    if (hug) pole.lerp(body.spot(side + 'UpperArm').add(body.way(sign * .05, -.3, -.6)), hug);
    const along = direction(1, 0), normal = direction(0, 1);
    if (share < 1) {
      // Interpolate the contact in space so a rotating forearm cannot
      // sweep the hand through the case on approach or separation.
      position.lerp(body.spot(side + 'Hand'), 1 - share);
      pole.lerp(body.spot(side + 'LowerArm'), 1 - share);
      const frame = new THREE.Matrix4().makeBasis(along, normal, along.clone().cross(normal));
      const q = new THREE.Quaternion().setFromRotationMatrix(frame)
        .slerp(new THREE.Quaternion().setFromRotationMatrix(body.palm(side)), 1 - share);
      along.set(1, 0, 0).applyQuaternion(q);
      normal.set(0, 1, 0).applyQuaternion(q);
    }
    body.arm(side, position, pole, 1, along, normal);
  }
}
