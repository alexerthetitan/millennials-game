# Alex at the washer · M-174

This is an isolated comparison. Open `/tools/faces/index.html` from a Vite server rooted at this worktree. The two sides loop together. Pause and move the slider with the arrow keys to inspect a frame. The counter on the page starts at 1. The sheet and scripts use zero-based indices.

- A uses the game's `createFace`, Alex seed, actual washer and rat entries of `MOOD_TABLE`, a silent mouth and 30 updates per second starting at washer opening. Panic begins at 8.5 s. The proposed close-up begins at 9.0 s.
- B reads `alex-rat.json` in the M-159 packed format. It samples 72 rows of 17 bytes. Three head channels are zero. Two angles describe the fitted gaze in degrees. Its motion is already in the four look channels among the 12 morphs. The page never writes a bone.
- Each render starts with the same model and resets all of Alex's facial channels. Mesh, camera, light and clock are shared. There is no washer scene or change to a game entry point.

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
(cd logs/m174 && py/bin/python -B ../.wt/m-174/tools/faces/sheet.py A0 A36 A61 B0 B4 B9 B11 B12 B13 B14 B15 B16 B17 B22 B24 B40 B60 B71)
```

The calibration pass measures neutral and all 24 available shapes at unit strength with MediaPipe. It solves bounded least squares for brows and lips in units of outer eye distance, then packs the track and checks quantization. It also checks play, pause and repeatable seeking before exporting the silent comparison. The close sheet decodes that MP4. Only the small JSON is used by the page.

## Artistic and calibration choices

The shot, its start and duration, the fixed head, camera, lighting, gains, shape subset, smoothing windows and caps were chosen for the trial. The actor supplies the timing and relative changes throughout. Playback begins at offset 10 of 77 tracked frames. The solver still uses the original first four frames for the lip and brow reference. Inner and outer brow gains are 3.8 and 2.4, lip gap gain 2.45 and aperture gain 3.8. Only the blink channels exceed 1. No speech cues or hand-keyed poses are mixed in.

The blink is bilateral. Keep the measured brows raised. They also lift Alex's lids, so scale the resampled blink to 1.70 at B14 to cover the eyes. Widening and gaze morphs fade out at closure. The invisible gaze target stays put. Two-frame jumps separate the three measured fixations. Horizontal and vertical offsets are scaled by 2.4 and 1.5 with a starting bias of 0.026 eye widths down. The tracker sees little vertical travel on Alex at the extremes, so use a conservative minimum travel of 0.13 eye widths per unit look weight. The angles are a guide to direction, not a calibrated sightline in the room.
