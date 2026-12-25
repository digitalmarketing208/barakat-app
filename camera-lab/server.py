"""Test page server for the emulator / simulator runs: http://localhost:8765/p/<frame handle>/<lang>?mode=cam|lock|live&clip=<name>
mode cam  = the device's own camera (Android emulator, fed with the simulated phone video)
mode live = simulated camera video drawn on a canvas in real time (iOS Simulator has no camera): test path only
mode lock = same, in lock-step for accuracy numbers.   python server.py <workdir>  -> writes <workdir>/log_<run>.json and marks.txt"""
import http.server, json, os, sys, re, urllib.parse, web_run as W
D = sys.argv[1]; CD = os.environ.get('LAB_CLIPS', D); CL = {}
AUTO = """<script>addEventListener('load',async()=>{const q=new URLSearchParams(location.search),mode=q.get('mode'),name=q.get('clip'),sl=ms=>new Promise(r=>setTimeout(r,ms)),mark=x=>fetch('/mark?run='+q.get('run')+'&x='+encodeURIComponent(x));
let meta={};if(name)meta=await(await fetch('/meta/'+name)).json();
const img=i=>fetch('/clip/'+name+'/'+i+'.jpg').then(r=>r.blob()).then(createImageBitmap);
if(mode==='lock'){LAB.lockstep({url:'/clip/'+name+'/',fps:meta.fps,n:meta.n,rate:+q.get('rate')||15,w:meta.w,h:meta.h});window.LAB_WAIT=1}
if(mode==='live'){const cv=document.createElement('canvas');cv.width=meta.w;cv.height=meta.h;const x=cv.getContext('2d');window.LAB_STREAM=async()=>{const fr=[];const keep=Math.min(meta.n,Math.round(meta.fps*(+q.get('secs')||12)));for(let i=0;i<keep;i+=2)fr.push(await(await fetch('/clip/'+name+'/'+i+'.jpg')).blob());let k=0;x.drawImage(await createImageBitmap(fr[0]),0,0);const st=cv.captureStream(15);setInterval(async()=>{const b=await createImageBitmap(fr[k++%fr.length]);x.drawImage(b,0,0);b.close()},2000/meta.fps);return st}}
if(q.get('cpu'))window.LAB_CPU=1;LAB.err=[];addEventListener('error',e=>LAB.err.push(e.message));const ce=console.warn;console.warn=(...a)=>{LAB.err.push(a.map(String).join(' '));ce(...a)};
await sl(500);await mark('click');const t0=performance.now();if(q.get('pd'))localStorage.setItem('bo_pd',q.get('pd'));document.getElementById('b').click();await sl(1500);await mark('sheet');{const g=document.querySelector('.bo-tp-go');if(g){LAB.ev.start=performance.now();g.click()}}
if(mode==='lock'){for(let i=0;i<900&&!LAB.ready();i++)await sl(100);for(const t of [2.5,6.2,7.8,9.8,13,18,24,99]){const r=await LAB.go(t);if(t<99){await sl(400);await mark('shot'+t);await sl(1800)}}}
else{const S=+q.get('secs')||30;for(let i=0;i<S;i++){await sl(1000);if(i%3==2)await mark('shot'+i)}}
let gl='';try{const g=document.createElement('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');gl=g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)}catch(e){gl='none '+e}
const v=document.querySelector('.bo-tp video');const st=v&&v.srcObject&&v.srcObject.getVideoTracks()[0];const set=st&&st.getSettings?st.getSettings():null,lab=st?st.label:'';
let frame='';try{const c=document.createElement('canvas');c.width=270;c.height=Math.round(270*v.videoHeight/v.videoWidth)||480;const g=c.getContext('2d');g.drawImage(v,0,0,c.width,c.height);frame=c.toDataURL('image/jpeg',.8)}catch(e){frame=String(e)}
const chip=(document.querySelector('.bo-tp-chip')||{}).textContent;const o={mode,frame,ua:navigator.userAgent,gl,set,lab,chip,t0,det:LAB.det,show:LAB.show.length,ev:LAB.ev,ask:LAB.ask,err:LAB.err,delegate:LAB.delegate,stall:LAB.stall,sent:LAB.sent,dpr:devicePixelRatio,vw:innerWidth,vh:innerHeight};
const x=document.querySelector('.bo-tp-x');x&&x.click();await sl(500);o.live_after_close=LAB.tracks.filter(t=>t.readyState==='live').length;o.dom_after_close=document.querySelectorAll('.bo-tp').length;
await fetch('/log?run='+q.get('run'),{method:'POST',body:JSON.stringify(o)});document.body.textContent='LAB DONE'})</script>"""
def fix(b): return b.replace(W.VIS.encode(), (W.ORIGIN + '/cdn/tasks-vision@0.10.32').encode()).replace(W.MODEL.encode(), (W.ORIGIN + '/cdn/face_landmarker.task').encode())
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(s, *a): pass
    def out(s, b, ct='text/plain', code=200):
        s.send_response(code); s.send_header('content-type', ct); s.send_header('content-length', str(len(b))); s.send_header('access-control-allow-origin', '*'); s.end_headers(); s.wfile.write(b)
    def do_POST(s):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(s.path).query); b = s.rfile.read(int(s.headers['content-length'])); open(f"{D}/log_{re.sub(r'[^a-z0-9_-]', '', q['run'][0])}.json", 'wb').write(b); s.out(b'ok')
    def do_GET(s):
        u = urllib.parse.urlparse(s.path); p = u.path
        try:
            if p == '/mark': open(D + '/marks.txt', 'a').write(u.query + '\n'); return s.out(b'ok')
            if p.startswith(('/clip/', '/meta/')):
                n = p.split('/')[2]
                if n not in CL: CL[n] = W.split(f'{CD}/{n}.mjpeg')
                if p.startswith('/meta/'): m = json.load(open(f'{CD}/{n}.mjpeg.json')); ph = W.PH[m['phone']]; return s.out(json.dumps(dict(fps=m['fps'], n=len(CL[n]), w=ph['w'], h=ph['h'])).encode(), 'application/json')
                return s.out(CL[n][int(p.split('/')[3].split('.')[0])], 'image/jpeg')
            if p.startswith('/cdn/'): b, ct = W.body('https://x/' + p[5:])
            else:
                x = W.body(W.ORIGIN + p)
                if not x: return s.out(b'', code=404)
                b, ct = x
                if p.startswith('/p/'): b = W.page(*p.split('/')[2:4], worker='worker=1' in u.query).encode(); b = b.replace(b'</body>', AUTO.encode() + b'</body>')
                if p.endswith('.js'): b = fix(b)
                if p.endswith('manifest.json'): pass
            s.out(b, ct)
        except (BrokenPipeError, ConnectionResetError): pass
        except Exception as e: s.out(str(e).encode(), code=500)
if __name__ == '__main__': http.server.ThreadingHTTPServer(('0.0.0.0', int(W.PORT)), H).serve_forever()
