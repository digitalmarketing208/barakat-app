"""Blender (bpy, Cycles CPU) renderer: python render.py <person> <scene> <outdir> [--t 0,4.5] [--range a b] [--spp n]
Writes master frames (wide field of view, mild compression) + truth.json. Every phone profile is made later from these frames by phone.py."""
import bpy, numpy as np, sys, json, os, math, argparse
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import people as PP, motion as MO
STEP = dict(still=1/8, turn=1/12, nod=.1, tilt=.1, closer=1/12, leave=1/15, cover=.1)
def times():
    out = []; t = 0.
    while t < MO.DUR: out.append(round(t, 5)); t += STEP[MO.seg(t)]
    return out
W, H = 675, 1200; FOV_V = 74.; F = H / 2 / math.tan(math.radians(FOV_V / 2))
SCENES = {   # CC0 room panoramas from Poly Haven. rot = where the main window is, exp = brightness the sensor sees before auto exposure
 'daylight':  dict(hdri='lythwood_room', rot=150, k=1.0, lamp=(0.0, (1, 1, 1))),
 'indoor':    dict(hdri='hotel_room', rot=40, k=.55, lamp=(5.0, (1, .62, .34))),
 'dark':      dict(hdri='hotel_room', rot=200, k=.035, lamp=(.35, (.62, .75, 1))),
 'backlight': dict(hdri='hotel_room', rot=200, k=.8, lamp=(0.0, (1, 1, 1))),
}
def B(p): p = np.atleast_2d(p); return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1) * .001
def mesh(name, co, faces, uv=None, fuv=None, mats=None, midx=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(B(co).tolist(), [], [list(map(int, f)) for f in faces])
    if uv is not None:
        l = me.uv_layers.new(); l.data.foreach_set('uv', np.array([uv[i] for f in fuv for i in f], np.float32).ravel())
    for m in mats or []: me.materials.append(m)
    if midx is not None: me.polygons.foreach_set('material_index', np.array(midx, np.int32))
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def mat(name, col=(.8, .8, .8), rough=.5, tex=None, alpha=False, mul=None, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    if tex:
        im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(tex); out = im.outputs['Color']
        if mul:
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
            nt.links.new(out, mx.inputs[6]); mx.inputs[7].default_value = (*mul, 1); out = mx.outputs[2]
        nt.links.new(out, b.inputs['Base Color'])
        if alpha: nt.links.new(im.outputs['Alpha'], b.inputs['Alpha'])
    return m, nt, b
def bump(nt, b, scale, strength, dist=.0004):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6
    u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist
    nt.links.new(n.outputs[0], u.inputs['Height']); nt.links.new(u.outputs[0], b.inputs['Normal'])
def eyeball(eye, side, irisrgb):
    """sphere + clear cornea; iris disc of the true diameter, pupil, limbal ring. Local axis +z (head) = gaze"""
    R, ri = eye['rad'], eye['iris'] / 2; n = 48; ai = math.asin(ri / R); P = []; F_ = []; mi = []
    th = np.concatenate([np.linspace(0, math.asin(1.75 / R), 6), np.linspace(math.asin(1.75 / R), ai * .9, 10)[1:], np.linspace(ai * .9, ai, 4)[1:], np.linspace(ai, math.pi, 40)[1:]])
    for a in th[1:]:
        for k in range(n):
            f = 2 * math.pi * k / n; dip = 1.2 * max(0, 1 - (a / ai) ** 2) if a < ai else 0
            P.append([R * math.sin(a) * math.cos(f), R * math.sin(a) * math.sin(f), R * math.cos(a) - dip])
    P.append([0, 0, R - 1.2]); c = len(P) - 1
    zone = lambda a: 0 if a <= math.asin(1.76 / R) else 1 if a <= ai * .9 else 2 if a <= ai else 3
    for k in range(n): F_.append([c, k, (k + 1) % n]); mi.append(0)
    for r in range(len(th) - 2):
        for k in range(n): F_.append([r * n + k, (r + 1) * n + k, (r + 1) * n + (k + 1) % n, r * n + (k + 1) % n]); mi.append(zone(th[r + 2]))
    M = [mat('pupil', (.002, .002, .002), .6, Specular_IOR_Level=0)[0], None, mat('limbus', tuple(.25 * c_ for c_ in irisrgb), .6, Specular_IOR_Level=0)[0], None]
    m, nt, b = mat('iris', irisrgb, .6, Specular_IOR_Level=0); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 900
    rp = nt.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*[.45 * x for x in irisrgb], 1); rp.color_ramp.elements[1].color = (*[min(1, 2.2 * x) for x in irisrgb], 1)
    nt.links.new(nz.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], b.inputs['Base Color']); M[1] = m
    m, nt, b = mat('sclera', (.70, .65, .62), .6, Specular_IOR_Level=.1, Subsurface_Weight=.2); M[3] = m
    o = mesh('eye' + side, np.array(P), F_, mats=M, midx=mi)
    # cornea / tear film: thin glossy clear shell gives the catch light
    q = np.array(P) * 1.006; q[:len(th) * n // 1, 2] = q[:len(th) * n, 2]
    a = np.arccos(np.clip(np.array(P)[:, 2] / np.linalg.norm(P, axis=1), -1, 1)); q[a < ai, 2] += 2.2 * (1 - (a[a < ai] / ai) ** 2)
    g = bpy.data.materials.new('cornea'); g.use_nodes = True; nt = g.node_tree; nt.nodes.clear(); t = nt.nodes.new('ShaderNodeBsdfTransparent'); gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .03
    fr = nt.nodes.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.376; mx = nt.nodes.new('ShaderNodeMixShader'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    mx.inputs[0].default_value = .035; nt.links.new(t.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
    s = mesh('cornea' + side, q, F_, mats=[g]); s.visible_shadow = False
    return o, s
def raycast(V, faces):
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    t = BVHTree.FromPolygons(V.tolist(), faces); return lambda o, d: t.ray_cast(Vector(o), Vector(d))
def scarf(V, faces, p, tr, kind):
    """cloth draped round the head and shoulders: rays from inside the head to the skin, pushed outwards and smoothed, with folds; face opening cut out"""
    from scipy.ndimage import maximum_filter1d, gaussian_filter, maximum_filter
    na, nh = 220, 215; ys = np.concatenate([np.linspace(1, 0, 60, endpoint=False), np.linspace(0, -1, nh - 60)])
    hit = raycast(V, faces); C = np.array([0, 25., -85.]); top = 125; P = np.zeros((nh, na, 3)); Rr = np.zeros((nh, na)); el = np.zeros(nh)
    for i in range(nh):
        e = math.radians(90 - 90 * i / 59) if i < 60 else 0; yy = 0 if i < 60 else -430 * (i - 59) / (nh - 60); el[i] = yy
        for k in range(na):
            a = 2 * math.pi * k / na; d = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]); o = C + [0, yy, 0]
            h = hit(o + d * 420, -d); Rr[i, k] = 420 - h[3] if h[0] is not None else 60
    Rr[Rr > 300] = 300
    R0 = Rr.copy(); size = (3, 9) if kind == 'hijab' else (3, 11)
    Rr = maximum_filter(Rr, size=size, mode=('nearest', 'wrap')); Rr = gaussian_filter(Rr, (2.0, 3.5), mode=('nearest', 'wrap'))
    for i in range(61, nh):                                    # cloth hangs: it never comes back in under the jaw by more than a little
        Rr[i] = np.maximum(Rr[i], Rr[i - 1] - (.42 if kind == 'hijab' else -1.2 if kind == 'shirt' else .3))
    Rr = np.maximum(Rr, R0 + 3)
    A = 2 * math.pi * np.arange(na) / na; rng = np.random.default_rng(len(p['look']))
    for i in range(nh):
        depth = np.clip((i - 40) / 60, 0, 1); f = np.zeros(na)
        for m, ph, am in ((7, 1.2, 1.6), (13, .3, 1.3), (22, 2.2, .8)): f += am * np.sin(m * A + ph + .035 * i * (1 if m != 13 else -1))
        r = Rr[i] + 5 + depth * f * (2.6 if kind == 'hijab' else 3.0)
        e = math.radians(90 - 90 * i / 59) if i < 60 else 0
        P[i] = C + np.stack([r * np.sin(A) * math.cos(e), el[i] + r * math.sin(e), r * np.cos(A) * math.cos(e)], 1)
    keep = np.ones((nh, na), bool); X, Y, Z = P[..., 0], P[..., 1], P[..., 2]; front = Z > -70
    if kind == 'hijab':
        hw = p['fw'] / 2 - 7; keep &= ~(front & ((np.abs(X) / hw) ** 2.3 + (np.abs(Y + 28) / 92.) ** 2.3 < 1))
    elif kind == 'shirt': keep &= Y < tr['nose_tip'][1] - 92 - 26 * np.exp(-(A[None, :] - np.where(A > math.pi, 2 * math.pi, 0)[None, :]) ** 2 / .5)
    else:
        hw = p['fw'] / 2 + 3 + np.clip((-Y - 20) / 8, 0, 14); keep &= ~((Z > -78) & (np.abs(X) < hw) & (Y < 62))
    F_ = []; idx = lambda i, k: i * na + k % na
    for i in range(nh - 1):
        for k in range(na):
            if keep[i, k] or keep[i + 1, k] or keep[i, (k + 1) % na] or keep[i + 1, (k + 1) % na]: F_.append([idx(i, k), idx(i + 1, k), idx(i + 1, k + 1), idx(i, k + 1)])
    # pull the boundary ring of the opening smoothly (cells are kept if any corner is outside: small stair steps, hidden by the hem)
    uv = np.array([[k / na * 40, i / nh * 34] for i in range(nh) for k in range(na)])
    if kind in ('hijab', 'shirt'): m, nt, b = mat('cloth', p.get('cloth') or ((.10, .13, .20) if p['male'] else (.33, .10, .11)), .85, Sheen_Weight=.3); bump(nt, b, 2500, .15)
    else:
        m, nt, b = mat('cloth', (.86, .86, .84), .9, Sheen_Weight=.2); bump(nt, b, 2200, .15)
        if kind == 'shemagh':
            ck = nt.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 2.2; ck.inputs[1].default_value = (.55, .02, .03, 1); ck.inputs[2].default_value = (.85, .83, .8, 1)
            tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['UV'], ck.inputs[0]); nt.links.new(ck.outputs[0], b.inputs['Base Color'])
    o = mesh('scarf', P.reshape(-1, 3), F_, uv, F_, [m]); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .0022; s.offset = 1
    sm = o.modifiers.new('m', 'SMOOTH'); sm.iterations = 6; sm.factor = .5; o.modifiers.move(1, 0)
    out = [(o, P.reshape(-1, 3))]
    if kind in ('shemagh', 'ghutra'):                          # agal: two black cord rings
        for dy in (0, 11):
            y0 = 70 + dy; ring = []; n = 120; 
            for k in range(n):
                a = 2 * math.pi * k / n; d = np.array([math.sin(a), 0, math.cos(a)]); h = hit(np.array([0, y0 - 18 * (1 - math.cos(a)) / 2, -85.]) + d * 400, -d); r = 400 - h[3] if h[0] is not None else 85
                ring.append([r, y0 - 18 * (1 - math.cos(a)) / 2])
            rr = gaussian_filter(np.array([x[0] for x in ring]), 6, mode='wrap') + 14; T = []; Fr = []
            for k in range(n):
                a = 2 * math.pi * k / n
                for j in range(10):
                    b_ = 2 * math.pi * j / 10; q = 6 * (1 + .08 * math.sin(k * 1.9 + j)); T.append([(rr[k] + q * math.cos(b_)) * math.sin(a), ring[k][1] + q * math.sin(b_), -85 + (rr[k] + q * math.cos(b_)) * math.cos(a)])
                    Fr.append([k * 10 + j, ((k + 1) % n) * 10 + j, ((k + 1) % n) * 10 + (j + 1) % 10, k * 10 + (j + 1) % 10])
            o2 = mesh('agal', np.array(T), Fr, mats=[mat('agal', (.008, .008, .008), .8)[0]]); out.append((o2, np.array(T)))
    return out
