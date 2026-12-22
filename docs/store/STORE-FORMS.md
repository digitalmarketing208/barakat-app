# Store form answers (draft; verify against the final build before submitting)
Answers are based on a code review of v1.0.0. Items marked CHECK depend on owner decisions.

## Google Play: Data safety
Data is encrypted in transit: YES. Users can request deletion: YES (via email/hotline and account page; in-app path exists: Account > Privacy > Delete account; account-deletion web page for Google Play: https://barakat-rewards.digitalmarketing-b5c.workers.dev/account/delete (live per chat 2 Dec 2026)).
| Data type | Collected | Shared | Purpose | Optional |
|---|---|---|---|---|
| Name, email, phone | Yes | Yes (Shopify, service providers) | Account, orders | Required for account |
| Address (delivery, National Address) | Yes | Yes (delivery partners) | Order fulfilment | Required to order |
| Precise/approx. location | Yes, only while in use | No | Nearest branch | Optional |
| Photos (picked images) | Yes | Yes (our team via WhatsApp, if user sends) | Prescription | Optional |
| Health info (prescription values) | Yes | Only if user sends it to us | Prepare lenses | Optional |
| Purchase history | Yes | Yes (Shopify) | Orders, Rewards | Required |
| Device IDs / push token | Yes | Yes (Expo push, if notifications on) | Notifications | Optional |
| Crash logs | Stored on device only | No | Diagnostics | n/a |
Camera: used on device (try-on) and for photos; not collected unless the user sends a photo.
Not collected: financial info (card data handled by Shopify checkout), contacts, audio, browsing history, advertising ID. No data sold. No ads.
Government ID: none. Face ID/fingerprint stays on device.

## Google Play: other
- App access: login is optional (browse and buy as guest), so no test account is required; provide one if account areas are reviewed (CHECK).
- Ads: No. Content rating (IARC): Everyone, shopping app, no user-generated content, no gambling (spin wheel is OFF). Target audience: 18+ (parents buying for kids; not designed for children).
- Category: Shopping. Contact: support email, hotline 800 124 8882, website. Privacy policy URL: https://barakatoptical.com.sa/policies/privacy-policy is live today; publish the app-specific text from POLICIES.md at /pages/app-privacy before submission (NEEDS OWNER approval).
- Permissions declared: CAMERA, ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION (foreground only). Background location, audio, video and audio media blocked.
- Financial features: none declared; no loans, no crypto. Health features: not a medical device app.

## Apple: App Privacy ("nutrition labels")
Data linked to the user: Contact Info (name, email, phone, address), Purchases, Health & Fitness? NO (prescription is user-supplied order info: declare as "Other User Content" / "Health" CHECK with legal), User Content (photos), Location (coarse/precise, app functionality), Identifiers (push token / user ID).
Tracking: NO (no ad SDKs, no cross-app tracking), so no ATT prompt needed.
Purposes: App Functionality, Customer Support. Not used for advertising or analytics by third parties.

## Apple: other
- Age rating questionnaire: all "None" (no violence, sexual content, profanity, horror, gambling, alcohol/drugs, medical advice, unrestricted web). Result 4+ (choose 18+ audience note if desired).
- Export compliance: `usesNonExemptEncryption: false` is set in app.json (HTTPS only).
- Account deletion (guideline 5.1.1(v)): DONE in v1.0.0. Account > Privacy has a "حذف الحساب / Delete account" button (also a row in More when signed in). Flow: confirm dialog, then a deletion request is opened as a prefilled email to `EXPO_PUBLIC_PRIVACY_EMAIL`, defaulting to digitalmarketing@albarakatgroup.com when unset, then local data is wiped (saved prescriptions, cached profile) and the user is signed out, with an in-app confirmation. Shopify's Customer Account API has no customer-delete mutation, so support deletes the customer in Shopify admin within the legal period. Optionally override `EXPO_PUBLIC_PRIVACY_EMAIL` in EAS. Tell Apple review that deletion is request-based (staff completes it). If Apple insists on instant deletion, a backend endpoint using the Admin API would be needed.
- Privacy policy URL and support URL required.
- Review notes: browsing and cart work without login; try-on needs camera permission; Rewards/Plans are Saudi-store only; UAE store appears only when configured.
- Permission strings are set bilingually (camera, photos, location, Face ID).
- Digital goods: the Plus/Max plans are sold through the Shopify checkout: CHECK with legal whether Apple in-app purchase rules (3.1.1) apply to memberships sold inside the app. DONE: Plus/Max plans are hidden on iOS by default (`showPaidPlans` in src/config.ts: Plans row, Plans tab in Rewards and the rewards subtitle). Free Rewards points/card remain. Enable later with `EXPO_PUBLIC_IOS_PLANS=1` in the iOS EAS environment. Android shows plans.
