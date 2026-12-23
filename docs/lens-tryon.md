# Coloured-lens colour try-on (22 Dec 2026)

What it is
- `src/lenstryon/engine.ts`: the drawing engine (pure TS, no dependencies). Same file as the website bundle
  `assets/bo-lens-engine.js` in the theme:
  `npx esbuild src/lenstryon/engine.ts --bundle --format=iife --global-name=BoLensEngine --target=es2018 --minify`
- `src/lenstryon/photo.ts`: photo-mode helpers (eyes from 478 landmarks or from taps, two small patches per photo).
- `src/screens/LensTryOnScreen.tsx`: selfie or gallery photo -> lens colour on the eyes, colour strip, Natural/Bold, Before.
- Entry: the try-on pill on a coloured-lens product page (`ProductScreen`), deep link `barakat://lens-try-on/<handle>`.

Switching it on
- Textures are on Shopify Files (bo-lt-<key>.png + bo-lt-manifest.json, uploaded 23 Dec 2026). Set `EXPO_PUBLIC_LENS_TRYON=1` to turn the feature on; `EXPO_PUBLIC_LENS_TRYON_URL` overrides the folder.
  Ready-made folder: `/home/claude/lens-tryon/deliver/lens-assets/` (26 Lensme colours). Unset = feature off, the
  product page shows no lens try-on pill and the route shows the "unavailable" screen. Production leaves it unset.

Eyes
- With the native `barakat-face-mesh` module (Android test build): MediaPipe iris landmarks 468-477 + eyelid contours.
- Without it (iOS, Expo Go, web): the shopper taps each eye once; the iris and the lids are found in the pixels.

Not verified on a device (no native build in this sandbox)
- Camera capture, the picker and the patch overlay were type-checked and unit-tested, not run on a phone.
- Check on one Android phone: selfie -> both eyes coloured, patches line up with the photo, colour switch under ~0.5 s.

Tests: `npx tsx src/lenstryon/engine.test.ts` (synthetic eye with known geometry). Full audit on fictional faces:
`/home/claude/lens-tryon/tools/audit.py` (REPORT.md).
