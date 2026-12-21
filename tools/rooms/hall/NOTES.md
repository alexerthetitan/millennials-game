# Hall (Hol): notes

Build: `tools/rooms/hall/build.py` (second pass, M-019 quality bar). Views (`views.json`): `frontdoor` (from the
front door down the corridor), `arch` (from the kitchen door through the arch to Andrei's door), `bath2end` (west
corridor toward bath 2, coat corner on the left), `washer` (entrance by the bathroom with the washing machine),
`bath2lamp` (close-up of the globe wall lamp by the bath-2 door). `preview/sbs_ceiling.png`: video3-bath2-1 and
crops of the lamp (video3-bath2-1, bathroom-2-entrance) next to `bath2end` and `bath2lamp`.
About 89.8k triangles.

## Modelling
- Furniture is built from bevelled panels (2–4 mm, 2–3 segments), lathed parts (porthole, knob, pots, vase,
  diffuser, wall lamps), tubes (rails, wire shelf, shoe rack, handles, hangers) and lofted soft goods: the trainers
  have a heel collar, tongue, laces and sole; the coats have shoulders, flare, folds toward the hem, sleeves,
  collar, placket and pocket flaps, and some have hoods, with one Catmull-Clark level applied.
- These are Poly Haven CC0 models (see LICENSES.md): the detergent bottles (multi_cleaner_bottle,
  all_purpose_cleaner, bleach_bottle), the key bowl (wooden_bowl_02), the box on the wire shelf (cardboard_box_01),
  the baskets in the shelf column (wicker_basket_02) and the succulent (potted_plant_04). Dense scans are
  collapse-decimated in the script. The imported materials' Math node is removed (roughness wired straight).

## Opening parts ([open])
- `hall__washingMachine__open_door`: a hinge on Blender Z at the porthole's left edge, -100°.
  `__open_drawer`: the detergent drawer, slides on Blender y, -0.18 m (toward the hall).
- `hall__shoeCabinet__open_flap_<col>_<row>`: four tilt-out flaps with shoe bins. Each is a hinge on Blender y at
  the bottom front edge, +22°. `__open_drawer_<col>`: two top drawers, sliding on Blender x, +0.2 m.
- `hall__cubeShelf__open_box_0/1`: the fabric boxes as drawers, sliding on Blender y, -0.3 m.
- `builtInWardrobe` has no doors (it is an open coat corner in the photos), so it has no opening parts.

## Collider vs reference (modelled to the collider)
- `cubeShelf` (x 6.258–7.152) reaches 12 cm past the living-room door's left jamb (door x 7.03).
- `washingMachine` collider is 50 cm wide (a real front loader is 60 cm).
- `shoeCabinet` collider is 1.14 m long, so it is modelled as two columns.
- `builtInWardrobe` now ends at z 10.0. The coats hang on hangers on a chrome rail, as in the photos. The inventory
  calls them "coats on hooks": coats on wall hooks would stand out of every footprint.

## Decor placement
- AC unit: on the corridor (east) face of the arch header, above the arch (x 6.772, z 5.12–5.94, 2.2–2.49 m).
- Malma-style frames (stepped dark border, mirror centre): on the divider wall above the shoe cabinet. The
  intercom is next to the front door. The divider wall's north end face carries a full-face mirror since M-030 (see below).
- Lavender shelf: on the west corridor wall between Andrei's door and the gaming door. The plant shelf is on the
  kitchen-side wall.
- Lights: the hall has no ceiling fixture. Every hall photo that shows the ceiling (video-hol1, -hol3, -hol4,
  -hol5, hallway-key-frames 2/3/6, hallway-4-views, hallway-room-entrances) shows a bare ceiling; the hall is lit
  by brass wall lamps near the ceiling, so none was added (ceiling check, M-019 mid-run addition 8).
  Three wall lamps, each a warm point light (`visible_shadow = False` on the lamp meshes):
  `hall__light__0` (70 W, frosted tulip shade) on the kitchen-side wall of the front-door corridor;
  `hall__light__1` (60 W) at the bath-2 end of the west corridor: rebuilt from video3-bath2-1 and
  bathroom-2-entrance as a tall brass back plate on the west wall just above the gaming door's south corner
  (x 5.333, z 10.207, plate centre 2.2 m), a brass arm dropping in a U and rising into a gallery cup, and an opal
  shade with a round body, neck and flared lip (it was a tulip sconce at z 8.95 before);
  `hall__light__2` (70 W, tulip) in the entrance, left of the bathroom door.
- Open question: room-entrances frame 5 and video-hol3 show a lit brass lamp high on the west wall above the
  lavender shelf, but video-hol5 shows that wall bare. Not added; Xer to confirm.
- The small grey wedge high on the divider wall near the front door (video-hol1, hallway-4-views) looks like an
  alarm motion sensor, not a lamp. Not modelled.
