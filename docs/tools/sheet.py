import sys,os
from PIL import Image
out=sys.argv[1]; files=sys.argv[2:]; W=260;H=int(W*844/390); cols=int(os.environ.get('COLS','6'))
rows=(len(files)+cols-1)//cols
S=Image.new('RGB',(cols*(W+6),rows*(H+6)),'#888')
for i,f in enumerate(files):
    im=Image.open(f).convert('RGB'); w,h=im.size; ch=min(h,int(w*844/390)); im=im.crop((0,0,w,ch)).resize((W,int(W*ch/w)))
    S.paste(im,((i%cols)*(W+6),(i//cols)*(H+6)))
S.save(out,quality=80)
