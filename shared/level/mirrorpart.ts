// M-203: a mirror's picture is the whole mirrored view, and the glass shows a small part of it. Which part, and the projection for it alone.
import { Box3, Matrix4, Vector3, Vector4, type BufferGeometry, type Camera } from 'three';

/** Pixels round the glass: the picture is read between pixels. */
const ROOM = 2;
/** The four corners of a flat glass, in its own space. */
export function cornersOf(shape: BufferGeometry) {
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox ?? new Box3();
  return [[min.x, min.y], [max.x, min.y], [min.x, max.y], [max.x, max.y]].map(([x, y]) => new Vector3(x, y, (min.z + max.z) / 2));
}

const at = new Vector4(), toClip = new Matrix4();
/** `eye`: the mirrored camera, ready to draw a picture of `width` by `height`. In whole pixels from the lower left corner; `crop` goes
 *  before its projection. Undefined: the glass reaches behind the eye, or fills the picture anyway. */
export function mirrorPart(corners: readonly Vector3[], glass: Matrix4, eye: Camera, width: number, height: number) {
  toClip.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).multiply(glass);
  let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
  for (const corner of corners) {
    at.set(corner.x, corner.y, corner.z, 1).applyMatrix4(toClip);
    if (at.w < 1e-3) return undefined;
    left = Math.min(left, at.x / at.w); right = Math.max(right, at.x / at.w);
    low = Math.min(low, at.y / at.w); high = Math.max(high, at.y / at.w);
  }
  const pixel = (n: number, size: number) => Math.max(0, Math.min(size, (n + 1) / 2 * size));
  const x = Math.max(0, Math.floor(pixel(left, width)) - ROOM), x1 = Math.min(width, Math.ceil(pixel(right, width)) + ROOM);
  const y = Math.max(0, Math.floor(pixel(low, height)) - ROOM), y1 = Math.min(height, Math.ceil(pixel(high, height)) + ROOM);
  const w = x1 - x, h = y1 - y;
  if (w < 1 || h < 1 || w === width && h === height) return undefined;
  const sx = width / w, sy = height / h;
  // From the whole picture's -1..1 to the part's.
  const crop = new Matrix4().set(sx, 0, 0, sx - 1 - 2 * x / w, 0, sy, 0, sy - 1 - 2 * y / h, 0, 0, 1, 0, 0, 0, 0, 1);
  return { x, y, w, h, crop };
}