- Light switches and room doors are shell (main session).

## M-021 step 1: mesh artifacts (coplanar faces, resting, degenerate faces)
Audit (`tools/blender/audit.py`, hall objects only): 9 overlap pairs / 727 faces before → **0** after; degenerate
faces 30 → 0. Changes in `build.py`:
- `lathe()` takes `closed=True` (profile is a loop: a solid ring with no cap discs) and `caps=False` (open band).
  Annular lathes used to get full-disc caps, which lay in the washer's front plane.
- `washingMachine` + `__open_door` (374 + 25 + 20 faces): the door now stands 6 mm proud of the front panel (hinge
  origin moved with it), its ring is a closed solid ring, the white rim an open band 0.6–3.6 mm off the ring face;
  the gasket is a closed rubber ring sunk 2 mm into the front (lip 5 mm, clear of the door); the drum disc
  (r 11.9 cm) sits inside the gasket; knob moved right and buttons narrowed so they no longer overlap, both start
  inside the control panel at different depths.
- `shoeCabinet` (80): panels meet edge to edge instead of sharing volume (back between the sides, bottom and
  divider in front of the back, divider on the bottom, rails in two halves either side of the divider).
- `cubeShelf` (8) and `cubeShelf_contents` (74 + 35): top/bottom no longer overlap the sides, the middle shelf
  is two halves either side of the divider; the two trainer pairs in the bottom-right cube were 2.8 cm too wide
  for it (they cut through the divider and each other): narrower pairs placed from the divider and the side.
  Games, plush, vase rest 1 mm above the boards; the diffuser now stands on the paper sheet (not inside it); the
  paper and the side note are 0.5 mm off the surfaces.
- Trainers (`sneaker()`, all of them; `shoeRack_shoes` 60 and `builtInWardrobe_contents` heel caps): the sole
  sticks out 4 mm past the upper at heel and toe (the heel/toe caps of upper and sole were coplanar), the sole
  section is a convex octagon with rounded edges and the upper's underside sags into the sole (collinear cap points
  made zero-area triangles), laces follow the tongue instead of floating at the eyelets.
- `shoeRack`: the shoes were flat and 2.3 cm above the sloped front bar (and into the back bar); they are now
  sheared onto the tier slope, 1 mm above the bars; the middle bar is on the same slope as the front and back
  ones. Legs start on 0.5 mm-high rubber feet.
- `builtInWardrobe_contents` (51): folded clothes have 2 mm between stacked pieces; the shelf-column trainers
  stood 2 cm in the air (now 1 mm above the floor); baskets, box and top-shelf trainers 1 mm above their shelf.
- Floor-standing carcasses (washer plinth, Kallax, wardrobe, shoe cabinet plinth) start 0.5 mm above the floor;
  detergent bottles, key bowl, plant and lavender pots 1 mm above their surface; the keys lie on the bowl's floor
  (they floated 18 mm).
- Checked in the built scene: no non-manifold or wire edges, no inside-out closed parts, no zero-area faces
  (open boundaries only in the imported Poly Haven scans and the door rim band).

## M-021 PBR todo (done in step 2, see "M-021 PBR done")
Objects with at least one flat material (no base-colour texture, or no normal/roughness map), 28:
- `hall__washingMachine` (washer white/grey/panel, display, drum, rubber), `__open_door` (glass, grey, white),
  `__open_drawer` (white, grey)
- `hall__builtInWardrobe` (white melamine, chrome rail, black wire shelf), `hall__builtInWardrobe_contents`
  (chrome hangers, laces, soles)
- `hall__cubeShelf` (Kallax veneer: no roughness map), `__open_box_0/1` (handle slot), `hall__cubeShelf_contents`
  (board games ×4 colours, laces, paper, plush eyes/nose, soles, twigs, vase glass)
- `hall__shoeCabinet__open_drawer_0/1`, `__open_flap_0_0/0_1/1_0/1_1` (brushed steel handles)
- `hall__shoeRack` (black metal, rubber feet), `hall__shoeRack_shoes` (laces, soles ×3)
- decor: `ac_unit` (white, vent, display, logo grey), `divider_mirror` (mirror, white frame), `frames` (mirror),
  `intercom` (white, dark), `keys` (brushed steel), `shelf_lavender` (ceramic, stems; board: no roughness map),
  `shelf_plant` (board: no roughness map), `wall_lamp_0/1/2` (brass, opal glass)
- Round 2 (updated audit, skirting back in the shell; skirting faces at x 6.624 and 6.7844): the wardrobe column's
  back panel is now 12 mm and the shoe cabinet's back 12 mm, so their front faces are 2+ mm clear of the skirting
  front faces (they were 0.6 mm off). The washer display and buttons stand 3–4.5 mm proud of the control panel
  (the display was 2 mm). The AC outlet strip's underside is 3 mm below the body's (it was 1 mm).
  Audit: 0 pairs involving hall__.

