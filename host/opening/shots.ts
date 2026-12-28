// M-076: the opening scene's pictures: who does what and where the camera is, for any moment of the whole scene (30.5 s; the shots
// of whoever does not play are left out by shared/opening.ts, never here). The numbers are the approved video's (v3).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import { MESSAGE, type Cut, type OpeningShot } from '../../shared/opening.ts';
import { V } from '../win/puppet.ts';
import { afraid } from './afraid.ts';
import type { Body, Hand, Point } from './body.ts';
import type { OpeningProps } from './props.ts';

export interface Stage {
  people: ReadonlyMap<Character, Body>;
  sebi: Body;
  props: OpeningProps;
  camera: THREE.PerspectiveCamera;
  /** The room that is drawn, and a soft light from `from` on whoever is in it, `cold` 0..1. */
  light(room: RoomId, from: Point, cold: number): void;
  /** His mouth `t` seconds into a line, and how loud he is (0..1). */
  mouth(line: string, t: number): { shape?: string; level: number };
}

const ss = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);
/** The action's own clock at the start of each shot: a shot goes on where its people were, not where the last one ended. */
const ACTION: Record<OpeningShot, number> = { sofa: 0, coffee: 4.2, screen: 7.2083, dial: 10, zero: 13.2083, sofaCold: 15.4167, coffeeCold: 17.2083,
  screenCold: 18.7083, buzz: 20.2083, message: 21.4, sofaHears: 23.3333, coffeeHears: 24.9583, smile: 26.9 };
/** The camera's own clock of each shot starts here (on the action's). */
const MOVES: Record<OpeningShot, number> = { sofa: 0, coffee: 3.8, screen: 7, dial: 10, zero: 13, sofaCold: 15.4, coffeeCold: 17.2,
  screenCold: 18.7, buzz: 20.2, message: 21.4, sofaHears: 23.3, coffeeHears: 24.95, smile: 26.9 };
/** His two lines: the recording, and which part of it he says. */
export const SAID = [{ at: MESSAGE[0].at, line: 'R5', from: 0, to: 2.69 }, { at: MESSAGE[1].at, line: 'L03', from: 2.2, to: 4.03 }] as const;
const DEGREES = 23;
/** The cold on the action's clock. */
const cold = (t: number) => ss(14.6, 16, t);
const GRIP: Hand = ['HandGrip', .45];

const blink = (t: number, seed: number) => {
  const a = (t + seed * 1.37) % 3.1;
  return a < .07 ? a / .07 : a < .22 ? 1 - (a - .07) / .15 : 0;
};
const lids = (level: number) => ({ blink_L: level, blink_R: level });
/** Teeth that chatter. */
const flutter = (t: number, speed: number, seed = 0) => ({ viseme_B: .4 * Math.abs(Math.sin(t * speed + seed)) });

function breathe({ props }: Stage, who: Body, t: number, k: number, seed: number) {
  const way = who.ahead();
  props.breath(who.spot('Head').addScaledVector(way, .115).add(V(0, .012, 0)), way, t, k, seed);
}

