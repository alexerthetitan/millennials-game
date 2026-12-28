"""Read one short continuous shot by frame number. Keep only scalar measurements."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from measure import tracker, measure


def extract(t, seconds):
    cap = cv2.VideoCapture('film.mp4')
    fps = cap.get(cv2.CAP_PROP_FPS)
    start = round(t*fps)
    cap.set(cv2.CAP_PROP_POS_FRAMES, start)
    assert round(cap.get(cv2.CAP_PROP_POS_FRAMES)) == start
    frames = []
    for _ in range(round(seconds*fps)):
        ok, image = cap.read()
        assert ok
        frames.append(image)
    cap.release()
    # A single crop avoids making detector jitter part of the performance.
    with tracker() as detector:
        boxes = [measure(detector, f) for f in frames[::6]]
    boxes = [b for b in boxes if b]
    if not boxes:
        raise ValueError(f'No face at {t}')
    x, y, width = np.median([[b['cx'], b['cy'], b['size']] for b in boxes], axis=0)
    side = int(width * 2.15)
    with tracker(video=True) as detector:
        rows = []
        for i, frame in enumerate(frames):
            crop = cv2.getRectSubPix(frame, (side, side), (float(x), float(y)))
            enlarged = cv2.resize(crop, (640, 640), interpolation=cv2.INTER_CUBIC)
            rows.append(measure(detector, enlarged, round(1000*i/fps)))
    return dict(start=start, fps=fps, rows=rows)


if __name__ == '__main__':
    shot = extract(float(sys.argv[1]), float(sys.argv[2]))
    Path(sys.argv[3]).write_text(json.dumps(shot))
    print(shot['fps'], shot['start'], 'lost', shot['rows'].count(None))
    keys = ['size', 'pitch', 'yaw', 'inner', 'outer', 'left', 'right', 'blink', 'gap', 'jaw', 'width', 'gx', 'gy']
    print('   frame      time', ' '.join(k.rjust(6) for k in keys))
    for j, r in enumerate(shot['rows']):
        i = j + shot['start']
        print(f'{i:8d} {i/shot["fps"]:9.3f}', ' '.join(f'{r[k]:6.3f}' for k in keys) if r else '-')
