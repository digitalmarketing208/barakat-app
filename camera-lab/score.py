"""Scores one browser run against the known truth. Everything is measured by shooting a ray from the camera through the DRAWN point and meeting the
plane where a real frame would sit (z = max(15 mm, nose root + 2 mm) in head axes), so results are millimetres on the head, free of perspective."""
import json, numpy as np, re, math, sys, motion as MO, phone as PN
PH = PN.PH; EARS = json.load(open(__file__.rsplit('/', 1)[0] + '/ears.json' if '/' in __file__ else 'ears.json'))   # where an arm rests: root of the upper ear, from the mesh
LIM = dict(width=3., centre=2., bridge=2., tilt=1., ear=12., jitter=.5, lag=100., lost=2., back=500.)   # first five: PLAN.md rig limits, not loosened. Last four: this lab's own limits for live video.
BAND = (-8.5, 2.)           # allowed bridge underside against the deepest point of the nose root: rig_eval.py allows landmark 6 (8 mm below it) - 0.5 mm up to 2 mm above landmark 168
def quad(m, w, h):
    v = [float(x) for x in re.findall(r'[-\d.e]+', m.split('(')[1])]; M = np.array(v).reshape(4, 4).T; H = M[np.ix_([0, 1, 3], [0, 1, 3])]; return H
def apply(H, P): q = np.c_[P, np.ones(len(P))] @ H.T; return q[:, :2] / q[:, 2:]
def ontoplane(px, ph, t, q, z):
    """phone pixels -> head-axes mm on the plane z"""
    N = PN.px2norm(np.atleast_2d(px), ph, t); pos, A = MO.cam_axes(q); D = np.stack([N[:, 0], -N[:, 1], -np.ones(len(N))], 1) @ A
    R = MO.rot(q['yaw'], q['pitch'], q['roll']); o = (pos - MO.PIVOT - [q['sx'], q['sy'], 0]) @ R + MO.PIVOT; d = D @ R; s = (z - o[2]) / d[:, 2]; return o + d * s[:, None]
def px_of(P, ph, t, q): return PN.norm2px(MO.project(MO.head_world(P, q), q), ph, t)
def pupils(h, q):
    """where the pupils are: the eyes keep looking at the phone while the head turns (same rule as render.place)"""
    R = MO.rot(q['yaw'], q['pitch'], q['roll']); off = MO.PIVOT - R @ MO.PIVOT + [q['sx'], q['sy'], 0]; pos, _ = MO.cam_axes(q); out = []
    for s in 'rl':
        c = np.array(h['eye'][s]); g = R.T @ (pos - R @ c - off); g /= np.linalg.norm(g); y = np.clip(math.atan2(g[0], g[2]), -.5585, .5585); p = np.clip(-math.asin(np.clip(g[1], -1, 1)), -.5585, .5585)
        cy, sy, cp, sp = math.cos(y), math.sin(y), math.cos(p), math.sin(p); out.append(c + np.array([sy * cp, -sp, cy * cp]) * math.sqrt(h['eye']['rad'] ** 2 - (h['iris'] / 2) ** 2))
    return np.array(out)
