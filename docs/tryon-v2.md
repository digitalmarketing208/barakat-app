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
