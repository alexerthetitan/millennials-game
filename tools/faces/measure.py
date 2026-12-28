"""Measure Alex and the actor in the same units. Run in MAIN/logs/m174."""
import base64
import json
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision

cv2.setNumThreads(1)


def tracker(video=False):
    mode = vision.RunningMode.VIDEO if video else vision.RunningMode.IMAGE
    return vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path='face_landmarker.task'),
        running_mode=mode, num_faces=1, min_face_detection_confidence=.4,
        output_face_blendshapes=True, output_facial_transformation_matrixes=True))


def measure(detector, bgr, ms=None):
    image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    result = detector.detect(image) if ms is None else detector.detect_for_video(image, ms)
    if not result.face_landmarks:
        return None
    h, w = bgr.shape[:2]
    points = np.array([(p.x*w, -p.y*h, -p.z*w) for p in result.face_landmarks[0]])
    rotation = result.facial_transformation_matrixes[0][:3, :3].astype(float)
    rotation /= np.linalg.norm(rotation, axis=0)
    # Remove rigid motion and scale by outer canthi. Never export the landmark cloud.
    local = (points - (points[33] + points[263])/2) @ rotation
    local /= np.linalg.norm(local[33] - local[263])
    x, y = local[:, :2].T
    y -= y[[33, 133, 362, 263]].mean()

    def eye(a, b, top, bottom, iris):
        width = np.linalg.norm(local[a] - local[b])
        offset = (local[iris] - (local[a] + local[b])/2) / width
        return (y[top] - y[bottom])/width, offset[0], -offset[1]

    right, rx, ry = eye(33, 133, 159, 145, 468)
    left, lx, ly = eye(263, 362, 386, 374, 473)
    scores = {c.category_name: c.score for c in result.face_blendshapes[0]}
    return dict(cx=points[1, 0], cy=-points[1, 1], size=np.ptp(points[:, 0]),
                pitch=np.degrees(np.arcsin(-rotation[1, 2])),
                yaw=np.degrees(np.arctan2(rotation[0, 2], rotation[2, 2])),
                roll=np.degrees(np.arctan2(rotation[1, 0], rotation[1, 1])),
                inner=y[[55, 107, 285, 336]].mean(), outer=y[[70, 63, 300, 293]].mean(),
                corner=y[[61, 291]].mean(), width=x[291]-x[61], gap=y[13]-y[14],
                chin=y[152], jaw=scores['jawOpen'], brow=scores['browInnerUp'],
                blink=(scores['eyeBlinkLeft']+scores['eyeBlinkRight'])/2,
                left=left, right=right, gx=(lx+rx)/2, gy=(ly+ry)/2)


def calibrate():
    tiles, response = [], {}
    with tracker() as detector:
        for name, encoded in json.loads(Path('calibration.json').read_text()).items():
            frame = cv2.imdecode(np.frombuffer(base64.b64decode(encoded), np.uint8), 1)
            response[name] = measure(detector, frame)
            tile = cv2.resize(frame, (240, 240), interpolation=cv2.INTER_AREA)
            cv2.putText(tile, name, (6, 228), cv2.FONT_HERSHEY_SIMPLEX, .48, (255, 255, 255), 1, cv2.LINE_AA)
            tiles.append(tile)
    cv2.imwrite('shapes.jpg', np.vstack([np.hstack(tiles[i:i+5]) for i in range(0, 25, 5)]))
    assert len(response) == 25 and all(response.values()), [n for n, r in response.items() if not r]
    Path('response.json').write_text(json.dumps(response, indent=2))
    keys = list(response['neutral'])[6:]
    print(' '*16, ' '.join(k.rjust(6) for k in keys))
    for name, row in response.items():
        print(name.ljust(16), ' '.join(f"{row[k]-response['neutral'][k]:6.3f}" for k in keys))


if __name__ == '__main__':
    calibrate()
