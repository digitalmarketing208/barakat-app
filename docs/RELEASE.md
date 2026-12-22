# Release checklist (Barakat Optical app)

Package / bundle id: `sa.com.barakatoptical.app`. Scheme: `barakat://` and `shop.62068883755.app://`. Domestic (KSA) only.

## 0. Go-live checklist (do in this order; details in the sections below)
1. Accounts: Expo (`EXPO_TOKEN`), Apple Developer Program, Google Play Console (section 1). Create the app records: App Store Connect app (bundle `sa.com.barakatoptical.app`, note its numeric Apple ID) and Play app (package `sa.com.barakatoptical.app`).
2. `eas init` + `eas update:configure` (adds `extra.eas.projectId` + `updates.url`; without them OTA and push tokens do not work). Commit the app.json change.
3. Rewards Worker deploy + migrations + webhooks + WhatsApp templates (section 3).
4. Worker secrets (Cloudflare, never in the app or repo): `SHOPIFY_WEBHOOK_SECRET`, `WA_TEMPLATES`, `NATIONAL_ADDRESS_KEY`, `QITAF_HOOK_URL`, `QITAF_HOOK_KEY`; `DEV_MODE` unset.
5. EAS env vars for `production` (and `preview`), section 2. Minimum: `EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN`, `EXPO_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID`, `EXPO_PUBLIC_PRIVACY_EMAIL`. Do not set `EXPO_PUBLIC_GOOGLE_LOGIN` for now (Google / Shop buttons are hidden on iOS anyway, App Review 4.8).
6. Store credentials via `eas credentials` (no files in the repo): Android upload keystore (EAS generated), Play service account JSON for submit, FCM V1 key; iOS distribution cert + profile (EAS managed), APNs key, App Store Connect API key. Replace `SET_ME_*` in eas.json `submit.production.ios` (`ascAppId` = App Store Connect Apple ID, `appleTeamId`).
7. Versioning: `version` 2.1.0 lives in app.json (user-facing). Build numbers are remote (`cli.appVersionSource: remote` + `autoIncrement` on production): EAS stores and bumps `versionCode` / `buildNumber`; app.json values would be ignored, so none are set (first build = 1). Optional: `eas build:version:set` to choose a start number. Next store release: bump `version` (also changes `runtimeVersion`).
8. Build: `eas build --profile production --platform all` (Android AAB targetSdk 36, iOS with Xcode 26 / iOS 26 SDK image).
9. Submit: `eas submit --profile production --platform android` (internal track, draft) and `--platform ios` (TestFlight). Internal test on devices (section 7).
10. Store forms: listing, screenshots, Data safety, App privacy, content rating, account deletion URL (`<worker>/account/delete`, needs Worker v1.5), review notes (docs/STORE-LISTING.md).
11. Send for review: Play internal > closed > production; iOS TestFlight > App Review. A new Play personal account must run a closed test (12+ testers, 14 days) before production; an organization account does not.

## 1. Owner one-time setup
- [ ] Expo account + access token: https://expo.dev/settings/access-tokens (give to the build session as `EXPO_TOKEN`; never commit it).
- [ ] In the app folder: `eas init` then `eas update:configure` (adds `extra.eas.projectId` and `updates.url` to app.json; set `owner` if using an org).
- [ ] Apple Developer Program, USD 99/yr: https://developer.apple.com/programs/enroll/ (needed for TestFlight, App Store and push).
- [ ] Google Play Console, USD 25 one-time: https://play.google.com/console/signup (create the app with package `sa.com.barakatoptical.app`).
- [ ] Android push: create a Firebase project, add Android app `sa.com.barakatoptical.app`, download `google-services.json`, upload FCM V1 credentials with `eas credentials` (Android > Push). Reference the file via EAS file env var or `android.googleServicesFile` in app.json.
- [ ] iOS push: create an APNs key (Apple Developer > Keys), upload it in `eas credentials` (iOS > Push Notifications).
- [ ] Shopify Storefront token (public read-only; scopes `unauthenticated_read_*`, checkouts): https://admin.shopify.com/store/barakatoptical/settings/apps/development
- [ ] Customer Account API: client type Public, client id, callback `shop.62068883755.app://callback`: https://admin.shopify.com/store/barakatoptical/settings/customer_accounts (details: docs/AUTH.md).
- [ ] Plan products in Shopify with SKUs `BARAKAT-PLUS` (SAR 99/yr) and `BARAKAT-MAX` (SAR 249/yr); the Worker activates plans from paid orders with these SKUs.
- [ ] Shopify page `app-offers` (feeds in-app offers, see docs/OFFERS.md).
- [ ] Privacy policy and terms published at a public URL (store forms ask for it); Spin terms approved by management.

