# M-160 · Sketch sources

The apartment, characters, blanket, thermostat, clips and sound effects are the game's existing local assets. The only outside data added is moves/pull.json (below). Character notices are in shared/characters/LICENSES.md and tools/sebi/LICENSES.md. The split boards and fragments are original geometry.

The game's filmed CMU clips used here are DoorGrab (15_06, tools/moves/door.mjs), Shove (79_30) and Stumble (76_11), both tools/moves/shove.mjs. Shove plays on the borrowed Sebi body during the break. The BVH conversion is at https://github.com/una-dinosauria/cmu-mocap. CMU allows free research and commercial use. “The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.”

The second sketch uses the game's SlipFallGetUp for the fall and recovery. No physics library is needed. The fixed sheet extension and four grip offsets are local to the sketch.

The third sketch adds the tug at the case: Drag (18_03, seconds .5 to 1.6) and Dragged (19_03, 1.1 to 2.1), two people filmed together, laid on Sebi and Alex by moves/pull.mjs from the same BVH conversion, under the same CMU terms.

The fourth sketch adds the shoulder knock: Bump (22_12, seconds .1 to 1.1) and Bumped (23_12, .1 to 1.1, mirrored), again two people filmed together, laid on Sebi and Alex by moves/pull.mjs from the same BVH conversion, under the same CMU terms. Alex's steps back are the game's Stumble (76_11).
