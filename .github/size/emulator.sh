#!/usr/bin/env bash
# Run inside android-emulator-runner: two launches (empty cache, then offline) and then every camera screen.
set -ux
PKG=sa.com.barakatoptical.app
OUT="$GITHUB_WORKSPACE/out"
CRASH='FATAL EXCEPTION|Fatal signal|ClassNotFoundException|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|NoSuchMethodException|NoSuchFieldException|UnsatisfiedLinkError|AbstractMethodError|IllegalAccessError|E ReactNativeJS'
adb install -r "$OUT/emulator.apk" || exit 1
# Granted up front: a permission dialog pauses the activity, and then the probes' timers never fire.
for p in CAMERA ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $PKG android.permission.$p; done
# Crash lines of this app's processes only (system apps on the image log their own).
appcrash() { # logcat file
  local pids; pids=$(grep -oE "Start proc [0-9]+:$PKG/" "$1" | grep -oE '[0-9]+' | tr '\n' ' ')
  awk -v pids=" $pids" 'index(pids, " "$3" ")' "$1" | grep -E "$CRASH|BOSELFTEST|BOPROBE"
}
adb logcat -G 16M
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
run() {
  adb logcat -c
  adb shell am force-stop $PKG
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null
  for i in $(seq 1 90); do
    sleep 2
    if adb logcat -d | grep -q 'BOPROBE done' && adb logcat -d | grep -q 'BOSELFTEST {'; then break; fi
  done
  adb logcat -d > "$OUT/logcat-$1.txt"
  appcrash "$OUT/logcat-$1.txt" | head -80 | tee "$OUT/selftest-$1.txt"
}
run first
shot start-first
adb shell svc wifi disable; adb shell svc data disable; sleep 5
run second-offline
adb shell svc wifi enable; adb shell svc data enable; sleep 8
adb logcat -c
adb shell am force-stop $PKG
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 30; shot home
open() { # name, path, seconds
  adb shell am start -W -a android.intent.action.VIEW -d "barakat://$2" $PKG >/dev/null
  sleep "$3"
  shot "screen-$1"
  echo "SCREEN $1 pid=$(adb shell pidof $PKG | tr -d '\r') focus=$(adb shell dumpsys window | grep -m1 mCurrentFocus | tr -d '\r')" | tee -a "$OUT/screens.txt"
}
open tryon try-on 25
read -r W H < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
tap() { adb shell input tap $((W * $1 / 1000)) $((H * $2 / 1000)); sleep "$3"; }
tap 867 940 8; shot tryon-shutter   # take a photo
adb shell input keyevent KEYCODE_BACK; sleep 3
open tryon-again try-on 12
tap 133 184 8; shot tryon-flip      # switch camera
adb shell dumpsys media.camera | grep -E "Camera ID|$PKG|CONNECT" | head -20 | tee "$OUT/camera.txt"
adb shell input keyevent KEYCODE_BACK; sleep 3
open receipt receipt 10
open cart cart 10
open prescription prescription 8
open account account 8
open checkout zzcheckout 20
adb logcat -d > "$OUT/logcat-screens.txt"
appcrash "$OUT/logcat-screens.txt" | head -80 | tee "$OUT/screens-errors.txt"
# pass = probes ran on both launches and none failed, nothing crashed
for f in selftest-first selftest-second-offline; do
  grep -q 'BOPROBE done' "$OUT/$f.txt" || exit 1
done
grep 'BOSELFTEST {' "$OUT/selftest-second-offline.txt" | grep '"before":{"files":12,' | grep -qv '"error"' || exit 1
! grep -hE 'FATAL EXCEPTION|Fatal signal|BOPROBE [a-z-]+ FAIL' "$OUT"/selftest-*.txt "$OUT/screens-errors.txt"
