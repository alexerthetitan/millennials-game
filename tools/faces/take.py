"""M-163: like extract.py, for dark takes and a head that moves: brightened, the crop follows the head, a lost picture is tried again on its own.
Run in MAIN/logs/m163: take.py <second> <seconds> <out.json> [gamma] [x y]. Only scalar measurements are kept."""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from measure import tracker, measure


def take(t, seconds, gamma=1., at=None):
    cap = cv2.VideoCapture('film.mp4')
    fps = cap.get(cv2.CAP_PROP_FPS)
    start = round(t*fps)
    cap.set(cv2.CAP_PROP_POS_FRAMES, start)
    lut = (np.linspace(0, 1, 256)**(1/gamma)*255).astype(np.uint8)
    rows, box = [], at and (*at, 95.)
    with tracker() as detector:
        for _ in range(round(seconds*fps)):
            ok, image = cap.read()
            assert ok
            image, best = lut[image], None
            if box is None:
                r = measure(detector, image)
                if r: box = (r['cx'], r['cy'], r['size'])
            # Several crops: a face that is lost in one is found in the next.
            for wide, dx, dy in [(2.2, 0, 0), (2.8, 0, 0), (1.8, 0, 0), (2.4, .2, .1), (2.4, -.2, .1), (2.4, 0, -.25), (3.6, 0, 0)] if box else []:
                x, y, size = box
                side = int(size*wide)
                crop = cv2.getRectSubPix(image, (side, side), (float(x+dx*size), float(y+dy*size)))
                r = measure(detector, cv2.resize(crop, (640, 640), interpolation=cv2.INTER_CUBIC))
                if r and 1.4 < 640/r['size'] < 5:
                    k = side/640
                    r['cx'], r['cy'], r['size'] = x+dx*size+(r['cx']-320)*k, y+dy*size+(r['cy']-320)*k, r['size']*k
                    if abs(r['cx']-x) < size*.6 and abs(r['cy']-y) < size*.6:
                        best = r
                        break
            if best: box = tuple(.5*a+.5*b for a, b in zip(box, (best['cx'], best['cy'], best['size'])))
            rows.append(best)
    return dict(start=start, fps=fps, rows=rows)


if __name__ == '__main__':
    a = sys.argv
    shot = take(float(a[1]), float(a[2]), float(a[4]) if len(a) > 4 else 1., (float(a[5]), float(a[6])) if len(a) > 6 else None)
    Path(a[3]).write_text(json.dumps(shot))
    print(a[3], shot['start'], 'pictures', len(shot['rows']), 'lost', [i for i, r in enumerate(shot['rows']) if not r])
    keys = ['pitch', 'yaw', 'roll', 'inner', 'outer', 'corner', 'width', 'gap', 'left', 'right', 'blink', 'jaw', 'chin']
    print(' '.join(k.rjust(6) for k in ['s'] + keys))
    for i, r in enumerate(shot['rows']):
        if i % 4 == 0: print(f'{i/shot["fps"]:6.2f}', ' '.join(f'{r[k]:6.2f}' for k in keys) if r else '-')
