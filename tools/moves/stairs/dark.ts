// M-166, the way LIGHT: the lower flight and its half-landing, on the clock of `first` (plans.ts). Alex slaps the lamp's button on the wall as he comes up and
// presses himself into the corner beside it; in the sudden dark the other one has to slow down and feel his way. His hand stops short of their face; then
// he goes on up the next flight, or, if they moved, takes them by the shirt at the shoulder.
import { A, S, V, Q, X, type Side, type Step, arm, bow, clamp, gait, handOf, mix, mixn, nod, on, pos, reach, sm, spun, take } from './plans.ts';

/** Seconds: the button; he stands before them; he turns away; or he has them. */
export const D = { button: 1.42, stands: 4.55, leaves: 6.1, found: 4.6, grip: 5.05, end: 9, over: 6.6 } as const;
/** The lamp's button: on the wall to their left, a step into the landing, .698 from the middle of the flight (shared/stairwell.ts has it). */
export const BUTTON = V(.69, 1.12, 1);
/** A shoe on flat ground beside where the hips are, whichever way the body looks. */
const beside = (F: any, t: number, foot: Side, x: number, z: number, yaw: number, more: Partial<Step> & { ahead?: number; wide?: number } = {}): Step => { const { ahead = 0, wide = .09, ...rest } = more, side = foot === 'Left' ? wide : -wide, fx = x + side * Math.cos(yaw) + ahead * Math.sin(yaw), fz = z - side * Math.sin(yaw) + ahead * Math.cos(yaw);
  return { t, foot, z: fz, y: 0, w: 0, low: true, x: fx - (foot === 'Left' ? .072 : -.072), mid: x, yaw, back: fz - z, ...rest }; };
const up = (t: number, foot: Side, level: number, more: Partial<Step> = {}): Step => ({ t, foot, ...on(level), w: level < 10 ? 1 : .6, ...more });
const Y = V(0, 1);
/** On flat ground at a walk a shoe stays where it is until it is time for its next step, which takes `swing` seconds. */
const stays = (steps: Step[], swing: number) => steps.map((k, i) => k.off !== undefined || k.w > .5 && i + 1 < steps.length && steps[i + 1].w > .5 || k.t < 1.1 || !steps[i + 2] ? k : { ...k, off: Math.max(k.t + .06, steps[i + 2].t - swing) });

/** Where they stand: the back to the corner, looking across to the other flight and a little down theirs. */
const HIDE = { x: .47, z: .9, yaw: -2.05 }, STAND = .93;
/** (The hand goes by way of how it hangs: straight from one to the other the wrist would spin.) */
const LIMB = arm('Right'), loose = take(A, 'Walk', .3).q.RightHand;
const hiding = gait(A, { steps: stays([up(-.6, 'Right', 10, { z: -3.5 }), up(-.3, 'Left', 10), up(0, 'Right', 8), up(.3, 'Left', 6), up(.6, 'Right', 4), up(.9, 'Left', 2), up(1.2, 'Right', 0, { z: .24, x: .05, mid: .02 }),
  beside(A, 1.5, 'Left', .28, .5, -.25, { ahead: .08, w: .2 }), beside(A, 1.82, 'Right', .4, .72, -.9, { ahead: .06, hip: .9 }), beside(A, 2.14, 'Left', .45, .83, -1.6, { hip: .92 }), beside(A, 2.44, 'Right', HIDE.x, .88, -2, { hip: STAND }), beside(A, 2.72, 'Left', HIDE.x, HIDE.z, HIDE.yaw, { hip: STAND, off: 99 }), beside(A, 60, 'Right', HIDE.x, HIDE.z, HIDE.yaw, { hip: STAND, off: 99 })].map((k, i, all) => i === all.length - 3 ? { ...k, off: 98 } : k), .34),
  body: (g, p) => { const w = sm((g - 1.75) / .7); if (w <= 0) return p; const still = take(A, 'DoorHush', clamp((g - 1.9) * .8, .2, 2.6 + .4 * Math.sin(g * 1.3))); return { q: mix(p, spun(still, Y, g < 2.72 ? turnAt(g) : HIDE.yaw), w).q, h: p.h }; },
  // The right hand, across in front of him: in sight from the other flight.
  hands: (g) => { const w = sm((g - 1.1) / .3) * (1 - sm((g - 1.48) / .4)); if (w <= 0) return; const free = LIMB.map((b) => A.bones[b].quaternion.clone()); reach(A, LIMB, BUTTON.clone().add(V(-.07, -.03, -.12)), 1, V(-.5, -1, -.1), 1);
    const h = A.bones.RightHand; h.quaternion.slerp(h.parent!.getWorldQuaternion(Q()).invert().multiply(PRESS(V(.35, .4, .85), V(-1, .1, .2))), .4); LIMB.forEach((b, i) => { const o = A.bones[b], to = o.quaternion.clone(); if (b === 'RightHand') { const mid = loose.clone(); o.quaternion.copy(w > .5 ? mid.slerp(to, sm(w * 2 - 1)) : free[i].slerp(mid, sm(w * 2))); } else o.quaternion.copy(free[i]).slerp(to, w); }); A.bones[LIMB[0]].updateWorldMatrix(false, true); } });
