// M-037: the win scene on the TV: the round's own renderer and flat (monitor.ts film()), the people loaded during the
// round (cast.ts), one clock for the shots, the words and the sound.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { createWorld } from '../../shared/world.ts';
import type { Cast } from './cast.ts';
import { BEFORE, NEW_ENDING } from '../../shared/film.ts';
import { Body } from '../opening/body.ts';
import { asleep, before, bloody, clean, rest, type Before } from './before.ts';
import { isBody, isFace } from '../../shared/sebi/rig.ts';
import { createBandages, INJURY, type Death, type Injury } from '../../shared/players/bandages.ts';
import { Puppet } from './puppet.ts';
import { dropScore, playScore } from './score.ts';
import { pose, type Stage } from './shots.ts';
import { runFilm, type Reel } from './film.ts';
import { BEATS, CREDITS_AT, freshEnding, SCARE_AT, sceneSeconds, SHOTS, skipTo, spare, WAKE_AT, WOKEN_AT } from './timeline.ts';
import { createTitles } from './titles.ts';
import type { Playing } from './video.ts';

/** What the camera wall gives: one full-screen picture instead of eight tiles. */
export interface Screen extends Reel {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  set: NonNullable<ReturnType<ReturnType<typeof createWorld>['strike']>>;
  /** Free the renderer, the flat and the cast. */
  dispose(): void;
}

/** `spared`: no scares in this room. `onScare`: once, as his face jumps at them after the credits (M-045). */
export interface SceneOptions { from: number; calm: boolean; spared?: boolean; onScare?: () => void; onAt?: (t: number) => void;
  /** M-159: how each of them died last in this game, and whether the fridge lies on the floor (M-169). */
  lastDeath?: Partial<Record<Character, Death>>; fallen?: boolean }

export function playScene(panel: HTMLElement, screen: Screen, people: ReturnType<Cast['take']>, who: readonly Character[],
  { from, calm, spared = false, onScare, onAt, lastDeath, fallen }: SceneOptions, onEnd: () => void, onFail: (t: number) => void): Playing {
  const { scene, camera, set } = screen;
  const sebi = new Puppet(set.sebi.model, set.sebi.clips, set.sebi.mixer);
  for (const [character, puppet] of people.players) puppet.root.visible = who.includes(character);
  people.stage.add(sebi.root);
  scene.add(people.stage);
  const first = beginning(screen, people, who, lastDeath, fallen);
  // The video has the whole of it.
  if (!first && freshEnding()) throw new Error('win scene: no new beginning');
  const faces = sebi.meshes.filter((mesh) => mesh.morphTargetDictionary && isFace(mesh));
  const stage: Stage = {
    cast: who, camera, calm, spared, wake: people.wake, sebi, adita: people.adita, props: people.props,
    players: new Map([...people.players].filter(([character]) => who.includes(character))),
    lights(dark, torch, from, at) { set.lights(dark, torch, from, at); set.sebi.possess(dark); },
    door: set.door,
    face(morphs) {
      for (const mesh of faces) for (const [name, i] of Object.entries(mesh.morphTargetDictionary!)) mesh.morphTargetInfluences![i] = morphs[name] ?? 0;
    },
    mouth(id, t) {
      const line = people.sync[id];
      if (t < 0 || t > line.d) return {};
      return { ['viseme_' + (line.c.findLast(([at]) => at <= t)?.[1] ?? 'X')]: 1 };
    },
    headless(on) { for (const mesh of sebi.meshes) mesh.visible = !on || isBody(mesh); },
  };
  // M-159: with the new beginning `t` of the clock is BEFORE later than the shots' own time.
  const shift = first ? BEFORE : 0;
  /** What the server's clock and the video know of it: the old scene's time until their films begin with the new one too. */
  const told = first && !NEW_ENDING ? BEFORE : 0, outside = (t: number) => Math.max(0, t - told);
  if (first) stage.seated = first.seated;
  panel.append(screen.canvas);
  const titles = createTitles(panel, people.wake && { spared, calm });
  const wakes = !!people.wake, seconds = sceneSeconds(wakes);
  screen.canvas.dataset.after = wakes ? 'wake' : 'none';
  let scared = false;
  const film = runFilm(screen, {
    name: 'win', from: from > 0 ? from + told : 0, seconds: seconds + shift,
    sound: (at) => playScore(at, who, wakes ? { spared } : undefined),
    next: (t) => { const old = t - shift, to = spare(old); return wakes && spared && to !== old ? to + shift : t; },
    // Once he is up nothing better could take over.
    watched: (t) => t < WAKE_AT + shift,
    frame(at) {
      if (first?.at(at)) { titles.at(0); return; }
      const t = at - shift;
      pose(stage, t);
      if (first) bloody();
      // Their clothes to that pose.
      set.sebi.settle();
      if (!stage.seated || t >= SHOTS.share) first?.mend();
      for (const puppet of [...stage.seated && t < SHOTS.share ? [] : stage.players.values(), stage.adita, stage.wake?.puppet]) if (puppet?.root.visible) puppet.settle?.(t);
      first?.shut();
      titles.at(t);
      if (wakes && !spared && !scared && t >= CREDITS_AT + SCARE_AT.from) { scared = true; onScare?.(); }
    },
    free() {
      dropScore();
      first?.free();
      try { screen.dispose(); } finally { screen.canvas.remove(); }
    },
    // M-114: he was not ready in time: the video has him, from where the credits end.
    onAt: onAt && ((t) => onAt(outside(t))), onEnd: wakes ? onEnd : () => onFail(WAKE_AT + shift - told), onFail: (t) => onFail(outside(t)),
  });
  return { skip: () => film.seek((t) => { const to = skipTo(t - shift, wakes); return to === undefined ? undefined : to + shift; }), stop: film.stop };
}

