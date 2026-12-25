# M-116: what the sound tools share. Runs with Blender's own Python (it has numpy): files in and out through ffmpeg, 48 kHz floats.
import subprocess, numpy as np
R = 48000
db = lambda d: 10 ** (d / 20)
def read(path, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    return x if ch == 1 else x.reshape(-1, ch)
def write(path, x, kbps, codec='aac'):
    x = np.asarray(x, np.float32); ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', str(ch), '-i', '-', '-c:a', codec, '-b:a', f'{kbps}k', '-movflags', '+faststart', path], input=x.tobytes(), check=True)
def loud(x):  # the loudest 100 ms, dBFS
    p = x ** 2 if x.ndim == 1 else (x ** 2).mean(1)
    c = np.cumsum(np.r_[0, p]); w = min(4800, len(p))
    return 10 * np.log10(((c[w:] - c[:-w]) / w).max() + 1e-12)
def rms(x): return 10 * np.log10((x ** 2).mean() + 1e-12)
def peak(x): return 20 * np.log10(np.abs(x).max() + 1e-9)
def at(x, d): return x * db(d - loud(x))
def fade(x, i=.005, o=.03):
    x = x.copy(); a, b = max(1, int(i * R)), max(1, int(o * R)); s = (slice(None),) + (None,) * (x.ndim - 1)
    x[:a] *= np.linspace(0, 1, a)[s]; x[-b:] *= np.linspace(1, 0, b)[s]
    return x
def band(x, lo=0, hi=1e9, order=2):  # Butterworth curves, zero phase
    n = len(x); f = np.fft.rfftfreq(2 * n, 1 / R); f[0] = 1e-6
    h = 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    if lo: h = h / np.sqrt(1 + (lo / f) ** (2 * order))
    return np.fft.irfft(np.fft.rfft(x, 2 * n, axis=0) * (h if x.ndim == 1 else h[:, None]), 2 * n, axis=0)[:n]
def rate(x, k):  # tape speed, under 1 slower and lower
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)
def warm(x, k=4):  # overtones, so that a small speaker carries a low sound
    x = x / np.abs(x).max(); return x * .5 + band(np.tanh(x * k), 220) * 1.1
def add(*parts):
    y = np.zeros(max(int(o * R) + len(x) for x, o in parts))
    for x, o in parts: i = int(o * R); y[i:i + len(x)] += x
    return y
