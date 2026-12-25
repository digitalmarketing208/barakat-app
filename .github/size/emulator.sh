#!/usr/bin/env bash
# Run inside android-emulator-runner: launch 1 = first open with an empty cache, launch 2 = second open, offline.
set -ux
PKG=sa.com.barakatoptical.app
adb install -r "$GITHUB_WORKSPACE/out/emulator.apk" || exit 1
run() {
  adb logcat -c
  adb shell am force-stop $PKG
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null
  for i in $(seq 1 60); do
    sleep 2
    if adb logcat -d | grep -q 'BOSELFTEST {'; then break; fi
  done
  adb logcat -d | grep -E 'BOSELFTEST|FATAL EXCEPTION|AndroidRuntime' | head -40 | tee -a "$GITHUB_WORKSPACE/out/selftest-$1.txt"
}
run first
adb exec-out screencap -p > "$GITHUB_WORKSPACE/out/screen.png"
adb shell svc wifi disable; adb shell svc data disable; sleep 5
run second-offline
grep -q 'BOSELFTEST {' "$GITHUB_WORKSPACE/out/selftest-first.txt" && grep -q 'BOSELFTEST {' "$GITHUB_WORKSPACE/out/selftest-second-offline.txt"
