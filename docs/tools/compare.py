# Renders each mapped app screen (Expo web, 390x844 @2x) next to its design PNG and scores the match.
# Output: /home/claude/app-out/v26-compare/<name>.jpg (design | app | difference) + index.json + SUMMARY.md
import asyncio, json, os, sys, subprocess
from PIL import Image, ImageChops, ImageDraw
import numpy as np
from skimage.metrics import structural_similarity as ssim
OUT='/home/claude/app-out/v26-compare'; PNG='/home/claude/uiux/out/png'; RAW='/tmp/v26-raw'
PDP='/products/selfie-sl2927-59'; CL='/products/colored-contact-lenses-lensme-honey'; CLC='/products/contact-lenses-coopervision-evolve-monthly'
M=[ # design, app path, lang, extra
 ('03-home','/home','ar',''),('03-home-en','/home','en',''),('04-search','/home','ar','c:home-search'),
 ('05-plp','/collections/eyeglasses-all-brands','ar',''),('06-pdp',PDP,'ar',''),('06-pdp-en',PDP,'en',''),
 ('10-tryon','/try-on/selfie-sl2927-59','ar',''),('11-cart','/cart','ar',''),('13-confirmed','/cart','ar',''),
 ('14-antique','/collections/classic','ar',''),('15-antique-pdp','/products/trenti-maxter-black-sunglasses','ar',''),
 ('16-brands','/collections/barakat-brands','ar',''),('17-brand','/collections/selfie','ar',''),
 ('18-cl-plp','/collections/colored-contact-lenses','ar',''),('19-cl-pdp',CL,'ar',''),('20-cl-clear-pdp',CLC,'ar',''),
 ('21-cl-tryon','/lens-try-on/colored-contact-lenses-lensme-honey','ar',''),('21-cl-tryon-en','/lens-try-on/colored-contact-lenses-lensme-honey','en',''),
 ('22-pdp-upsell',PDP,'ar',''),('22b-branch-stock',PDP,'ar',''),('23-cart-upsell','/cart','ar',''),
 ('25-try-in-branch','/try-in-branch','ar',''),('26-sun','/collections/sunglasses-all-brands','ar',''),
 ('27-kids','/collections/kids-collections-all-eyeglasses-and-sunglasses','ar',''),('28-sale','/collections/end-of-year-sale','ar',''),
 ('29-branches','/pages/branches','ar',''),('31-shop','/home','ar','c:tab-shop'),
 ('34-booking','/book','ar',''),('35-more','/more','ar',''),('36-insurance-check','/pages/insurance-check','ar',''),('36-insurance-check-en','/pages/insurance-check','en',''),
 ('39-finder','/finder','ar',''),('41-prescriptions','/prescription','ar',''),('42-lens-guide','/lenses','ar',''),
 ('47-legal','/legal/privacy','ar',''),('48-rate-app','/pages/rate-us','ar',''),
 ('59-bot-welcome','/assistant','ar',''),('59-bot-welcome-en','/assistant','en',''),
]
EXTRA=[('acct-01-login','/sign-in','ar',''),('acct-03-orders','/account/orders','ar',''),('acct-05-wishlist','/wishlist','ar',''),('acct-11-support','/support','ar',''),('acct-13-empty-cart','/cart','ar',''),('acct-14-empty-wishlist','/wishlist','ar','')]
def score(a,b):
    A=np.asarray(a.convert('L').resize((195,422)),dtype=np.float32); B=np.asarray(b.convert('L').resize((195,422)),dtype=np.float32)
    s=ssim(A,B,data_range=255)
    ha=np.asarray(a.resize((64,64)).convert('RGB')).reshape(-1,3).mean(0); hb=np.asarray(b.resize((64,64)).convert('RGB')).reshape(-1,3).mean(0)
    col=1-np.abs(ha-hb).mean()/255
    return float(s),float(col)
def main():
    os.makedirs(OUT,exist_ok=True); os.makedirs(RAW,exist_ok=True)
    only=set(sys.argv[1:])
    jobs=[m for m in M+EXTRA if not only or m[0] in only]
    if not os.environ.get('NOSHOT'):
        for i in range(0,len(jobs),6):
            specs=[f"{n}={p},{l}"+(','+x if x else '') for n,p,l,x in jobs[i:i+6]]
            subprocess.run(['python3',os.path.join(os.path.dirname(__file__),'shot.py'),RAW]+specs,env={**os.environ,'INIT':os.path.join(os.path.dirname(__file__),'sim.js'),'WAIT':os.environ.get('WAIT','7000')},timeout=900)
    res=[]
    for n,p,l,x in jobs:
        d=f"{PNG}/{n}.png" if n.startswith('acct-') else f"{PNG}/app-{n}.png"; a=f"{RAW}/{n}.png"
        if not (os.path.exists(d) and os.path.exists(a)): res.append({'name':n,'path':p,'error':'missing'}); continue
        D=Image.open(d).convert('RGB'); D=D.crop((0,0,D.width,min(D.height,int(D.width*844/390)))).resize((390,844))
        # the design PNG includes a 47px mock status bar that the web render does not have: compare below it
        A=Image.open(a).convert('RGB').resize((390,844))
        Dc=D.crop((0,47,390,844)); Ac=A.crop((0,0,390,797))
        s,c=score(Dc,Ac)
        diff=ImageChops.difference(Dc,Ac).convert('L').point(lambda v:min(255,v*3)).convert('RGB')
        S=Image.new('RGB',(390*3+40,797+34),'#222'); dr=ImageDraw.Draw(S)
        for k,(im,t) in enumerate([(Dc,'DESIGN'),(Ac,'APP v2.6.0'),(diff,f'DIFF  ssim {s:.2f}  colour {c:.2f}')]):
            S.paste(im,(10+k*(390+10),30)); dr.text((14+k*400,8),f'{t}  {n}' if k==0 else t,fill='#fff')
        S.save(f"{OUT}/{n}.jpg",quality=82); res.append({'name':n,'path':p,'lang':l,'ssim':round(s,3),'colour':round(c,3)})
    prev={r['name']:r for r in (json.load(open(f'{OUT}/index.json')) if os.path.exists(f'{OUT}/index.json') else [])}
    for r in res: prev[r['name']]=r
    allr=list(prev.values()); json.dump(allr,open(f'{OUT}/index.json','w'),indent=1)
    ok=[r for r in allr if 'ssim' in r]
    print(f"{len(ok)} compared, mean ssim {np.mean([r['ssim'] for r in ok]):.3f}, mean colour {np.mean([r['colour'] for r in ok]):.3f}")
    for r in sorted(ok,key=lambda r:r['ssim']): print(f"  {r['name']:26s} ssim {r['ssim']:.2f} colour {r['colour']:.2f}")
main()
