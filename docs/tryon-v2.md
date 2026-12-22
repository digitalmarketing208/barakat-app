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
