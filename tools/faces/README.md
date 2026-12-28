# Alex at the washer · M-174

This is an isolated comparison. Open `/tools/faces/index.html` from a Vite server rooted at this worktree. The two sides loop together. Pause and move the slider with the arrow keys to inspect a frame. The counter on the page starts at 1. The sheet and scripts use zero-based indices.

- A uses the game's `createFace`, Alex seed, actual washer and rat entries of `MOOD_TABLE`, a silent mouth and 30 updates per second starting at washer opening. Panic begins at 8.5 s. The proposed close-up begins at 9.0 s.
- B reads `shared/players/alex-rat.json` in the M-159 packed format. It samples 31 rows of 17 bytes. Three head channels are zero. Two angles describe the fitted gaze in degrees. Its motion is already in the four look channels among the 12 morphs. The page never writes a bone.
- Each render starts with the same model and resets all of Alex's facial channels. Mesh, camera, light and clock are shared. The page has no washer scene. Since 2026-12-28 the game plays the same file in the washing machine's film on the TV (`CLOSE` in shared/vermin.ts, `RAT_FACE` in shared/vermin/scene.ts).

## Reproduce locally

Run from the main checkout with the queue for browser work. Set `PLAYWRIGHT` to an installed Playwright module if needed. The capture script starts and closes its own local server and Chrome. Use `film` to render the existing track. Use `calibrate` only when intentionally rebuilding the track. Both commands replace the local review export.

```sh
python3 logs/slot.py M-174 timeout 600 nice -n 10 node logs/.wt/m-174/tools/faces/capture.mjs film
```

For a rebuild, use Python 3.11 in `logs/m174/py` with the versions in [LICENSES.md](LICENSES.md). Keep the source video and Face Landmarker task in that same scratch directory. Use the linked H.264 file with its original timestamps, retaining just the video stream through 4600 s as `film.mp4`. Name the model `face_landmarker.task`.

```sh
export MPLCONFIGDIR="$PWD/logs/m174/mpl"
(cd logs/m174 && py/bin/python -B ../.wt/m-174/tools/faces/extract.py 4441.25 3.2 lift.json)
python3 logs/slot.py M-174 timeout 600 nice -n 10 node logs/.wt/m-174/tools/faces/capture.mjs calibrate
(cd logs/m174 && py/bin/python -B ../.wt/m-174/tools/faces/sheet.py A0 B0 B2 B4 B5 B6 B7 B8 B9 B10 B12 B14 B16 B18 B21 B24 B27 B30)
```

The calibration pass measures neutral and all 24 available shapes at unit strength with MediaPipe. It solves bounded least squares for brows and lips in units of outer eye distance, then packs the track and checks quantization. It also checks play, pause and repeatable seeking before exporting the silent comparison. The close sheet decodes that MP4. Only the small JSON is used by the page.

## Artistic and calibration choices

The shot, its start and duration, the fixed head, camera, lighting, gains, shape subset, smoothing windows and caps were chosen for the trial. The actor supplies the timing and relative changes throughout. Playback begins at offset 15.6 of 77 tracked frames and lasts 31 output frames (1.03 s): he is frightened in the first picture and the take ends before the eyes settle. After the blink two things are set by hand, because the actor's heavy lids read as sleepy on Alex: the lids open within four frames, and the widening stays at 0.55 or more. The solver still uses the original first four frames for the lip and brow reference. Inner and outer brow gains are 3.8 and 2.4, lip gap gain 2.45 and aperture gain 3.8. Only the blink channels exceed 1. No speech cues or hand-keyed poses are mixed in.

The blink is bilateral. Keep the measured brows raised. They also lift Alex's lids, so scale the resampled blink to 1.70 at B07 to cover the eyes. Widening and gaze morphs fade out at closure. The invisible gaze target stays put. Two-frame jumps separate the three measured fixations. Horizontal and vertical offsets are scaled by 2.4 and 1.5 with a starting bias of 0.026 eye widths down. The tracker sees little vertical travel on Alex at the extremes, so use a conservative minimum travel of 0.13 eye widths per unit look weight. The angles are a guide to direction, not a calibrated sightline in the room.

## M-163: more takes, more faces

All input and output is in `MAIN/logs/m163`; browser steps go through `logs/slot.py`.

1. `take.py` measures a take in dark or moving film (gamma, a crop that follows the face).
2. `calibrate.mjs` draws every shape of a face alone, measured into `response-<who>.json`.
3. `act.py [spec]` solves a take on a face. `SPECS` has the seconds, gains, caps and what is set by hand (`least`, `heavy`). `solve.py <who>` puts M-174's take on another player.
4. `sheet-take.mjs who:act-name[:every]` draws the result as a sheet to look at.
5. `pack-all.sh <MAIN/logs/m163>`, from the worktree's root, writes everything into the game.