def beard(V, faces, p, tr):
    rng = np.random.default_rng(7); Fq = np.array([f[:3] for f in faces] + [[f[0], f[2], f[3]] for f in faces if len(f) == 4])
    a, b, c = V[Fq[:, 0]], V[Fq[:, 1]], V[Fq[:, 2]]; n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1); n /= ar[:, None] + 1e-9; m = (a + b + c) / 3
    nt_ = np.array(tr['nose_tip']); mouth = nt_[1] - 33
    def dens(q):
        x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
        jaw = (y < mouth + 25 - 0 * x) & (y > mouth - 62) & (z > -78)
        cheek = y < (mouth - 8 + np.clip(x - 25, 0, 60) * .62); must = (y < nt_[1] - 13) & (y > mouth + 5) & (x < 32) & (z > 0)
        lips = (x < 27) & (np.abs(y - mouth) < 10 - x * .12) & (z > 0)
        return ((jaw & cheek) | must) & ~lips
    ok = dens(m); w = ar * ok; k = rng.choice(len(w), int(26000 * p['beard']), p=w / w.sum()); u, v = rng.random((2, len(k))); s = u + v > 1; u[s], v[s] = 1 - u[s], 1 - v[s]
    root = a[k] + u[:, None] * (b - a)[k] + v[:, None] * (c - a)[k]; g = dens(root); root = root[g]; nn = n[k][g]
    if (nn * (root - [0, -60, -60])).sum(1).mean() < 0: nn = -nn
    L = (3 + 5 * rng.random(len(root))) * (.5 + .5 * p['beard']); d = nn * .55 + np.array([0, -.8, .12]) + .35 * rng.normal(size=root.shape); d /= np.linalg.norm(d, axis=1)[:, None]
    P = np.stack([root - nn * .3, root + d * L[:, None] * .5 + nn * .4, root + d * L[:, None] + np.array([0, -.6, 0])], 1)
    hc = bpy.data.hair_curves.new('beard'); hc.add_curves([3] * len(P)); hc.attributes['position'].data.foreach_set('vector', B(P.reshape(-1, 3)).astype(np.float32).ravel())
    rad = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT'); rad.data.foreach_set('value', np.tile([.00006, .00005, .00002], len(P)).astype(np.float32))
    col = (.35, .34, .33) if p.get('grey') else (.012, .008, .006); hc.materials.append(mat('beard', col, .55)[0]); o = bpy.data.objects.new('beard', hc); bpy.context.collection.objects.link(o); return o
