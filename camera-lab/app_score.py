"""The app's size path on the same faces, with the app's own fit3d.ts. ML Kit is NOT run here: its eye points are taken as perfect, so real errors can only be larger.
iPhone app: no native iris module (Android only) -> assumed PD 63 mm (54 for kids' frames). Android app: PD from iris stills (the engine's PD reading of the same run)."""
import json, glob, sys, subprocess, numpy as np, score as S, motion as MO, phone as PN, math, os
def go(files, out):
    cases = []; keys = []
    for f in files:
        r = json.load(open(f)); m, _ = S.summary(r); ph = PN.PH[r['meta']['phone']]; h = r['meta']['head']; kid = r['meta']['person'].startswith('kid')
        for path in ('ios', 'android'):
            if ph['os'] != path: continue
            for t in (2.5, 6.2, 7.8, 18.0):
                q = MO.pose(t); P = S.px_of(S.pupils(h, q), ph, t, q); n = S.px_of([h['nose_tip']], ph, t, q)[0]; W = h['face_w'] / 2; e = S.px_of([[-W, 0, -45], [W, 0, -45]], ph, t, q)
                cases.append(dict(eyes=[dict(x=a[0], y=a[1]) for a in P.tolist()], nose=dict(x=n[0], y=n[1]), faceW=float(np.linalg.norm(e[1] - e[0]) * 1.02), yaw=q['yaw'], w=ph['w'], h=ph['h'], pd=m['pd_est'] if path == 'android' else None, kids=kid, spec=r['spec'])); keys.append((r['meta']['person'], r['meta']['scene'], r['meta']['phone'], path, t, h, r['spec'], m['pd_true']))
    json.dump(cases, open('/tmp/lab_cases.json', 'w')); subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'app_path.mjs'), '/tmp/lab_cases.json', '/tmp/lab_out.json'], check=True); L = json.load(open('/tmp/lab_out.json')); rows = []
    for k, l in zip(keys, L):
        p, sc, pn, path, t, h, s, pdt = k; ph = PN.PH[pn]; q = MO.pose(t); a = l['a']; z = max(15., h['sellion'][2] + 2); c, sn = math.cos(math.radians(a['rotDeg'])), math.sin(math.radians(a['rotDeg'])); wv = np.array([c, sn]) * a['width'] * a['scaleX'] / 2; hv = np.array([-sn, c]) * a['height']; C = np.array([a['cx'], a['cy']])
        O = C + hv * (s['cyFrac'] - .5 - s['bridgeUnderMm'] / s['heightMm']) + 2 * wv * (s['cxFrac'] - .5); D = np.array([C - wv, C + wv, O]); M = S.ontoplane(D, ph, t, q, z); e = M[1] - M[0]; b = M[2][1] - h['sellion'][1]
        rows.append(dict(person=p, scene=sc, phone=pn, path=path, t=t, seg=MO.seg(t), width=(np.linalg.norm(e) / s['widthMm'] - 1) * 100, scale_err=(pdt / l['pd'] - 1) * 100, pd=l['pd'], pd_true=pdt, centre=M[2][0], bridge=min(0, b - S.BAND[0]) + max(0, b - S.BAND[1]), tilt=math.degrees(math.atan2(e[1], e[0]))))
    json.dump(rows, open(out, 'w'), default=float); return rows
if __name__ == '__main__':
    for r in go(sys.argv[2:], sys.argv[1]): print({k: (round(float(v), 1) if isinstance(v, float) else v) for k, v in r.items()})
