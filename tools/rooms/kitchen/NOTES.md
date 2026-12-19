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

## M-021 PBR todo
52 of 55 objects have at least one flat material (no base-colour texture, or no normal / roughness map; from the
exported GLB). Only `kitchen__decor__cutting_board`, `kitchen__decor__ship` and `kitchen__decor__fridge_bottles` are
full PBR.
- `kitchen__cornerBench`: kit_bench_wood (no rough), kit_floral_fabric (no normal/rough)
- `kitchen__cornerBenchSide`: kit_bench_wood (no rough), kit_floral_fabric (no normal/rough)
- `kitchen__cornerBenchSide__open_seat_lid`: kit_bench_wood (no rough), kit_floral_fabric (no normal/rough)
- `kitchen__cornerBench__open_seat_lid`: kit_bench_wood (no rough), kit_floral_fabric (no normal/rough)
- `kitchen__decor__air_fryer`: kit_black_glass (no base/normal/rough), kit_black_plastic (no base/normal/rough), kit_white_plastic (no base/normal/rough)
- `kitchen__decor__coffee_machine`: kit_black_plastic (no base/normal/rough), kit_grey_plastic (no base/normal/rough), kit_plate (no base/normal/rough), kit_steel (no base/normal/rough)
- `kitchen__decor__counter_things`: kit_black_plastic (no base/normal/rough), kit_cardboard (no base/normal/rough), kit_knife_block (no rough), kit_label (no base/normal/rough), kit_paper (no base/normal/rough), kit_plate (no base/normal/rough), kit_red (no base/normal/rough), kit_steel (no base/normal/rough)
- `kitchen__decor__fridge_top`: kit_cardboard (no base/normal/rough), kit_red (no base/normal/rough)
- `kitchen__decor__gas_boiler`: kit_black_glass (no base/normal/rough), kit_black_plastic (no base/normal/rough), kit_cream_plastic (no base/normal/rough), kit_grey_plastic (no base/normal/rough), kit_steel (no base/normal/rough), kit_white_enamel (no base/normal/rough)
- `kitchen__decor__hob`: kit_black_plastic (no base/normal/rough), kit_cast_iron (no base/normal/rough), kit_steel (no base/normal/rough)
- `kitchen__decor__kettle`: kit_black_plastic (no base/normal/rough), kit_white_enamel (no base/normal/rough)
- `kitchen__decor__letters_laugh`: kit_letters (no base/normal/rough)
- `kitchen__decor__letters_live`: kit_letters (no base/normal/rough)
- `kitchen__decor__letters_love`: kit_letters (no base/normal/rough)
- `kitchen__decor__microwave`: kit_black_plastic (no base/normal/rough), kit_grey_plastic (no base/normal/rough), kit_white_enamel (no base/normal/rough), kit_white_plastic (no base/normal/rough)
- `kitchen__decor__microwave__open_door`: kit_black_glass (no base/normal/rough), kit_black_plastic (no base/normal/rough)
- `kitchen__decor__oven`: kit_black_plastic (no base/normal/rough), kit_oven_enamel (no base/normal/rough), kit_steel (no base/normal/rough)
- `kitchen__decor__pendant_lamp_0`: kit_lamp_cord (no base/normal/rough), kit_lamp_shade (no base/normal/rough)
- `kitchen__decor__pendant_lamp_1`: kit_lamp_cord (no base/normal/rough), kit_lamp_shade (no base/normal/rough)
- `kitchen__decor__pipes`: kit_white_enamel (no base/normal/rough)
- `kitchen__decor__roller_blind`: kit_white_plastic (no base/normal/rough), kit_zebra_blind (no normal/rough)
- `kitchen__decor__sink`: kit_grey_plastic (no base/normal/rough), kit_steel (no base/normal/rough)
- `kitchen__decor__table_bowls`: kit_nuts (no base/normal/rough), kit_plate (no base/normal/rough)
- `kitchen__decor__upper_cabinets`: kit_aluminium (no base/normal/rough), kit_carcass (no rough), kit_cardboard (no base/normal/rough), kit_green_glass (no base/normal/rough), kit_grey_plastic (no base/normal/rough), kit_label (no base/normal/rough), kit_oak_light (no rough), kit_red (no base/normal/rough), kit_white_plastic (no base/normal/rough)
- `kitchen__decor__upper_cabinets__open_door_1045`: kit_aluminium (no base/normal/rough), kit_frosted_glass (no base/normal/rough)
- `kitchen__decor__upper_cabinets__open_door_1085`: kit_aluminium (no base/normal/rough), kit_frosted_glass (no base/normal/rough)
- `kitchen__decor__upper_cabinets__open_door_1125`: kit_aluminium (no base/normal/rough), kit_front_cherry (no rough)
- `kitchen__decor__upper_cabinets__open_door_1173`: kit_aluminium (no base/normal/rough), kit_front_cherry (no rough)
- `kitchen__decor__upper_cabinets__open_door_836`: kit_aluminium (no base/normal/rough), kit_front_cherry (no rough)
- `kitchen__decor__upper_cabinets__open_door_905`: kit_aluminium (no base/normal/rough), kit_front_gloss (no rough)
- `kitchen__decor__upper_cabinets__open_door_995`: kit_aluminium (no base/normal/rough), kit_oak_light (no rough)
- `kitchen__fridge`: kit_door_seal (no base/normal/rough), kit_fridge_magnets (no normal/rough), kit_grey_plastic (no base/normal/rough), kit_white_enamel (no base/normal/rough)
- `kitchen__fridge__open_door_freezer`: kit_fridge_magnets (no normal/rough), kit_white_enamel (no base/normal/rough), kit_white_plastic (no base/normal/rough)
- `kitchen__fridge__open_door_fridge`: kit_fridge_magnets (no normal/rough), kit_white_enamel (no base/normal/rough), kit_white_plastic (no base/normal/rough)
- `kitchen__kitchenBins`: kit_black_plastic (no base/normal/rough), kit_green_bin (no base/normal/rough), kit_red (no base/normal/rough), kit_red_bag (no base/normal/rough)
- `kitchen__kitchenCounter`: kit_black_plastic (no base/normal/rough), kit_carcass (no rough), kit_granite (no normal/rough)
- `kitchen__kitchenCounter__open_door_1025_0`: kit_aluminium (no base/normal/rough), kit_oak_light (no rough)
- `kitchen__kitchenCounter__open_door_1025_1`: kit_aluminium (no base/normal/rough), kit_oak_light (no rough)
- `kitchen__kitchenCounter__open_door_1165_0`: kit_aluminium (no base/normal/rough), kit_oak_light (no rough)
- `kitchen__kitchenCounter__open_door_836_0`: kit_aluminium (no base/normal/rough), kit_front_gloss (no rough)
- `kitchen__kitchenCounter__open_drawer_1105_0`: kit_aluminium (no base/normal/rough), kit_carcass (no rough), kit_front_gloss (no rough)
- `kitchen__kitchenCounter__open_drawer_1105_1`: kit_aluminium (no base/normal/rough), kit_carcass (no rough), kit_front_gloss (no rough)
- `kitchen__kitchenCounter__open_drawer_1105_2`: kit_aluminium (no base/normal/rough), kit_carcass (no rough), kit_front_gloss (no rough)
- `kitchen__kitchenCounter__open_drawer_965_0`: kit_aluminium (no base/normal/rough), kit_carcass (no rough), kit_front_gloss (no rough)
- `kitchen__kitchenCounter__open_drawer_965_1`: kit_aluminium (no base/normal/rough), kit_carcass (no rough), kit_oak_light (no rough)
- `kitchen__kitchenCounter__open_drawer_965_2`: kit_aluminium (no base/normal/rough), kit_carcass (no rough), kit_front_gloss (no rough)
- `kitchen__kitchenCounter__open_oven_door`: kit_black_glass (no base/normal/rough), kit_steel (no base/normal/rough)
- `kitchen__kitchenStoolSouth`: kit_chair_wood (no rough)
- `kitchen__kitchenStoolSouth__cushion`: kit_floral_fabric (no normal/rough)
- `kitchen__kitchenStoolWest`: kit_chair_black (no rough)
- `kitchen__kitchenStoolWest__cushion`: kit_black_fabric (no base/normal/rough)
- `kitchen__kitchenTable`: kit_table_wood (no rough)
