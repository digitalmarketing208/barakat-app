#!/bin/bash
# Repeats the whole camera lab. Needs push rights on branch tryon-camera-lab.   ./lab.sh start | collect | render
# Before a re-run with new cut-outs: change run/frames.txt (person -> frame handle in the live try-on manifest).
cd "$(dirname "$0")"; R=digitalmarketing208/barakat-app; O=${OUT:-/home/claude/tryon/camera-lab/out}; export ESBUILD=${ESBUILD:-/opt/npm-tools/node_modules/esbuild}
last() { gh api "repos/$R/actions/runs?branch=tryon-camera-lab&per_page=60" --jq "[.workflow_runs[]|select(.name==\"$1\" and .conclusion==\"success\")][0].id"; }
case "$1" in
 render) date +"# %F %T" >> run/render.txt; git add -A . && git commit -qm "camera lab: render the people again" && git push -q origin tryon-camera-lab; echo "when it is done, put the run number in run/render_run.txt";;
 start) (echo "# person scene ($(date +%F_%T))"; grep -v '^#' run/render.txt) > run/web.txt; date +%s | tee run/device.txt run/app.txt > run/appios.txt; git add -A . && git commit -qm "camera lab: full run [reuse apk]" && git push -q origin tryon-camera-lab; echo started;;
 collect) W=$(last camera-lab-web); D=work/run_$W; mkdir -p $D; [ "$(ls $D)" ] || gh run download $W -R $R -D $D; python3 aggregate.py $D $O; python3 app_score.py $O/app_path.json $(find $D -name '*_daylight_*.json' ! -name '*.score.json'); python3 aggregate.py $D $O; python3 pd_study.py $O/results.csv $O; for n in camera-lab-device camera-lab-app; do i=$(last $n); mkdir -p $O/$n-$i; [ "$(ls $O/$n-$i)" ] || gh run download $i -R $R -D $O/$n-$i; done;;
 *) echo "use: $0 start | collect | render";;
esac
