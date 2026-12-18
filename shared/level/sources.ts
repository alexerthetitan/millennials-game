// Vite-served URLs of the packed apartment (tools/gltf/pack.mjs → shared/apartment/). Hashed file names, so the
// browser caches them across sessions. Browser-only (import.meta.glob); tests use model.ts directly.
import type { RoomId } from './apartment.ts';
import type { Manifest, Profile, Sources } from './model.ts';

const files = import.meta.glob('../apartment/**/*.{glb,ktx2}', { query: '?url', import: 'default', eager: true }) as
  Record<string, string>;
const manifests = import.meta.glob('../apartment/manifest.json', { import: 'default', eager: true }) as
  Record<string, Manifest>;

/** The packed apartment for this profile, or undefined when it has not been built (the blockout stays). */
export function apartmentSources(profile: Profile): Sources | undefined {
  const manifest = manifests['../apartment/manifest.json'];
  const glb = files[`../apartment/${profile}/apartment.glb`];
  if (!manifest || !glb) return undefined;
  const lite = profile === 'phone' ? '-lite' : '';
  return {
    glb,
    manifest,
    lightmap: (room: RoomId, state: 'on' | 'off') => files[`../apartment/lightmaps/${room}-${state}${lite}.ktx2`],
    // Copied into each app's public/ by tools/gltf/pack.mjs.
    transcoder: `${import.meta.env.BASE_URL}basis/`,
  };
}
