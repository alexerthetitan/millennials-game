"""Own tileable PBR detail sets for materials that are one flat colour (M-021 step 2).

blender -b --factory-startup -P tools/textures/detail.py            (Blender's Python has numpy)

Writes tools/textures/own/detail/<kind>_{diff,nor_gl,rough}.png, 1024 px, seamless (built from periodic FFT noise).
`diff` is a near-white albedo with a little low-contrast variation: lib.pbr(kind=...) multiplies it by the
object's colour (the glTF exporter turns that into baseColorFactor), so one set serves every colour of a kind
and the download stays small. `rough` is the kind's roughness with variation; `nor_gl` an OpenGL normal map.
All procedural, made here: no third-party content (licence: same as the repo)."""
import os
import numpy as np
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'own', 'detail')
N = 1024
TILE = 0.5  # metres per tile: world_uv() gives UVs in metres, lib.pbr scales the mapping to this


def noise(seed, lo, hi, aniso=1.0):
    """Periodic band-limited noise in [−1, 1]: white noise filtered in the frequency domain (wavelengths lo..hi
    texels). aniso > 1 stretches it along x (brushed metal)."""
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.standard_normal((N, N)))
    fy = np.fft.fftfreq(N)[:, None]
    fx = np.fft.fftfreq(N)[None, :] * aniso
    r = np.sqrt(fx * fx + fy * fy) + 1e-9
    band = (r >= 1 / hi) & (r <= 1 / lo)
    n = np.real(np.fft.ifft2(f * band))
    return n / (np.abs(n).max() + 1e-9)


def weave(period=8):  # must divide 1024 (and period // 2 too) or the tile has a seam
    """Plain-weave height: alternating over/under threads, period in texels."""
    y, x = np.mgrid[0:N, 0:N]
    a = np.sin(2 * np.pi * x / period) * 0.5 + 0.5
    b = np.sin(2 * np.pi * y / period) * 0.5 + 0.5
    checker = ((x // (period // 2) + y // (period // 2)) % 2).astype(np.float32)
    return checker * a + (1 - checker) * b


def normal_from(height, strength):
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strength
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * strength
    # Blender stores rows bottom-up, so gy is d(height)/dv; OpenGL (glTF) normal = (-dh/du, -dh/dv, 1).
    n = np.stack([-gx, -gy, np.ones_like(height)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


# kind: (albedo variation, roughness mean, roughness variation, height fn, normal strength)
KINDS = {
    'plastic_matte': lambda: (noise(1, 2, 40) * .03, .62, noise(2, 3, 60) * .06, noise(3, 1.5, 6) * .5, 2.0),
    'plastic_gloss': lambda: (noise(4, 2, 40) * .02, .28, noise(5, 4, 120) * .05, noise(6, 8, 60) * .4, .8),
    'painted': lambda: (noise(7, 3, 200) * .035, .55, noise(8, 4, 200) * .08, noise(9, 3, 18) * .6, 1.4),
    'ceramic': lambda: (noise(10, 20, 400) * .015, .1, noise(11, 20, 300) * .03, noise(12, 40, 300) * .5, .5),
    'metal_brushed': lambda: (noise(13, 1, 30, 12) * .05, .34, noise(14, 1, 30, 12) * .09, noise(15, 1, 8, 12) * .4, 1.2),
    'rubber': lambda: (noise(16, 2, 60) * .04, .85, noise(17, 2, 40) * .05, noise(18, 1, 4) * .6, 2.5),
    'paper': lambda: (noise(19, 1, 30) * .05, .82, noise(20, 2, 40) * .05, noise(21, 1, 5, 3) * .6, 1.5),
    'cardboard': lambda: (noise(22, 2, 80) * .08, .88, noise(23, 2, 60) * .05, noise(24, 1, 6) * .7, 2.0),
    'fabric': lambda: (noise(25, 4, 150) * .06 + (weave() - .5) * .06, .9, noise(26, 3, 80) * .04, weave() + noise(27, 1, 3) * .3, 3.5),
    'leather': lambda: (noise(28, 6, 150) * .06, .5, noise(29, 3, 20) * .12, -np.abs(noise(30, 3, 14)) * .8, 3.0),
    'glass': lambda: (noise(31, 50, 500) * .005, .05, noise(32, 30, 300) * .02, noise(33, 60, 400) * .3, .3),
}


def save(path, rgb, colour=True):
    img = bpy.data.images.new(os.path.basename(path), N, N, alpha=False)
    if not colour:
        img.colorspace_settings.name = 'Non-Color'
    rgba = np.concatenate([np.clip(rgb, 0, 1), np.ones((N, N, 1), np.float32)], -1).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def main():
    os.makedirs(OUT, exist_ok=True)
    for kind, make in KINDS.items():
        dalb, rmean, dr, height, strength = make()
        albedo = np.clip(.97 + dalb, 0, 1)            # near-white, multiplied by the object's colour
        diff = np.repeat(albedo[..., None], 3, -1)
        # Stored as sRGB, so the near-white multiplier is ~1 in linear: the object's colour stays what it was.
        save(os.path.join(OUT, f'{kind}_diff.png'), diff ** (1 / 2.2))
        rough = np.clip(rmean + dr, .02, 1)
        save(os.path.join(OUT, f'{kind}_rough.png'), np.repeat(rough[..., None], 3, -1), colour=False)
        save(os.path.join(OUT, f'{kind}_nor_gl.png'), normal_from(height, strength), colour=False)
        print('detail', kind)


main()
