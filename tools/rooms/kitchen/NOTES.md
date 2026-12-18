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
- Gas boiler on the east wall north of the window, above the bench corner, with the ship standing on it. In the
  photos both are on the window wall; the plan puts the bench under the window, so they moved to the corner.
- LIVE / LAUGH / LOVE letters on the north wall between the fridge and the bench (1.96–2.4 m).

## Collider notes
- `cornerBenchSide` now stops at the radiator (x 12.106); the back panel sits at its east edge.
- `kitchenCounter` is 48.5 cm deep (real counters ~60 cm); modelled at 48.5 cm, worktop overhangs 2 cm.
- Chairs: colliders are seat height (0.45 m); backrests rise to 0.93 m inside the same footprint.

## Lights
`kitchen__light__0` (over the table, shade bottom 1.62 m) and `kitchen__light__1` (over the floor, shade bottom
1.96 m): 45 W warm point lights inside white Melodi-like shades (shade material has a faint emission).
