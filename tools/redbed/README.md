# The one in the red room's bed (M-117)

`shared/redbed/film.bin` is 20.5 s at 15 pictures a second: how one of the four characters uncovers, sits up, puts its feet down, leans
forward and gets up, for each of the four, and one blanket for all of them. `shared/redbed.ts` reads and plays it; only the head and the back's turn with it are live there (`shared/bedlook.ts`: never
further than a neck goes; `neck.mjs FILM` prints how far each of the four turns, nods and tilts).

1. `motion.py`: the body, on Sebi's bones: the sit-up is CMU's free motion 113_08 (mocap.cs.cmu.edu), the legs by IK, standing up from the
   players' own clip SitUp, all the way up. The left leg stays stretched and the left hand low while the blanket goes: raised, they stood the cloth up like a pipe. `rt.py`, `bvh.py` and `g.py` are its toolbox. `who.py`: the same on each of the four.
2. `blanket.py`: Blender's cloth over capsules along those bones and the bed (`grid.json`: the heights of the room under it); `calm.py`
   takes the trembling out of it at rest.
3. `skin.mjs DIR/skin`: the four models' skins as plain arrays. `worn.mjs FILM DIR/skin 10.6`: the bodies of a film as the game draws them, with
   the shapes shared/sebi/driver.ts gives the clothes (shorts of somebody seated stand up to 18 cm off the plain skin); after a
   change of the motion run pack.py twice, worn.mjs on the first film in between: the legs and the trunk must be this motion's. `hands.py` (called by pack.py) takes hands and forearms out of those clothes from 10.6 s
   on, and rests both hands on the thighs, palms down, while it sits and leans (`ON_KNEE`). `PASSES=5` for a quick look, about 4 minutes instead of 13.
4. `pack.py DIR ../../shared/redbed/film.bin`, run in this folder: the still part is cut out (the server holds it there, `FILM` in shared/possessed.ts), the
   blanket goes to 31 x 43 points and 64 shapes (2.4 mm off on average), all of it into one file of 570 KB.

Steps 1 and 2 ran in `logs/m117/src` of the main folder, where their inputs still are; their paths are of that place.

Getting up (`motion.py`): hips and back turn towards the ice and the door over feet that stay, and the arms are set to hang straight down. The film has no fingers: `createFingers` in `shared/bedlook.ts` closes them live.
