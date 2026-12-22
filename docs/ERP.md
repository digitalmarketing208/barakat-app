# ERP integration (Business Central / LS Central)

## Architecture
App -> **ERP gateway** (small backend proxy, `EXPO_PUBLIC_ERP_API`, optional) -> Business Central (API v2.0 / OData)
or LS Central Commerce Service. The app holds no ERP credentials and never calls the ERP directly.
If the env var is unset every `erp.*` call returns `null` and `useBranchStock().enabled` is `false` (UI hidden).
Code: `src/erp/{types,client,useBranchStock}.ts`.

### Using branch stock in a screen
```tsx
import { useBranchStock } from '../erp/useBranchStock';
import { branchLabel } from '../branches';
const { data, loading, enabled } = useBranchStock(product.handle);
if (!enabled) return null; // gateway not configured: render nothing
// data: [{ branchId: 'B101', qty: 4 }] -> show branchLabel(r.branchId, rtl) with "in stock / low / out"
```
The hook serves the cached value instantly (offline) and refreshes from the gateway; failures keep the cache. Calls: JSON only, 8s timeout, failures throw `ErpError` (typed `ErrorCode`:
`bad_request`, `unauthorized`, `not_found`, `network`, `server`).

## Gateway endpoints
1. `GET /v1/stock?sku=ABC` or `?handle=ray-ban-rb3025`
   -> `[{"branchId":"B101","qty":4},{"branchId":"B206","qty":0}]`
   `branchId` = the shop code in `src/data/branches.json` (`code`), e.g. B101 optical, C131 hearing.
2. `POST /v1/order-status`  body `{"orderNo":"BO-10234","mobile":"966501234567"}`
   -> `{"status":"ready","updatedAt":"2026-11-14T09:30:00Z","branch":"B101"}`
   status: received | processing | ready | shipped | delivered | cancelled. 404 when orderNo and mobile do not match.
3. Member: not an ERP call. `erp.member(mobile)` is a pointer to the Rewards API (`src/rewards/rewardsApi.ts`).

## Mapping: Business Central
- Handle/SKU -> `items` (`number` = SKU; gateway keeps a handle->item no. map, e.g. Shopify variant SKU = item number).
- Stock per branch -> `itemLedgerEntries` / item `inventory` filtered by `locationCode`, summed `remainingQuantity`
  (or the Item Availability by Location page). `branchId` = Location Code.
- Order status -> `salesOrders` (status Open/Released, `externalDocumentNumber` = Shopify order no.), then
  `salesInvoices` (posted) for shipped/delivered. Match customer by `phoneNumber`.

## Mapping: LS Central
- Stock: Commerce Service inventory lookup per store (`branchId` = Store No.).
- Orders: Customer Orders (Click & Collect / Ship) status; shop order no. in the external-ID field.
- Members: see `/home/claude/rewards-pkg/barakat-rewards/docs/ls-central-mapping.md` (Member Management).

## Auth
- Gateway -> Business Central: OAuth 2.0 client credentials (Microsoft Entra app registration, scope
  `https://api.businesscentral.dynamics.com/.default`), secret in the gateway's secret store only. Least-privilege
  permission set: read items, inventory, sales orders/invoices.
- App -> gateway: no secret. Public read-only data plus rate limits; order status is authorised by orderNo + mobile pair.