## 2. Env vars (EAS environments `preview` and `production`; local `.env`)
All read via `process.env.EXPO_PUBLIC_*`. Public by design, no secrets. Each feature hides when its var is unset (except where a default is shown).

| Var | Purpose | Default / notes |
|---|---|---|
| `EXPO_PUBLIC_SHOPIFY_DOMAIN` | Storefront domain | `barakatoptical.com.sa` |
| `EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN` | Storefront API token | required, catalog is empty without it |
| `EXPO_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID` | Customer Account API client id | required for sign-in |
| `EXPO_PUBLIC_SHOPIFY_SHOP_ID` | Numeric shop id fallback | `62068883755` |
| `EXPO_PUBLIC_GOOGLE_LOGIN` | `1` shows Google sign-in | only after enabled in Shopify |
| `EXPO_PUBLIC_SHOP_LOGIN` | `0` hides "Continue with Shop" | on by default |
| `EXPO_PUBLIC_PRIVACY_EMAIL` | Contact for data deletion requests | optional (WhatsApp always offered) |
| `EXPO_PUBLIC_REWARDS_API` | Rewards Worker base URL | defaults to the live `barakat-rewards...workers.dev` Worker |
| `EXPO_PUBLIC_ERP_API` | ERP gateway (branch stock) | unset = stock UI hidden (docs/ERP.md) |
| `EXPO_PUBLIC_NATIONAL_ADDRESS` | `1` = National Address lookup via the Rewards Worker (`POST /address/lookup`, key is the Worker secret `NATIONAL_ADDRESS_KEY`) | unset = feature off (docs/ADDRESS.md) |
| `EXPO_PUBLIC_BOOKING_URL` | Eye-test booking Apps Script | unset = booking goes to prefilled WhatsApp (docs/ERP.md) |
| `EXPO_PUBLIC_SUPPORT_BOARD_URL` | Customer Support Board Apps Script (order status) | unset = order tracking skips it (docs/ERP.md) |
| `EXPO_PUBLIC_QITAF` | `1` = Qitaf requests via the Rewards Worker (`POST /qitaf/request`; Zapier URL + key are Worker secrets `QITAF_HOOK_URL`, `QITAF_HOOK_KEY`) | unset or not a Rewards member = prefilled WhatsApp |
| `EXPO_PUBLIC_BRANCHES_URL` | Live branch list (GBP-derived JSON) | unset = bundled `src/data/branches.json` |
| `EXPO_PUBLIC_OFFLINE_COLLECTION_DENYLIST` | Offline catalog: comma list of collection handle prefixes NOT downloaded | default `globofilter,avada,appplaza,seguno,all-product,empty,home,frontpage` |
| `EXPO_PUBLIC_OFFLINE_COLLECTIONS` | Offline catalog: comma list of the ONLY collections downloaded | unset = every collection not on the denylist |
| `EXPO_PUBLIC_SHOPIFY_AE_DOMAIN` | UAE store Storefront domain (separate Shopify store) | unset = UAE off (section 2a) |
| `EXPO_PUBLIC_SHOPIFY_AE_STOREFRONT_TOKEN` | UAE store Storefront API token | unset = UAE off |
| `EXPO_PUBLIC_SHOPIFY_AE_CUSTOMER_CLIENT_ID` | UAE store Customer Account API client id | unset = no sign-in in the UAE |
| `EXPO_PUBLIC_SHOPIFY_AE_SHOP_ID` | UAE numeric shop id (sign-in callback `shop.<id>.app`) | needed for UAE sign-in |
| `EXPO_PUBLIC_AE_SITE_URL` | UAE website base URL | `https://<AE domain>` |
| `EXPO_PUBLIC_AE_HOTLINE` | UAE hotline as shown, e.g. `800 123 4567` | unset = no call button in the UAE (WhatsApp only) |
| `EXPO_PUBLIC_AE_WHATSAPP` | UAE WhatsApp number | unset = the Saudi WhatsApp assistant |
| `EXPO_PUBLIC_AE_EMAIL` | UAE contact email | `ask@barakatoptical.com.sa` |
| `EXPO_PUBLIC_AE_FREE_DELIVERY_OVER` | UAE free-delivery threshold in AED | `150` (placeholder, TBC by owner) |
| `EXPO_PUBLIC_AE_BRANCHES_URL` | UAE branch list JSON (same shape as `src/data/branches.json`) | unset = Branches tab, booking and branch rails hidden in the UAE |