const PRESS = handOf(A, 'Right');
/** The body's own turn while the shoes go round. */
const turnAt = (g: number) => hiding.turn(g);

const FEEL = handOf(S, 'Right');
/** He climbs on slowly, a hand before him; on the landing he stops, listens, and goes round and up. */
const steps = (): Step[] => [{ t: -.05, foot: 'Right', z: -4.7, y: -1.7, w: 0 }, { t: .19, foot: 'Left', z: -4.05, y: -1.7, w: 0 }, { t: .43, foot: 'Right', z: -3.4, y: -1.7, w: 0 }, up(.69, 'Left', 10, { w: .3 }), up(.96, 'Right', 8), up(1.23, 'Left', 6), up(1.53, 'Right', 5), up(2.05, 'Left', 4), up(2.6, 'Right', 3), up(3.15, 'Left', 2), up(3.68, 'Right', 1)];
const X0 = -.3, Z0 = .2, FACES = .55;
/** The filmed stoop is his legs' only: from the waist up he is upright, a little forward, or his head would be in their chest. */
const upright = (g: number, p: any, yaw: number, lean = .16) => { const w = sm((g - 1.5) / .7); return w <= 0 ? p : bow(S, mix(p, spun(take(S, 'IdleWatch', g * .8, true), Y, yaw), w, /Spine|Chest|Neck|Head|Shoulder|Arm|Hand/), lean * w); };
const passes = gait(S, { walk: { clip: 'Possessed', from: 1.35, over: .9 }, steps: stays([...steps(), beside(S, 4.12, 'Left', -.24, .04, .25, { ahead: .1, w: .3, wide: .05 }), beside(S, D.stands, 'Right', X0, Z0, FACES, { ahead: .04, hip: .92 }),
  beside(S, D.leaves, 'Left', -.46, .34, -.45, { ahead: .1, hip: .92 }), beside(S, 6.6, 'Right', -.76, .44, -1.35, { ahead: .14, hip: .91 }), beside(S, 7.1, 'Left', -1.05, .4, -2.2, { ahead: .14, hip: .91 }), beside(S, 7.6, 'Right', -1.24, .1, -2.95, { ahead: .12, hip: .91 }),
  ...([[8.12, 'Left', 1], [8.64, 'Right', 2], [9.16, 'Left', 3], [9.7, 'Right', 4]] as const).map(([t, foot, k]): Step => ({ t, foot, z: .13 - .28 * k, y: .17 * k, w: 1, x: -1.27 + (foot === 'Left' ? -.15 : .15), mid: -1.27, yaw: -Math.PI, back: -.12 }))], .46),
  body: (g, p) => { const still = sm((g - 4.5) / .4) * (1 - sm((g - 5.75) / .4)); const q = still > 0 ? { q: mix(p, spun(take(S, 'PossessedIdle', g - 4.4, true), Y, passes.turn(g)), still).q, h: p.h } : p; return nod(S, upright(g, q, passes.turn(g)), listens(g), .12 * still); },
  hands: (g) => feels(g, sm((g - 1.45) / .5) * (1 - sm((g - 6.1) / .5))) });
