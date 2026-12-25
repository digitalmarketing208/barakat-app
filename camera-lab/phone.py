"""Turns the master render of one clip into what a given phone's front camera would hand to the browser.
python phone.py <clipdir> <phone> <out.mjpeg> [--fps n]   -> also <out>.json with the camera truth for the scorer
Order: hand shake + lens distortion + rolling shutter + motion blur (one warp per exposure sample) -> light -> auto exposure / white balance -> shot + read noise -> noise reduction, sharpening, tone -> JPEG.
Front-camera streams are NOT mirrored by getUserMedia (the page mirrors them), and arrive already upright in portrait; both are kept that way here."""
import cv2, numpy as np, json, glob, sys, os, math, argparse
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motion as MO
PH = json.load(open(HERE + '/phones.json'))
SC = {  # exposure time s, light level (electrons at white per um^2 for f/2), illuminant as rendered
 'daylight': dict(exp=1 / 110, e=2600), 'indoor': dict(exp=1 / 40, e=700), 'dark': dict(exp=1 / 17, e=90), 'backlight': dict(exp=1 / 200, e=1500)}
def focal(ph): return max(ph['w'], ph['h']) / 34.62 * ph['f35'] * (1.0)
def shake(t, amp=1.):
    """hand-held phone: slow drift + 8-9 Hz tremor (deg roll, normalised shift). Amplitudes are assumptions."""
    a = amp; return (a * (.35 * math.sin(1.7 * t) + .10 * math.sin(2 * math.pi * 8.3 * t)), a * (.0035 * math.sin(1.3 * t + 1) + .0005 * math.sin(2 * math.pi * 8.7 * t)), a * (.0045 * math.sin(.9 * t + 2) + .0006 * math.sin(2 * math.pi * 9.1 * t)))
def norm2px(N, ph, t):
    """normalised pinhole coords (x right, y down) -> phone pixels"""
    r, sx, sy = shake(t); c, s = math.cos(math.radians(r)), math.sin(math.radians(r)); N = np.asarray(N, float)
    x = c * N[..., 0] - s * N[..., 1] + sx; y = s * N[..., 0] + c * N[..., 1] + sy; k = 1 + ph['k1'] * (x * x + y * y); f = focal(ph)
    return np.stack([ph['w'] / 2 + f * x * k, ph['h'] / 2 + f * y * k], -1)
def px2norm(P, ph, t):
    f = focal(ph); P = np.asarray(P, float); xd = (P[..., 0] - ph['w'] / 2) / f; yd = (P[..., 1] - ph['h'] / 2) / f; x, y = xd, yd
    for _ in range(5): k = 1 + ph['k1'] * (x * x + y * y); x, y = xd / k, yd / k
    r, sx, sy = shake(t); c, s = math.cos(math.radians(r)), math.sin(math.radians(r)); x, y = x - sx, y - sy
    return np.stack([c * x + s * y, -s * x + c * y], -1)
lin = (np.arange(256) / 255.) ** 2.2
def load(d):
    T = None; fr = {}
    for f in sorted(glob.glob(d + '/truth_*.json')):
        j = json.load(open(f)); T = T or j
        for r in j['frames']: fr[r['i']] = r
    T['frames'] = [fr[i] for i in sorted(fr) if os.path.exists(f'{d}/{i:04d}.jpg')]; return T
