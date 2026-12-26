# CONTEXT (handover for future chats/agents)

## What this is
Barakat Optical (Saudi optical retailer, barakatoptical.com.sa) customer app. Expo SDK 57 / React Native 0.86, React Navigation (no Expo Router; see AGENTS.md), Shopify Storefront API (API 2025-10), Arabic (default RTL) + English. Android package and iOS bundle id: `sa.com.barakatoptical.app`. Domestic (Saudi) sales only.

## Layout
- `src/` app code (screens, `shopify.ts` API client, `store.tsx` cart/wishlist + discount codes, `LensPicker.tsx`, `tryon/` virtual try-on, `i18n.tsx`). Owned by feature agents.
- `src/rewards/` Barakat Rewards (WhatsApp OTP sign-in, join, card/QR, redeem, plans). `src/spin/` Barakat Spin (دولاب البركات): server-authoritative prize wheel, `GET/POST /me/spin` with one idem_key per attempt, terms gate, budget/"wheel is resting" state; `onApplyCode(code, prize)` lets Navigation put the code on the cart with the prize's `min_order_sar` and tell the user when it is only saved. `src/central/` support hub, order tracking, insurance check, rate us. `src/legal/` privacy, terms, spin/rewards terms, first-run ConsentScreen (marketing choice is the default for the Rewards join form). `src/push/` Expo push token -> `POST/DELETE /me/push`: registered after rewards OTP verify / join, unregistered before the rewards token is cleared on sign-out or leave; taps open `data.url` (barakat://...). `src/linking.ts` deep links for `barakat://` and the website paths (tests: `src/linking.test.ts`).
- `locales/{ar,en}.json` native app-name localization (see Localization below).
- `app.json` Expo config; `eas.json` build/update profiles; `scripts/` node test scripts; `.env.example` env docs.

## Build
- Dev client: `eas build --profile development --platform android`
- Internal APK: `eas build --profile preview --platform android` (channel `preview`, EAS env `preview`)
- Store: `eas build --profile production --platform android` (autoIncrement, remote version source)
- Local checks: `npm run typecheck`, `npm run lint`, `npm test`, `npx tsx scripts/check-i18n.ts`, `npm run doctor`.

## OTA updates (expo-updates)
`runtimeVersion` policy `appVersion`, so OTA only reaches builds with the same `version` in app.json. Bump `version` whenever native code/deps change, then rebuild. Ship JS-only changes with `eas update --channel preview --message "..."` (or `production`). Each build profile has a matching channel.
OWNER TODO (one time, needs login): run `eas init` and `eas update:configure`. This adds `extra.eas.projectId` and `updates.url` to app.json. They are deliberately NOT hardcoded. Also set `owner` if using an org account.

## Env vars
Full table in docs/RELEASE.md section 2 (mirrors `.env.example`). Shopify: `EXPO_PUBLIC_SHOPIFY_DOMAIN` (default barakatoptical.com.sa), `EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN` (public read-only; without it the catalog is empty), `EXPO_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID`, `EXPO_PUBLIC_SHOPIFY_SHOP_ID`, `EXPO_PUBLIC_GOOGLE_LOGIN`, `EXPO_PUBLIC_SHOP_LOGIN`. Rewards/Spin/Push: `EXPO_PUBLIC_REWARDS_API`. Central systems: `EXPO_PUBLIC_BOOKING_URL`, `EXPO_PUBLIC_SUPPORT_BOARD_URL`, `EXPO_PUBLIC_BRANCHES_URL`, `EXPO_PUBLIC_ERP_API`. Other: `EXPO_PUBLIC_NATIONAL_ADDRESS` (1 = via Rewards Worker), `EXPO_PUBLIC_PRIVACY_EMAIL`. Every feature hides or falls back to WhatsApp when its var is unset. Locally in `.env` (gitignored); for builds create them in EAS (expo.dev > project > Environment variables) for the `preview` and `production` environments, which eas.json selects via `environment`.

## Rewards API v1.3 contract
docs/CONTRACT-v1.3.md (app <-> Worker in /home/claude/src/rw/barakat-rewards): spin (`GET /me/spin?device_id=`, `POST /me/spin`, reasons incl. `budget`, error `spin_budget`; points prizes usable immediately), in-store QR redeem holds, receipt claims, push (`POST/DELETE /me/push`, payload `data.url`).

## Direction (RTL) and language
Arabic is the default on first run; only an explicit choice (AsyncStorage `lang`) switches to English, device locale is ignored. The app owns layout direction: native RTL mirroring is off (`index.ts` calls `I18nManager.allowRTL(false)` + `forceRTL(false)`; app.json sets `expo-localization` `supportsRTL:false`, `forcesRTL:false`, also in `extra`). Arabic rows are reversed in JS (`useI18n().row`, `useDir()` with `flip = rtl !== !!I18nManager.isRTL`), and text gets `textAlign`/`writingDirection` from `T` (src/ui.tsx) or explicit styles. Changing the RTL setting is native: rebuild, not OTA.

## Shopify facts
- Home rails (collection handles): `new-arrivals-all-collections`, `gamer-vision-blue-light-gaming-glasses`, `eyeglasses-all-brands`, `sunglasses-all-brands`, `kids-collections-all-eyeglasses-and-sunglasses`, `accessories-1` (same order as the website home).
- Lens add-on products (priced add-ons): `lens-addon-uv` 249 SAR, `lens-addon-blue-cut` 500, `lens-addon-gamers` 349, `lens-addon-night-driving` 599.
- Cart pairing: a lens line shares a `_group` attribute with its frame line and also carries `For frame`; lens quantity follows the frame (`src/store.tsx`). Checkout is Shopify's hosted checkout.

## Localization / lint fix (root cause)
`lintVitalRelease` failed with `ExtraTranslation` because `locales/*.json` held a flat `{"CFBundleDisplayName": ...}`; Expo copies flat keys into Android `values-b+xx/strings.xml`, where the key had no default-locale counterpart. Per Expo docs the files must be platform-scoped: `"ios": {CFBundleDisplayName}` and `"android": {app_name}`. `app_name` exists in the default `values/strings.xml`, so no extra translation. Verified with `expo prebuild --platform android` (strings.xml only contains app_name). The lint-skipping `gradleCommand` is therefore NOT used in eas.json; if lint ever fails again, fix the cause rather than re-adding `-x lintVitalRelease`.
`expo-localization` plugin declares `supportedLocales` ar/en (per-app language).

## Native modules / plugins
`react-native-vision-camera` v5 (+ `-face-detector`, `nitro-modules`, `nitro-image`) have no Expo config plugin; they need only the CAMERA permission (already in android.permissions and iOS NSCameraUsageDescription). Android minSdk comes from RN default (24). Autolinking handles the rest. Requires a dev/preview build, not Expo Go.

## Known gaps
- Try-on v5 (docs/tryon-v2.md, last section): shows nowhere until `tryon-app-index.json` and `tryon-app-manifest.json` are on Shopify Files. Light limits, ML Kit eye points and iPhone still need a real phone.
- Try-on (vision-camera + face detector + view-shot) not tested on a real device.
- 4 frame variants still double-priced; find them in Shopify admin.
- `userInterfaceStyle: light` needs `expo-system-ui` on Android to take effect.
- iOS not built/tested.

## Security
Never commit `.env`, keystores or tokens. The Storefront token is public-read but rotate it in Shopify if exposed; any token pasted in chats should be rotated. Keep EAS/Expo access tokens out of the repo.
