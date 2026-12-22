// M-050: the three lived-in floors of the climb, in one: what stairwell.ts loads, shows and puts away.
import * as THREE from 'three';
import type { RoomId } from '../level/apartment.ts';
import type { ApartmentModel } from '../level/model.ts';
import { createCritters, type Lying } from './critters.ts';
import { createDresser, type Theme } from './dresser.ts';
import { bunica, gore, unicorns } from './floors.ts';
import { home } from './horror.ts';
import { PICTURE, type Picture, type PictureId } from './pictures.ts';

/** Act 3 at home shows these (horror.ts). */
const AT_HOME: ReadonlySet<PictureId> = new Set(['blood', 'grime', 'bumps', 'rough']);
const BLOOD = { phone: 1.9, tv: 2.6, glow: 1.4 };

/** `photo`: a picture from its file; `drawn`: takes over a drawn one. Both are freed by the stairwell. */
export function createDecor(model: ApartmentModel, phone: boolean, photo: (picture: Picture) => THREE.Texture, drawn: (t: THREE.Texture) => THREE.Texture) {
  const loaded = new Map<PictureId, THREE.Texture>();
  const texture = (id: PictureId) => {
    if (!loaded.has(id)) loaded.set(id, photo(PICTURE[id]));
    return loaded.get(id)!;
  };
  const cloths: THREE.Texture[] = [];
  const cloth = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; cloths.push(t); return drawn(t); };
  const dresser = createDresser(model, texture, phone ? { bumps: texture('bumps') } : { bumps: texture('bumps'), rough: texture('rough') });
  unicorns(dresser, texture);
  bunica(dresser, texture, cloth);
  gore(dresser, phone ? BLOOD.phone : BLOOD.tv, BLOOD.glow);
  home(dresser, phone);
  const critters = createCritters(model, (room) => dresser.holder('gore', room));
  dresser.finish();
  return {
    group: dresser.group, texture,
    wear(theme: Theme | undefined) { dresser.wear(theme); },
    show(seen: ReadonlySet<RoomId> | undefined) { dresser.show(seen); },
    /** `things`: what lies about on the floor. */
    update(now: number, things: readonly Lying[]) { if (dresser.worn === 'gore') critters.update(now, things); },
    prepare: dresser.prepare,
    /** Home again: the climb's pictures leave the graphics memory (they would go up again by themselves if a floor came back). */
    release() { for (const [id, t] of loaded) if (!AT_HOME.has(id)) t.dispose(); for (const t of cloths) t.dispose(); },
    dispose() { critters.dispose(); dresser.dispose(); },
  };
}
