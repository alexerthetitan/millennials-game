# The real-looking animals, plushes and floor 23's things (M-105)

Made without textures: a body as a distance field in numpy, a mesh from it (marching cubes), the shade and the hair in the vertex colours.
`OUT=somewhere python3 rat.py` (also `roach.py`, `plush.py`, `odd.py feet tub cake flame door`) needs numpy, scipy, scikit-image, pillow,
fast_simplification and Blender's `bpy`. Each writes one JSON with a `tv` and a `phone` half; `shared/real/tv` and `shared/real/phone` have
the halves in files of their own (`plush_bear.json` as `bear.json`). They were run once, on another machine: not run again from here.
