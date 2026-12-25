#!/bin/bash
# side-by-side videos on the patched engine: films.sh "<person scene phone>" ...
cd "$(dirname "$0")"; E=${ENGINE_DIR:-/home/claude/tryon/engine-review/new/assets}; T=live; [ -d "$E" ] && { export ENGINE_DIR=$E; T=patched; }; O=${OUT:-/home/claude/tryon/camera-lab/out/videos}; mkdir -p $O work/mj
for x in "$@"; do set -- $x; d=work/clips/$1_$2; k=$1_$2_$3; [ $(ls $d/*.jpg 2>/dev/null | wc -l) -ge 288 ] || ./get_clip.sh $1 $2 $d; [ -s work/mj/$k.mjpeg ] || python3 phone.py $d $3 work/mj/$k.mjpeg; h=$(python3 -c "import run_clip;print(run_clip.frame_for('$1'))"); python3 web_run.py work/mj/$k.mjpeg $h work/film_$k.json --lock --film work/film_$k | tail -1 | cut -c1-120; python3 film.py work/mj/$k.mjpeg work/film_$k $O/${k}_$T.mp4; done
