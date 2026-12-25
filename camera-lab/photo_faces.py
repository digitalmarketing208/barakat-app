"""Photoreal GENERATED faces (store model photos that already wear glasses, and the app's six fictional test photos): no mm truth, judged by eye only.
Pictures stay on this machine: never committed, never uploaded. python photo_faces.py <outdir> <img>..."""
import sys, os, json, math, cv2, numpy as np, phone, web_run
def clip(f, out, ph, n=36):
    im = cv2.imread(f); h, w = im.shape[:2]; W, H = ph['w'], ph['h']; ims = []; rng = np.random.default_rng(1)
    k = max(W / w, .62 * H / h); 
    for i in range(n):
        t = i / 12; M = cv2.getRotationMatrix2D((w / 2, h * .42), 2.5 * math.sin(2 * t), k * (1 + .06 * math.sin(1.3 * t))); M[:, 2] += [W / 2 - w / 2 + 8 * math.sin(3 * t), H * .45 - h * .42]
        u = cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); u += rng.normal(size=u.shape) * 3.5; u = np.clip(u, 0, 255).astype(np.uint8); phone.bars(u, i); ims.append(cv2.imencode('.jpg', u, [1, 90])[1].tobytes())
    open(out, 'wb').write(b''.join(ims)); json.dump(dict(person=os.path.basename(f), scene='photo', phone='galaxy_s24', fps=12, n=n, head={}), open(out + '.json', 'w'))
if __name__ == '__main__':
    o = sys.argv[1]; os.makedirs(o, exist_ok=True); ph = dict(phone.PH['galaxy_s24']); web_run.PH['galaxy_s24']['rate'] = 12; web_run.SHOT[:] = [2.6]; S = []
    for f in sys.argv[2:]:
        n = os.path.basename(f)[:-4]; clip(f, f'{o}/{n}.mjpeg', ph); os.makedirs(f'{o}/{n}', exist_ok=True); r = web_run.lock(f'{o}/{n}.mjpeg', os.environ.get('H', 'monaco-lite-ml1427-96-eyeglasses'), f'{o}/{n}.json', f'{o}/{n}')
        d = [x for x in r['det'] if x['fit']]; print(n, len(d), '/', len(r['det']), d and dict(pd=round(d[-1]['fit']['pd'], 1), yaw=round(d[-1]['fit']['y']), flags=d[-1]['fit']['fl'])); i = cv2.imread(f'{o}/{n}/02.6.jpg'); S.append(cv2.resize(i, (360, 780)))
    while len(S) % 6: S.append(np.zeros_like(S[0]))
    cv2.imwrite(o + '/sheet.jpg', np.vstack([np.hstack(S[i:i + 6]) for i in range(0, len(S), 6)]))
