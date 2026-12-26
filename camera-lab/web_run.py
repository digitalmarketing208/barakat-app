"""Runs the website try-on engine in headless Chrome with a simulated phone camera.
python web_run.py <clip.mjpeg> <frame handle> <out.json> [--shots dir]
Engine: $ENGINE_DIR (folder with bo-tryon-photo.js + bo-tryon-photo-fit.js), else the files the storefront serves publicly today."""
import json, os, re, sys, time, pathlib, urllib.request, argparse, subprocess
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; C = HERE / 'cache' / 'web'; C.mkdir(parents=True, exist_ok=True); PH = json.load(open(HERE / 'phones.json')); PORT = os.environ.get('LAB_PORT', '8765'); ORIGIN = 'http://localhost:' + PORT
LIVE = os.environ.get('ENGINE_BASE', 'https://barakatoptical.com.sa/cdn/shop/t/96/assets/'); MANIFEST = os.environ.get('TRYON_MANIFEST', 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/tryon-manifest.json?v=1797951022')
VIS = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32'; MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
def get(u):
    n = C / re.sub(r'[^\w.-]', '_', u.split('://')[1])[-150:]
    if not n.exists(): n.write_bytes(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read())
    return n.read_bytes()
def engine(n):
    d = os.environ.get('ENGINE_DIR'); x = (pathlib.Path(d) / n).read_bytes() if d else get(LIVE + n)
    # FAULT F1: the storefront's own minifier turns import(variable) into require(), so the served engine cannot start. Undone here (unless AS_SERVED=1) so the rest can be tested.
    if os.environ.get('LAB_GPU'): x = x.replace(b'/swiftshader|llvmpipe|software|basic render/i', b'/zzz/')   # tests of the GPU path on a computer without a GPU
    return x if os.environ.get('AS_SERVED') else re.sub(rb'Promise\.resolve\(\)\.then\(function\(\)\{return __toESM\(require\((VISION\+"[^"]+")\)\)\}\)', rb'import(\1)', x)
def man():
    f = os.environ.get('TRYON_MANIFEST_FILE'); return json.load(open(f)) if f else json.loads(get(MANIFEST))
WRAP = "import * as V from './real.mjs';export * from './real.mjs';const LAB=self.LAB||{ev:{}};if(self.LAB)LAB.wrapLandmarker(V.FaceLandmarker.prototype);const F0=V.FaceLandmarker,mk=F0.createFromOptions.bind(F0);F0.createFromOptions=async(a,b)=>{if(self.LAB_CPU)b.baseOptions.delegate='CPU';LAB.delegate=b.baseOptions.delegate;const r=await mk(a,b);r.__gpu=b.baseOptions.delegate==='GPU';LAB.ev.model=performance.now();return r};"
def page(handle, lang="en", worker=False):
    cfg = dict(worker=worker, lang=lang, handle=handle, variant=1, exact=True, m=None, image=None, index=ORIGIN + '/assets/tryon-index.json', manifest=ORIGIN + '/assets/bo-tryon-photo-manifest.json', fit=ORIGIN + '/assets/bo-tryon-photo-fit.js')
    return f'<!doctype html><html lang="{lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;font-family:sans-serif"><style>img,video{{max-width:100%;height:auto}}</style><script>{(HERE / "hook.js").read_text()}</script><script type="application/json" id="c">{json.dumps(cfg)}</script><button type="button" id="b" data-bo-tryon-photo="c" style="padding:30px">Try on</button><script src="{ORIGIN}/assets/bo-tryon-photo.js" defer></script></body></html>'
def body(u):
    """every file the page needs: (bytes, content type) or None"""
    if u.startswith(ORIGIN):
        p = u[len(ORIGIN):].split('?')[0]
        if p.startswith('/p/'): return page(*p.split('/')[2:4], worker='worker=1' in u).encode(), 'text/html; charset=utf-8'
        if p.endswith('tryon-index.json'): return json.dumps(dict(v=1, f={h: [1] for h in man()})).encode(), 'application/json'
        if p.endswith('manifest.json'): return json.dumps(man()).encode(), 'application/json'
        if p.endswith('-fit.js'): return engine('bo-tryon-photo-fit.js') + b'\n;window.BoTryOnFit=LAB.wrapFit(window.BoTryOnFit||BoTryOnFit);', 'application/javascript'
        if p.endswith('bo-tryon-photo.js'): return engine('bo-tryon-photo.js'), 'application/javascript'
        return None
    if 'tasks-vision' in u:
        n = u.split('tasks-vision@0.10.32/')[1]
        if n == 'vision_bundle.mjs': return WRAP.encode(), 'application/javascript'
        return get(VIS + '/' + n.replace('real.mjs', 'vision_bundle.mjs')), 'application/wasm' if n.endswith('.wasm') else 'application/javascript'
    if 'face_landmarker' in u: return get(MODEL), 'application/octet-stream'
    if 'cdn.shopify.com' in u: return get(u), 'image/webp'
def far_pd(meta):
    """LAB_PD=1: the customer knows the PD of the prescription (true far PD of this head, to the half millimetre)"""
    if not os.environ.get('LAB_PD'): return None
    e = meta['head']['eye']; return str(round((e['l'][0] - e['r'][0]) * 2) / 2)
def split(clip):
    b = open(clip, 'rb').read(); i = 0; out = []
    while True:
        i = b.find(b'\xff\xd8\xff', i)
        if i < 0: return out
        j = b.find(b'\xff\xd9', i); j = len(b) if j < 0 else j + 2; out.append(b[i:j]); i = j
def lock(clip, handle, out, shots=None, film=None, lang='en'):
    """lock-step run: accuracy numbers do not depend on the speed of this computer"""
    meta = json.load(open(clip + '.json')); ph = PH[meta['phone']]; vw, vh, dpr = ph['view']; F = split(clip); res = dict(meta=meta, handle=handle, engine='patched' if os.environ.get('ENGINE_DIR') else 'live', mode='lock-step', rate=ph['rate'])
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']); con = []
        ctx = b.new_context(viewport=dict(width=vw, height=vh), device_scale_factor=2 if shots or film else 1, is_mobile=True, has_touch=True, permissions=['camera'])
        def route(r):
            u = r.request.url
            if '/clip/' in u: return r.fulfill(status=200, body=F[int(u.split('/')[-1].split('.')[0])], content_type='image/jpeg')
            x = body(u); r.fulfill(status=200, body=x[0], content_type=x[1], headers={'access-control-allow-origin': '*'}) if x else r.fulfill(status=404, body='')
        ctx.route('**/*', route); pg = ctx.new_page(); pg.on('console', lambda m: con.append(m.text[:200])); pg.on('pageerror', lambda e: con.append('PAGEERR ' + str(e)[:200])); pg.goto(ORIGIN + '/p/' + handle + '/' + lang)
        pg.evaluate('c=>{LAB.lockstep(c);window.LAB_WAIT=1;window.LAB_FULL=c.full}', dict(full=bool(os.environ.get('LAB_FULL')), url=ORIGIN + '/clip/', fps=meta['fps'], n=len(F), rate=ph['rate'], w=ph['w'], h=ph['h'])); pg.evaluate('p=>{p&&localStorage.setItem("bo_pd",p)}', far_pd(meta)); pg.click('#b'); pg.wait_for_timeout(150); pg.evaluate("()=>{const g=document.querySelector('.bo-tp-go');if(g)g.click()}")
        try: pg.wait_for_function('LAB.ready()', timeout=90000)
        except Exception as e: print('NOT READY', pg.evaluate('()=>[LAB.ev,LAB.ask,(document.querySelector(".bo-tp-chip")||{}).textContent,LAB.tracks.length]'), con[-6:]); con.append('not ready ' + str(e)[:80])
        stops = [(t, 'shot') for t in (SHOT if shots else [])] + [(i / 10, 'film') for i in range(260 if film else 0)] + [(99, 'end')]
        for t, k in sorted(stops):
            r = pg.evaluate('t=>LAB.go(t)', t)
            if k != 'end':
                pg.wait_for_timeout(60); f = f'{shots}/{t:04.1f}.jpg' if k == 'shot' else f'{film}/{int(round(t * 10)):04d}.jpg'; pg.screenshot(path=f, type='jpeg', quality=88)
        res.update(pg.evaluate('()=>({det:LAB.det,ev:LAB.ev,ask:LAB.ask})')); pg.evaluate("document.querySelector('.bo-tp-x').click()"); pg.wait_for_timeout(200); res['live_after_close'] = pg.evaluate("LAB.tracks.filter(t=>t.readyState==='live').length"); res['console'] = [c for c in con if 'PAGEERR' in c or 'bo-tryon' in c or 'not ready' in c][:10]; b.close()
    res['spec'] = man()[handle]['spec']; json.dump(res, open(out, 'w')); return res
def rss(pid):
    try:
        t = subprocess.run(['ps', '-eo', 'pid,ppid,rss,args'], capture_output=True, text=True).stdout.splitlines()[1:]; return max([int(l.split()[2]) for l in t if '--type=renderer' in l and 'fake' in ''.join(t)] or [0]) / 1024
    except Exception: return 0
def run(clip, handle, out, shots=None, wait=True, secs=None, throttle=True):
    meta = json.load(open(clip + '.json')); ph = PH[meta['phone']]; vw, vh, dpr = ph['view']; res = dict(meta=meta, handle=handle, engine=os.environ.get('ENGINE_DIR') and 'patched' or 'live')
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + os.path.abspath(clip), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = b.new_context(viewport=dict(width=vw, height=vh), device_scale_factor=dpr if shots else 1, is_mobile=True, has_touch=True, permissions=['camera']); con = []; post = []
        def route(r):
            q = r.request
            if q.method != 'GET' or q.post_data_buffer: post.append((q.method, q.url[:80]))
            x = body(q.url); r.fulfill(status=200, body=x[0], content_type=x[1], headers={'access-control-allow-origin': '*'}) if x else r.fulfill(status=404, body='')
        ctx.route('**/*', route); pg = ctx.new_page(); pg.on('console', lambda m: con.append(m.text[:200])); pg.on('pageerror', lambda e: con.append('PAGEERR ' + str(e)[:200])); pg.goto(ORIGIN + '/p/' + handle + ('/en?worker=1' if os.environ.get('LAB_WORKER') else ''))
        pg.evaluate('c=>{window.LAB_CAM=c}', [ph['w'], ph['h']])
        if wait: pg.evaluate('window.LAB_WAIT=1')
        cdp = ctx.new_cdp_session(pg)
        if throttle and ph['cpu'] > 1: cdp.send('Emulation.setCPUThrottlingRate', dict(rate=ph['cpu']))
        t = pg.evaluate('performance.now()'); pg.evaluate('p=>{p&&localStorage.setItem("bo_pd",p)}', far_pd(meta)); pg.click('#b'); pg.wait_for_timeout(150); pg.evaluate("()=>{const g=document.querySelector('.bo-tp-go');if(g)g.click()}")
        try: pg.wait_for_function('LAB.ev.det', timeout=120000)
        except Exception as e: con.append('no detection: ' + str(e)[:100])
        t1 = time.time(); D = secs or 27.5; k = 0; mem = 0
        while time.time() - t1 < D:
            pg.wait_for_timeout(500); mem = max(mem, rss(0))
            if shots and k < len(SHOT): 
                i = pg.evaluate('LAB.show.length?LAB.show[LAB.show.length-1][0]:-1') / meta['fps']
                if i >= SHOT[k]: pg.screenshot(path=f'{shots}/{SHOT[k]:04.1f}.jpg', type='jpeg', quality=88); k += 1
        r = pg.evaluate('()=>({det:LAB.det,show:LAB.show,ev:LAB.ev,ask:LAB.ask})'); m = {x['name']: x['value'] for x in cdp.send('Performance.enable') or cdp.send('Performance.getMetrics')['metrics']}
        pg.evaluate("document.querySelector('.bo-tp-x')&&document.querySelector('.bo-tp-x').click()"); pg.wait_for_timeout(400)
        res.update(r, click=t, jsheap=pg.evaluate('performance.memory?performance.memory.usedJSHeapSize/1048576:0'), rss=mem, live_after_close=pg.evaluate("LAB.tracks.filter(t=>t.readyState==='live').length"), dom_after_close=pg.evaluate("document.querySelectorAll('.bo-tp').length"), console=[c for c in con if 'PAGEERR' in c or 'bo-tryon' in c or 'no det' in c][:10], uploads=post); b.close()
    res['spec'] = man()[handle]['spec']; json.dump(res, open(out, 'w')); return res
SHOT = [2.5, 6.2, 7.8, 9.8, 13.0, 18.0, 24.0]
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('clip'); a.add_argument('handle'); a.add_argument('out'); a.add_argument('--shots'); a.add_argument('--cold', action='store_true'); a.add_argument('--lock', action='store_true'); a.add_argument('--film'); a = a.parse_args()
    if a.shots: os.makedirs(a.shots, exist_ok=True)
    if a.film: os.makedirs(a.film, exist_ok=True)
    r = lock(a.clip, a.handle, a.out, a.shots, a.film) if a.lock else run(a.clip, a.handle, a.out, a.shots, wait=not a.cold); print(len(r['det']), 'detections', r['ev'], r['live_after_close'], r.get('rss'), r['console'], r['det'][:1] and (r['det'][0]['vw'], r['det'][0]['vh']))