def rows(r):
    ph = PH[r['meta']['phone']]; h = r['meta']['head']; s = r['spec']; fps = r['meta']['fps']; z = max(15., h['sellion'][2] + 2); out = []
    w, H_ = s['w'], s['h']; cx, cy = s['cxFrac'] * w, s['cyFrac'] * H_; ppm = w / s['widthMm']; P = np.array([[0, cy], [w, cy], [cx, cy], [cx, cy - s['bridgeUnderMm'] * ppm]])
    for d in r['det']:
        if d['id'] < 0: continue
        t = d['id'] / fps; q = MO.pose(t); o = dict(t=t, id=d['id'], seg=MO.seg(t), n=d['n'], on=bool(d['d'] and d['d']['o'] > .5), dt=d['dt'], q=q); X = px_of([[0, 0, z]], ph, t, q)[0]; o['inview'] = bool(60 < X[0] < ph['w'] - 60 and 60 < X[1] < ph['h'] - 60)
        o['seat_px'] = X
        if o['on'] and d['d']['m'].startswith('matrix3d'):
            D = apply(quad(d['d']['m'], w, H_), P); M = ontoplane(D, ph, t, q, z); o['px'] = D[2]; e = M[1] - M[0]
            o['width'] = (np.linalg.norm(e) / s['widthMm'] - 1) * 100; o['cx'] = M[2][0] - s.get('centreOffMm', 0) * 0; o['cy'] = M[2][1]; b = M[3][1] - h['sellion'][1]; o['bridge_raw'] = b; o['bridge'] = min(0, b - BAND[0]) + max(0, b - BAND[1]); o['tilt'] = math.degrees(math.atan2(e[1], e[0]))
            f = d.get('fit')
            if f: o['pd'] = f['pd']; o['pose'] = (f['y'], f['p'], f['r'])
            if abs(q['yaw']) > 15:
                far = 'l' if q['yaw'] < 0 else 'r'; near = 'r' if far == 'l' else 'l'        # image side that turns away
                # head turned to image right (+yaw): the image-right arm is the far one
                fa, na = d['d'][far], d['d'][near]; o['far_hidden'] = bool(fa and (fa['o'] < .1 or fa['clip'])); o['near_drawn'] = bool(na and na['o'] > .5)
                if na and na['tr']:
                    tr = re.findall(r'-?[\d.]+', na['tr']); a = math.radians(float(tr[2])); end = np.array([float(tr[0]) + na['w'] * math.cos(a), float(tr[1]) + na['w'] * math.sin(a)])
                    e_ = EARS[r['meta']['person']]; ear = np.array([e_['x'] * (1 if near == 'r' else -1), e_['y'], e_['z']]); E = px_of([ear], ph, t, q)[0]; C = MO.to_cam(MO.head_world([ear], q), q)[0]; o['ear'] = float(np.linalg.norm(end - E) / (PN.focal(ph) / -C[2]))
            if d.get('lm'):
                L = np.array(d['lm']) * [ph['w'], ph['h']]; ir = np.mean([np.linalg.norm(L[b] - L[b + 2]) for b in (1, 6)]); 
                pt = px_of(pupils(h, q), ph, t, q); o['iris_px'] = ir; o['iris_true'] = h['iris'] * PN.focal(ph) / q['dist']; o['pupil_err_mm'] = float(np.mean([min(np.linalg.norm(L[i] - g) for g in pt) for i in (0, 5)]) / (PN.focal(ph) / q['dist']))
        out.append(o)
    return out
