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

## M-021 step 1: mesh artifacts (subagent d)

Audit (`tools/blender/audit.py` on a `--no-bake --rooms gaming` export): coplanar overlaps involving `gaming__*`
went from **12 pairs / 552 faces** (logs/m021/audit-rooms-before.json) to **0**. No degenerate faces, no flipped
closed parts (signed-volume check per part before joining). Open (non-manifold) parts are on purpose: sheets
(duvet, curtains), the picture frame loft and print, the lamp stripe bands, the book boxes, the Poly Haven plant.

Rule used everywhere: two faces facing the same way must be ≥ 2 mm apart (the audit buckets planes in 2 mm steps),
and anything standing on the floor/a top/a shelf sits 0.8 mm above it (`FLOOR`, `REST`, `rest_on()` in build.py).

- Bookcase: book mesh drops the hidden faces (page-block front/sides/top, cover fronts behind the spine strip) and
  the covers are 2.2 mm thick (were 1.8 mm, page sides sat 1.8 mm behind the outer cover in one plane); books and
  shelf items sit 0.8 mm above the shelf plates, lying books 0.8 mm apart; the second bar of each side X brace is
  4 mm further in (the two bars crossed in one plane); feet 0.8 mm off the floor; shelf top plates end at the
  inner faces of the front/back lips (their front/back faces sat 2 mm inside the lip faces).
- Laptop: deck plate and touchpad 2.5 mm proud of the base, keys 0.3 mm above the deck (key tops were 1.8 mm above
  the deck), screen 2.5 mm off the lid.
- Bed: base stops at 0.27 m under the rim (rim and base shared their outer faces), side rims meet the front rim
  instead of overlapping it at the corners; kick plate 0.8 mm off the floor. Object name and `furniture` kept.
- Desk: pedestal back between the sides, bottom block stops at the back (bottom faces were stacked on the floor
  plane); everything 0.8 mm off the floor. Drawers (`open_drawer_top/middle`): the bottom ends at the drawer back
  (was running under it), fronts 1 mm proud of the carcass. Origins, axes, `open_*` properties unchanged.
- Wardrobe: sides stop under the top, back panel between the sides (both overlapped), rod sockets are 2 cm cups on
  the inner faces (they went through the side panels), doors 1 mm proud of the carcass, plinth/sides off the floor.
- Desk top: headphones moved beside the mouse pad (a cup sat inside the pad), pad narrowed to 4.71–4.885, mouse
  rests on the pad, shaker bottle moved to x 4.66 (it cut into the keyboard and the laptop corner); all desk-top
  decor 0.8 mm above the top.
- Bin moved to z 11.43 (it cut into the pedestal side) and 0.8 mm off the floor; bag clamped to 0.8 mm.
- Wardrobe top: green box rests on the red box (it floated 3 cm above it), every box 0.8 mm above what is under it,
  the hidden tape strip under the top red box is gone, the black bag lies flat on the green box (it cut through it).
- curtainL: fold phase 0 → 1.1 (two parallel fold walls 7 cm apart landed in the same audit plane).
- Also: bed panel and curtain-rod brackets/roses 0.8–10 mm off the wall instead of on/through it, ceiling-lamp
  plate 0.8 mm below the ceiling, lamp stripe bands 2 mm proud of the glass (were 0.2 mm), chair casters, rug and
  slides 0.8 mm off the floor; portrait backing board 4 mm thick (its front sat 1 mm behind the print).

Not changed: `zero_lightmap_area` counts in the audit come from the bake's lightmap UV pack (same in the before
audit for every room), not from these meshes.

## M-021 PBR todo

Objects with at least one flat material (B = no base-colour texture, N = no normal map, R = no roughness map).
19 of 24 objects; full PBR already: bedPanel, curtainL, curtainR, rug, gamingDesk.

- gaming__gamingWardrobe: black_edge [BNR], chrome [BNR]
- gaming__gamingWardrobe__open_door_left / _right: metal_dark [BNR] (handles)
- gaming__gamingBookcase: black_metal [BNR], books [NR], box_white, bag_black, fig_blue/red/white/yellow, gold,
  lanyard, plastic_black, plastic_grey, shoe_white, skin [BNR]
- gaming__gamingBed: black_edge [BNR] (kick plate)
- gaming__gamingChair: plastic_black [BNR] (base, spokes, casters, arms)
- gaming__gamingDesk__open_drawer_top / _middle: chrome [BNR] (handles)
- gaming__decor__monitor: plastic_black, screen, fig_white [BNR]
- gaming__decor__laptop: laptop, plastic_black, plastic_grey, screen [BNR]
- gaming__decor__keyboard: plastic_black, plastic_grey, bottle [BNR]
- gaming__decor__headphones: plastic_black [BNR]
- gaming__decor__bag: plastic_black [BNR] (cords)
- gaming__decor__bin: bin [BNR]
- gaming__decor__wardrobeTop: box_red, box_green, box_white, cardboard, bag_black [BNR]
- gaming__decor__curtainRod: metal_dark [BNR]
- gaming__decor__portrait: print [NR], cardboard, picture_glass [BNR]
- gaming__decor__ceilingLamp: chrome, lamp_glass, metal_dark [BNR]
- gaming__decor__slides: slide_green [BNR]