def ownglasses(tr):
    """the wearer's own spectacles (plain 3D frame, 134 mm wide)"""
    out = []; z = tr['sellion'][2] + 4; blk = mat('own', (.01, .01, .012), .25)[0]
    lens = bpy.data.materials.new('ownlens'); lens.use_nodes = True; nt = lens.node_tree; nt.nodes.clear(); t = nt.nodes.new('ShaderNodeBsdfTransparent'); g = nt.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .02
    fr = nt.nodes.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.5; mx = nt.nodes.new('ShaderNodeMixShader'); oo = nt.nodes.new('ShaderNodeOutputMaterial'); mx.inputs[0].default_value = .07; nt.links.new(t.outputs[0], mx.inputs[1]); nt.links.new(g.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], oo.inputs[0])
    def tube(path, r, closed):
        path = np.array(path, float); n = len(path); T = []; F_ = []
        for i in range(n):
            t = path[(i + 1) % n] - path[i - 1] if closed else path[min(i + 1, n - 1)] - path[max(i - 1, 0)]; t /= np.linalg.norm(t); u = np.cross(t, [0, 0, 1.]) if abs(t[2]) < .9 else np.cross(t, [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(t, u)
            for j in range(8): a = 2 * math.pi * j / 8; T.append(path[i] + r * (math.cos(a) * u + math.sin(a) * v))
        for i in range(n if closed else n - 1):
            for j in range(8): F_.append([i * 8 + j, i * 8 + (j + 1) % 8, ((i + 1) % n) * 8 + (j + 1) % 8, ((i + 1) % n) * 8 + j])
        out.append(mesh('own', np.array(T), F_, mats=[blk]))
    for s in (-1, 1):
        rim = []; 
        for k in range(48):
            a = 2 * math.pi * k / 48; ca, sa = math.cos(a), math.sin(a); rim.append([s * 36 + 26 * np.sign(ca) * abs(ca) ** .6, -3 + 20 * np.sign(sa) * abs(sa) ** .7, z - .00 - .05 * abs(s * 36 + 26 * ca)])
        tube(rim, 1.6, True); c = np.mean(rim, 0); l = mesh('lens', np.array([c] + rim), [[0, k + 1, (k + 1) % 48 + 1] for k in range(48)], mats=[lens]); l.visible_shadow = False; out.append(l)
        tube([[s * 61, 8, z - 4], [s * 67, 8, z - 8], [s * (tr['face_w'] / 2 + 2), 8, z - 60], [s * (tr['ear']['x'] - 9), tr['ear']['y'] - 6, tr['ear']['z']]], 1.8, False)
    tube([[-11, 4, z], [-5, 7, z + 1], [5, 7, z + 1], [11, 4, z]], 1.5, False); return out
def hand(skin):
    """a simple hand (palm + 4 fingers + thumb) for the covered-face test"""
    parts = []
    def cap(a, b, r0, r1):
        a, b = np.array(a, float), np.array(b, float); t = b - a; L = np.linalg.norm(t); t /= L; u = np.cross(t, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(t, u); T = []; F_ = []; prof = [(-r0 * .95, .3 * r0), (-r0 * .6, .8 * r0), (0, r0), (L * .5, (r0 + r1) / 2 * .97), (L, r1), (L + r1 * .6, .8 * r1), (L + r1 * .97, .25 * r1)]
        for s, r in prof:
            for j in range(16): q = 2 * math.pi * j / 16; T.append(a + t * s + r * (math.cos(q) * u + math.sin(q) * v * .8))
        for i in range(len(prof) - 1):
            for j in range(16): F_.append([i * 16 + j, i * 16 + (j + 1) % 16, (i + 1) * 16 + (j + 1) % 16, (i + 1) * 16 + j])
        parts.append(mesh('hand', np.array(T), F_, mats=[skin]))
    for k, (x, L) in enumerate(((-27, 66), (-9, 76), (9, 72), (27, 56))): cap([x, 40, 0], [x * 1.12, 40 + L, 6], 9.5, 7.5)
    cap([-24, -10, 0], [-62, 38, 8], 12, 9)
    for x in (-24, -8, 8, 24): cap([x, -45, -2], [x, 38, 0], 15, 11)
    cap([0, -180, -10], [0, -50, -3], 30, 27); return parts
def setup(person, scene, spp, pct):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; S = SCENES[scene]
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .08; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    try: c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'
    except Exception: pass
    c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 24; c.transmission_bounces = 2; c.caustics_reflective = c.caustics_refractive = False; sc.render.use_persistent_data = True
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, pct; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 97
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(f"{PP.C}/hdri/{S['hdri']}_4k.hdr")
    mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2] = math.radians(S['rot']); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = S['k']
    if S['lamp'][0]:
        l = bpy.data.lights.new('lamp', 'AREA'); l.energy = S['lamp'][0]; l.color = S['lamp'][1]; l.size = .5 if scene != 'dark' else .12; o = bpy.data.objects.new('lamp', l); bpy.context.collection.objects.link(o)
        from mathutils import Vector
        o.location = Vector((.7, -.8, .9)) if scene != 'dark' else Vector((0, -.42, -.05)); o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    V, eye, p = PP.build(person); tr = PP.truth(V, eye, p); b0, UV, Fb, Ft, G = PP.base()
    keep = [i for i, (f, g) in enumerate(zip(Fb, G)) if g == 'body' and min(V[v][1] for v in f) > -520]; faces = [Fb[i] for i in keep]; ft = [Ft[i] for i in keep]
    allf = faces
    if p.get('wear') not in ('shemagh', 'ghutra'): k2 = [i for i, f in enumerate(faces) if max(V[v][1] for v in f) > -330]; faces = [faces[i] for i in k2]; ft = [ft[i] for i in k2]
    used = np.array(sorted({v for f in faces for v in f})); re_ = -np.ones(len(V), int); re_[used] = np.arange(len(used)); Vb = V[used]; fb = [[re_[v] for v in f] for f in faces]
    skin_png = PP.D + f"skins/textures/" ; import glob, re
    mh = open(glob.glob(PP.D + f"skins/{p['skin']}/*.mhmat")[0]).read(); tex = os.path.normpath(PP.D + f"skins/{p['skin']}/" + re.search(r'diffuseTexture\s+(\S+)', mh).group(1))
    ms, nt, b = mat('skin', tex=tex, rough=.48, mul=p['tone'], Subsurface_Weight=.12, Subsurface_Scale=.004); b.inputs['Subsurface Radius'].default_value = (1, .35, .2); bump(nt, b, 1300, .22)
    cloth = mat('shirt', (.05, .055, .07) if p['male'] else (.03, .03, .035), .9, Sheen_Weight=.2)[0]
    if p.get('wear') in ('shemagh', 'ghutra'): cloth = mat('thobe', (.8, .8, .78), .9)[0]
    neck = V[PP.groupverts('body')]; yn = tr['nose_tip'][1] - 118; midx = [1 if np.mean([V[v][1] for v in f]) < yn - 22 - (0 if abs(np.mean([V[v][0] for v in f])) > 60 else 25 * (1 - abs(np.mean([V[v][0] for v in f])) / 60)) else 0 for f in faces]
    body = mesh('body', Vb, fb, UV, ft, [ms, cloth], midx); sd = body.modifiers.new('s', 'SUBSURF'); sd.levels = sd.render_levels = 1
    rigid = []; soft = [(body, Vb)]
    dark = (.010, .007, .005); irisc = (.035, .015, .007) if p['race'].get('caucasian', 0) < .9 else (.055, .028, .013)
    eyes = [(eyeball(eye, s, irisc), np.array(eye[s])) for s in 'lr']
    for kind, nm in (('eyebrows', 'eyebrow00' + str(1 + hash(p['look']) % 1 + (4 if p['male'] else 0))), ('eyelashes', 'eyelashes02')) + ((('hair', p['hair']),) if p.get('hair') else ()):
        P, uv, fv, fu, mt = PP.proxy(kind, nm, V); t = mt.get('diffuseTexture'); m, nt, b = mat(kind, (.02, .015, .012), .5, tex=t, alpha=True, mul=p.get('hairmul', (.30, .25, .22)) if kind == 'hair' else (.3, .25, .22), Specular_IOR_Level=.3)
        if kind != 'hair': P = P + [0, 0, .25]
        rigid.append(mesh(kind, P, fv, uv, fu, [m]))
    if p.get('beard'): rigid.append(beard(V, faces, p, tr))
    soft += scarf(V, allf, p, tr, p.get('wear', 'shirt'))
    if p.get('glasses'): rigid += ownglasses(tr)
    hnd = hand(mat('handskin', tuple(.55 * a * b_ for a, b_ in zip(p['tone'], (.9, .62, .48))), .5, Subsurface_Weight=.1, Subsurface_Scale=.004)[0])
    cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(FOV_V); cam.clip_start = .02; co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co
    return sc, dict(soft=soft, rigid=rigid, eyes=eyes, hand=hnd, cam=co, tr=tr, p=p)
CONV = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]])
def M4(R, t):
    from mathutils import Matrix
    A = np.eye(4); A[:3, :3] = CONV @ R @ CONV.T; A[:3, 3] = CONV @ np.array(t) * .001; return Matrix(A.tolist())