med = lambda v: float(np.median(v)) if len(v) else float('nan'); p95 = lambda v: float(np.percentile(np.abs(v), 95)) if len(v) else float('nan')
def summary(r):
    R = rows(r); h = r['meta']['head']; m = {}; fps = r['meta']['fps']; g = lambda k, S, f=lambda o: True: [o[k] for o in R if k in o and o['seg'] in S and f(o)]
    late = lambda o: o['t'] > 1.5; st = ('still',); mv = ('turn', 'nod', 'tilt', 'closer')
    m['width'] = med(g('width', st, late)); m['pd_est'] = med(g('pd', st, late)); P_ = pupils(h, MO.pose(2.)); m['pd_true'] = float(P_[1][0] - P_[0][0]); k = m['pd_est'] / m['pd_true']   # near PD: the eyes converge on the phone
    m['scale_err'] = (1 / k - 1) * 100                      # size error that comes from reading the iris (the face's mm scale)
    m['draw_err'] = ((1 + m['width'] / 100) * k - 1) * 100  # what is left: the drawing maths
    m['iris_err'] = med([(a / b - 1) * 100 for a, b in zip(g('iris_px', st, late), g('iris_true', st, late))]); m['iris_person'] = (h['iris'] / 11.7 - 1) * 100
    m['centre'] = med(g('cx', st, late)); m['centre_move'] = p95(g('cx', mv)); m['bridge'] = med(g('bridge', st, late)); m['bridge_raw'] = med(g('bridge_raw', st, late)); m['tilt'] = med(g('tilt', st, late)); m['tilt_move'] = p95(g('tilt', ('tilt', 'nod')))
    m['width_move'] = p95([x - m['width'] for x in g('width', ('turn', 'closer'))])
    e = np.array([(o['cx'], o['cy']) for o in R if 'cx' in o and o['seg'] == 'still' and o['t'] > 1.5]); m['jitter'] = float(np.sqrt((np.diff(e, axis=0) ** 2).sum(1).mean() / 2)) if len(e) > 3 else float('nan')
    # lag: the delay that best explains the drawn centre from the true path while turning and nodding
    T = np.array([o['t'] for o in R if 'px' in o and o['seg'] in ('turn', 'nod')]); 
    if len(T) > 10:
        D = np.array([o['px'] for o in R if 'px' in o and o['seg'] in ('turn', 'nod')]); ph = PH[r['meta']['phone']]; zf = max(15., h['sellion'][2] + 2); best = []
        for L in np.arange(-.05, .4, .01):
            X = np.array([px_of([[m['centre'], med(g('cy', st, late)), zf]], ph, t, MO.pose(max(0, t - L)))[0] for t in T]); X = X - D; best.append((np.sqrt(((X - np.median(X, 0)) ** 2).sum(1).mean()), L))
        m['lag'] = min(best)[1] * 1000
    vis = [o for o in R if o['inview'] and o['seg'] in ('still',) + mv]; m['lost'] = 100 * np.mean([not o['on'] for o in vis if o['t'] > .5]) if vis else 100.
    cov = [o for o in R if o['seg'] == 'cover' and 1 <= o['q']['hand'] <= 1.05]; m['cover_on'] = 100 * np.mean([o['on'] for o in cov]) if cov else float('nan')
    out = [o for o in R if 20.1 < o['t'] < 20.9]; m['gone_hidden'] = bool(out) and not any(o['on'] for o in out if o['t'] > 20.5)
    a = [o for o in R if o['t'] > 21.0 and o['inview']]; b = [o for o in a if o['on']]; m['back'] = (b[0]['t'] - a[0]['t']) * 1000 if a and b else float('nan')
    fh = g('far_hidden', ('turn',)); m['far_hidden'] = 100 * np.mean(fh) if fh else float('nan'); m['ear'] = med(g('ear', ('turn',)))
    m['closed'] = r.get('live_after_close') == 0; m['n'] = len(R); m['pupil_mm'] = med(g('pupil_err_mm', st, late))
    t20 = lambda o: 15 <= abs(o['q']['yaw']) <= 25; m['slide20'] = med(np.abs(g('cx', ('turn',), t20))); sc_ = 1 + m['scale_err'] / 100
    m['size20'] = med([((1 + w / 100) / sc_ - 1) * 100 for w in g('width', ('turn',), t20)]); m['size_closer'] = p95([((1 + w / 100) / sc_ - 1) * 100 for w in g('width', ('closer',))])   # iris error taken out
    t30 = lambda o: abs(o['q']['yaw']) > 27; m['slide30'] = med(np.abs(g('cx', ('turn',), t30))); m['size30'] = med([((1 + w / 100) / sc_ - 1) * 100 for w in g('width', ('turn',), t30)]); cy0 = med(g('cy', st, late)); m['nod_y'] = p95([v - cy0 for v in g('cy', ('nod',))])   # added for engine v5, not in the pass checks
    c = dict(slide20=m['slide20'] <= LIM['centre'], size20=abs(m['size20']) <= LIM['width'], size_closer=m['size_closer'] <= LIM['width'], width=abs(m['width']) <= LIM['width'], centre=abs(m['centre']) <= LIM['centre'], bridge=abs(m['bridge']) <= LIM['bridge'], tilt=abs(m['tilt']) <= LIM['tilt'], jitter=m['jitter'] <= LIM['jitter'], lag=m.get('lag', 999) <= LIM['lag'], lost=m['lost'] <= LIM['lost'], back=m['back'] <= LIM['back'], gone=m['gone_hidden'], far=m['far_hidden'] >= 99, ear=m['ear'] <= LIM['ear'], closed=m['closed'])
    m['checks'] = {k: bool(v) for k, v in c.items()}; m['draw_ok'] = abs(m['draw_err']) <= LIM['width']; m['still_ok'] = bool(m['draw_ok'] and all(c[k] for k in ('centre', 'bridge', 'tilt', 'jitter', 'lost', 'gone', 'back', 'closed'))); m['fails'] = [k for k, v in c.items() if not v]; return m, R
if __name__ == '__main__':
    for f in sys.argv[1:]:
        r = json.load(open(f)); m, _ = summary(r); print(r['meta']['person'], r['meta']['scene'], r['meta']['phone'], r['handle'], {k: (round(float(v), 2) if isinstance(v, float) else v) for k, v in m.items() if k != 'checks'})
