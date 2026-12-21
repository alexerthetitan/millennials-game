# Kitchen (Bucătărie) · M-019 notes

Build: `tools/rooms/kitchen/build.py`. Own textures are made by `textures/make_textures.py` (Blender Python,
numpy; rerun only to regenerate the PNGs). Models: `models.json` (Poly Haven CC0, `python3 tools/models/fetch.py
tools/rooms/kitchen/models.json`).

## How it is modelled
- Own primitives in build.py: `rbox` (rounded box with real radii; `puff`/`front_puff`/`crease` for upholstery,
  `taper` for bins, `skew` for backrests), `lathe` (kettle, air fryer, bowls, jars, burners, lamp shades, vase),
  `tube` (handles, wires of the dish rack, tap, pipes, cords) and bevelled panels for carcasses.
- Poly Haven models: `painted_wooden_chair_01` (both chairs, re-finished black / brown wood, own seat cushions),
  `dutch_ship_medium` (the ship, decimated to 30 %), `wine_bottles_01` (on the fridge, decimated to 15 %),
  `wooden_cutting_board`. Their Math/Frame nodes are removed (the glTF export drops them anyway).

## [open] parts (children with origin on the hinge, custom props open_kind/open_axis/open_max)
- `kitchen__fridge__open_door_fridge`, `__open_door_freezer` (hinge, z, +110)
- `kitchen__kitchenCounter__open_door_*` (4 base doors), `__open_drawer_*` (6 drawers, slide y 0.32 m),
  `__open_oven_door` (hinge x, -90)
- `kitchen__decor__upper_cabinets__open_door_*` (7 doors incl. 2 frosted glass), `kitchen__decor__microwave__open_door`
- `kitchen__cornerBench__open_seat_lid` (lid x, -80), `kitchen__cornerBenchSide__open_seat_lid` (lid y, +80);
  the bench bases are hollow (storage / hiding).

## Layout choices
- **Hob at the `cooking` landmark** (x 9.35), so the counter order differs from the photos (there the hob is at the
  window end). West→east: bins (own collider), gloss door unit (microwave with the air fryer on it), oven + gas hob
  (hood and duct above), drawer stack (knife block, cutting board, kitchen roll), sink unit with dish rack, gloss
  drawers (coffee machine, utensil pot), light wood door (kettle).
- Fridge front faces east (into the room); photo magnets on both doors and the south side; bottles on top.
- Gas boiler on the east wall north of the window, above the bench corner. In the photos it is on the window wall
  with the ship on it; the plan puts the bench under the window, so it moved to the corner. Since M-021 the ship
  stands on the west end of the upper cabinets: the kitchen TV camera (shared/level/cameras.ts, x 12.15 z 4.85,
  2.48 m) hangs right above the boiler and sat inside the ship.
- LIVE / LAUGH / LOVE letters on the north wall between the fridge and the bench (1.96–2.4 m).

## Collider notes
- `cornerBenchSide` now stops at the radiator (x 12.106); the back panel sits at its east edge.
- `kitchenCounter` is 48.5 cm deep (real counters ~60 cm); modelled at 48.5 cm, worktop overhangs 2 cm.
- Chairs: colliders are seat height (0.45 m); backrests rise to 0.93 m inside the same footprint.

## Lights
`kitchen__light__0` (over the table, shade bottom 1.62 m) and `kitchen__light__1` (over the floor, shade bottom
1.96 m): 45 W warm point lights inside white Melodi-like shades (shade material has a faint emission).

## M-021 step 1: mesh artifacts
Audit (`tools/blender/audit.py`, kitchen only): 24 overlap pairs / 860 faces → **0**; degenerate faces 19 → 0.
- Counter carcass: side panels stop at the back panel, back panel 3 mm inside the end panels, bottoms / top rails /
  shelves run between the side panels instead of into them; plinth rests 0.7 mm above the floor.
- Worktop: open over the sink bowl (`Piece.cut_top`, top and underside, the materials are double-sided) – the solid
  slab used to show granite inside the sink; the sink unit's top rail stops in front of the bowl.
- Drawers (6): back between the sides, bottom between sides and back, 3 mm short of the outer planes.
- Oven: bottom steel strip between the side panels; door glass bevel 1 mm (2 mm collapsed it into zero-area faces).
- Hob: grate ring as four straight bars (the closed tube twisted at the corners and folded onto itself), cross bars
  3 mm lower, legs and tray rest on the surface below.