All of these are listed in `.env.example`; `grep -rhoE "process\.env\.EXPO_PUBLIC_[A-Z_]+" src` must show no var missing from this table.

**Qitaf hook (v2.1):** the Zapier hook URL and key are no longer in the app. The Worker (v1.4) forwards member-only, rate-limited requests (3/day per member). Rotate the old hook URL/key that shipped in earlier builds. Keep the Zapier filter as a second check.

Create with `eas env:create --environment production --name NAME --value VALUE --visibility plaintext` (repeat for `preview`).

## 2a. Second country: UAE (separate Shopify store, OFF until configured)
Owner decision: the UAE is its own Shopify store, not a Market of the Saudi store. The app keeps everything per country: Storefront calls, cart (cart id keyed by country), wishlist / recently viewed, disk cache (key includes the store domain), offers manifest, customer sign-in (own token set; signing out of one store does not touch the other). The offline catalog and these Saudi-only features are hidden in the UAE: Barakat Rewards (points, card, Plus / Max, spin wheel), receipt scan (ZATCA QR), Qitaf, National Address, insurance check, Saudi branches.

To switch it on:
1. Create the UAE store's Headless channel: Storefront token (same scopes as Saudi) and, for sign-in, the Customer Account API client id. Note the numeric shop id.
2. Set `EXPO_PUBLIC_SHOPIFY_AE_DOMAIN` + `EXPO_PUBLIC_SHOPIFY_AE_STOREFRONT_TOKEN` (both required; either missing = UAE stays off), plus the optional AE vars above, in EAS `preview` first.
3. Sign-in: set `EXPO_PUBLIC_SHOPIFY_AE_SHOP_ID`; app.config.ts then adds `shop.<AE shop id>.app` to `scheme` (next to `shop.62068883755.app`). Add the same callback in the UAE Customer Account API settings, then rebuild (native change, not OTA). Without it the UAE store works as guest checkout.
4. The UAE store must have the same collection handles as Saudi for the home rails / categories (eyeglasses, sunglasses, kids, gamer...) and the lens add-on products `lens-addon-uv`, `lens-addon-blue-cut`, `lens-addon-gamers`, `lens-addon-night-driving` (priced in AED); its own `app-offers` page if it runs app offers.
5. Confirm the placeholders in `src/config.ts` (marked TBC): AED 150 free-delivery threshold, AED filter price bands, UAE hotline / WhatsApp, delivery / returns wording.
6. Test: with AE configured, More > Country appears (and onboarding offers the choice, suggested from the phone region). Switching saves the choice and restarts the app on the other store; switching back finds the first cart and sign-in again.

Config lives in `src/config.ts` (`STORES`), runtime in `src/country/`.

## 3. Rewards Worker deploy order (/home/claude/src/rw/barakat-rewards; owner runs on his PC, Claude cannot deploy)
1. Back up D1, then apply the migrations in order to the remote DB: `npx wrangler d1 execute barakat-rewards --remote --file migrations/002_spin.sql`, then `003_left.sql` (and any later numbered file). `DEPLOY.cmd` also loads `schema.sql`, which contains all of them; a hand-run `wrangler deploy` without them breaks join/leave.
2. Run `DEPLOY.cmd` (deploys Worker v1.3).
3. Confirm `DEV_MODE` is NOT set to `1` (it returns OTP codes to the caller; staff testing only).
4. Verify Shopify webhooks: `orders-paid` and `refunds-create` point to the Worker, signing secret = `SHOPIFY_WEBHOOK_SECRET`; place a test paid order with a plan SKU and check the member is credited.
5. WhatsApp templates approved and `WA_TEMPLATES` set (OTP must arrive on a real phone).
6. `spin_enabled` stays `0` until the prize table, budgets and terms are approved by management; then `POST /admin/spin { enabled: true, prizes, daily_budget_sar, monthly_budget_sar }`.
7. Smoke test: `/me/spin`, `/me/receipts`, `/me/push`, in-store QR redeem at a branch till.
8. Account deletion (Worker v1.5, before submitting 2.1.0): `DEPLOY.cmd` applies `migrations/006_deletion.sql` (via `schema.sql`). Add `read_customers` + `write_customers` to the Dev Dashboard Shopify app (new app version, approve on the store) so `POST /me/delete` sends `customerRequestDataErasure` itself; until then Shopify erasures are queued (`GET /admin/deletions`, finish in Shopify admin, `POST /admin/deletions/done`). Optional vars: `SHOPIFY_SHOP_ID` (same as `EXPO_PUBLIC_SHOPIFY_SHOP_ID`; lets a store-only app user delete), `STAFF_WA_MOBILE` + a `deletion_staff` Gupshup template (staff alert), `TURNSTILE_SITE_KEY` if `TURNSTILE_SECRET` is set. Open `<worker>/account/delete` in a browser and delete a test number end to end.

