# Gaming room (M-019) notes

Build: `tools/rooms/gaming/build.py` (second pass: lofted/lathed/subdivided meshes, no plain boxes).
Views (`views.json`): `door` (reference 4-views top-left, from the door towards the window), `corner` (top-right,
bed corner towards wardrobe, bookcase and door), `window` (bottom-left, bed and window), `north` (bottom-right,
wardrobe, bookcase and desk wall).

## Inventory (Gaming room)

- Single bed with mint sheets: maple frame with rim, rounded mattress, subdivided duvet with folds and a
  turned-back roll, 3 puffed pillows; cream backrest panel on the wall is decor (`gaming__decor__bedPanel`).
- Racing chair: lofted bucket seat and backrest (white bolsters/wings), lumbar and neck cushions, headrest slots,
  5 tapered spokes with twin-wheel casters, gas lift, armrests with pads.
- Desk by the door: teak-orange, pedestal with 2 drawers [open], curved chrome handles; decor monitor, laptop
  (with keys), keyboard (key caps), mouse + pad, headphones, shaker bottle.
- Tall black wardrobe [open]: hollow carcass with shelf, rail, hangers and clothes; 2 framed doors with bar handles.
- Black metal bookshelf: steel posts, lipped shelves, X braces, ~150 books (cover/spine/page-block geometry), figures,
  mug, trophy, Poly Haven `potted_plant_04`, sneakers, lanyard with medal.
- Window with grey curtains (subdivided pleats, rod, rings, finials); radiator is the shell's.
- 3-spot ceiling lamp: chrome plate, curved bar, frosted striped shades; lights `gaming__light__0..2` (22 W warm).
- Slippers (green slides, flat ≤3 cm decor by the bed) and a yellow gym bag + bin under the desk (inside the
  desk footprint). Also a dark rug (flat) and boxes/bag on the wardrobe (decor above 2.1 m).

## [open] parts

- `gaming__gamingWardrobe__open_door_left` / `_right`: hinge, axis `z`, origin on the hinge line, open_max
  -100 / +100 degrees (both swing out into the room).
- `gaming__gamingDesk__open_drawer_top` / `_middle`: drawer, axis `x`, origin at the closed drawer front,
  open_max -0.32 m (slides towards -x, into the room). Drawers have sides, back and bottom.

## Deviations

- `gamingBed`: pillows lean on the wall panel and reach ~0.76 m (collider height 0.5).
- `gamingChair`: the real chair is ~1.3 m tall; modelled to 1.05 m to stay close to the 0.9 m collider, base fits the
  0.5 × 0.5 m footprint (real base ~0.65 m).
- Desk-top items, the bag and the bin are decor inside the desk footprint.
