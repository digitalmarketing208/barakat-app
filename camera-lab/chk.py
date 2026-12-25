import mediapipe as mp,cv2,json,glob,numpy as np,motion as MO,sys
from mediapipe.tasks.python import vision,BaseOptions
L=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='/home/claude/tryon/engine-review/vendor/face_landmarker.task')))
for d in sorted(glob.glob('work/chk/*')):
    T=json.load(open(glob.glob(d+'/truth_*.json')[0]))
    for r in T['frames']:
        im=cv2.imread(f"{d}/{r['i']:04d}.jpg"); res=L.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)))
        if not res.face_landmarks: print(d,r['t'],'no face'); continue
        lm=np.array([[p.x*T['w'],p.y*T['h']] for p in res.face_landmarks[0]])
        pu=np.array(r['pupils']); q={k:r[k] for k in ('yaw','pitch','roll','sx','sy','dist')}
        g=MO.project(MO.head_world(pu,q),q,T['f'])+[T['w']/2,T['h']/2]
        ir=[np.linalg.norm(lm[b+1]-lm[b+3]) for b in (468,473)]; ir=[np.mean([np.linalg.norm(lm[b+1]-lm[b+3]),np.linalg.norm(lm[b+2]-lm[b+4])]) for b in (468,473)]
        ti=T['head']['iris']*T['f']/q['dist']; a,b=sorted([lm[468],lm[473]],key=lambda x:x[0]); ga,gb=sorted(g,key=lambda x:x[0])
        print(d.split('/')[-1],r['t'],'iris px',np.round(ir,1),'true',round(ti,1),'pupil err px',np.round(np.r_[a-ga,b-gb],1))
