// M-045: after "Ați câștigat!": one camera that never moves again. While the credits roll everybody leaves; Adiță stays
// on the floor with the bill on his face. As in shots.ts, the whole picture follows from the clock alone.
import * as THREE from 'three';
import { exits, GET_UP, spot, STRIDE, walked, type Exit } from './leave.ts';
import type { Stage } from './shots.ts';
import { AFTER } from './timeline.ts';
import { V } from './puppet.ts';

const { clamp } = THREE.MathUtils;
const PI = Math.PI, DEGREES = 180 / PI;
const ease = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

/** Where Adiță lies (his root: the clips move him from there). */
export const BED = { x: 9.62, z: 3.42, yaw: PI / 2, up: .012 } as const;
/** The bill in his root's space: x, y, z, then a quaternion; flat on the floor, printed side up, at rest. */
export type BillRow = readonly [number, number, number, number, number, number, number];
/** On his face (the first frame of the wake-up clip). */
const ON_FACE: BillRow = [.14, .245, -.59, -.0597, 0, 0, -.9982];
/** The sheet's own geometry stands upright. */
const FLAT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2);

/** `t`: seconds after the title appeared, from AFTER.cut on. */
export function after(s: Stage, t: number) {
  s.camera.near = .05;
  s.camera.position.set(11.75, 1.5, 3.4);
  s.camera.fov = 56;
  s.camera.lookAt(8.5, .65, 3.3);
  s.props.aside(true);
  exits(s.cast).forEach((exit, i) => leave(s, exit, i, t));
  layBill(s, ON_FACE);
  s.props.zs.forEach((z, i) => {
    if (t > AFTER.wake - .6) return;
    const age = (t - i * .4 + 1.6) % 1.6;
    z.visible = true;
    z.position.set(8.85 + age * .1, .5 + age * .55, 3.3 - age * .3);
    z.scale.setScalar(.06 + age * .07);
    z.material.opacity = 1 - ease(1.1, 1.6, age);
  });
}

function layBill(s: Stage, [x, y, z, ...turn]: BillRow) {
  const { bill } = s.props;
  s.adita.place(BED.x, BED.z, BED.yaw, BED.up);
  bill.visible = true;
  bill.scale.setScalar(1);
  bill.position.copy(s.adita.at(x, y, z));
  bill.quaternion.copy(s.adita.root.quaternion).multiply(new THREE.Quaternion(...turn)).multiply(FLAT);
}

/** One of them: stands and looks at the one on the floor, then walks out past him. */
function leave(s: Stage, exit: Exit, i: number, t: number) {
  const { who, start, yaw } = exit, sebi = who === 'sebi';
  const c = sebi ? s.sebi : s.players.get(who);
  if (!c) return;
  const way = walked(exit, t);
  c.root.visible = way < exit.length;
  if (!c.root.visible) return;
  const { x, z, heading } = spot(exit, way);
  const turned = ease(start - .7, start + .3, t), walking = ease(start - .1, start + .5, t);
  c.place(x, z, yaw + Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw)) * turned, .01);
  c.clip(i % 2 ? 'IdleF01' : 'Idle01', (t - AFTER.cut) * .8 + i * 1.7, { name: 'Walk', share: walking, t: way / STRIDE[who] });
  if (sebi) {
    // Up from his knees: thighs upright and shins back, then a push.
    const down = 1 - ease(start - GET_UP[0], start - GET_UP[1], t), push = Math.sin(down * PI);
    if (down > 0) {
      c.place(x, z, yaw, -.47 * down + .01);
      for (const side of ['Left', 'Right']) {
        c.turn(side + 'UpperLeg', -4 * down - 40 * push);
        c.turn(side + 'LowerLeg', 88 * down + 30 * push);
        c.turn(side + 'Foot', 40 * down);
      }
      c.turn('Spine', 9 * down + 18 * push);
    }
    const weary = down > 0 && down < 1 ? 0 : ease(start - 6.1, start - 5.4, t) * (1 - ease(start + 2.6, start + 3.4, t));
    s.face({ brows_up: .7, blink_L: .7 * weary, blink_R: .7 * weary });
  }
  // A look at him, before they go and as they pass.
  const him = c.root.worldToLocal(V(9, .25, BED.z)), side = Math.atan2(him.x, him.z) * DEGREES;
  const look = clamp(1 - (Math.abs(side) - 70) / 40, 0, 1) * (1 - ease(2, 3.2, t - start)) * (sebi ? .5 : 1);
  c.turn('Neck', 12 * look, clamp(side, -60, 60) * .4 * look);
  c.turn('Head', 16 * look, clamp(side, -60, 60) * .5 * look);
  if (look && walking > 0) c.turn('Spine', 4 * walking);
}