## Security notes
- Never put ERP URLs, tenant IDs, client secrets or tokens in `EXPO_PUBLIC_*` (they ship in the bundle).
- Gateway returns a minimal DTO only (no costs, prices, customer names, other customers' data); whitelist fields.
- Rate-limit per IP and per mobile; uniform 404 on mismatch (no order enumeration); HTTPS only; no logging of mobile numbers.
- Cache stock 30-60s at the gateway to protect the ERP API quota; the app caches offline via `src/offline.ts`.
- Stock is advisory: round to "in stock / low / out" in the UI if exact counts are sensitive.

## Current system: Microsoft Dynamics SL 2009 (per owner, 14 Nov 2026)
SL 2009 has no REST/OData API, so the gateway (not the app) reads it. Never expose SQL Server to the internet.
- Option A (recommended): nightly or 15-minute sync of read-only views from the SL SQL Server database into a small cloud store (Cloudflare D1 or Postgres); the gateway serves `/stock` and `/order-status` from that store. Works when SL is offline or being patched.
- Option B: gateway runs on a server inside the network with a read-only SQL login and a secure tunnel (Cloudflare Tunnel). Reads live, depends on SL server uptime.
- Likely SL tables (verify against the real database before building): `Inventory` (item), `INItemSite` (qty on hand and available per site/branch), `SOHeader` and `SOShipHeader` (sales order status), `Customer` (mobile/phone match for loyalty). Branch codes (C102, C199 and so on) map to SL site IDs.
- Mapping key: Shopify variant SKU = SL `InvtID`. Needs a one-time SKU audit; items without a match show no branch stock.
- Writes (online orders into SL) are out of scope for now: orders stay in Shopify and are keyed into SL by staff.
- LS Central/Business Central notes above apply only after migration; the app code does not change, only the gateway.

## Other Barakat central systems (not ERP; all optional `EXPO_PUBLIC_*`, no secrets)
Code: `src/central/**`, `src/branches.ts`, `src/config.ts` (`CENTRAL`, `CONTACT`, `SITE`). Every feature falls back to a prefilled
WhatsApp message to the hotline (wa.me/9668001248882, "الخط الساخن" 800 124 8882) when its URL is unset or the call fails.

| Env | System | Contract |
|---|---|---|
| `EXPO_PUBLIC_BOOKING_URL` | Eye-test booking Apps Script (sends WhatsApp confirmation) | `POST` body (text/plain JSON) `{name, mobile:"9665XXXXXXXX", branch:"B101", branchName, date:"YYYY-MM-DD", time:"HH:MM", type:"optical"\|"hearing", lang:"ar"\|"en", source:"app"}` -> `{ok:true, id?}`. Anything else = failure -> WhatsApp. |
| `EXPO_PUBLIC_SUPPORT_BOARD_URL` | Customer Support Board Apps Script `/exec` URL | `POST` form `rpc={channel:"barakat-shopify-rpc-v1", id:"req_…", format:"json", method:"publicTrackOrder", args:[order, mobile]}` -> `{ok:true, result:{orderNo, step:{current 1-4, cancelled}, pickup, branch, updatedAt}}`. The mobile never goes in a URL; the board throttles lookups (400/10 min site-wide, 12/hour per order). |
| `EXPO_PUBLIC_QITAF` (=1) | Qitaf assisted request via Rewards Worker `POST /qitaf/request` (member token), forwarded to the Zapier catch hook | `POST {name, mobile, order, branch, points, lang, source:"app"}` -> Zapier `{status:"success"}`. Staff complete the redemption with the customer on WhatsApp. Qitaf and Barakat Rewards points are never combined on one invoice. The hook URL and key are Worker secrets (v1.4), not in the app. |
| `EXPO_PUBLIC_BRANCHES_URL` | Branch list (GBP-derived) | `GET` -> JSON array, same shape as `src/data/branches.json`. Validated entry by entry; fewer than 10 valid entries = ignored. Cached on disk, refreshed at most every 6 h; bundled copy is the fallback. |

**Qitaf hook hardening (owner, in Zapier).** The catch-hook URL ships inside the app, so treat it as public. Add a Zapier **Filter** as step 2: continue only if `name`, `mobile`, `points` exist, `source` = `app`, `mobile` matches `^9665\d{8}$` (Saudi mobile, as `src/central/phone.ts` normalises it) and `points` is a whole number > 0. Add a shared-secret field (for example `key`) that the filter requires to equal a value you choose; it stops casual spam but is not a real secret (anything in the app bundle is readable), so the hook must never trigger anything beyond creating a staff task. For a real secret, put a small proxy (Apps Script or the Rewards Worker) in front that holds the key server-side.

Order tracking order of sources: signed-in Shopify customer orders -> Support Board -> ERP gateway `POST /v1/order-status` -> WhatsApp.
Branch hours format: `"HH:MM-HH:MM"`, split shifts `"HH:MM-HH:MM,HH:MM-HH:MM"`, `""` = closed (Friday for hearing centres).
Open-now maths: `src/central/hours.ts` (Saudi time UTC+3, split shifts, past-midnight closes), tests in `hours.test.ts`.
Web pages (Arabic = root, English = `/en`): `/pages/insurance-check?b=<code>`, `/pages/rate-us?b=<code>`, `/pages/faqs`.