/** Klax and Alex on the sofa; one of them may be there alone. */
function sofa(stage: Stage, t: number, k: number, listen: number) {
  const { people, props } = stage, klax = people.get('klax'), alex = people.get('alex'), z = .72;
  const freezing = k > .4;
  klax?.place('living', 9.62, z, 14);
  alex?.place('living', 10.36, z, -16);
  const hands = { right: GRIP, left: GRIP };
  klax?.pose(freezing ? 'SitIdle' : 'SitTalk', t * .8, freezing ? hands : {});
  alex?.pose('SitIdle', t + .7, freezing ? hands : {});
  klax?.shiver(t, k, 0);
  alex?.shiver(t, k, 2.2);
  const phone = props.phones.klax;
  if (!freezing) {
    const laugh = ss(1.5, 2, t) * (1 - ss(3.4, 3.8, t));
    let coupon = V(9.8, 1.05, 1.1);
    if (klax) {
      phone.show('coupon');
      klax.carry('Right', 'klax', phone.group, klax.at(.1 + Math.sin(t * 2) * .01, 1.07 + Math.sin(t * 1.6) * .012, .42), klax.way(-.2, 1, .2), klax.way(.45, .3, -.85), klax.at(-.6, .5, .1));
      coupon = phone.group.position;
    }
    if (alex) {
      alex.turn('Spine', -5 * laugh + Math.sin(t * 17) * 1.1 * laugh);
      alex.turn('Head', -7 * laugh);
      // Alone he laughs at the TV.
      alex.look(klax ? coupon : V(9.9, 1.1, 4), 1 - .5 * laugh);
      alex.feel('happy', t, { over: { viseme_D: .3 * laugh * (.6 + .4 * Math.sin(t * 17)), ...lids(.25 * laugh) } });
    }
    if (klax) {
      klax.look(t < 1.7 || !alex ? coupon : alex.spot('Head'), .85);
      klax.feel('happy', t, { over: { viseme_C: .35 * Math.abs(Math.sin(t * 9)) * (t < 1.7 ? 1 : .2) } });
    }
    return;
  }
  klax?.hug();
  alex?.hug();
  if (listen > 0) {
    // Alone: at the phone the voice comes from.
    const from = V(9.95, .5, .9);
    klax?.look(alex?.spot('Head') ?? from, listen);
    alex?.look(klax?.spot('Head') ?? from, listen);
  }
  // Near their faces (sofaHears) they are acted; from further away in the shot before it the mood does.
  const near = t >= ACTION.sofaHears, mood = near ? 'neutral' : 'scared', u = t - ACTION.sofaHears;
  klax?.feel(mood, t, { over: { ...near ? afraid('klax', u) : {}, ...flutter(t, 31) } });
  alex?.feel(mood, t, { over: { ...near ? afraid('alex', u) : {}, ...flutter(t, 29, 1) } });
  if (klax) breathe(stage, klax, t, k, .2);
  if (alex) breathe(stage, alex, t, k, .75);
  phone.show(listen > 0 ? 'message' : 'off');
  phone.group.position.set(9.95, .44, .72);
  phone.group.rotation.set(-Math.PI / 2, 0, .3);
}

const TABLE = { x: 11.32, z: 4.98 };
/** Rada at the kitchen table: coffee, then the mug held for its warmth. Without Rada only the phone on the table. */
function kitchen(stage: Stage, t: number, k: number, listen: boolean) {
  const { people, props } = stage, rada = people.get('rada'), { x, z } = TABLE, phone = props.phones.rada;
  phone.show(k > .5 && t > 20.1 ? 'message' : 'off');
  phone.group.position.set(x + .32, .765, 5.62);
  phone.group.rotation.set(-Math.PI / 2, 0, -.25);
  if (!rada) return;
  const freezing = k > 0;
  rada.place('kitchen', x, z, 0);
  rada.pose('SitIdle', t, { right: ['HandGrip', .8], left: ['HandGrip', .8] });
  rada.shiver(t, k, 4.1);
  const sip = freezing ? 0 : ss(4.5, 5.2, t) * (1 - ss(6.3, 6.9, t));
  rada.turn('Spine', 6 * k + 3);
  rada.look(freezing ? listen ? V(x + .3, 1, 6.2) : V(x + .1, 1.3, 7) : V(x + .7 * (1 - sip), 1.35, 6.6), .7);
  const lip = rada.spot('Head').addScaledVector(rada.ahead(), .19).add(V(0, -.045, 0));
  const held = rada.at(0, .92 + .05 * k + k * Math.sin(t * 58) * .003, .38 - .06 * k).lerp(lip, sip);
  const tip = -30 * sip * ss(5.2, 5.5, t) * Math.PI / 180, up = V(0, Math.cos(tip), Math.sin(tip));
  const grip = held.clone();
  if (!freezing) grip.add(V(-.03 * (1 - sip), -.024 * sip, .008 * sip));
  // The grips hold the mug by its middle; its ear looks forward, or aside between both hands.
  const own = new THREE.Matrix4().makeRotationY(freezing ? 0 : -Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, -.0475, 0));
  rada.carry('Right', 'mug', props.mug, grip, up, freezing ? rada.way(.95, 0, -.3) : rada.way(.8, 0, -.6), rada.at(-.7, .35, .15), own);
  if (freezing) rada.carry('Left', 'cup', undefined, grip, up, rada.way(-.95, 0, -.3), rada.at(.7, .35, .15));
  else rada.arm('Left', rada.at(.2, .795, .44), rada.at(.7, .35, .15), 1, rada.way(-.5, -.05, .85), rada.way(0, -1, 0));
  if (freezing) rada.feel(listen ? 'suspicious' : 'neutral', t, { over: listen ? {} : { ...afraid('rada', t - ACTION.coffeeCold), ...flutter(t, 30) } });
  else rada.feel('amused', t, { over: lids(.8 * sip) });
  props.steam(held.add(V(0, .05, 0)), t, 1 - .4 * k);
  breathe(stage, rada, t, k, .4);
}

