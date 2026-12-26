# Try-on v2: true-scale, photo-exact (22 Dec 2026)

What changed
- `src/tryon/fit3d.ts`: metric fit maths (pure TS, unit-tested). Iris-based scale when 478 MediaPipe landmarks are
  available (`measureFace`), assumed-PD scale from ML Kit eyes (`measureFromEyes`). Head pose, perspective quad
  (`matrix3d`), arms with far-side hiding, shadow, One-Euro smoothing, PD tracker, fit verdict.
- `src/tryon/assets.ts`: loads prepared assets (the product's own photo, cut out offline with its mm calibration) from
  `EXPO_PUBLIC_TRYON_ASSETS_URL/manifest.json`. No URL or no entry: the screen behaves exactly as before.
- `src/screens/TryOnScreen.tsx`: when a prepared asset exists, the frame is drawn at its real millimetre width
  (metafields lens_width / bridge_width), with its real lens tint, real arms and a contact shadow. Tint chips are
  hidden for these frames (the tint is the product's own).
- `src/tryon/fit3d.sim.ts`, `fit3d.test.ts`, `assets.test.ts`: ground-truth simulator and tests (`npm test`).

Not verified on a device (no native build in this sandbox)
- Arm direction and the perspective squash use ML Kit yaw + the nose landmark for direction. Check on one Android and
  one iPhone that the visible arm is on the side turned to the camera.
- ML Kit has no iris landmarks: scale assumes PD 63 mm (about +-6 % between people). For metric scale in the app,
  feed `measureFace` with MediaPipe Face Landmarker results (needs a native module; see /home/claude/tryon/RESEARCH.md).

Website bundle: `assets/bo-tryon-photo-fit.js` in the theme is generated from `fit3d.ts`:
`npx esbuild src/tryon/fit3d.ts --bundle --format=iife --global-name=BoTryOnFit --target=es2018 --minify`

## 2.4.1-test additions (22 Dec 2026)
- Iris scale: local Expo module `modules/barakat-face-mesh` (MediaPipe Tasks Vision 0.10.29, Face Landmarker IMAGE mode, model bundled, 478 landmarks incl. iris). The try-on takes a silent still about once a second while the face is near-frontal, measures the PD from the iris (11.7 mm), locks the median of 3, then scales ML Kit's live eyes with it. No module / model failure: PD 63 (shown on the debug overlay).
- Frame mm from the Shopify metafields `custom.lens_width / bridge_width / temple_width` (`src/tryon/frameMeta.ts`): prepared asset first (drift vs metafields checked), else the cut-out sized 2 x lens + bridge + 15 mm, else the old relative fit. Tests: `frameMeta.test.ts`, `iris.test.ts`; live check `scripts/tryon-meta-check.ts`.
- `EXPO_PUBLIC_TRYON_ASSETS_URL` may be the manifest file itself (Shopify Files URL).
- Test build only (`EXPO_PUBLIC_TRYON_TEST=1`, EAS profile `tryon-test`): debug overlay, "Try-on test build" in More, hidden still-photo test mode (long-press). Production profile sets both try-on vars off.
- Note: the native module is autolinked into every Android build (+~14 MB: model 3.6 MB, MediaPipe JNI ~10 MB, test photos 1 MB). Exclude it from production via `expo.autolinking.exclude` if the new try-on is not shipped.

## v5 in the app (26 Dec 2026, branch tryon-app-v5)
- `live.ts` = the live fit (ML Kit points -> size, place, turn), pure; `TryOnScreen` only draws it. PD order: the customer's own (`pd.ts`, encrypted on the phone, wiped with "remove my data"), the iris on Android, 63 mm. All are PDs for looking far; `nearPdMm` takes off what the eyes turn in. No own PD = "approximate size", no verdict.
- `approved.ts`: the app's own release files, `tryon-app-index.json` (which frame AND colour gets a button) and `tryon-app-manifest.json` (its cut-out), on Shopify Files. The website's files are never read. Either one missing (404) or broken = no buttons and the saved copy is dropped; offline = the saved copy stays. Nothing is bundled. Overrides: `EXPO_PUBLIC_TRYON_APP_INDEX_URL`, `EXPO_PUBLIC_TRYON_APP_MANIFEST_URL` (replace `EXPO_PUBLIC_TRYON_ASSETS_URL`).
- Dark room: `light.ts` (rules, tested) + `useLight.ts` (phone). Android reads the light sensor (`expo-sensors`, left out on iOS), iPhone the camera's ISO x exposure time. On under 10 lux (iPhone 20) for 1.5 s, off over 50 (120) for 3 s, at most two automatic switch-ons per visit. Brightness is written down before it is raised and put back on close, blur, background and at the next start.
- `cover.ts`: hair and cloth test, port of the website's `cover` block (theme tryon-arms 8786fb3): change both together. Android only: `snapshot.ts` reads the preview, runs the face mesh on that very picture, `probe.ts` finds the line from eye to ear, `cover.ts` decides. No arm before a clear decision at 17 degrees or more, so none at all on an iPhone (no preview snapshot) or where the preview or the face mesh fails. An arm is solid or absent (150 ms).
- `AutoCamera` is controlled through `toolsRef`, not props: the face-detector `<Camera>` rebuilds its session on every render.
- Arms (26 Dec): `fit3d.ts` is the website's merged file. `spec.temple.join` in the manifest says where an arm meets the front; without it `look.ts` measures it from the two pictures on the phone. `arm.ts` / `NearArm.tsx` draw the strip as slices inside two turned views (React Native can neither warp nor slant a picture); `placed()` in `live.ts` turns the front so that both its edges are where the 3D maths wants them, also for a face beside the middle, the side wall lies inside the turned front.
