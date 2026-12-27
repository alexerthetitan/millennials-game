"""Make the close inspection sheet from the delivered MP4, including compression."""
import sys
import cv2
import numpy as np

cap = cv2.VideoCapture('alex-rat-A-B.mp4')
fps = cap.get(cv2.CAP_PROP_FPS)
frames = []
while True:
    ok, frame = cap.read()
    if not ok:
        break
    frames.append(frame)
cap.release()
assert fps == 30 and len(frames) == 72
# Same crop throughout for checking the pupil position and lip edges.
tiles = []
for item in sys.argv[1:]:
    side, i = item[0], int(item[1:])
    x = 320 if side == 'A' else 960
    face = frames[i][228:588, x-203:x+203]
    tile = np.full((400, 406, 3), (33, 27, 21), np.uint8)
    tile[2:362] = face
    color = (157, 194, 255) if side == 'A' else (203, 231, 131)
    cv2.putText(tile, f'{side}   {i:02}   /   {i/fps:.3f} s', (12, 387),
                cv2.FONT_HERSHEY_DUPLEX, .58, color, 1, cv2.LINE_AA)
    tiles.append(tile)
assert len(tiles) % 3 == 0
sheet = np.vstack([np.hstack(tiles[i:i+3]) for i in range(0, len(tiles), 3)])
assert cv2.imwrite('alex-rat-close.jpg', sheet, [cv2.IMWRITE_JPEG_QUALITY, 97])
