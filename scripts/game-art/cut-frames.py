import json,subprocess
import numpy as np, cv2
from PIL import Image
al=json.load(open('all.json')); cells={f'{k}{i}':h for k,i,f,h in json.load(open('cells.json'))}
PICK=['Aziz10','She9','Galia1','Ultra4','Badaro9','MonacoLite1','Rossi3','RB4','BlueBeat6','Selfie0']
S=Image.new('RGB',(1500,1900),'white'); out=[]
for n,k in enumerate(PICK):
    p=al[cells[k]]; u=p['images'][0]['src']; f=f'hi/{k}.png'
    pass
    im=Image.open(f); print(n,k,p['handle'],'|',p['title'],'|',p['vendor'],p['product_type'],p['variants'][0]['price'],im.size,im.mode)
    if im.mode in('RGBA','LA','P'):
        im=im.convert('RGBA'); bg=Image.new('RGBA',im.size,'white'); bg.alpha_composite(im); im=bg
    a=np.asarray(im.convert('RGB')).astype(np.float32)
    # white level then "un-multiply" white: exact original look on a white shelf, clear lenses stay clear
    m=a.min(2); mx=a.max(2)
    alpha=np.clip((250-m)/250,0,1)
    # soft grey shadow under the frame: neutral + light + connected to the outside, below the object
    solid=((m<186)|((mx-m)>22)).astype(np.uint8)
    solid=cv2.morphologyEx(solid,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    cn,lab,st,_=cv2.connectedComponentsWithStats(solid)
    keep=np.isin(lab,[i for i in range(1,cn) if st[i,4]>a.shape[0]*a.shape[1]*0.00004]).astype(np.uint8)
    hull=np.zeros_like(keep); cs,_=cv2.findContours(cv2.dilate(keep,np.ones((9,9),np.uint8)),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(hull,cs,-1,1,-1); hull=cv2.erode(hull,np.ones((5,5),np.uint8))
    alpha*=cv2.GaussianBlur(hull.astype(np.float32),(5,5),0)
    al3=np.maximum(alpha,1e-3)[...,None]; rgb=np.clip((a-255*(1-al3))/al3,0,255)
    ys,xs=np.where(alpha>0.12); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    o=np.dstack([rgb,alpha*255]).astype(np.uint8)[y0:y1,x0:x1]
    w=[160,190,230,280,330,390,450,520,600,700][n]
    I=Image.fromarray(o,'RGBA'); I=I.convert('RGBa').resize((w,round(w*I.height/I.width)),Image.LANCZOS).convert('RGBA'); I.save(f'cut/p{n}.png')
    out.append(dict(level=n,key=k,handle=p['handle'],w=I.width,h=I.height,aspect=round(I.width/I.height,3)))
    t=I; x=(n%2)*750+10; y=(n//2)*370+10; S.paste(t,(x,y),t)
json.dump(out,open('out.json','w'),indent=1); print([o['aspect'] for o in out]); S.save('cut.png')
