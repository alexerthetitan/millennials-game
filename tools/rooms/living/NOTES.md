# Living room (M-019) notes

Build: `tools/rooms/living/build.py` (shell from `tools/blender/shell.py`). Views in `views.json` match the four
panels of `living-room-4-views.jpg`: `door` (top-left, from the door), `west` (top-right, looking west along the
sofa), `north` (bottom-left, sofa wall), `tvwall` (bottom-right, the blue TV wall). The entrance image is the `door`
view seen from further back. Second pass (quality bar): every piece is built from rounded/upholstered meshes
(`MB.soft`: true round edges + puff/sag/folds), lathed and tube parts, bevelled panels; no plain boxes.

## Inventory (Apartment - Inventory.md, Living room)
- Black sofa bed, folded + 2 leopard-print cushions: `living__livingSofa` (+ `__cushions` child)
- Green shaggy rug: `living__livingRug` (clumped pile surface + 9000 tufts, ≤ 3 cm)
- Coffee table: `living__coffeeTable`; TV remote on it: `living__decor__tv_remote`
- Desk + PC monitor + keyboard + black office chair: `living__livingDesk` (+ `__chair` child, PC tower, printer)
- TV unit with drawers + TV [open]: `living__livingTvUnit`, drawers `living__livingTvUnit__open_drawer_0..3`
  (open_kind drawer, open_axis y, open_max 0.28 m, origin at the closed front centre)
- Wall shelves with books/decor: `living__decor__shelf_books`, `living__decor__shelf_east`, `__shelf_plant`
- Tall wardrobe column with mirror door [open]: `living__livingWardrobe`, children
  `__open_door_left` (mirror) / `__open_door_right` / `__open_flap_left` / `__open_flap_right`
  (open_kind hinge, open_axis z, open_max ∓100°, origin on the hinge line)
- AC unit: `living__decor__air_conditioner` (with trunking). Window + radiator and the light switch: shell.
- Ceiling spot lamp: `living__decor__ceiling_lamp` + lights `living__light__0..2` (30 W each, warm)
- Extra from the photos: glass display cabinet + plant, wicker storage box on the wardrobe, leaf picture.

## Model to collider (sizes that differ from the reference)
- **livingWardrobe**: collider 0.56 × 0.61 m; the real wardrobe is ~0.9 m wide. Modelled to the collider.
- **livingSofa**: collider 2.26 m; the real sofa bed looks ~2.6 m long in the photos. Modelled to the collider.
- **livingDesk**: the chair must be tucked in inside the 0.61 m footprint, so the desk top is 0.50 m deep and the
  chair's backrest stands just in front of its edge (in the photos the chair is pulled out).
- **livingTvUnit**: collider 3.18 m long; the unit is 1.8 m (x 8.55–10.35) like the reference, the glass display
  cabinet (decor, x 10.50–10.90) stands beside it inside the same footprint. The TV reaches 1.10 m.

## CC0 models used
`potted_plant_02` (decimated to 6–10 %, two sizes) and `wicker_basket_02` (its loose lid removed, decimated to
35 %, own lid on top). Their materials are reduced to diffuse (+alpha) + normal map with a constant roughness,
because the Poly Haven node setups use Math/SeparateColor nodes the export drops.

## Generated textures
`textures/tiger_print.png` (cushion print) and `textures/leaf_painting.png` (the picture) are drawn with numpy by
build.py on first run (delete to regenerate).
