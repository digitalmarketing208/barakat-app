# Launch checklist — 1 Jan (no store submission yet)

## Done in code
- Tests: `npm test` (cart lens-first/basic lens/region currency, delete-account routing, iOS plans flag, offers engine, ZATCA).
- RTL audit: arrows/chevrons, alignment and badge corners follow app language; numbers are Western digits everywhere (en-US / latn).
- Accessibility: all touchables carry role + label; icon-only buttons labelled AR+EN; tap targets raised to 44pt (hearts, round buttons, chips, nudge, close, zoom); small delete badge gets a 44pt hit area.
- Contrast: white/red 4.98:1, red on white 4.98:1; success green darkened (3.5 -> 5.4:1), soft red tint lightened so red text on it passes 4.5:1.
- Performance: lists already windowed with stable keys, getItemLayout on the gallery, memoized cards, expo-image memory-disk cache. Remaining deps flagged "unused" are peer deps of used packages (screens, worklets, nitro, linking, metro-runtime) — kept on purpose.
- iOS paid plans hidden by default (`EXPO_PUBLIC_IOS_PLANS=1` turns on).

## Owner must do
1. EAS: `eas init`, create the project, add an EXPO_TOKEN (CI) — not stored in repo.
2. Storefront API token for the SA store (`EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN`).
3. UAE: store domain + Storefront token (`EXPO_PUBLIC_UAE_SHOPIFY_DOMAIN`, `..._TOKEN`); UAE option stays hidden until both exist.
4. Customer Account API client id (`EXPO_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID`) and shop id.
5. Legal: registered company name, CR number, VAT number for policies and store listing.
6. Support hours to show in app/store listing; privacy/delete-request email (`EXPO_PUBLIC_PRIVACY_EMAIL`).
7. Returns/refund policy link for store listing and in-app.
8. Decide Apple in-app-purchase stance for Plus/Max before enabling plans on iOS.
9. Apple/Google developer accounts, store listing text, screenshots sign-off.
