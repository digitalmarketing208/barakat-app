import json,subprocess,re,collections,concurrent.futures as cf,os
import numpy as np, cv2
from PIL import Image
al=json.load(open('all.json'))
HOME={'Selfie','Galia','Aziz','Badaro','She','She Kids','Monaco','Monaco Lite','Rossi Club','Ultra Lite','Mr.I','Blue Beat','Blue Beat Kids','Macaron','R&B'}
rej=collections.Counter(); C=[]
for h,p in al.items():
    if p['vendor'] not in HOME: continue
    if p['product_type'] not in('Eyeglasses','Sunglasses'): rej['type']+=1; continue
    txt=(h+' '+p['title']+' '+' '.join(p['tags'])).lower()
    if 'gamer' in txt or 'gaming' in txt or 'blue light' in txt: rej['gamer']+=1; continue
    v=[x for x in p['variants'] if x['available']]
    if not v or not p['images']: rej['stock/photo']+=1; continue
    C.append((h,p,float(v[0]['price'])))
print(len(C),rej)
def dl(c):
    h,p,_=c; f=f'full/{h}.png'
    if not os.path.exists(f) or os.path.getsize(f)<3000:
        u=p['images'][0]['src']; subprocess.run(['curl','-sL','--max-time','60','-o',f,u+('&' if '?' in u else '?')+'width=1000'])
with cf.ThreadPoolExecutor(12) as e: list(e.map(dl,C))
def cut(c):
    h,p,price=c
    try: im=Image.open(f'full/{h}.png')
    except Exception: return h,'open',None
    if im.mode!='RGB':
        im=im.convert('RGBA'); bg=Image.new('RGBA',im.size,'white'); bg.alpha_composite(im); im=bg.convert('RGB')
    a=np.asarray(im).astype(np.float32); H,W=a.shape[:2]
    b=np.concatenate([a[:8].reshape(-1,3),a[-8:].reshape(-1,3),a[:,:8].reshape(-1,3),a[:,-8:].reshape(-1,3)])
    if np.percentile(b.min(1),3)<240: return h,'background',None
    m=a.min(2); mx=a.max(2); alpha=np.clip((250-m)/250,0,1)
    s=((m<205)|((mx-m)>18)).astype(np.uint8); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(s)
    keep=np.isin(lab,[i for i in range(1,n) if st[i,4]>H*W*0.00006]).astype(np.uint8)
    if keep.sum()<H*W*0.0045: return h,'empty',None
    cs,_=cv2.findContours(cv2.dilate(keep,np.ones((9,9),np.uint8)),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    big=max(cs,key=cv2.contourArea); hull=np.zeros_like(keep); pts=np.vstack(cs); rim=cv2.contourArea(big)<0.45*cv2.contourArea(cv2.convexHull(pts)); cv2.drawContours(hull,[cv2.dilate(np.zeros(1),None)] if 0 else cs,-1,1,-1); hull=cv2.erode(hull,np.ones((4,4),np.uint8))
    if rim: cv2.drawContours(hull,[cv2.convexHull(pts)],-1,1,-1); hull=cv2.dilate(hull,np.ones((25,25),np.uint8))
    x,y,w,hh=cv2.boundingRect(big)
    if not rim and sum(cv2.contourArea(k) for k in cs if k is not big)>0.35*cv2.contourArea(big): return h,'pieces',None
    alpha*=cv2.GaussianBlur(hull.astype(np.float32),(3,3),0)
    ys,xs=np.where(alpha>0.12); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    asp=(x1-x0)/(y1-y0)
    if not 2.0<=asp<=3.7: return h,'aspect %.1f'%asp,None
    A=alpha[y0:y1,x0:x1]; sym=np.abs(A-A[:,::-1]).mean()/max(A.mean(),1e-3)
    lim=0.42 if A.mean()>.3 else 0.9 if A.mean()>.12 else 1.4
    if sym>lim: return h,'angled',None
    if x1-x0<400: return h,'small',None
    al3=np.maximum(alpha,1e-3)[...,None]; rgb=np.clip((a-255*(1-al3))/al3,0,255)
    o=np.dstack([rgb,alpha*255]).astype(np.uint8)[y0:y1,x0:x1]
    TW=520 if p['vendor']=='Selfie' else 400
    I=Image.fromarray(o,'RGBA').convert('RGBa').resize((TW,round(TW/asp)),Image.LANCZOS).convert('RGBA'); I.save(f'cutall/{h}.webp',quality=74,method=6)
    # colour + lens tint for variety and to drop orange lenses
    o2=np.asarray(I).astype(np.float32); hh2,ww=o2.shape[:2]; c1=o2[int(hh2*.4):int(hh2*.6),int(ww*.2):int(ww*.3)].reshape(-1,4); lens=c1.mean(0)
    vis=o2[o2[...,3]>150][:,:3]; col=vis.mean(0) if len(vis) else lens[:3]
    import colorsys
    hu,sa,va=colorsys.rgb_to_hsv(*(v/255 for v in lens[:3])); 
    if lens[3]>25 and 14/360<hu<62/360 and sa>.5 and va>.52: return h,'orange',None
    return h,'ok',dict(rim=bool(rim),ink=round(float(A.mean()),3),h=h,b=p['vendor'],price=price,cmp=float(p['variants'][0]['compare_at_price'] or 0),t=p['product_type'][0],asp=round(asp,3),lens=[int(v) for v in lens],col=[int(v) for v in col],sym=round(float(sym),2))
import shutil; shutil.rmtree('cutall'); os.mkdir('cutall'); R=[]
with cf.ProcessPoolExecutor(2) as e:
    for h,s,d in e.map(cut,C,chunksize=8):
        rej[s.split()[0]]+=1
        if d: R.append(d)
json.dump(R,open('cutall.json','w')); print(rej); B=collections.defaultdict(list)
for d in R: B[d['b']].append(d['price'])
for b,v in sorted(B.items()): v.sort(); print(b,len(v),v[0],v[len(v)//2],v[-1])
print('asp',np.percentile([d['asp'] for d in R],[5,25,50,75,95])); print(subprocess.getoutput('du -sh cutall'))
