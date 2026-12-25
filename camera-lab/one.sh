#!/bin/bash
# one.sh <person_scene> <phone> [tag]: local run with screenshots -> work/<tag>_*.jpg row
cd "$(dirname "$0")"; k=$1_$2; [ -s work/mj/$k.mjpeg ] || python3 phone.py work/clips/$1 $2 work/mj/$k.mjpeg
h=$(python3 -c "import run_clip;print(run_clip.frame_for('$1'.rsplit('_',1)[0]))"); export ENGINE_DIR=$PWD/engine; rm -rf work/s_$k; python3 web_run.py work/mj/$k.mjpeg $h work/$k.json --lock --shots work/s_$k | cut -c1-60; python3 score.py work/$k.json | grep -o "'fails.*"
python3 - <<P
import cv2,glob,numpy as np
a=[cv2.imread(f) for f in sorted(glob.glob('work/s_$k/*.jpg'))]; a=[cv2.resize(x[int(x.shape[0]*.14):int(x.shape[0]*.8)],(260,int(260*x.shape[0]*.66/x.shape[1]))) for x in a]; cv2.imwrite('work/row_$k.jpg',np.hstack(a))
P
