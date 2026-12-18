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
- Wall shelves with books/decor: `living__decor__shelf_books` (long shelf + open box shelf under it, with their
  books and items), `living__decor__shelf_east` (small shelf); photo frame on the TV unit `living__decor__tv_unit_frame`
- Tall wardrobe column with mirror door [open]: `living__livingWardrobe`, children
  `__open_door_left` (mirror) / `__open_door_right` / `__open_flap_left` / `__open_flap_right`
  (open_kind hinge, open_axis z, open_max ∓100°, origin on the hinge line)
- AC unit: `living__decor__air_conditioner` (with trunking). Window + radiator and the light switch: shell.
- Ceiling lamp: `living__decor__ceiling_lamp` (3-arm fixture) + lights `living__light__0..2` (35 W each, ~2700 K)
- Extra from the photos: glass display cabinet + plant, wicker storage box on the wardrobe, leaf picture.

## Model to collider (sizes that differ from the reference)
- **livingWardrobe**: collider 0.56 × 0.61 m; the real wardrobe is ~0.9 m wide. Modelled to the collider.
- **livingSofa**: collider 2.26 m; the real sofa bed looks ~2.6 m long in the photos. Modelled to the collider.
- **livingDesk**: the chair must be tucked in inside the 0.61 m footprint, so the desk top is 0.50 m deep and the
  chair's backrest stands just in front of its edge (in the photos the chair is pulled out).
- **livingTvUnit**: collider x 8.152–11.0 (trimmed for the pilaster at x 11.03–11.41 and the riser at x 11.375);
  the unit is 1.8 m (x 8.63–10.43, TV centred at 9.53) like the reference, the glass display cabinet (decor,
  x 10.46–10.88) stands right beside it inside the same footprint, 15 cm short of the pilaster as in the photo.
  Everything on the TV wall stays at x ≤ 10.89. The TV reaches 1.10 m.

## CC0 models used
`potted_plant_02` (decimated to 6–10 %, two sizes) and `wicker_basket_02` (its loose lid removed, decimated to
35 %, own lid on top). Their materials are reduced to diffuse (+alpha) + normal map with a constant roughness,
because the Poly Haven node setups use Math/SeparateColor nodes the export drops.

## Generated textures
`textures/tiger_print.png` (cushion print) and `textures/leaf_painting.png` (the picture) are drawn with numpy by
build.py on first run (delete to regenerate).

## Fixes from Xer's WIP review (subagent d, 2026-12-18)
- **Wall shelves** rebuilt from the bottom-right photo, TV (0.974 m) as the scale reference; positions measured on
  the photo with a perspective correction for the oblique wall (the east end is further from the camera).
  Same furniture series as the photo: boards 4 cm thick with an offset 1.8 cm back panel, truffle-oak veneer.
  - Small shelf (east): board x 9.93–10.84 at 1.63–1.67 m, back panel x 9.86–10.72 (6 cm above / 3 cm below the
    board). Items: smoked-glass bottle, beige stone lantern, flower print in a black frame (19 × 24 cm, leaning),
    white figurine.
  - Long shelf (west): board x 7.98–9.32 at 1.50–1.54 m, back panel x 8.40–9.30 rising 6 cm above it. Items: white
    "HOME" word block, small white ball, botanical print in a dark frame (14 × 18 cm), 11 books of the dark
    red/black/gold series with one tipped onto the row at the west end.
  - Open box shelf hung under its west end: x 7.99–8.92, bottom board 1.225–1.265 m, two side panels, back panel
    over its east half. Items: two glazed votives, a pillar candle, a dark photo cube, a small black speaker and a
    row of mixed paperbacks with one tipped onto the row.
  - Books are individual meshes: rounded spine, cover boards with squares, recessed page block; spines from a
    generated atlas (`textures/book_spines.png`: cloth/paperback styles, bands, lettering, publisher marks),
    varied thickness 1.7–4.2 cm, height 19–23.5 cm, depth 12–14 cm.
  - All shelves are 15 cm deep (decor rule), the box shelf included, so no exception is needed.
  - **Deviation:** the real blue wall is wider than the model's (pilaster x 11.03 to the door architrave at
    x 7.90 = 3.1 m; the photo implies ~3.7 m at the TV's scale). At true size and spacing the long shelf would run
    into the door frame, so it is 1.34 m instead of 1.39 m, its west end stops at x 7.98 (8 cm before the
    architrave) and it starts 0.28 m inside the TV's west edge instead of 0.14 m; the gap between the two shelves
    is 0.61 m instead of 0.75 m. Shelf and box sizes and heights are otherwise as measured.
- **Ceiling lamp** rebuilt as the fixture in the photos (4-views top panels, video-liv2): domed ceiling canopy, short
  down rod, turned hub, three curved arms with scroll loops, cup holders and elongated frosted-glass tulip shades
  tipped 36° down and outward. Metal is a dark antique bronze (`liv_lamp_metal`): the photos show a dark
  brownish metal, not chrome. Shade glass has only a faint glow (emission 0.5, it is not switched off in the "off"
  bake); one small emissive bulb and one point light per shade (`living__light__0..2`, 35 W, ~2700 K) sit just
  inside the mouth, at 2.33 m, so the light goes down/out and grazes the ceiling around the fixture. Position:
  centre of the room as before.
- **TV unit / cabinet** moved for the new pilaster (see above). Cabinet top now carries the lime-green pot with a
  small plant and a white photo frame like the photo; a small white photo frame stands on the west end of the TV
  unit.
- Not changed (seen in the photo, outside this task): the real TV unit has one wide drawer per side and stands on
  small feet (the model keeps two drawers per side, `open_drawer_0..3`); the real TV looks larger than 43" next to
  the wall height.
- Views: `tvwall` camera moved a little west/back (pos 9.3, 1.3); new `shelves` (close view of the wall shelves)
  and `lamp` (the fixture, framed like video-liv2). Side-by-sides: `preview/sbs_tvwall.png` (photo panel vs
  render), `preview/sbs_tvwall_crop.png` (the blue wall of both at the same size), `preview/sbs_lamp.png`
  (video-liv2 vs render), `preview/sbs_west.png`.
