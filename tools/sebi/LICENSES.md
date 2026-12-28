# Licences: Sebi's model (M-070)

`shared/sebi/tv/sebi.glb`, `shared/sebi/phone/sebi.glb` and `shared/sebi/catch.glb` hold third-party work:

- **Handcraft** (the finger poses `HandFist`, `HandGrip`, `HandPress`, `HandPinch`, `HandOpen`, `_R` and `_L`): MIT,
  Copyright (c) 2026 Kevin Ngo. Full text below; it must stay with the project.
- **Google GNM**, head model v3 (the topology and the expression shapes of the face and mouth): Apache License 2.0,
  https://www.apache.org/licenses/LICENSE-2.0. The mesh was changed: fitted to Sebi's face, then textured.
- **MakeHuman** (the hands' base mesh and skin detail): CC0, no notice needed.

## Handcraft

MIT License

Copyright (c) 2026 Kevin Ngo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## shared/sebi/crawl.json (M-112, Sebi on the ceiling)
One cycle (4.58 to 6.08 s) of subject 133, trial 02 "Walk Crawl" of the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), in the
BVH conversion of github.com/una-dinosauria/cmu-mocap. Free for research and commercial use, no restrictions. "The data used in this
project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." Made by `node tools/sebi/crawl.mjs`.

## shared/act1/moves/*.glb (M-130b, the slipper's chase; the players' too)
Subject 124, trials 01 and 02 (his blow, his throw), 76, trials 03 and 11 (hands up and down under it; back), 78, trials 20 and 21 (the run past, the feint) of the
same CMU database, in the same BVH conversion, on the same terms. Made by `node tools/moves/slipper.mjs`.

## host/win/moves/*.glb (M-159, the new ending)
Parts of subjects 13 (trial 14), 14 (17), 15 (04), 18 (05), 19 (05), 20 (01), 21 (01), 76 (05), 80 (43) and 142 (05) of the CMU Graphics Lab Motion Capture
Database (mocap.cs.cmu.edu), the same conversion and terms as above. Laid on the models by `node tools/moves/ending.mjs`.

## host/win/acted.json (M-159, his face as he lifts his head)
Only numbers: turns of the head and the eyes and shape weights, measured from about seven seconds of "The Last Man on Earth" (1964),
archive.org item `lastmanonearth-1964`, marked Public Domain Mark 1.0 there (the uploader's statement; its status outside the USA was not
checked: look at it again before publishing). No picture, sound or likeness of an actor is in it. Packed by `node tools/sebi/pack-face.mjs`.
