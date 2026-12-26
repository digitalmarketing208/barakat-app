#!/bin/bash
unset LAB_GPU   # real rule on devices: software GPU = CPU mode
# website in Chrome on the emulator. The page reports its own numbers to server.py; screenshots are taken from the device screen.
cd "$(dirname "$0")"; W=$PWD/dev; export LAB_CLIPS=$PWD/feed; python server.py "$W" > "$W/server.log" 2>&1 & S=$!
adb root; sleep 3; adb wait-for-device; adb shell getprop ro.build.version.release; adb shell dumpsys package com.android.chrome | grep versionName | head -1 | tee "$W/chrome_version.txt"
adb shell "echo 'chrome --disable-fre --no-first-run --no-default-browser-check --use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required' > /data/local/tmp/chrome-command-line"; adb shell chmod 644 /data/local/tmp/chrome-command-line; adb shell am set-debug-app --persistent com.android.chrome
for p in CAMERA RECORD_AUDIO POST_NOTIFICATIONS; do adb shell pm grant com.android.chrome android.permission.$p; done; adb reverse tcp:8765 tcp:8765
adb shell dumpsys media.camera | grep -iE "Number of camera|Facing|Orientation|Device [0-9]" | head -8 | tee "$W/cameras.txt"
go() { # name mode query seconds
  : > "$W/marks.txt"; adb shell am force-stop com.android.chrome; adb shell "am start -a android.intent.action.VIEW -n com.android.chrome/com.google.android.apps.chrome.Main -d 'http://localhost:8765/p/$FRAME/ar?mode=$2&run=$1$3'"; n=0
  for i in $(seq 1 $4); do sleep 1; m=$(wc -l < "$W/marks.txt"); if [ "$m" -gt "$n" ]; then n=$m; adb exec-out screencap -p > "$W/$1_$(printf %02d $n).png"; fi; [ -s "$W/log_$1.json" ] && break; [ $i = 25 ] && adb exec-out screencap -p > "$W/$1_t25.png"; done
  adb shell dumpsys meminfo com.android.chrome | grep -E "TOTAL PSS|TOTAL RSS" | head -2 > "$W/$1_mem.txt"; adb exec-out screencap -p > "$W/$1_end.png"; ls -la "$W" | grep $1; }
go acam cam "&secs=45&worker=1&pd=59" 160; go acam2 cam "&secs=40&worker=1&pd=59" 160
adb shell dumpsys media.camera | grep -iE "Client|active" | head > "$W/camera_after.txt"; kill $S; true
