#!/usr/bin/env bash
# launch 1: raise, restore, light sensor at 3 lux, then killed with the light on. launch 2: nothing left over.
set -ux
PKG=sa.com.barakatoptical.app
adb install -r "$GITHUB_WORKSPACE/out/emulator.apk" || exit 1
run() {
  adb logcat -c; adb shell am force-stop $PKG
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null
  for i in $(seq 1 60); do sleep 2; adb emu sensor set light 3 >/dev/null; if adb logcat -d | grep -q 'BOLIGHT {'; then break; fi; done
  adb logcat -d | grep -E 'BOLIGHT|FATAL EXCEPTION' | head -20 | tee "$GITHUB_WORKSPACE/out/$1.txt"
}
run first; run second
adb shell dumpsys package $PKG | grep -E 'android\.permission\.(WRITE_SETTINGS|ACTIVITY_RECOGNITION)' && exit 1
grep -q '"system1":false.*"system2":true' "$GITHUB_WORKSPACE/out/first.txt" && grep -q '"pixels":{"w":500.*"small":{"w":300,"h":78,"corner":0.*"mesh":{"found":false' "$GITHUB_WORKSPACE/out/first.txt" && ! grep -q 'error\|FATAL' "$GITHUB_WORKSPACE/out/first.txt" && grep -q 'BOLIGHT {"savedAtStart":null' "$GITHUB_WORKSPACE/out/second.txt"