## 4. Build and submit
```
npm run typecheck && npm run lint && npm run doctor
npx expo install --fix            # patch drift only (react-native-worklets is already a dependency)
eas build --profile preview --platform android      # internal APK for device tests
eas build --profile production --platform android   # AAB, versionCode auto-incremented remotely
eas build --profile production --platform ios       # needs Apple account
eas submit --profile production --platform android  # internal track, draft
eas submit --profile production --platform ios      # TestFlight
```
Promote Play internal > closed > production only after the device matrix (section 6) passes. Fill store forms from docs/STORE-LISTING.md.

## 5. OTA rule
- `runtimeVersion` policy = `appVersion`: an update only reaches builds with the same `version` in app.json.
- JS/asset-only fix: `eas update --channel production --message "..."` (test on `preview` first).
- Any native change (new package, plugin, permission, app.json native field): bump `version`, rebuild, resubmit. Never ship such a change as OTA.

## 6. Universal links
Shopify may not serve `/.well-known/apple-app-site-association` or `/.well-known/assetlinks.json` on `barakatoptical.com.sa`, so `https://` links may open the browser, not the app. The custom scheme `barakat://` always works (push taps, in-app links). Fallback if needed: a link subdomain (for example `link.barakatoptical.com.sa`) on a host we control that serves both files, then add it to `associatedDomains` and the Android intent filters (native change, rebuild). Test with `adb shell am start -a android.intent.action.VIEW -d "https://barakatoptical.com.sa/products/x"`.

## 7. Real-device test matrix
Devices: low-end Android (2-3 GB RAM, Android 9-10), recent Android (13+), iPhone (iOS 17+). Each in Arabic (RTL) and English.
- [ ] Browse home, shop, filters, search, wishlist
- [ ] Product + lens picker (UV 249 / Blue Cut 500 / Gamers 349 / Night Driving 599), prices correct
- [ ] Cart, discount code, lens line follows frame quantity
- [ ] Checkout (Shopify hosted; Tabby/Tamara/mada/Apple Pay show)
- [ ] Sign-in / sign-out, biometric lock, account deletion: Account > Delete my account with (a) store + Rewards, (b) Rewards only (Sign in screen link), (c) nothing signed in (web page link); after (a)/(b) the app restarts signed out with an empty cart, wishlist and prescriptions
- [ ] Rewards: join, WhatsApp OTP, tier/points, QR redeem at a till, receipt scan, plans
- [ ] Spin the Wheel (after enabled): one spin, repeat blocked, terms shown, prize lands
- [ ] Virtual try-on (camera permission, low-end frame rate)
- [ ] Prescription photo share, eye test booking (WhatsApp message), booking reminder
- [ ] Branches: nearest (location prompt, deny path), hours, directions, call
- [ ] Order tracking
- [ ] Push: permission, token registered, tap opens the right screen (`barakat://`), cold and warm start
- [ ] Offline: airplane mode shows cached catalog, no crash, recovers online
- [ ] Rotation/tablet sanity, font scaling 130%, TalkBack/VoiceOver on main flows

## 8. Rollback
- Bad OTA: republish the previous good update to the channel: `eas update:republish --channel production --group <previous-group-id>` (list with `eas update:list`), or `eas update --channel production --message "revert"` from the last good commit.
- Bad native build: halt the Play rollout / remove the build from review; ship the fixed build (bump version).
- Rewards Worker kill switches (no deploy needed): `POST /admin/freeze { on: true }` freezes all points activity; `POST /admin/spin { enabled: false }` (`spin_enabled` = 0) stops the wheel. Roll the Worker back with `npx wrangler rollback`.