## M-021 PBR done (step 2)
Before: 35 of the hall's 56 own materials were flat or partly flat (33 had no maps at all; the Kallax and shelf
veneers had no roughness map because a constant roughness overrode it). After: 1 (the mirror). The other 55, plus
the imported Poly Haven models, all have base colour + normal + roughness in the exported GLB (checked in the glTF JSON),
except `hall_mirror` (left flat on purpose, the mirror is for step 4). Added Poly Haven set: `dark_wood` (twigs and reeds).
Whites are capped at #e4e4e0, blacks raised to at least #1e1d1c.
- Poly Haven black_oak_veneer: frame_dark, kallax_blackbrown, shelf_black
- Poly Haven cotton_jersey: coat_olive, knit_pink, knit_teal, knit_white, lavender_flower, plush_sweater
- Poly Haven dark_wood: twig
- Poly Haven denim_fabric: coat_denim
- Poly Haven fabric_leather_02: coat_black, shoe_blue, shoe_brown, shoe_dark
- Poly Haven grey_oak_veneer_01: grey_oak, grey_oak_inner
- Poly Haven jersey_melange: coat_grey, fabric_box_beige, fabric_box_grey, shoe_grey
- Poly Haven leather_white: shoe_white
- Poly Haven polar_fleece: coat_brown, coat_pink, plush_brown
- kind cardboard: game_blue, game_green, game_red, game_yellow
- kind ceramic: ceramic_white
- kind fabric: lace, lavender_stem
- kind glass: glass_dark, vase_glass
- kind metal_brushed: brass, brushed_steel, chrome, drum, washer_grey
- kind painted: black_metal, washer_white, white_melamine
- kind paper: paper
- kind plastic_gloss: intercom, plush_dark, sconce_glass, washer_display, washer_panel
- kind plastic_matte: ac_vent, ac_white, handle_slot, intercom_dark
- kind rubber: rubber_grey, sole_dark, sole_gum, sole_white
- flat on purpose: mirror (frames' centres, divider mirror)

## M-021 step 7: A7 (entrance nook blown out)
`hall__light__2` (the tulip sconce left of the bathroom door) is down from 70 W to 30 W. Its bulb is now 3 cm further
from the wall and 3 cm lower inside the shade (`sconce(..., out=.03, drop=.03)`); the lamp mesh is unchanged. New
views: `nook` (toward the Sebi and bath doors) and `seccam` (the hall security camera, lens 13.4 ≈ 74° vertical fov
at 16:9). Preview mean brightness: nook 162 → 138 and near-white pixels 2.7 % → 1.05 %; washer view 120 → 104;
the front-door corridor stays the same (172). `preview/a7_before_*.png` are the 70 W renders.

## M-030 steps 8–9: hall mirror, second shoe cabinet
- Mirror (`divider_mirror()`): the narrow white-framed mirror (x 6.646–6.762, 0.9–1.78 m; it had no tilt) is
  replaced by one that covers the whole north end face of the divider wall (the arch jamb). Nothing else was on
  that face (probed: only the wall, the skirting and the arch's spring end), so nothing moved.
  `hall__decor__mirror` is the glass only (the game puts a live reflection over its bounding box): a flat 5 mm slab,
  x 6.6445–7.2487, y 0.0825–1.9885, z 6.2435–6.2485 (front 14.5 mm proud of the wall face at z 6.258), material
  `hall_mirror`. `hall__decor__mirror_frame`: 8 mm white frame round it (x 6.636–7.2572 = the full face, y
  0.074–1.997, 18 mm proud) and a 9 mm backing board behind the glass, 0.5 mm clear of the glass all round.
  Bottom: 1 mm above the skirting top (0.073 m, shell.py N/S runs). Top: 1.997 m, not 2.1 m: the arch springs from
  this face at 2.0 m (`shell.arch_header`) and its soffit leaves the face plane above that, so the face itself is
  only 2.0 m tall. Every part is axis-aligned (straight, square to the wall).
- Second shoe cabinet: `shoe_cabinet(ctx, M, b, fid)` takes the furniture id; `hall__shoeCabinet2` at the
  `shoeCabinet2` collider (x 7.258–7.546, z 7.182–8.318), front facing +x, with the same open parts and extras as
  the first: `hall__shoeCabinet2__open_flap_<col>_<row>` (hinge, y, +22°) and `__open_drawer_<col>` (drawer, x,
  +0.2 m). Nothing on its top (the key bowl and keys stay on the first cabinet).
- In the preview the `shoeRack` collider (z 7.985–8.59) overlaps the new cabinet (run.py does not apply Xer's
  furniture layout; the bake moves the rack to z 8.35–8.95).
- Views `preview/m030_mirror_front.png`, `m030_mirror_angle.png`, `m030_cabinet2.png` (rendered by a scratch script,
  not in views.json).
