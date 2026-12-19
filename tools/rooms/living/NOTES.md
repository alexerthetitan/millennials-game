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

## M-021 step 1: mesh artifacts (subagent d, 2026-12-19)
Audit (`tools/blender/audit.py` on a `--no-bake --rooms living` GLB): **14 overlap pairs / 705 faces → 0** for
`living__*`. Fixes in build.py:
- **air_conditioner** (275): the horizontal trunking ran through the vertical one (shared back/top/front planes).
  It now starts inside the elbow, inset 3-4 mm (z +.003..+.046, y 2.424..2.466), and stops 4 mm short of the east
  wall instead of touching it.
- **livingTvUnit** (40): dividers and shelves stopped at the back panel instead of running through it; the top now
  overhangs to zf-.022 so it covers the drawer fronts. Receiver knob turned to stick out of the front (it pointed
  into the receiver).
- **open_drawer_0..3** (56-71 each): drawer fronts sit 2 mm proud of the carcass front (visible gap); the drawer box
  back and bottom fit between the sides instead of overlapping them. Origins moved with the fronts (still the
  closed front centre); handle standoff 22 mm so the handles stay in the footprint.
- **livingWardrobe** (10) / **open_door_left** (38-50): shelves start in front of the back panel; the mirror is a
  5 mm glass plate on a 2.5 mm oak ring (closed lathe discs) instead of two flat ellipses 0.7 mm apart. The flap
  knobs pointed into the flaps (rot sign): now out of the front. Same sign fix for the display-cabinet door knob.
- **shelf_books** (23): "HOME" print 2.2 mm proud of the sign block, speaker grille 2.5 mm proud, the two tipped
  books 3 mm off the row's back plane (they shared it with the upright book they lean on).
- **picture / picture_frame** (20): canvas 2 mm off the west wall (its back was in the wall plane), print 2.2 mm in
  front of the canvas.
- **livingDesk** (16): monitor screen 2.2 mm proud of the bezel, PC front plate 2.5 mm proud (button with it),
  phone dock moved east off the mouse pad (they intersected).
- **frames** (`MB.frame`: display_cabinet, tv_unit_frame, shelf prints): backing plate 2.5 mm behind the print.
- **livingRug** (2): pile, edge and tufts lifted 1.5 mm (skirt bottom at y .0015). The remaining hits were level
  pile triangles 15 mm up whose plane key matched the floor's in audit.py (n·p ≈ 0 far from the origin); the pile
  is now triangulated in the script and those few triangles get a 1.5 mm nudge.
- Floor contact: `MB.build` lifts every vertex at y = 0 to 0.5 mm (feet, plinths, casters, desk/wardrobe sides).
- Sofa cushions: one pillow was inside-out (negative volume); `MB.pillow` now flips it.
Checked also: no degenerate faces, no faces shared by >2 edges, no other inside-out closed parts, nothing in a wall.
**West wall (x 6.773):** the only living object touching it was the picture canvas (back face in the wall plane),
now 2 mm off; the desk is 5.5 cm from the wall. If the dithered strip remains on the phone it is in the shell.
Not changed (outside the overlap goal, same as before): audit `zero_lightmap_area` counts for living objects are
identical to logs/m021/audit-rooms-before.json (tiny bevel faces); `living__decor__picture` has 2/2 faces with zero
lightmap area, i.e. the whole print shares one lightmap texel — main session (bake.py) to check.

## M-021 PBR done (step 2, subagent d, 2026-12-19)
Before: 41 of 52 living materials lacked a base-colour texture and/or a normal or roughness map. After: 1 (the
mirror, which step 4 handles). Every material of the room:
- Poly Haven sets (diffuse + normal + roughness): liv_desk_wood dark_wood · liv_oak_light/liv_oak_edge
  oak_veneer_01 · liv_truffle/liv_truffle_dark mocha_oak_veneer · liv_sofa_fabric/liv_sofa_base rough_linen ·
  liv_chair_leather fabric_leather_02 · liv_storage_lid hessian_380 · liv_rug_shag/liv_rug_tuft curly_teddy_natural
  · **liv_stone_beige clay_plaster (new in textures.json, already in the cache)**.
- Own image + kind detail maps (`image_material(..., kind)`): liv_tiger_print fabric, liv_leaf_painting fabric,
  liv_book_spines paper, liv_shelf_prints paper.