function gaming(stage: Stage, t: number, k: number) {
  const marica = stage.people.get('marica');
  if (!marica) return;
  const freezing = k > .4;
  marica.place('gaming', 4.17, 11.45, 80);
  marica.pose(freezing ? 'SitIdle' : 'SitTalk', t * 1.15, freezing ? { right: GRIP, left: GRIP } : {});
  marica.shiver(t, k, 6.3);
  if (freezing) marica.hug();
  marica.look(V(5, 1.05, 11.55), freezing ? .5 : .8);
  if (freezing) marica.feel('neutral', t, { over: { ...afraid('marica', t - ACTION.screenCold), ...flutter(t, 28) } });
  // Shouting at the game.
  else marica.feel('angry', t, { over: { viseme_D: .75 * Math.max(0, Math.sin(t * 11) * Math.sin(t * 3.1 + 1)), viseme_C: .5 * Math.max(0, Math.sin(t * 8 + 1)) } });
  breathe(stage, marica, t, k, .1);
}

const THERMOSTAT = V(4.7, 1.45, 3.29);
function dial({ sebi }: Stage, t: number) {
  const a = t - 10, still = ss(0, 1.15, a), pleased = ss(2.2, 2.8, a);
  sebi.place('sebi', 4.2 - .75 * Math.max(0, 1 - a / 1.1), 3.42, 90);
  if (a < 1.1) sebi.pose('Walk', a, { and: { clip: 'Idle01', t: a, share: ss(.75, 1.1, a) } });
  else sebi.pose('Idle01', t, { right: ['HandPress', 1] });
  const press = .012 * Math.max(0, Math.sin((t - 13.2) * Math.PI * 2 * 1.2)) * ss(13.1, 13.3, t);
  sebi.arm('Right', THERMOSTAT.clone().add(V(press - .185, -.045, .03)), sebi.at(-.45, .7, -.05), ss(1, 1.8, a), V(1, .22, -.12), V(0, -1, .2));
  sebi.look(THERMOSTAT, .9 * still);
  sebi.face({ brows_angry: .5 * (1 - pleased), smile_calm: pleased, brows_up: .4 * pleased, ...lids(blink(t, 5)) });
}
/** `t`: the whole scene's clock, his voice is on it. */
function talk({ sebi, props, mouth }: Stage, t: number) {
  const now = SAID.find(({ at, from, to }) => t >= at && t < at + to - from);
  const { shape, level } = now ? mouth(now.line, t - now.at + now.from) : { shape: undefined, level: 0 };
  const down = ss(26.05, 26.6, t), smug = ss(25.8, 26.3, t), phone = props.phones.sebi;
  sebi.place('sebi', 3.75, 2.95, 200);
  sebi.pose('Idle01', t);
  phone.show('message');
  sebi.carry('Right', 'sebi', phone.group, sebi.at(-.03, 1.43 - .29 * down, .33 + .02 * down), sebi.way(.1, .62, .78), sebi.way(.05, .78, -.62), sebi.at(-.7, .7, -.05));
  sebi.arm('Left', sebi.at(.25, .84, .07), sebi.at(.5, .9, -.5));
  sebi.turn('Head', 2 - 3 * level - 3 * smug, Math.sin(t * 2.1) * 4, Math.sin(t * 1.7) * 3 + 5 * smug);
  sebi.face({ ...(shape ? { [shape]: .9 } : {}), brows_up: .5 + .3 * level + .2 * smug, smile_calm: .6 + .4 * smug, smile_big: .75 * smug, ...lids(Math.max(.2 + .12 * smug, blink(t, 6))) });
  if (smug > 0) sebi.look(V(3.31, 1.56, 1.8), .85 * smug);
}

