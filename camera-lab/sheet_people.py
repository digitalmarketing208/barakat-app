import cv2,numpy as np,people,sys
s=sys.argv[1] if len(sys.argv)>1 else 'p_'; r=[]
for p in people.PEOPLE:
    a=[cv2.imread(f'work/{s}{p}/{i:04d}.jpg') for i in (0,1)]
    c=np.vstack([(x if x is not None else np.zeros((720,405,3),np.uint8))[170:560,60:350] for x in a]); cv2.putText(c,p,(5,20),0,.6,(0,0,255),2); r.append(c)
cv2.imwrite('work/people.jpg',np.vstack([np.hstack(r[i:i+7]) for i in range(0,14,7)]))
