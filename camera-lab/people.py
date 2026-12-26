"""Fictional people from MakeHuman CC0 shapes. All numbers in mm. No real person is modelled."""
import numpy as np, gzip, os, json, re, functools
C = os.environ.get('LAB_CACHE', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache'))
T = C + '/mpfb2/src/mpfb/data/targets/'; D = C + '/mh/usr/share/makehuman/data/'
# macro: (race weights, male 0..1, age: child|young|old mix), details: target -> weight, pd wanted, iris mm (real people: 11.7 +- 0.4)
PEOPLE = {
 'f_hijab_light':  dict(fw=142, race=dict(caucasian=.8, asian=.2), male=0, age=dict(young=1), skin='young_caucasian_female', tone=(1, .97, .94), pd=61, iris=11.7, wear='hijab', cloth=(.015, .015, .018), look='woman, black hijab, light skin'),
 'f_hijab_tan':    dict(fw=147, race=dict(caucasian=.6, african=.25, asian=.15), male=0, age=dict(young=.8, old=.2), skin='middleage_caucasian_female', tone=(.80, .70, .60), pd=63, iris=11.5, wear='hijab', cloth=(.42, .30, .24), det={'head/head-round': .5}, look='woman, beige hijab, tan skin'),
 'f_hair_medium':  dict(fw=143, race=dict(caucasian=.7, asian=.3), male=0, age=dict(young=1), skin='young_caucasian_female', tone=(.9, .82, .74), pd=60, iris=11.9, hair='long01', det={'head/head-oval': .6}, look='woman, long hair over the ears'),
 'f_narrow_light': dict(fw=133, race=dict(caucasian=1), male=0, age=dict(young=1), skin='young_caucasian_female', tone=(1, .98, .96), pd=57, iris=11.4, hair='ponytail01', look='woman, narrow face'),
 'm_beard_tan':    dict(fw=152, race=dict(caucasian=.75, african=.25), male=1, age=dict(young=1), skin='young_caucasian_male', tone=(.82, .72, .62), pd=65, iris=11.7, hair='short02', beard=1, look='man, full beard, tan skin'),
 'm_shemagh':      dict(fw=155, race=dict(caucasian=.7, african=.3), male=1, age=dict(young=.7, old=.3), skin='middleage_caucasian_male', tone=(.78, .66, .56), pd=66, iris=11.8, wear='shemagh', beard=.6, look='man, red shemagh + agal, short beard'),
 'm_ghutra_old':   dict(fw=152, race=dict(caucasian=.7, african=.3), male=1, age=dict(young=.3, old=.7), skin='old_caucasian_male', tone=(.72, .60, .50), pd=64, iris=11.6, wear='ghutra', beard=.7, grey=1, look='older man, white ghutra, grey beard'),
 'm_dark':         dict(fw=153, race=dict(african=1), male=1, age=dict(young=1), skin='young_african_male', tone=(.85, .82, .8), pd=68, iris=11.9, hair='afro01', look='man, dark skin, broad nose'),
 'm_wide_deep':    dict(fw=165, race=dict(caucasian=1), male=1, age=dict(young=.7, old=.3), skin='middleage_caucasian_male', tone=(.92, .84, .77), pd=69, iris=12.1, hair='short04', det={'eyes/l-eye-push1-in': .9, 'eyes/r-eye-push1-in': .9, 'forehead/forehead-nubian-incr': .4}, look='man, wide face, deep-set eyes'),
 'f_dark':         dict(fw=144, race=dict(african=1), male=0, age=dict(young=1), skin='young_african_female', tone=(.78, .75, .73), pd=64, iris=11.6, hair='ponytail01', look='woman, dark skin'),
 'kid_boy':        dict(fw=138, race=dict(caucasian=.8, african=.2), male=1, age=dict(child=1), skin='young_caucasian_male', tone=(.95, .88, .8), pd=55, iris=11.6, hair='short01', kid=1, look='boy about 9'),
 'kid_girl':       dict(fw=134, race=dict(caucasian=.7, asian=.3), male=0, age=dict(child=1), skin='young_caucasian_female', tone=(.9, .82, .74), pd=52, iris=11.5, hair='braid01', kid=1, look='girl about 7'),
 'm_wearer':       dict(fw=151, race=dict(caucasian=.8, asian=.2), male=1, age=dict(young=1), skin='young_caucasian_male', tone=(.95, .88, .82), pd=63, iris=11.7, hair='short02', glasses=1, look='man already wearing his own glasses'),
 'f_wearer_hijab': dict(fw=142, race=dict(caucasian=.7, african=.3), male=0, age=dict(young=1), skin='young_caucasian_female', tone=(.85, .76, .68), pd=62, iris=11.7, wear='hijab', cloth=(.10, .14, .22), glasses=1, look='woman in hijab already wearing her own glasses'),
}
# added 26 Dec 2026 for the arm test: cloth and hair that look like the skin beside them, or white
PEOPLE['f_hijab_white'] = dict(PEOPLE['f_hijab_light'], cloth=(.80, .78, .74), look='woman, white hijab, light skin')
PEOPLE['f_dark_hijab'] = dict({k: v for k, v in PEOPLE['f_dark'].items() if k != 'hair'}, wear='hijab', cloth=(.060, .034, .024), look='woman, dark skin, dark brown hijab')
PEOPLE['f_dark_long'] = dict(PEOPLE['f_dark'], hair='long01', look='woman, dark skin, long hair')
PEOPLE['f_blond_long'] = dict(PEOPLE['f_narrow_light'], hair='long01', hairmul=(2.2, 1.5, .95), look='woman, light skin, long light hair')
def target(name):
    p = T + name + '.target.gz'; i = []; d = []
    for l in gzip.open(p, 'rt'):
        q = l.split()
        if len(q) == 4 and not l.startswith('#'): i.append(int(q[0])); d.append([float(x) for x in q[1:]])
    return np.array(i, int), np.array(d, float).reshape(-1, 3)
@functools.lru_cache(None)
def base():
    V = []; UV = []; F = []; FT = []; G = []; g = None
    for l in open(C + '/mpfb2/src/mpfb/data/3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): UV.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '):
            q = [x.split('/') for x in l.split()[1:]]; F.append([int(x[0]) - 1 for x in q]); FT.append([int(x[1]) - 1 for x in q]); G.append(g)
    return np.array(V), np.array(UV), F, FT, G
def groupverts(name):
    _, _, F, _, G = base(); return np.array(sorted({v for f, g in zip(F, G) if g == name for v in f}))
def add(V, name, w):
    if w and os.path.exists(T + name + '.target.gz'):
        i, d = target(name); V[i] += w * d
    elif w: print('missing target', name)
def build(name):
    p = PEOPLE[name]; V = base()[0].copy()
    for g, gw in (('male', p['male']), ('female', 1 - p['male'])):
        for a, aw in p['age'].items():
            if not gw * aw: continue
            for r, rw in p['race'].items(): add(V, f'macrodetails/{r}-{g}-{a}', gw * aw * rw)
            add(V, f'macrodetails/universal-{g}-{a}-averagemuscle-averageweight', gw * aw)
    for k, w in p.get('det', {}).items(): add(V, k, w)
    if p['male'] and not p.get('kid'):
        for a in 'lr':
            for k in (1, 2, 3): add(V, f'eyes/{a}-eye-height{k}-incr', .55)
    if p.get('kid'): add(V, 'head/head-age-decr', .6)
    V *= 100.                                         # decimetre -> mm
    le, re_ = groupverts('helper-l-eye'), groupverts('helper-r-eye')
    cen = lambda a: (V[a].max(0) + V[a].min(0)) / 2
    O = (cen(le) + cen(re_)) / 2; V -= O
    # person's PD and face width: scale x inside the eye band by k_in, blend to 'width' outside; only near the head
    pd0 = cen(le)[0] - cen(re_)[0]; half = pd0 / 2; ax = np.abs(V[:, 0]); head = np.clip((V[:, 1] + 190) / 60, 0, 1)
    k_in = p['pd'] / pd0; k_out = 1.
    body = groupverts('body'); X0 = V[:, 0].copy()
    for _ in range(6):                               # solve the outer scale so the face is p['fw'] wide in front of the ears
        nx = np.where(ax <= half, ax * k_in, half * k_in + (ax - half) * (k_out + (k_in - k_out) * np.exp(-(ax - half) / 14.)))
        V[:, 0] = np.sign(X0) * (ax * (1 - head) + nx * head)
        B = V[body]; zz = B[:, 2] - cen(le)[2] - 12; m = (np.abs(B[:, 1]) < 12) & (zz < -30) & (zz > -75); mx = np.abs(B[m, 0]).max()
        k_out += (p['fw'] / 2 - mx) / (mx - half * k_in)
    cl, cr = cen(le), cen(re_); rad = (V[le][:, 1].max() - V[le][:, 1].min()) / 2
    # pupil plane: the origin is moved to the eyeballs' front (iris plane), so z=0 is where the pupils are
    iris_z = cl[2] + np.sqrt(max(rad ** 2 - (p['iris'] / 2) ** 2, 1.)); V[:, 2] -= iris_z; V[:, 1] -= cl[1]
    eye = dict(rad=float(rad), l=[float(cl[0]), 0., float(cl[2] - iris_z)], r=[float(cr[0]), 0., float(cr[2] - iris_z)], iris=p['iris'])
    return V, eye, p
def truth(V, eye, p):
    """nose / ear facts of the built head, measured on the mesh (mm, head axes)"""
    body = groupverts('body'); B = V[body]
    mid = B[(np.abs(B[:, 0]) < 1.5) & (B[:, 1] > -60) & (B[:, 1] < 45) & (B[:, 2] > -20)]
    mid = mid[np.argsort(mid[:, 1])]
    # profile = most forward mid-line point per height
    ys = np.arange(-50, 41, 1.); prof = np.interp(ys, *np.array([[y, max(mid[np.abs(mid[:, 1] - y) < 4][:, 2], default=np.nan)] for y in ys if (np.abs(mid[:, 1] - y) < 4).any()]).T)
    band = (ys > -12) & (ys < 16); i = np.argmin(np.where(band, prof, 1e9)); sel = [0., float(ys[i]), float(prof[i])]
    tip = int(np.argmax(np.where(ys < -10, prof, -1e9)))
    side = B[(B[:, 1] > -20) & (B[:, 1] < 45) & (B[:, 2] < -60) & (B[:, 2] > -130)]
    ex = float(np.abs(side[:, 0]).max()); ears = side[np.abs(side[:, 0]) > ex - 14]
    top = float(ears[:, 1].max()); ez = float(np.median(ears[ears[:, 1] > top - 8][:, 2]))
    temple = B[(np.abs(B[:, 1]) < 12) & (B[:, 2] < -30) & (B[:, 2] > -75)]
    return dict(pd=eye['l'][0] - eye['r'][0], sellion=sel, nose_tip=[0., float(ys[tip]), float(prof[tip])], ear=dict(x=ex, y=top, z=ez), face_w=float(2 * np.abs(temple[:, 0]).max()), iris=eye['iris'], eye=eye,
                profile=[[float(a), float(b)] for a, b in zip(ys, prof)])
def proxy(kind, name, V):
    """MakeHuman clothes/hair file fitted to this person: verts, uv, faces, textures"""
    d = f'{D}{kind}/{name}/{name}'; z = np.load(d + '.npz', allow_pickle=True)
    raw = base()[0] * 100; sc = {}; rows = []; on = False
    for l in open(d + '.mhclo'):
        q = l.split()
        if not q or q[0].startswith('#'): continue
        if q[0] in ('x_scale', 'y_scale', 'z_scale'): sc[q[0][0]] = (int(q[1]), int(q[2]), float(q[3])); continue
        if q[0] == 'verts': on = True; continue
        if on:
            try: rows.append([float(x) for x in q])
            except ValueError:
                if rows: on = False
    s = np.array([abs(V[sc[a][0]][k] - V[sc[a][1]][k]) / (sc[a][2] * 100) if a in sc else 1. for k, a in enumerate('xyz')])
    P = []
    for r in rows:
        if len(r) == 1: P.append(V[int(r[0])])
        else:
            a, b, c = map(int, r[:3]); P.append(V[a] * r[3] + V[b] * r[4] + V[c] * r[5] + np.array(r[6:9]) * 100 * s)
    mat = {}
    for l in open(d + '.mhmat'):
        q = l.split()
        if len(q) >= 2 and q[0].endswith('Texture'): mat[q[0]] = os.path.normpath(f'{D}{kind}/{name}/' + q[1])
    n = z['nfaces'] if 0 else None; fv = z['fvert']; fu = z['fuvs']
    return np.array(P), z['texco'], fv, fu, mat
if __name__ == '__main__':
    import sys
    for n in sys.argv[1:] or PEOPLE:
        V, e, p = build(n); t = truth(V, e, p); t.pop('profile'); print(n, json.dumps({k: (np.round(v, 1).tolist() if not isinstance(v, dict) else {a: np.round(b, 1).tolist() for a, b in v.items()}) for k, v in t.items()}))
