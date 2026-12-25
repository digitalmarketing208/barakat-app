"""Size error on the iPhone app (ML Kit, assumed PD) against the Android iris path and a customer-entered PD, over realistic pupil distances. Runs the app's own fit3d.ts.
python pd_study.py <results.csv of the lab> <outdir>.  Perfect ML Kit eye points are assumed, so real errors can only be larger."""
import json, sys, subprocess, csv, os, numpy as np, score as S, motion as MO, phone as PN
HERE = os.path.dirname(os.path.abspath(__file__)); ph = PN.PH['iphone15']; q = MO.pose(2.0); q = dict(q, yaw=0., pitch=0., roll=0., sx=0., sy=0.)
SPEC = json.load(open(HERE + '/work/spec.json')) if os.path.exists(HERE + '/work/spec.json') else None
GR = {'adult': dict(P=np.arange(52, 77, 1.), kids=False), 'child': dict(P=np.arange(46, 63, 1.), kids=True)}
# far PD of the population. men: Saudi males 62.8 +- 3.2 mm, range 56-73 (PMC3633581, read). women and children: ASSUMED (no source read): men - 2.5 mm; 6-12 years 54 +- 3 mm.
POP = {'men': ('adult', 62.8, 3.2), 'women': ('adult', 60.3, 3.2), 'children': ('child', 54., 3.)}
def head(P): return dict(eye=dict(rad=14., l=[P / 2, 0, -12.7], r=[-P / 2, 0, -12.7]), iris=11.7)
def run(rows):
    C = []
    for P, pd, kids in rows:
        E = S.px_of(S.pupils(head(P), q), ph, 2., q); n = S.px_of([[0, -40, 32]], ph, 2., q)[0]; C.append(dict(eyes=[dict(x=a[0], y=a[1]) for a in E.tolist()], nose=dict(x=n[0], y=n[1]), faceW=300, yaw=0, w=ph['w'], h=ph['h'], pd=pd, kids=kids, spec=SPEC))
    json.dump(C, open('/tmp/pd_c.json', 'w')); subprocess.run(['node', HERE + '/app_path.mjs', '/tmp/pd_c.json', '/tmp/pd_o.json'], check=True, stderr=subprocess.DEVNULL); out = []
    for l in json.load(open('/tmp/pd_o.json')):
        a = l['a']; M = S.ontoplane(np.array([[a['cx'] - a['width'] / 2, a['cy']], [a['cx'] + a['width'] / 2, a['cy']]]), ph, 2., q, 15.); out.append((np.linalg.norm(M[1] - M[0]) / SPEC['widthMm'] - 1) * 100)
    return np.array(out)
near = lambda P: (lambda e: float(e[1][0] - e[0][0]))(S.pupils(head(P), q))
rng = np.random.default_rng(5); R = {}
iris = np.array([float(r['scale_err']) for r in csv.DictReader(open(sys.argv[1])) if r['target'] == 'website' and r['phone'].startswith('galaxy') and 'wearer' not in r['person']])
table = []
for g, d in GR.items():
    e = run([(P, None, d['kids']) for P in d['P']]); 
    for P, x in zip(d['P'], e): table.append(dict(group=g, true_pd=P, near_pd=round(near(P), 1), assumed=54 if d['kids'] else 63, size_err_pct=round(float(x), 1), mm_on_133mm_frame=round(float(x) * 1.33, 1)))
st = lambda v: dict(mean_abs=round(float(np.mean(np.abs(v))), 1), bias=round(float(np.mean(v)), 1), p95=round(float(np.percentile(np.abs(v), 95)), 1), within3=round(100 * float(np.mean(np.abs(v) <= 3))), within5=round(100 * float(np.mean(np.abs(v) <= 5))))
for n, (g, mu, sd) in POP.items():
    P = rng.normal(mu, sd, 1500); kids = GR[g]['kids']; base = run([(p, None, kids) for p in P]); draw = run([(p, near(p), kids) for p in P]); 
    ent = run([(p, float(np.round(p + rng.normal(0, 1.))), kids) for p in P]); entn = run([(p, float(np.round(p + rng.normal(0, 1.))) - 2, kids) for p in P])
    pub = np.where(rng.random(1500) < .5, -1, 1) * np.abs(rng.normal(4.3, 2.4, 1500)); 
    R[n] = {'iPhone app, assumed PD': st(base), 'Android iris, published error (4.3 +- 2.4 %)': st(draw + pub), 'customer enters PD (+-1 mm), used as it is': st(ent), 'customer enters PD (+-1 mm), minus 2 mm for near': st(entn), 'perfect PD (drawing only)': st(draw)}
    if not kids: R[n]["Android iris, this lab's faces"] = st(draw[:len(iris) * 20] + np.tile(iris, 20)[:1500])
json.dump(dict(population=R, table=table, lab_iris=st(iris)), open(sys.argv[2] + '/pd_study.json', 'w'), indent=1)
with open(sys.argv[2] + '/pd_table.csv', 'w', newline='') as f: w = csv.DictWriter(f, table[0].keys()); w.writeheader(); w.writerows(table)
for n in R:
    print(n)
    for k, v in R[n].items(): print('  ', k, v)
print('lab iris only', st(iris)); print([(t['true_pd'], t['size_err_pct']) for t in table if t['group'] == 'adult'][::2]); print([(t['true_pd'], t['size_err_pct']) for t in table if t['group'] == 'child'][::2])
