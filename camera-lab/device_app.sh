#!/bin/bash
# The app on the emulator: opens the try-on for one frame, front camera = the simulated phone video. Values are read from the app's own debug overlay (test build flag).
cd "$(dirname "$0")"; W=$PWD/dev; A=sa.com.barakatoptical.app; F=${FRAME:-monaco-lite-ml1427-96-eyeglasses}
adb install -r ../apk/*.apk; for p in CAMERA ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $A android.permission.$p; done
adb shell monkey -p $A -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 25; adb exec-out screencap -p > "$W/first_open.png"
# first-open steps of our own app, on a throw-away emulator with no customer data
t() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb exec-out cat /sdcard/u.xml > "$W/tap.xml"; python tap.py "$1" "$W/tap.xml"; sleep ${2:-4}; }
t 'ابدأ التسوق' 6; t 'على الشروط وسياسة' 2; t 'متابعة' 6; adb exec-out screencap -p > "$W/step3.png"; t 'تخطي|لاحق|ليس الآن|متابعة' 6; adb exec-out screencap -p > "$W/step4.png"; t 'تخطي|لاحق|ليس الآن|متابعة' 6; adb exec-out screencap -p > "$W/step5.png"
adb logcat -c; adb shell "am start -W -a android.intent.action.VIEW -d 'barakat://try-on/$F' $A" | tee "$W/start.txt"
for i in $(seq 1 12); do sleep 3; adb exec-out screencap -p > "$W/app_$(printf %02d $i).png"; if [ $((i % 3)) = 0 ]; then adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb exec-out cat /sdcard/u.xml > "$W/ui_$(printf %02d $i).xml"; fi; done
adb shell dumpsys meminfo $A | grep -E "TOTAL PSS|TOTAL RSS" | head -2 > "$W/mem.txt"; adb shell dumpsys gfxinfo $A | grep -E "Total frames|Janky|percentile" | head -8 > "$W/gfx.txt"
adb shell dumpsys media.camera | grep -E "Client package|Camera ID" | head > "$W/cam_during.txt"; cam() { echo "$1: $(adb shell dumpsys media.camera | grep -E 'Device 10 is (open|closed)|no client instance' | head -2 | tr '\n' ' ') | $(adb shell dumpsys window | grep mCurrentFocus | head -1)" >> "$W/cam_release.txt"; }
cam "try-on open"; adb shell input keyevent KEYCODE_HOME; for s in 2 4 8 16; do sleep $((s / 2 + 1)); cam "home, about ${s}s"; done; adb exec-out screencap -p > "$W/after_home.png"
adb shell monkey -p $A -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 8; cam "back in the app"; adb shell input keyevent KEYCODE_BACK; sleep 6; cam "try-on closed with back"; adb exec-out screencap -p > "$W/after_back.png"
adb logcat -d | grep -iE "ReactNativeJS|FATAL|mlkit|mediapipe|FaceLandmark|UnsatisfiedLink|VisionCamera|Camera.*error" | tail -200 > "$W/logcat.txt"; true
