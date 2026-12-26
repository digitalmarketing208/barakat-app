#!/bin/bash
unset LAB_GPU   # real rule on devices: software GPU = CPU mode
# website in Safari on the iOS Simulator. There is no camera in the Simulator: frames come through hook.js (LAB_STREAM), a test path that the store page does not have.
cd "$(dirname "$0")"; W=$PWD/dev; export LAB_CLIPS=$PWD/feed; python server.py "$W" > "$W/server.log" 2>&1 & S=$!
U=$(xcrun simctl list devices available | grep "iPhone 17 (" | tail -1 | grep -oE '[0-9A-F-]{36}'); xcrun simctl boot $U; xcrun simctl bootstatus $U -b | tail -1; xcrun simctl list devices | grep $U | tee "$W/ios_device.txt"
xcrun simctl openurl $U http://localhost:8765/p/none/en; sleep 25; xcrun simctl io $U screenshot "$W/warm.png"
go() { : > "$W/marks.txt"; xcrun simctl openurl $U "http://localhost:8765/p/$FRAME/ar?mode=$2&run=$1$3"; n=0
  for i in $(seq 1 $4); do sleep 1; m=$(wc -l < "$W/marks.txt" | tr -d ' '); if [ "$m" -gt "$n" ]; then n=$m; xcrun simctl io $U screenshot "$W/$1_$(printf %02d $n).png" 2>/dev/null; fi; [ -s "$W/log_$1.json" ] && break; done; xcrun simctl io $U screenshot "$W/$1_end.png" 2>/dev/null; ls -la "$W" | grep $1; }
go ilive live "&clip=ip17&secs=45&worker=1&pd=59" 200; go ilive2 live "&clip=ip17&secs=30&worker=1&pd=59" 200; go ilock lock "&clip=ip17&rate=30&pd=59" 500
go icam cam "&secs=6" 60
kill $S; true
