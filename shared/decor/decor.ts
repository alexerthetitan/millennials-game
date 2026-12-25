// M-050: the three lived-in floors of the climb, in one: what stairwell.ts loads, shows and puts away.
import * as THREE from 'three';
import type { RoomId } from '../level/apartment.ts';
import type { ApartmentModel } from '../level/model.ts';
import { createCritters, type Lying } from './critters.ts';
import { createDresser, type Theme } from './dresser.ts';
import { bunica, gore, unicorns } from './floors.ts';
import { home, redRoom } from './horror.ts';
import { oldLook, WET } from '../level/look.ts';
import type { Real } from '../real/models.ts';
import { PICTURE, type Picture, type PictureId } from './pictures.ts';

/** Act 3 at home shows these (horror.ts). */
const AT_HOME: ReadonlySet<PictureId> = new Set(['blood', 'grime', 'bumps', 'rough', 'gore', 'goreBumps', 'goreRough']);
/** Floor 3's blood; before M-033 no torch showed on the cameras, so it had to be brighter. */
const BLOOD = { phone: 1.45, tv: 1.7, glow: .5 }, OLD_BLOOD = { phone: 1.9, tv: 2.6, glow: 1.4 };

/** `photo`: a picture from its file; `drawn`: takes over a drawn one. Both are freed by the stairwell. `real.small`: the
 *  phones' unlit materials, with the wet shine in one map. */
export function createDecor(model: ApartmentModel, phone: boolean, photo: (picture: Picture) => THREE.Texture, drawn: (t: THREE.Texture) => THREE.Texture, real: Real) {
  const { small } = real;
  const loaded = new Map<PictureId, THREE.Texture>();
  const texture = (id: PictureId) => {
    if (!loaded.has(id)) loaded.set(id, photo(PICTURE[id]));
    return loaded.get(id)!;
  };
  const cloths: THREE.Texture[] = [];
  const cloth = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; cloths.push(t); return drawn(t); };
  const wet = (bumps: PictureId, rough: PictureId) => small ? { bumps: texture(bumps) } : { bumps: texture(bumps), rough: texture(rough) };
  const dresser = createDresser(model, texture, oldLook() ? undefined : wet('bumps', 'rough'), wet('goreBumps', 'goreRough'));
  unicorns(dresser, texture, real);
  bunica(dresser, texture, cloth);
  const blood = oldLook() ? OLD_BLOOD : BLOOD;
  // Its own glow is for the cameras: a player's torch finds the blood.
  gore(dresser, phone ? blood.phone : blood.tv, phone ? 0 : blood.glow, !oldLook());
  home(dresser, phone);
  redRoom(dresser, phone);
  const red = dresser.holder('red', 'sebi');
  const critters = createCritters(model, real, (room) => dresser.holder('gore', room));
  dresser.finish();
  return {
    /** `red`: what lies in the red room; it hangs in that room's own group. */
    group: dresser.group, red, texture,
    wear(theme: Theme | undefined) { dresser.wear(theme); },
    show(seen: ReadonlySet<RoomId> | undefined) { dresser.show(seen); red.visible = WET.value > 0; },
    /** `things`: what lies about on the floor. */
    update(now: number, things: readonly Lying[]) { if (dresser.worn === 'gore') critters.update(now, things); },
    prepare: dresser.prepare,
    /** Home again: the climb's pictures leave the graphics memory (they would go up again by themselves if a floor came back). */
    release() { for (const [id, t] of loaded) if (!AT_HOME.has(id)) t.dispose(); for (const t of cloths) t.dispose(); },
    dispose() { critters.dispose(); dresser.dispose(); },
  };
}
