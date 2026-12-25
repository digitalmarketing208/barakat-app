"""python aggregate.py <dir with run json files> <outdir>: results.csv, summary.json, contact sheets"""
import json, glob, sys, os, csv, numpy as np, cv2, score as S, phone as PN, people as PP
src, out = sys.argv[1:3]; os.makedirs(out + '/sheets', exist_ok=True); R = []; seen = set()
for f in sorted(glob.glob(src + '/**/*.json', recursive=True)):
    if f.endswith(('.score.json', '.real.json')): continue
    r = json.load(open(f))
    if r.get('mode') != 'lock-step' or not r['meta'].get('head'): continue
    k = (r['meta']['person'], r['meta']['scene'], r['meta']['phone'], r['handle'], r['engine'])
    if k in seen: continue
    seen.add(k)
    try: m, _ = S.summary(r)
    except Exception as e: print('score failed', k, e); m = dict(checks={}, fails=['no-result'], n=len(r['det']))
    wearer = 'wearer' in k[0]; flagged = any(d.get('fit') and 'iris-asymmetry' in (d['fit']['fl'] or []) for d in r['det'][:60]); m['wearer_warned'] = flagged if wearer else ''
    if wearer and not flagged: m['fails'].append('no-glasses-hint')
    R.append(dict(zip(('person', 'scene', 'phone', 'frame', 'engine'), k), **{c: m.get(c, '') for c in ('width', 'scale_err', 'draw_err', 'pd_est', 'pd_true', 'iris_person', 'centre', 'centre_move', 'bridge_raw', 'bridge', 'tilt', 'slide20', 'slide30', 'size30', 'nod_y', 'size20', 'size_closer', 'tilt_move', 'jitter', 'lag', 'lost', 'back', 'gone_hidden', 'far_hidden', 'ear', 'cover_on', 'width_move', 'closed', 'wearer_warned', 'n')}, fails=' '.join(m['fails']), passed=not m['fails'], still_front_pass_without_iris_size=bool(m.get('still_ok')) and 'no-glasses-hint' not in m['fails'], _d=os.path.join(os.path.dirname(f), 'shots', os.path.basename(f)[:-5])))
cols = [c for c in R[0] if c[0] != '_']
with open(out + '/results.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['target', 'where_it_ran'] + cols)
    for r in R: w.writerow(['website', 'headless Chrome, lock-step simulated camera'] + [round(r[c], 2) if isinstance(r[c], (float, np.floating)) else r[c] for c in cols])
    for g in glob.glob(out + '/app_path.json'):
        for a in json.load(open(g)):
            if a['seg'] != 'still': continue
            w.writerow(['app ' + a['path'], "app's fit code only, perfect eye points"] + [{'person': a['person'], 'scene': a['scene'], 'phone': a['phone'], 'width': round(a['width'], 2), 'scale_err': round(a['scale_err'], 2), 'draw_err': round(((1 + a['width'] / 100) / (1 + a['scale_err'] / 100) - 1) * 100, 2), 'pd_est': a['pd'], 'pd_true': round(a['pd_true'], 1), 'centre': round(a['centre'], 2), 'bridge': round(a['bridge'], 2), 'tilt': round(a['tilt'], 2), 'passed': abs(a['width']) <= 3 and abs(a['bridge']) <= 2}.get(c, '') for c in cols])
def tab(key):
    o = {}
    for v in dict.fromkeys(r[key] for r in R):
        q = [r for r in R if r[key] == v]; g = lambda c: [float(r[c]) for r in q if r[c] != '' and r[c] == r[c]]
        o[v] = dict(runs=len(q), passed=sum(r['passed'] for r in q), without_iris=sum(r['still_front_pass_without_iris_size'] for r in q), width_mean=float(np.mean(np.abs(g('width')))), width_p95=float(np.percentile(np.abs(g('width')), 95)), scale=float(np.mean(np.abs(g('scale_err')))), draw=float(np.mean(np.abs(g('draw_err')))), draw_max=float(np.max(np.abs(g('draw_err')))), jitter=float(np.median(g('jitter'))), lag=float(np.median(g('lag'))), lost=float(np.max(g('lost'))), centre_move=float(np.median(g('centre_move'))), ear=float(np.median(g('ear'))), slide20=float(np.median(g('slide20'))), slide30=float(np.median(g('slide30'))), slide30_max=float(np.max(g('slide30'))), size30=float(np.median(np.abs(g('size30')))), nod_y=float(np.median(g('nod_y'))), size_closer=float(np.median(g('size_closer'))))
    return o
fc = {}
for r in R:
    for x in r['fails'].split(): fc[x] = fc.get(x, 0) + 1
summ = dict(runs=len(R), passed=sum(r['passed'] for r in R), without_iris=sum(r['still_front_pass_without_iris_size'] for r in R), phone=tab('phone'), scene=tab('scene'), person=tab('person'), fails=fc); json.dump(summ, open(out + '/summary.json', 'w'), indent=1)
print(json.dumps({k: v for k, v in summ.items() if k in ('runs', 'passed', 'without_iris', 'fails')}))
for k in ('phone', 'scene', 'person'):
    for a, b in summ[k].items(): print(f'{a:16}', {x: (round(y, 1) if isinstance(y, float) else y) for x, y in b.items()})
from collections import defaultdict
G = defaultdict(list)
for r in R: G[(r['scene'], r['phone'])].append(r)
for (sc, ph), q in G.items():
    rows = []
    for r in q:
        a = [cv2.imread(x) for x in sorted(glob.glob(r['_d'] + '/*.jpg'))]
        if not a: continue
        a = [cv2.resize(x[int(x.shape[0] * .14):int(x.shape[0] * .74)], (260, 338)) for x in a]; row = np.hstack(a[:7]); bar = np.zeros((22, row.shape[1], 3), np.uint8); cv2.putText(bar, f"{r['person']} | {r['frame']} | size {float(r['width'] or 0):+.1f}% = iris {float(r['scale_err'] or 0):+.1f} and drawing {float(r['draw_err'] or 0):+.1f} | {'PASS' if r['passed'] else 'FAIL ' + r['fails']}", (6, 16), 0, .5, (255, 255, 255), 1, cv2.LINE_AA); row = np.vstack([bar, row]); rows.append(row)
    if rows: cv2.imwrite(f'{out}/sheets/{sc}_{ph}.jpg', np.vstack(rows), [1, 82])
