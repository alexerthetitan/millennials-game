"""Generate the kitchen's own small textures next to this script (run once with Blender's Python):

blender -b --factory-startup -P tools/rooms/kitchen/textures/make_textures.py

- granite.png  light grey speckled worktop (512 px tile = 0.5 m)
- floral.png   cream upholstery with brown flowers and olive leaves (512 px tile = 0.4 m)
- blind.png    zebra roller blind bands (64 x 256, one tile = 0.5 m of height)
- magnets.png  fridge door photo-magnet collage cropped from Xer's reference frame video-kit3.jpg
"""
import os
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = HERE
REF = '/Volumes/Xer/Millenials/Ress/Art/Apartment/reference-frames/video-kit3.jpg'
rng = np.random.default_rng(19)


def save(name, rgb):
    h, w = rgb.shape[:2]
    px = np.ones((h, w, 4), np.float32)
    px[:, :, :3] = np.clip(rgb, 0, 1)
    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = px[::-1].ravel()          # numpy rows top-down → Blender bottom-up
    img.filepath_raw = os.path.join(OUT, name)
    img.file_format = 'PNG'
    img.save()


def blur(a, r):
    for ax in (0, 1):
        acc = np.zeros_like(a)
        for k in range(-r, r + 1):
            acc += np.roll(a, k, axis=ax)
        a = acc / (2 * r + 1)
    return a


def granite(n=512):
    base = np.full((n, n, 3), .80, np.float32)
    base += (blur(rng.random((n, n)).astype(np.float32), 6)[..., None] - .5) * .25
    for colour, count, size in (((.18, .18, .19), 2600, 2), ((.42, .41, .42), 3500, 2), ((.97, .97, .96), 2200, 2),
                                ((.55, .47, .42), 600, 1), ((.08, .08, .09), 1500, 1)):
        ys, xs = rng.integers(0, n, count), rng.integers(0, n, count)
        for dy in range(size):
            for dx in range(size):
                if rng.random() < .8:
                    base[(ys + dy) % n, (xs + dx) % n] = colour
    save('granite.png', base)


def floral(n=512):
    bg = np.array((.80, .74, .60), np.float32)
    img = np.ones((n, n, 3), np.float32) * bg
    img += (blur(rng.random((n, n)).astype(np.float32), 3)[..., None] - .5) * .08
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)

    def blob(cx, cy, rx, ry, ang, colour):
        dx = (xx - cx + n / 2) % n - n / 2
        dy = (yy - cy + n / 2) % n - n / 2
        c, s = np.cos(ang), np.sin(ang)
        u, v = (dx * c + dy * s) / rx, (-dx * s + dy * c) / ry
        m = np.clip((1 - (u * u + v * v)) * 3, 0, 1)[..., None]
        img[:] = img * (1 - m) + np.array(colour, np.float32) * m

    for k in range(26):
        cx, cy = rng.uniform(0, n, 2)
        size = rng.uniform(26, 42)
        for j in range(5):                          # leaves around the flower
            a = rng.uniform(0, 2 * np.pi)
            blob(cx + np.cos(a) * size * 1.25, cy + np.sin(a) * size * 1.25, size * .55, size * .2, a, (.47, .42, .25))
        dark = rng.choice([(.36, .20, .12), (.45, .26, .15), (.30, .17, .12)])
        for j in range(6):                          # petals
            a = j * np.pi / 3 + rng.uniform(-.2, .2)
            blob(cx + np.cos(a) * size * .5, cy + np.sin(a) * size * .5, size * .5, size * .3, a, dark)
        blob(cx, cy, size * .25, size * .25, 0, (.70, .55, .30))
        for j in range(8):                          # small buds
            bx, by = cx + rng.uniform(-90, 90), cy + rng.uniform(-90, 90)
            blob(bx, by, 9, 6, rng.uniform(0, 3), (.52, .33, .2))
    save('floral.png', img)


def blind(w=64, h=256):
    img = np.ones((h, w, 3), np.float32)
    band = (np.arange(h) // (h // 10)) % 2          # ten 5 cm bands per 0.5 m
    img[:] = np.where(band[:, None, None] == 0, (.95, .95, .94), (.80, .82, .84))
    img += (rng.random((h, w, 1)) - .5) * .02
    save('blind.png', img)


def magnets():
    src = bpy.data.images.load(REF)
    w, h = src.size
    px = np.array(src.pixels[:], np.float32).reshape(h, w, 4)[::-1, :, :3]   # top-down
    front = px[268:770, 0:168]
    collage = np.concatenate([front, front[:, ::-1]], axis=1)
    hh, ww = collage.shape[:2]
    # nearest resize to 320 x 512
    ys = (np.arange(512) * hh / 512).astype(int)
    xs = (np.arange(320) * ww / 320).astype(int)
    save('magnets.png', collage[ys][:, xs])


os.makedirs(OUT, exist_ok=True)
granite(); floral(); blind(); magnets()
print('textures written to', OUT)
