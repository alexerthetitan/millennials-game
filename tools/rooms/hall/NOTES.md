# Hall (Hol): notes

Build: `tools/rooms/hall/build.py` (second pass, M-019 quality bar). Views (`views.json`): `frontdoor` (from the
front door down the corridor), `arch` (from the kitchen door through the arch to Andrei's door), `bath2end` (west
corridor toward bath 2, coat corner on the left), `washer` (entrance by the bathroom with the washing machine),
`bath2lamp` (close-up of the globe wall lamp by the bath-2 door). `preview/sbs_ceiling.png`: video3-bath2-1 and
crops of the lamp (video3-bath2-1, bathroom-2-entrance) next to `bath2end` and `bath2lamp`.
About 88.8k triangles.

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
  intercom is next to the front door. The narrow white-framed mirror is on the north end face of the divider wall.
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
