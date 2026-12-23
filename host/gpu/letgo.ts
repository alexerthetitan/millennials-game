// M-077: what a freed effect node still holds. three's effect nodes (TRAA, GTAO, SSR, bloom) share one full-screen quad per
// module, for the life of the page; after dispose() that quad still wears the last material it drew with, whose nodes lead
// to the render pipeline, the renderer and the whole round's flat (about 400 MB). three's shared accessors (modelWorldMatrix,
// materialColor…) keep the last mesh and material they drew in the same way: here a camera's tile, the last thing of a frame.
// Without its nodes a material holds nothing.

/** Take the nodes off every material this disposed effect node (or mesh) has. It cannot draw afterwards. */
export function letGo(owner: object) {
  for (const value of Object.values(owner).flat()) {
    if (!value?.isNodeMaterial) continue;
    for (const key of Object.keys(value)) if (key.endsWith('Node')) value[key] = null;
  }
}