def place(st, t):
    q = MO.pose(t); R = MO.rot(q['yaw'], q['pitch'], q['roll']); sh = np.array([q['sx'], q['sy'], 0]); off = MO.PIVOT - R @ MO.PIVOT + sh
    for o, V0 in st['soft']:
        w = np.clip((V0[:, 1] + 185) / 85, 0, 1); w = (w * w * (3 - 2 * w))[:, None]; P = (V0 @ R.T + off) * w + (V0 + sh) * (1 - w)
        o.data.vertices.foreach_set('co', B(P).astype(np.float32).ravel()); o.data.update()
    for o in st['rigid']: o.matrix_world = M4(R, off)
    pos, A = MO.cam_axes(q); gz = []
    for (o, s), c in st['eyes']:
        cw = R @ c + off; g = R.T @ (pos - cw); g /= np.linalg.norm(g); y = math.atan2(g[0], g[2]); p_ = -math.asin(np.clip(g[1], -1, 1)); lim = math.radians(32); y = np.clip(y, -lim, lim); p_ = np.clip(p_, -lim, lim)
        cy, sy, cp, sp = math.cos(y), math.sin(y), math.cos(p_), math.sin(p_); Rg = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
        for x in (o, s): x.matrix_world = M4(R @ Rg, cw)
        gz.append((Rg @ [0, 0, np.sqrt(st['tr']['eye']['rad'] ** 2 - (st['tr']['iris'] / 2) ** 2)] + c).tolist())
    h = q['hand']; m = np.array(st['tr']['nose_tip']); hp = np.array([30 * (1 - min(h, 1)) + 14, m[1] - 75 - 260 * (1 - min(h, 1)) + 72 * max(0, h - 1), m[2] + 26 - 6 * max(0, h - 1)]) + [28 * max(0, h - 1), 0, 0]
    for o in st['hand']: o.hide_render = h < .01; o.matrix_world = M4(MO.rot(0, 0, 14), hp + sh)
    from mathutils import Matrix
    Rc = np.eye(4); Rc[:3, :3] = CONV @ A.T; Rc[:3, 3] = CONV @ pos * .001; st['cam'].matrix_world = Matrix(Rc.tolist())
    return dict(t=round(t, 4), **{k: float(v) for k, v in q.items()}, pupils=gz, seg=MO.seg(t))
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('person'); a.add_argument('scene'); a.add_argument('out'); a.add_argument('--t'); a.add_argument('--range', nargs=2, type=int); a.add_argument('--spp', type=int, default=24); a.add_argument('--pct', type=int, default=100); a = a.parse_args()
    os.makedirs(a.out, exist_ok=True); sc, st = setup(a.person, a.scene, a.spp, a.pct); TT = times(); n = len(TT)
    todo = [(i, float(t)) for i, t in enumerate(a.t.split(','))] if a.t else [(i, TT[i]) for i in range(a.range[0], min(n, a.range[1]))] if a.range else list(enumerate(TT))
    rows = []
    for i, t in todo:
        r = place(st, t); r['i'] = i; rows.append(r); f = f'{a.out}/{i:04d}.jpg'
        if os.path.exists(f): continue
        sc.render.filepath = f + '.tmp.jpg'; bpy.ops.render.render(write_still=True); os.replace(f + '.tmp.jpg', f)
    json.dump(dict(person=a.person, scene=a.scene, w=W, h=H, f=F, head=st['tr'], frames=rows), open(f"{a.out}/truth_{todo[0][0]:04d}.json", 'w'))
