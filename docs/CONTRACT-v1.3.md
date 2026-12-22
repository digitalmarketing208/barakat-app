# Rewards API v1.3 contract (app <-> Worker). Single source for WP1 (server) and WP2/WP4 (app)

Envelope, auth, errors: as API.md v1.2. Customer endpoints use `Authorization: Bearer <customer token>`.
All new writes are idempotent. Times are ISO 8601 UTC strings. Riyadh = UTC+3 for periods.

## Spin the Wheel
- `GET /me/spin` -> `{ ok, enabled: bool, can_spin: bool, next_at: string|null, reason: null|"spin_used"|"spin_off"|"too_new"|"frozen"|"not_member"|"budget", terms_version: "1", segments: [{ id: string, kind: "points"|"discount"|"perk", label_ar, label_en, color?: string }], last: SpinResult|null }`. Never exposes weights. Segment order = clockwise order on the wheel starting at 12 o'clock.
  - The app sends `?device_id=<id>` (same id as POST) so a device-limited member sees `can_spin:false` up front. `budget` = this month's prize budget is used up (app shows "the wheel is resting, try again next month").
- `POST /me/spin` `{ device_id, idem_key, terms_version }` -> `{ ok, spin: SpinResult, next_at, member }`.
  - Same `idem_key` again -> same stored result (200).
  - Errors: `spin_off`, `spin_used` (+ `next_at`), `spin_budget`, `not_member`, `frozen`, `device_limit`, `too_new`, `terms_required`.
  - Points prizes are usable immediately (no pending period).
- `SpinResult` = `{ id, segment_id, created_at, prize: { kind: "points"|"discount"|"perk", points?: int, sar?: number, min_order_sar?: number, discount_code?: string, perk?: "eyetest", label_ar, label_en, expires_at?: string } }`.
- `GET /me/spin/history` -> `{ ok, spins: SpinResult[] }` (latest 20).
- Admin: `POST /admin/spin` `{ enabled?, period?: "day"|"week"|"month", prizes?: [{ id, kind, points?, sar?, min_order_sar?, perk?, valid_days?, weight, label_ar, label_en, color? }], daily_budget_sar?, monthly_budget_sar?, min_account_hours? }` (validates: weights > 0 integers, every prize defined, discount sar <= 100). `GET /admin/spin/report?from&to` -> `{ ok, spins, cost_sar, by_prize: [...] }`.
- Default: disabled (`spin_enabled = 0`) until the owner approves the prize table and terms. Period `week` (ISO week, Riyadh). One spin per household per period and per device per period. Account must be >= 24 h old.

## In-store QR redeem (as docs/MEMBERSHIP.md)
- `POST /me/redeem-hold` `{ points, device_id }` -> `{ ok, hold_id, expires_at, points }` (10 min; same device -> same hold; other device -> `hold_exists`).
- `POST /me/redeem-token` `{ hold_id, device_id }` -> `{ ok, token, expires_in }` (60 s, new token kills old; `hold_not_found`, `hold_expired`, `device_mismatch`).
- `GET /me/redeem-hold/<hold_id>` -> `{ ok, status: "held"|"used"|"expired"|"cancelled", expires_at }`.
- `POST /me/redeem-cancel` `{ hold_id, device_id }` -> `{ ok }`.
- Till: `POST /till/redeem/scan` `{ token, invoice_sar, invoice? }` -> `{ ok, redemption_id, points, sar_value, member }` (`cap_exceeded` + `max_points`; single use; channel `app-qr`).

## Receipt claims (as src/receipts/api.ts)
- `POST /me/receipts` `{ qr }` (ZATCA TLV base64 QR text) -> `{ ok, claim: { id, status:"pending", match_key, date, total_sar, expected_points, expires_at } }`. Errors: `receipt_invalid`, `receipt_not_barakat`, `receipt_too_old` (> 30 days), `receipt_future`, `receipt_amount`, `limit_reached` (3/day), `duplicate`, `not_configured`.
- `GET /me/receipts` -> `{ ok, claims: [{ id, status, match_key, date, total_sar, points, created, expires_at }] }`.
- Confirmation is by till (`POST /till/receipts/confirm { match_key, invoice }`) or POS reconcile; confirmed claims earn like `/till/earn`.

## Push
- `POST /me/push` `{ token: "ExponentPushToken[...]", platform: "ios"|"android", lang: "ar"|"en" }` -> `{ ok }`. `DELETE /me/push` `{ token }` -> `{ ok }`.
- Server sends via Expo push API for: points usable, spin ready (new period), redeem code expiring, points expiring (30 days). Payload `data: { url: "barakat://..." }`.

## Other v1.3 changes
- `/me/join` accepts `channel: "app"|"web"` (default web).
- `orders-paid` webhook: plan SKUs credit the member in cart/note attribute `Member mobile` first, then customer phone.
