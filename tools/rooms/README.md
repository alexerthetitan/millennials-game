# Room builds (M-019)

Each room of Sebi's apartment is built by one Blender script, `tools/rooms/<room>/build.py`. The shell (walls,
floors, ceilings, windows, radiators, door frames and leaves, skirting, the hall arch, light switches) is built by
`tools/blender/shell.py` and is not part of a room script. The main session bakes and exports everything
(`tools/blender/bake.py`); rooms only build.

## Run

```
B=/Volumes/Blender/Blender.app/Contents/MacOS/Blender
python3 tools/textures/fetch.py tools/rooms/<room>/textures.json   # CC0 Poly Haven maps → tools/textures/cache
node tools/layout/export.ts                                          # only if apartment.ts changed
$B -b --factory-startup -P tools/blender/run.py -- <room> --views --samples 24 --res 800
```

`run.py` builds the shell plus your room, checks it and writes `tools/rooms/<room>/preview/check.json` and one PNG
per view in `views.json`. The check must report no problems.

## Quality bar (Xer, M-019)

No box or primitive furniture anywhere. Every object is a real modelled mesh with correct proportions, bevels,
rounded edges, handles, legs, cushions, fabric folds and the real details from the reference photos. Use CC0 models
from Poly Haven as a base where it helps (`models.json` + `python3 tools/models/fetch.py tools/rooms/<room>/models.json`,
then `lib.import_model(id, ctx.col, name)` and `lib.fit_to(ob, x, z, w, d, h=..., yaw_deg=...)`), then match them
to the photos (proportions, colours, materials). Kenney assets are not allowed. Low-poly stand-ins are not
acceptable: if a piece still reads as blocky next to its photo, redo it.

## Inventory and opening parts

`/Volumes/Xer/Millenials/Ress/Art/Apartment/Apartment - Inventory.md` is the checklist: model every item listed for
your room (read only for you; the main session ticks it). Items tagged **[open]** get their doors, drawers and lids
as separate child objects of the piece so they can open later (no gameplay yet):
- name `<room>__<furnitureId>__open_<part>` (e.g. `kitchen__fridge__open_door_top`), parented to the furniture
  object (or to a decor object for decor items like the microwave: `<room>__decor__microwave__open_door`);
- object origin ON the hinge line (doors, lids) or at the closed position (drawers);
- custom properties: `open_kind` = 'hinge' | 'drawer' | 'lid', `open_axis` = 'x' | 'y' | 'z' (Blender local axis
  of the hinge, or the slide direction for drawers), `open_max` = degrees (hinge/lid, signed) or metres (drawer);
- closed by default, with a visible gap of 2–3 mm and real handles/knobs.
Room doors, the front door and the balcony door belong to the shell (main session).

## Contract

- `build.py` defines `build(ctx)`. `ctx` is `tools/blender/lib.py`'s `Context`: `ctx.room`, `ctx.col` (put every
  object in it), `ctx.pieces` (this room's furniture from `tools/layout/apartment.json`), `ctx.here`,
  `ctx.ceiling_light` (set `False` once you add your own lights).
- Helpers in `lib.py` (import, never edit): `bl(x, z, y)` game metres → Blender, `box(...)`, `mesh_object(...)`,
  `world_uv(ob)`, `pbr(name, asset, tint=..., colour=..., roughness=..., alpha=...)`, `hex_rgb`, `tris`.
- Units: metres. Game x → Blender X, game z (down the plan) → Blender −Y, height → Blender Z.
- **One object per furniture id**: `<room>__<furnitureId>`, custom property `furniture=<furnitureId>` (use
  `ctx.furniture(ob, id)`). Sub-parts may be separate objects parented to it, or joined. The game uses this object
  for the USE outline and for hiding, so the whole piece must be under it.
- Every furniture object stays inside its collider footprint from `ctx.pieces` (±3 cm) and close to its `height`.
  Do not move or resize colliders: if the plan size looks wrong, model to the collider and say so in NOTES.md.
- Decor (`<room>__decor__<name>`): things on furniture tops, on walls (≤15 cm deep), above 1.9 m, or flat (≤3 cm,
  rugs, mats). Nothing else may stand on the floor; nothing may narrow a doorway.
- Lights: the real fixtures of the room as Blender lights named `<room>__light__<n>` (point/spot/area, warm white,
  realistic watts) plus their lamp meshes as decor. These are the room's "light on" state for the bake.
- Materials: Principled BSDF with image textures only (Image Texture, Normal Map); no procedural nodes, no
  mix/multiply nodes (the glTF export drops them). Colours go into `pbr(..., tint=...)` or flat `colour=`.
  Textures ≤2048 px; prefer Poly Haven CC0 assets via `textures.json` (`[{"id": "...", "res": "1k"|"2k"}]`).
  Small own textures (posters, book spines, fabric prints) may be generated with numpy into
  `tools/rooms/<room>/textures/` (≤512 px, PNG). Crops from Xer's reference images are allowed for patterns and
  pictures (note them in LICENSES.md).
- UVs: one UV map in metres (`world_uv` or a proper unwrap); the bake adds the lightmap UV itself.
- Budget: ≤150k triangles per room (bath 2 ≤40k); the phone GLB is simplified automatically. Bevel every visible
  edge (2–10 mm); subdivision is fine for soft things (cushions, duvets, curtains) if applied in the script.
- Files you own: `tools/rooms/<room>/` only (build.py, textures.json, models.json, LICENSES.md, views.json,
  textures/, NOTES.md).
  `preview/` is gitignored. Do not edit anything else in the repo.

## References (read only)

`/Volumes/Xer/Millenials/Ress/Art/Apartment/`: `rooms/<room>/<room>-4-views.jpg` and `-entrance.jpg` (the look),
`reference-frames/video-*.jpg` (stills from the real flat), `hallway/`, `plan/apartment-plan-v3.png` (sizes,
66 px = 1 m, origin at plan pixel 73,73).