/** M-159: the people of the new beginning, on the same models: a second Sebi in his rest pose, whom the old shots never move. */
function beginning({ scene, camera, set }: Screen, { players, before: more, props, adita, stage: root }: ReturnType<Cast['take']>, who: readonly Character[], lastDeath: SceneOptions['lastDeath'], fallen = false) {
  const twin = more && set.twin();
  if (!more || !twin) return undefined;
  const sebi = new Body(new Puppet(twin.model, twin.clips), [...twin.clips, ...more.sebi], twin.settle), bodies = new Map<Character, Body>();
  for (const mesh of sebi.puppet.meshes) {
    // The skinned bounds lag the pose.
    mesh.frustumCulled = false;
    mesh.castShadow = !/Eye|Mouth|Short/.test((mesh.material as THREE.Material).name);
  }
  for (const [character, puppet] of players) if (who.includes(character)) bodies.set(character, new Body(puppet, more.clips.get(character)!, () => puppet.clothes?.()));
  // Who died wears it to the end of the film: made while they stand at rest.
  const hurt: Map<Body, { injury: Injury; kit: ReturnType<typeof createBandages> }> = new Map();
  for (const [character, body] of bodies) {
    const death = lastDeath?.[character];
    if (!death) continue;
    const kit = createBandages(body.root, character), injury = INJURY[death];
    kit.show(injury);
    hurt.set(body, { injury, kit });
  }
  more.fire.wear(sebi);
  // M-204: he comes to the party too. (A lost round may have left him lying there.)
  adita.still();
  const guest = new Body(adita, more.adita, () => adita.clothes?.());
  root.add(sebi.root);
  const mine = new Set<THREE.Object3D>([sebi.root, more.party.root, more.party.flask, more.fire.root, adita.root, ...[...bodies.values()].map((body) => body.root)]);
  const things = new Map<THREE.Object3D, boolean>();
  /** The other film's things share a group with the bill and the empty bottles: they are put aside, and back. */
  function paper(on: boolean) {
    if (on === things.size > 0) return;
    if (on) for (const it of props.root.children) { if (it !== props.bill && !(props.bottles as THREE.Object3D[]).includes(it)) { things.set(it, it.visible); it.visible = false; } }
    else { for (const [it, seen] of things) it.visible = seen; things.clear(); }
    props.root.visible = on;
  }
  const stage: Before = { cast: who, people: bodies, sebi, party: more.party, fire: more.fire, camera, room: set.room, leaf: set.leaf, dim: set.dim, hour: set.hour, key: set.key, possess: set.sebi.possess, bill: props.bill, bend: props.bend, adita, guest, lids: more.lids, paper, hurt, fallen, lamps() {} };
  // Two lamps hang low over the floor they dance on: tied up under the ceiling for the party, and lit in its colour. The chairs are out.
  const lamps: THREE.Mesh[] = [], chairs: THREE.Object3D[] = [], others = new Map<THREE.Object3D, boolean>();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && /^kit_lamp_(shade|cord)$/.test((o.material as THREE.Material).name)) lamps.push(o);
    if (String(o.userData.furniture).startsWith('kitchenStoolWest')) chairs.push(o);
  });
  const shades = lamps.map((o) => o.material as THREE.MeshStandardMaterial).filter((it) => it.name === 'kit_lamp_shade'), white = shades.map((it) => it.emissive.clone()), high = lamps.map((o) => o.position.y);
  stage.lamps = (colour) => {
    lamps.forEach((o, i) => { o.position.y = high[i] + (colour ? .37 : 0); o.updateMatrix(); });
    shades.forEach((it, i) => { if (colour) it.emissive.copy(colour).multiplyScalar(.8); else it.emissive.copy(white[i]); });
    for (const chair of chairs) chair.visible = !colour;
  };
  let ours: boolean | undefined, sat = false;
  if (import.meta.env?.DEV) (globalThis as { __winStage?: unknown }).__winStage = { stage, scene, THREE, at: (t: number) => before(stage, t) };
  return {
    /** Draws second `t`, or says that the old film has it now. */
    at(t: number) {
      const now = t < BEATS.film;
      if (now !== ours) {
        ours = now;
        if (now) for (const it of root.children) { if (!mine.has(it)) { others.set(it, it.visible); it.visible = false; } }
        else {
          paper(false);
          for (const [it, seen] of others) it.visible = seen;
          others.clear();
          stage.lamps(undefined);
          rest(stage);
          more.party.flask.visible = false;
          sebi.root.visible = false;
          // Day behind the windows, also when somebody skipped; the old film's lights() does the rest.
          set.hour(false);
          for (const body of bodies.values()) { body.root.visible = true; body.relax(); }
          // Also when somebody skipped the morning: he is asleep from here on.
          guest.relax(); guest.face({}); stage.lids('closed');
        }
      }
      // As soon as he is gone: nobody of them is missing when they hold each other.
      for (const { injury, kit } of hurt.values()) kit.show(t >= BEATS.quiet ? injury : undefined);
      if (now) {
        set.sebi.model.visible = false;
        before(stage, t);
      } else {
        set.sebi.model.visible = true;
        if (sat && t >= SHOTS.share + BEFORE) { sat = false; for (const body of bodies.values()) body.relax(); }
      }
      return now;
    },
    /** `t` in the old film's time. */
    seated(t: number) { sat = true; asleep(stage, t, WOKEN_AT); },
    /** The old film's own poses, before their clothes settle: what is in plaster does not bend, a black eye stays shut. */
    mend() {
      for (const [body, { kit }] of hurt) {
        if (!body.root.visible) continue;
        kit.settle(0);
      }
    },
    /** And after their faces. */
    shut() {
      for (const [body, { kit }] of hurt) {
        for (const mesh of body.puppet.meshes) for (const [name, level] of Object.entries(kit.over)) { const i = mesh.morphTargetDictionary?.[name]; if (i !== undefined) mesh.morphTargetInfluences![i] = Math.max(mesh.morphTargetInfluences![i], level); }
      }
    },
    free() { clean(); for (const { kit } of hurt.values()) kit.dispose(); twin.dispose(); sebi.root.removeFromParent(); },
  };
}