/** Everything for `whole` seconds of the whole scene, in shot `cut`. */
export function pose(stage: Stage, cut: Cut, whole: number) {
  const { people, sebi, props, camera } = stage, { id } = cut, within = whole - cut.whole;
  const t = ACTION[id] + within, k = cold(t), u = t - MOVES[id];
  for (const body of [...people.values(), sebi]) body.root.visible = false;
  props.clear();
  props.degrees(t < 13.2 ? DEGREES : Math.max(0, DEGREES - Math.floor((t - 13.2) / 1.35 * DEGREES)));
  const shot = (room: RoomId, from: Point, eye: readonly [number, number, number], to: readonly [number, number, number], fov: number, act: () => void) => {
    act();
    // After it: whoever is placed has that spot's light by then.
    stage.light(room, from, k);
    camera.position.set(...eye);
    camera.fov = fov;
    camera.lookAt(...to);
  };
  const living = V(9.6, 1.7, 2.6), table = V(10.9, 1.8, 6.5), desk = V(4.3, 1.8, 10.2), him = V(3, 1.75, 1.5);
  switch (id) {
    case 'sofa': shot('living', living, [9.3 + u * .05, 1.28, 2.75 - u * .06], [9.98, .92, .7], 38, () => sofa(stage, t, 0, 0)); break;
    case 'coffee': shot('kitchen', table, [11 - u * .03, 1.36, 6.5 - u * .05], [11.34, 1.05, 5], 42, () => {
      kitchen(stage, t, 0, false);
      props.pot.visible = true;
      props.steam(V(11.12, .895, 5.42), t + 3, .45);
    }); break;
    case 'screen': shot('gaming', desk, [4.75 - u * .03, 1.4, 10.05 + u * .04], [4.25, .98, 11.45], 46, () => gaming(stage, t, 0)); break;
    case 'dial': shot('sebi', V(3.9, 1.8, 2.2), [4.42 - u * .02, 1.52, 1.75 + u * .03], [4.25, 1.38, 3.4], 44, () => dial(stage, t)); break;
    case 'zero': shot('sebi', V(4, 1.7, 2.7), [4.36, 1.55, 3.02 + u * .01], [4.72, 1.445, 3.3], 34, () => dial(stage, t)); break;
    case 'sofaCold': shot('living', living, [9.99, 1.22, 2.65 - u * .1], [9.99, .95, .7], 38, () => sofa(stage, t, k, 0)); break;
    case 'coffeeCold': shot('kitchen', table, [11.15, 1.08, 6.35 - u * .08], [11.32, 1.13, 5], 36, () => kitchen(stage, t, 1, false)); break;
    case 'screenCold': shot('gaming', desk, [4.72, 1.35, 10.3 + u * .06], [4.2, 1.08, 11.45], 40, () => gaming(stage, t, 1)); break;
    case 'buzz': shot('kitchen', table, [11.71, 1.1, 5.86], [11.635, .765, 5.61], 34, () => {
      kitchen(stage, t, 1, true);
      if ((t - 20.2) % .55 < .35) props.phones.rada.group.position.x += Math.sin(t * 160) * .0016;
    }); break;
    case 'message': shot('sebi', him, [3.32 + within * .02, 1.56, 1.98], [3.72, 1.57, 2.95], 35, () => talk(stage, whole)); break;
    case 'sofaHears': shot('living', living, [9.99, 1.16, 2.25], [9.99, 1.05, .7], 34, () => sofa(stage, t, 1, ss(23.6, 24.1, t))); break;
    case 'coffeeHears': shot('kitchen', table, [11.55, 1.06, 6.2 - u * .05], [11.33, 1.16, 5], 33, () => kitchen(stage, t, 1, true)); break;
    case 'smile': shot('sebi', him, [3.31, 1.52, 1.8 + within * .02], [3.72, 1.5, 2.95], 36, () => talk(stage, whole)); break;
  }
  for (const body of [...people.values(), sebi]) if (body.root.visible) body.done();
}