- lib kinds: plastic_matte: liv_black_plastic, liv_graphite, liv_keycap, liv_ac_white (#e4e2da), liv_ac_vent,
  liv_candle · plastic_gloss: liv_ac_dark, liv_lamp_glass (emission kept) · glass: liv_screen, liv_cabinet_glass
  (alpha .15), liv_smoke_glass, liv_bulb (emission kept) · metal_brushed (metallic 1): liv_steel, liv_chrome,
  liv_metal_dark, liv_lamp_metal · ceramic: liv_white_ceramic (#e4e3de), liv_plant_pot, liv_red_glaze,
  liv_orange_glaze, liv_lime_pot · painted: liv_frame_black, liv_frame_white, liv_sign_wood · paper: liv_photo,
  liv_book_pages, liv_book_0..9 · cardboard: liv_frame_back · fabric: liv_canvas_edge, liv_wick.
- Imported models (potted_plant_02 pot/leaves, wicker_basket_02): `clean_model_materials` now keeps the model's
  roughness map (Separate Color G) instead of a constant; diffuse + normal as before.
- Left flat: liv_mirror (step 4: reflections).
- Whites clamped to ≤ #e6e6e2, blacks ≥ #1c1c1c (black plastic, sofa base).
- **Rug (hunt A42)**: tint less saturated (#5c8a2c), texture contrast 1.6, normal strength 2, and the UV scale is now
  3.0 (one 0.33 m teddy tile per 0.33 m; at 1.6 the pile was stretched 2x and read as flat green).
- **Light switch** (shell, x 7.91-7.99, 1.16-1.24 m): long shelf now starts at x 8.04 and the box shelf at 8.05
  (were 7.98 / 7.99), ≥ 5 cm clear of the plate; the book row starts 6 cm further east.
Previews: preview/m021s2_rug.png, m021s2_switch.png, m021s2_desk.png.

## M-021 PBR todo (step 1 list, done in step 2)
Objects with at least one flat material (no base-colour texture and/or no normal/roughness map) — 27:
- coffeeTable: liv_metal_dark, liv_black_plastic, liv_book_5, liv_white_ceramic (all flat)
- decor__air_conditioner: liv_ac_white, liv_ac_vent, liv_ac_dark, liv_book_4 (flat)
- decor__cabinet_plant: potted_plant_02_pot, _leaves (no roughness map)
- decor__ceiling_lamp: liv_lamp_metal, liv_lamp_glass, liv_bulb (flat)
- decor__display_cabinet: glass, steel, book_6/1/5, frame_black, white_ceramic, lime_pot, frame_white, frame_back
  (flat); liv_shelf_prints (no normal/roughness)
- decor__picture: liv_leaf_painting (no normal/roughness); decor__picture_frame: liv_canvas_edge (flat)
- decor__shelf_books: sign_wood, white_ceramic, frame_black, frame_back, book_pages, black_plastic, graphite, candle,
  wick, red_glaze, orange_glaze (flat); shelf_prints, book_spines (no normal/roughness)
- decor__shelf_east: smoke_glass, stone_beige, frame_black, frame_back, white_ceramic (flat); shelf_prints
- decor__storage_box: wicker_basket_02 (no roughness map)
- decor__tv_remote: black_plastic, graphite, book_0 (flat)
- decor__tv_unit_frame: frame_white, frame_back (flat); shelf_prints
- livingDesk: black_plastic, graphite, steel, screen, keycap, white_ceramic, ac_vent (flat)
- livingDesk__chair: black_plastic, metal_dark, chrome (flat)
- livingSofa: liv_chrome feet (flat); livingSofa__cushions: liv_tiger_print (no normal/roughness)
- livingTvUnit: black_plastic, graphite, steel, screen (flat); open_drawer_0..3: liv_steel handles (flat)
- livingWardrobe + open_door_right + open_flap_left/right: liv_steel (flat); open_door_left: liv_steel, liv_mirror
- Round 2 (audit.py now also compares faces within 2 mm across bucket boundaries): mirror plate now starts on the
  oak ring (+2.5 mm), receiver plate and TV screen 2.5-3 mm proud, printer front plate 2.5 mm proud, TV unit back
  moved to zb = wall - 16 mm (back panel 4 mm clear of the skirting front). Living overlaps 0 again.