class Src:
    def __init__(s, d, T): s.d, s.T = d, T; s.ts = np.array([r['t'] for r in T['frames']]); s.im = {}; s.fl = {}; s.dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    def img(s, k):
        if k not in s.im:
            if len(s.im) > 5: s.im.pop(min(s.im)) 
            s.im[k] = cv2.imread(f"{s.d}/{s.T['frames'][k]['i']:04d}.jpg")
        return s.im[k]
    def flow(s, k):
        if k not in s.fl:
            if len(s.fl) > 3: s.fl.pop(min(s.fl))
            a, b = (cv2.cvtColor(cv2.resize(s.img(j), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for j in (k, k + 1))
            f = s.dis.calc(a, b, None); g = s.dis.calc(b, a, None); h, w = s.img(k).shape[:2]
            s.fl[k] = tuple(cv2.resize(cv2.GaussianBlur(x, (0, 0), 1.5), (w, h)) * 2 for x in (f, g))
        return s.fl[k]
def grid(ph, T, t):
    yy, xx = np.mgrid[0:ph['h'], 0:ph['w']].astype(np.float32); N = px2norm(np.stack([xx, yy], -1), ph, t); return (N * T['f'] + [T['w'] / 2, T['h'] / 2]).astype(np.float32)
def frame(src, ph, sc, t):
    T = src.T; k = int(np.clip(np.searchsorted(src.ts, t, 'right') - 1, 0, len(src.ts) - 2)); dt = src.ts[k + 1] - src.ts[k]; G = grid(ph, T, t); f, g = src.flow(k)
    fx = cv2.remap(f, G[..., 0], G[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); gx = cv2.remap(g, G[..., 0], G[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    speed = float(np.percentile(np.linalg.norm(fx, axis=2), 97)) / dt; n = int(np.clip(math.ceil(speed * SC[sc]['exp'] / 1.5), 1, 7)); row = ((np.arange(ph['h']) / ph['h'] - .5) * ph['readout_ms'] / 1000)[:, None]
    acc = 0
    for j in range(n):
        u = (t + row + ((j + .5) / n - .5) * SC[sc]['exp'] - src.ts[k]) / dt; u = np.clip(u, 0, 1).astype(np.float32)[..., None]
        A = cv2.remap(src.img(k), G - fx * u, None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101); Bm = cv2.remap(src.img(k + 1), G - gx * (1 - u), None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
        acc = acc + lin[A] * (1 - u) + lin[Bm] * u
    return acc / n
def ae(L):
    """centre-weighted meter: wanted gain, and white-balance gains (grey-world, 65 % strength like a phone that keeps some warmth)"""
    h, w = L.shape[:2]; s = cv2.resize(L, (18, 32), interpolation=cv2.INTER_AREA); wt = np.exp(-(((np.arange(18) - 8.5) / 9) ** 2)[None] - (((np.arange(32) - 14) / 15) ** 2)[:, None])
    y = s @ [.072, .715, .213]; m = (y * wt).sum() / wt.sum(); g = .24 / max(m, 1e-4); hi = np.percentile(y, 97); g = min(g, max(1.9 / max(hi, 1e-4), g * .45)); c = (s * wt[..., None]).sum((0, 1)); c = c[1] / np.maximum(c, 1e-6)
    return np.clip(g, .15, 9), np.clip(c, .5, 2.2) ** .65
def bars(im, i):
    b = [1, 0] + [(i >> k) & 1 for k in range(10)] + [bin(i).count('1') & 1]
    for k, v in enumerate(b): im[0:10, k * 10:k * 10 + 10] = 235 if v else 16
def work(a):
    d, pn, sc, ids, fps, gains = a; ph = PH[pn]; cv2.setNumThreads(1); T = load(d); src = Src(d, T); out = []
    bg = SC[sc]['e'] * ph['px_um'] ** 2 * (2 / ph['fno']) ** 2
    for i in ids:
        t = i / fps; L = frame(src, ph, sc, t); g, wb = gains[i]; rng = np.random.default_rng(i)
        x = L * g; e = bg / g * (3 if sc == 'dark' else 1); vy, vx = np.ogrid[-1:1:ph['h'] * 1j, -.56:.56:ph['w'] * 1j]; x = x * (1 - .16 * (vx * vx + vy * vy))[..., None]
        nz = rng.normal(size=x.shape).astype(np.float32); nz = nz * .75 + cv2.GaussianBlur(nz, (0, 0), 1.0) * .9; x = x + nz * np.sqrt(np.maximum(x, 0) / e + (3.0 / e) ** 2)
        x = x * np.array(wb); x = np.clip(x, 0, None); x = x * (1 + x / 4.) / (1 + x); x = np.clip(x * 1.30, 0, 1) ** (1 / 2.2); u = (x * 255).astype(np.uint8)
        s = ph['nr'] * min(30, 4 + 900 / math.sqrt(e))
        if s > 5: u = cv2.bilateralFilter(u, 5, s * 1.4, 1.6)
        u = np.clip(u.astype(np.float32) * (1 + ph['sharp']) - cv2.GaussianBlur(u, (0, 0), 1.2).astype(np.float32) * ph['sharp'], 0, 255).astype(np.uint8); bars(u, i)
        out.append((i, cv2.imencode('.jpg', u, [1, 90])[1].tobytes()))
    return out
def make(d, pn, out, fps=None, workers=os.cpu_count(), only=None):
    ph = PH[pn]; T = load(d); sc = T['scene']; fps = fps or ph['fps']; n = int(MO.DUR * fps); src = Src(d, T); gains = []; g = wb = None
    for i in range(n):                                          # exposure meter runs with a lag, like a phone
        k = int(np.clip(np.searchsorted(src.ts, i / fps, 'right') - 1, 0, len(src.ts) - 1)); 
        if i % 3 == 0 or g is None: im = src.img(k); G, W_ = ae(lin[cv2.resize(im, (90, 160), interpolation=cv2.INTER_AREA)])
        g = G if g is None else g + (G - g) * .08; wb = W_ if wb is None else wb + (W_ - wb) * .05; gains.append((float(g), np.array(wb).tolist()))
    ids = list(only) if only is not None else list(range(n)); ch = [ids[a:a + 26] for a in range(0, len(ids), 26)]; ims = {}
    with ProcessPoolExecutor(workers) as ex:
        for r in ex.map(work, [(d, pn, sc, c, fps, gains) for c in ch]): ims.update(dict(r))
    with open(out, 'wb') as f:
        for i in ids: f.write(ims[i])
    json.dump(dict(person=T['person'], scene=sc, phone=pn, fps=fps, n=n, head=T['head'], f=focal(ph)), open(out + '.json', 'w')); return ims
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('clip'); a.add_argument('phone'); a.add_argument('out'); a.add_argument('--fps', type=int); a = a.parse_args(); make(a.clip, a.phone, a.out, a.fps)
