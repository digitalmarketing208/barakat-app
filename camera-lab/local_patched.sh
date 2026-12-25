#!/bin/bash
# patched engine, this machine: local_patched.sh "<person scene phones>" ...
cd "$(dirname "$0")"; export ENGINE_DIR=${ENGINE_DIR:-/home/claude/tryon/engine-review/new/assets}
for x in "$@"; do set -- $x; d=work/clips/$1_$2; [ $(ls $d/*.jpg 2>/dev/null | wc -l) -ge 288 ] || ./get_clip.sh $1 $2 $d; python3 run_clip.py $d work/patched --phones $3; done
