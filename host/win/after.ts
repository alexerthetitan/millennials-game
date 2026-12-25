// M-045: after "Ați câștigat!": one camera that never moves again. While the credits roll everybody leaves; then Adiță
// wakes up, takes the bill off his face, looks for the others and finds the audience. As in shots.ts, the whole picture follows from the clock alone.
import * as THREE from 'three';
import { exits, GET_UP, spot, STRIDE, walked, type Exit } from './leave.ts';
import { V, type Puppet } from './puppet.ts';
import type { Stage } from './shots.ts';
import { AFTER, CREDITS_AT } from './timeline.ts';
import type { Wake } from './wake.ts';
import { BILL, clipFrame, MOUTH, WAKE } from './wake/data.ts';

const { clamp } = THREE.MathUtils;
const PI = Math.PI, DEGREES = 180 / PI;
const ease = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

/** Where Adiță lies (his root: the clips move him from there). */
export const BED = { x: 9.62, z: 3.42, yaw: PI / 2, up: .012 } as const;
/** The frames of his clip in which the sheet is in his hand. */
const HELD = [28, 285] as const;
/** The sheet's own geometry stands upright. */
const FLAT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2);

/** `t`: seconds after the title appeared, from AFTER.cut on. */
export function after(s: Stage, t: number) {
  // Behind the black of "The End" the scare that was left out must not show.
  if (s.spared) t = Math.min(t, AFTER.spared);
  s.camera.near = .05;
  s.camera.position.set(11.75, 1.5, 3.4);
  s.camera.fov = 56;
  s.camera.lookAt(8.5, .65, 3.3);
  s.props.aside(true);
  exits(s.cast).forEach((exit, i) => leave(s, exit, i, t));
  wakeUp(s, s.wake!, t);
  s.props.zs.forEach((z, i) => {
    if (t > AFTER.wake - .6) return;
    const age = (t - i * .4 + 1.6) % 1.6;
    z.visible = true;
    z.position.set(8.85 + age * .1, .5 + age * .55, 3.3 - age * .3);
    z.scale.setScalar(.06 + age * .07);
    z.material.opacity = 1 - ease(1.1, 1.6, age);
  });
}

/** Asleep in the pose of the shots before; then his clip, the bill, the mouth and the eyes from the one clock. */
function wakeUp(s: Stage, { puppet, face }: Wake, t: number) {
  s.adita.root.visible = false;
  puppet.root.visible = true;
  // His root stays: the clip moves him.
  puppet.place(BED.x, BED.z, BED.yaw, BED.up);
  const since = Math.max(0, t - AFTER.wake), frame = clipFrame(since * WAKE.fps + 1e-6), now = Math.floor(frame + 1e-6);
  if (t < AFTER.wake) puppet.clip('PassedOut', (t + CREDITS_AT) * 4 / 4.8);
  else puppet.clip('PostCredits', Math.min(frame / WAKE.fps, clipFrame(WAKE.seconds * WAKE.fps) / WAKE.fps - .02));
  const within = ([from, to]: readonly [number, number]) => now >= from && now < to;
  const scare = within(WAKE.scare), last = MOUTH.length - 1, a = Math.min(now, last), b = Math.min(now + 1, last);
  face({ mouth: MOUTH[a] + (MOUTH[b] - MOUTH[a]) * (frame - now), scare, asleep: within(WAKE.eyesClosed) });
  layBill(s, puppet, frame);
  if (!scare) return;
  // The room goes dark; one cold light close under the lens.
  s.lights(true, 7, V(11.8, 1.15, 3.15), V(11.2, 1.5, 3.4));
  if (s.calm) return;
  const shake = t * 60;
  s.camera.position.y += Math.sin(shake * 1.7) * .006;
  s.camera.position.z += Math.sin(shake) * .008;
}
/** The bill at `frame` of its way: on his face, in his hand, on the floor. */
function layBill(s: Stage, him: Puppet, frame: number) {
  const { bill } = s.props, i = Math.min(Math.floor(frame), BILL.length - 1), next = Math.min(i + 1, BILL.length - 1), k = frame % 1;
  const [x, y, z, ...turn] = BILL[i], [x1, y1, z1, ...turn1] = BILL[next];
  bill.visible = true;
  bill.scale.setScalar(1);
  bill.position.copy(him.at(x + (x1 - x) * k, y + (y1 - y) * k, z + (z1 - z) * k));
  bill.quaternion.copy(him.root.quaternion).multiply(new THREE.Quaternion(...turn).slerp(new THREE.Quaternion(...turn1), k)).multiply(FLAT);
  // By its left edge while he has it; it lies flatter on his face and on the floor.
  s.props.bend({ left: 0 }, .6, 0, ease(HELD[0], HELD[0] + 25, frame) * (1 - ease(HELD[1] - 6, HELD[1] + 8, frame)));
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
