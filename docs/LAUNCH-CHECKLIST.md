# Launch checklist — 1 Jan (no store submission yet)

## Done in code
- Tests: `npm test` (cart lens-first/basic lens/region currency, delete-account routing, iOS plans flag, offers engine, ZATCA).
- RTL audit: arrows/chevrons, alignment and badge corners follow app language; numbers are Western digits everywhere (en-US / latn).
- Accessibility: all touchables carry role + label; icon-only buttons labelled AR+EN; tap targets raised to 44pt (hearts, round buttons, chips, nudge, close, zoom); small delete badge gets a 44pt hit area.
- Contrast: white/red 4.98:1, red on white 4.98:1; success green darkened (3.5 -> 5.4:1), soft red tint lightened so red text on it passes 4.5:1.
- Performance: lists already windowed with stable keys, getItemLayout on the gallery, memoized cards, expo-image memory-disk cache. Remaining deps flagged "unused" are peer deps of used packages (screens, worklets, nitro, linking, metro-runtime) — kept on purpose.
- iOS paid plans hidden by default (`EXPO_PUBLIC_IOS_PLANS=1` turns on).

## Inputs found 20 Dec 2026 (round 2)
- Storefront token (SA): found (chat 2 Dec "iOS app build from Shopify"), verified live against barakatoptical.com.sa on API 2025-10 and 2026-10. Local `.env` only (gitignored); must be set in EAS env.
- Shop id 62068883755: chat 2 Dec; already in app.json scheme.
- Legal: CR 1010166042, VAT 300049401300003, address Al Sitteen St, Al Malaz, Riyadh 11411: website footer + /policies/terms-of-service. Filled in store/POLICIES.md.
- Returns link: https://barakatoptical.com.sa/policies/refund-policy (7 working days, refund in 14 working days). Filled in POLICIES.md.
- Account-deletion page for Google Play: https://barakat-rewards.digitalmarketing-b5c.workers.dev/account/delete (chat 2 Dec). In-app delete path already built.
- Expo account named in chat: barakatopticalsksa (EAS init still needs owner login).
- Planned launch date 1 Jan 2027 (memory, 7 Dec).

## Still NEEDS OWNER (cannot be built or found)
1. EAS: `eas init` + EXPO_TOKEN (owner login; token not stored in repo).
2. Set the Storefront token (found above) in EAS preview + production env.
3. UAE: store domain + Storefront token (UAE stays hidden until both exist).
4. Customer Account API client id (value not found in chats) and confirm the Headless "Barakat App" client type is "mobile" (on 2 Dec it was Public web, which rejects the app callback).
5. Exact registered legal name (site shows only "نظارات البركات، إحدى شركات مجموعة البركات المحدودة").
6. Support hours: CONFLICT. Website contact page: 10:00-18:00 daily except Friday. Owner memory (5 Nov): Sat-Wed 9:00-18:00, off Thu+Fri. Owner to pick. Privacy email: app default digitalmarketing@albarakatgroup.com vs website policy ask@barakatoptical.com.sa. Owner to pick.
7. Publish app-specific privacy page (/pages/app-privacy) and support page (/pages/app-support) from store/POLICIES.md (site change, owner approval).
8. Apple in-app-purchase decision for Plus/Max (iOS plans stay hidden until decided).
9. Apple ($99/yr) and Google Play ($25) developer accounts; listing + screenshot sign-off; app store link for the campaign (exists only after submission).
10. Shopify Customer Account callback `shop.62068883755.app://callback`, Admin read/write_customers scope for deletion, Cloudflare secrets (NATIONAL_ADDRESS_KEY, QITAF_*, STAFF_WA_MOBILE): per chat 2 Dec, owner-side.
11. Prescriptions on phone: no decision found (app stores them in secure storage on the phone per the draft policy).

## Done without outside action (round 2)
- Local clone at 05dcfe1: `npm ci` + `npm test` = 29/29 pass. `.env.example` documents every variable and marks owner items. Policies, store forms and checklist updated with found inputs. Nothing pushed.