- Sink: bowl stops under the rim, rim rests 0.5 mm on the worktop, drainer ribs 1 mm into the rim.
- Upper cabinets: frosted door frames have rails between the stiles (corners overlapped).
- Microwave cavity behind the body front; coffee machine body on four small feet (shared the drip tray's base);
  fridge door handles 3 mm inside the door edge.
- Benches: bottom between the boards, back panels end under the top rail, corner post 3 mm above the rail, south end
  under the arm; kick rails and ends rest 0.7 mm above the floor.
- Table: aprons between the trestle brackets (they ran through them); feet 0.7 mm above the floor.
- Everything standing on the floor, the worktop, the fridge, the table, the shelves and the cabinet tops rests
  0.5–0.7 mm above it. Sponge box moved off the drainer (it sat inside the dish rack's plates) to the left of the
  sink; kitchen roll 3 cm east (it ran into the knife block); utensil pot off the sink rim.
- Imported models: `separate_coplanar()` sinks a loose part 3 mm behind a face it shares with another part (chairs,
  ship); the ship also loses its zero-area slivers. Bottles: decimated to 40 % (15 % made the glass, labels and
  foils facet onto each other), the wine inside is deleted (the glass exports opaque), labels and neck foils sit
  2.5 mm off the glass.
- Normals: all own parts go through `recalc_face_normals`; only the oven cavity, microwave cavity and sink bowl face
  inward on purpose. The ship model has ~39 tiny closed parts wound inside out after decimation (all its materials
  are double-sided, so they still draw).
- Round 2 (audit now also compares neighbouring buckets, 174 more faces → 0): fridge body front 2 mm back so the
  door seal stands 3.5 mm proud; fridge magnet layers 3.5 mm off the body side / door fronts; sink drain disk 4 mm
  above the bowl floor; dish-rack plates between the wires; boiler display 4 mm in front of its panel;
  `separate_coplanar` now buckets like audit.py (rounded normal) and runs up to 10 passes; bottles skip it (sliding
  a label ring sideways closed its other side) and lift labels / neck foils 3.5 mm off the faceted glass instead.
- Not mine, for the main session: the audit reports `zero_lightmap_area` on almost every object of every room
  (199 of 201 in `logs/m021/audit-rooms-before.json`), i.e. from the bake's lightmap UVs, not the room meshes.
- New view `tv_corner` in views.json = the kitchen TV camera (shared/level/cameras.ts).

## M-021 PBR done (step 2)
Was: 52 of 55 objects with a flat material (todo list from step 1). Now: 51 of 51 materials in the exported GLB have
base colour + normal + roughness maps (checked in the GLB: all `BNR`), 0 flat. Whites ≤ #e6e6e2, blacks ≥ #1c1c1c.
- Poly Haven sets (now with their own roughness maps, the flat roughness overrides are gone): `kit_oak_light`,
  `kit_carcass` (oak_veneer_01), `kit_front_gloss` (lacquered_cherry_wood), `kit_front_cherry` (cherry_veneer),
  `kit_bench_wood`, `kit_table_wood`, `kit_knife_block` (wood_table_001), `kit_chair_black`, `kit_chair_wood`
  (dark_wood). No new sets were needed.
- Own textures + lib detail kind (rough/normal maps of the kind on the same UVs, `img_mat(..., kind)`):
  `kit_granite` plastic_gloss, `kit_fridge_magnets` plastic_gloss, `kit_floral_fabric` fabric, `kit_zebra_blind` fabric.
- lib detail kinds (`flat(name, colour, kind)`): metal_brushed (metallic 1) `kit_aluminium`, `kit_steel`;
  glass `kit_frosted_glass`, `kit_black_glass`, `kit_green_glass`; plastic_matte `kit_black_plastic`,
  `kit_cream_plastic`, `kit_grey_plastic`, `kit_lamp_cord`, `kit_red_bag`, `kit_green_bin`; plastic_gloss
  `kit_white_plastic`, `kit_red`, `kit_lamp_shade` (#e4e2dc, emission kept; A43); painted `kit_white_enamel`
  (#e6e6e2), `kit_cast_iron` (metallic .3), `kit_letters`; ceramic `kit_oven_enamel`, `kit_plate`; rubber
  `kit_door_seal`; paper `kit_paper`, `kit_label`; cardboard `kit_cardboard`, `kit_nuts`; fabric `kit_black_fabric`.
- Imported Poly Haven models (chairs re-finished above, ship, wine bottles, cutting board) keep their full maps.

## M-030 step 9: second black chair
- `kitchen__kitchenStoolWest2` (+ `__cushion`): the same `chair()` as `kitchenStoolWest` (black wood, black seat
  cushion), facing +x (toward the table's west end), at the `kitchenStoolWest2` collider. Its collider is now the
  same box as `kitchenStoolWest` (x 10.242–10.682, z 5.530–5.985), so in the preview (no Xer furniture layout) the
  two chairs stand inside each other; the bake's layout is expected to separate them. Views
  `preview/m030_chairs.png`, `m030_chairs_side.png` (scratch script, not in views.json).
