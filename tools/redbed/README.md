# The one in the red room's bed (M-117)

`shared/redbed/film.bin` is 20.5 s at 15 pictures a second: how one of the four characters uncovers, sits up, puts its feet down, leans
forward and gets up, for each of the four, and one blanket for all of them. `shared/redbed.ts` reads and plays it; only the head is live there.

1. `motion.py`: the body, on Sebi's bones: the sit-up is CMU's free motion 113_08 (mocap.cs.cmu.edu), the legs by IK, standing up from the
   players' own clip SitUp. `rt.py`, `bvh.py` and `g.py` are its toolbox. `who.py`: the same on each of the four.
2. `blanket.py`: Blender's cloth over capsules along those bones and the bed (`grid.json`: the heights of the room under it); `calm.py`
   takes the trembling out of it at rest.
3. `skin.mjs DIR/skin`: the four models' skins as plain arrays. `hands.py` (called by pack.py) takes hands and forearms out of each one's own
   thighs and belly with them, from 10.6 s on.
4. `pack.py DIR ../../shared/redbed/film.bin`, run in this folder: the still part is cut out (the server holds it there, `FILM` in shared/possessed.ts), the
   blanket goes to 31 x 43 points and 64 shapes (2.4 mm off on average), all of it into one file of 570 KB.

Steps 1 and 2 ran in `logs/m117/src` of the main folder, where their inputs still are; their paths are of that place.
