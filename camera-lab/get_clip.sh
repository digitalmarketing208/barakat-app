#!/bin/bash
# get_clip.sh <person> <scene> <dir>: joins the 4 rendered parts of a clip from the render run (needs GH_TOKEN)
set -e; cd "$(dirname "$0")"; run=$(cat run/render_run.txt); mkdir -p "$3"
for k in 0 1 2 3; do gh run download "$run" -R "${GITHUB_REPOSITORY:-digitalmarketing208/barakat-app}" -n "r-$1-$2-$k" -D "$3"; done; ls "$3" | wc -l