/** His head goes to them, past them, and away. */
const listens = (g: number) => .45 * sm((g - 4.45) / .5) - .75 * sm((g - 5.35) / .45) + .3 * sm((g - 6) / .5);
/** The right hand feels ahead: to and fro, then towards their face, and stops a hand's breadth before it. */
function feels(g: number, w: number, on?: any, more = 0) { if (w <= 0) return; const yaw = passes.turn(g), from = pos(S, 'RightUpperArm'), sway = Math.sin(g * 3.1), near = sm((g - 4.35) / .75) * (1 - sm((g - 5.6) / .5));
  const ahead = V(.08 + .16 * sway, -.12 + .04 * Math.sin(g * 2.3), .46).applyAxisAngle(Y, yaw), to = from.clone().add(ahead); if (near > 0) { hiding.pose(g); const face = pos(A, 'Head').add(V(0, .06, 0)), way = from.clone().sub(face).normalize(); to.lerp(face.addScaledVector(way, .3), near); }
  if (on) to.lerp(on, more); reach(S, arm('Right'), to, w, V(-.5, -1, -.2).applyAxisAngle(Y, yaw), w); const h = S.bones.RightHand, own = h.quaternion.clone(), fore = pos(S, 'RightHand').sub(pos(S, 'RightLowerArm')).normalize(); h.quaternion.copy(own).slerp(h.parent!.getWorldQuaternion(Q()).invert().multiply(FEEL(fore.clone().add(V(0, .25, 0)), V(0, 1, 0).addScaledVector(fore, -.4))), w); h.updateWorldMatrix(false, true); }

/** Heard: the same hand goes on to the shirt at their shoulder and pulls. */
export const SHOULDER = V(-.02, .02, .07);
const finds = gait(S, { walk: { clip: 'Possessed', from: 1.35, over: .9 }, steps: stays([...steps(), beside(S, 4.12, 'Left', -.24, .04, .25, { ahead: .1, w: .3, wide: .05 }), beside(S, D.stands, 'Right', X0, Z0, FACES, { ahead: .04, hip: .92, off: 4.66 }), beside(S, 4.96, 'Right', -.1, .38, .8, { ahead: .16, hip: .9, off: 99 }), beside(S, 5.5, 'Left', -.16, .33, .8, { ahead: -.16, hip: .9, off: 99 })], .3),
  body: (g, p) => { const still = sm((g - 4.5) / .4), q = still > 0 ? { q: mix(p, spun(take(S, 'PossessedIdle', g - 4.4, true), Y, finds.turn(g)), still).q, h: p.h } : p; return nod(S, bow(S, upright(g, q, finds.turn(g)), .1 * sm((g - 4.65) / .35) - .16 * sm((g - D.grip - .05) / .2)), .5 * sm((g - 4.45) / .3), .1); },
  hands: (g) => { const w = sm((g - 1.45) / .5); if (w <= 0) return; held.pose(g); feels(g, w, A.bones.RightUpperArm.localToWorld(SHOULDER.clone()), sm((g - D.found + .12) / (D.grip - D.found + .12))); } });
/** Held at the shoulder: pulled off the wall, half a step. */
const held = { pose: (g: number) => { const r = hiding.pose(g), k = sm((g - D.grip) / .3); if (k > 0) { for (const b of ['Spine', 'Chest', 'UpperChest']) { const o = A.bones[b], u = o.parent!.getWorldQuaternion(Q()); o.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(V(-.55, 0, .84), .14 * k)).multiply(u)); o.updateWorldMatrix(false, true); } } A.root.updateMatrixWorld(true); return r; } };

export const alexDark = (g: number, end: 'past' | 'found') => (end === 'found' ? held : hiding).pose(g);
export const sebiDark = (g: number, end: 'past' | 'found') => (end === 'found' ? finds : passes).pose(g);
