# Barakat Optical app: Design V2 and conversion plan

Date: 29 Nov 2026. Follows `docs/REDESIGN-PLAN.md` (round 1, commits `f26c5d6`, `dc3706d`).
Plan only. No source file and no git state was changed to produce it.

Goal from the owner: the most purchases the app can produce. One clean customer journey, brand-correct, no dead ends.

## 0. How this was checked

| What | How |
|---|---|
| Code | Read from the repo at `dc3706d`. File and line numbers below refer to that commit. |
| Running app | Web export at `http://127.0.0.1:8099`, Chrome 390x844, Arabic. Screens captured: onboarding (3 slides), home, shop, gamer collection, frame product page, contact-lens product page, add to cart, cart, More. |
| Live catalogue | Storefront API queries on 29 Nov 2026 (collections, product types, best sellers). |
| Brand files | Opened the four PNGs in `assets/brand` and `assets/icon.png`, sampled the red. |
| Research | Web sources fetched on 29 Nov 2026, listed in section 1.4. |
| Not checked | Nothing was run on a phone. English screens were not captured in this pass. The hosted Shopify checkout was not opened, so the live payment methods are unconfirmed (owner action O3). Android low-end performance findings come from reading code. |

---

## 1. Research summary

### 1.1 What makes mobile shoppers buy (Baymard)

| Finding | Number | What it means for this app |
|---|---|---|
| Average documented cart abandonment | 70.22% across 50 studies | Most carts are lost. The cart and the step into checkout deserve the most care. |
| Top reasons to abandon in checkout | Extra costs 40%, delivery too slow 20%, did not trust the site with card details 19%, forced account 18%, checkout too long 17%, errors or crashes 17%, returns policy 13%, could not see total up front 12%, not enough payment methods 9% | Show delivery cost and date, payment methods, returns and warranty before checkout. Never force sign-in. |
| Checkout design fixes | Up to 35.26% conversion gain on large sites | The app hands off to Shopify checkout, so the gain available to us is in what the shopper knows before the hand-off. |
| Shipping cost on the product page | 64% of test users looked for it there before adding to cart; 43% of sites do not show it | Product page must state delivery cost, the free-delivery threshold and a date. |
| Delivery date beats delivery speed | 48% of sites show no date | The app already shows "arrives by Tuesday 1 December". Keep it and repeat it in the cart. |
| Mobile UX state | 75% of mobile sites rated mediocre | Easy to stand out with basics done right. |
| Applied filters | 66% of mobile sites hide applied filters inside the panel | Already right in Shop (chips above the list). Keep. |
| Colour variants as separate list items | 42% of mobile sites | Catalogue issue to watch: gamer editions and colours appear as separate products. |
| Search submit button missing | 27% of mobile sites | Check the search overlay has a visible submit. |
| Validation messages too generic | 93% of mobile sites | Lens selection errors are currently system alerts. Move them inline (section 2, step 5). |
| Quantity control | Buttons, not free text; mobile users struggle most | Cart uses buttons already. Make them 44dp. |

### 1.2 Eyewear-specific drivers

- Virtual try-on. No independent, eyewear-specific conversion figure was found. The Fittingbox article only quotes Shopify's 94% average lift for 3D/AR content in general, and the Digital Commerce 360 piece is sponsored and gives no numbers. Treat try-on as a confidence tool and measure it ourselves (add-to-cart rate with and without a try-on session). A Snapchat, Publicis and NRG study in Saudi Arabia (2025) reports that 87% of apparel shoppers say AR helps their online purchase decisions.
- Fit. Ace & Tate sells frames in small, regular, large and extra-large and explains fit with three plain checks (compare sizes on a model, cheekbone gap, temples). Lenskart turns a selfie into a recommended frame size. The app has `FrameFit` numbers but no "this fits you" answer.
- Lens choice. Lens add-ons are where order value grows. Benchmarked apps present lenses as a guided step with a running total. The app has the two steps and the running total. What is missing is an explicit "frame only" choice, inline errors and the prescription handled in the same place.
- Prescription. Zenni stores prescriptions for the whole family; Nahdi accepts an uploaded e-prescription. Asking for the prescription after purchase, not before, keeps the path short. The app already defers it to WhatsApp. Make that promise explicit and visible.
- Repeat purchase. Contact lenses are the app's best sellers today (10 of the 12 best-selling products on 29 Nov 2026 are contact lenses or lens solution). There is no one-tap repeat for guests.

### 1.3 Saudi and GCC behaviour

| Topic | Evidence | Use |
|---|---|---|
| Card and wallet payments are the norm | SAMA: e-payments were 85% of retail payments in 2025 (79% in 2024) | Lead with mada and Apple Pay marks, not with cash. |
| Wallets | Checkout.com 2026: 79% of Saudi adults have bought with a digital wallet; 65% use one monthly | Apple Pay mark near the checkout button. |
| Payment trust | Checkout.com 2026: 27% abandoned a checkout over security concerns (24% in 2025); 31% were fraud victims in the last 12 months; 36% rank "my preferred method" as a top priority | Familiar marks and a plain security line near the button. "Secure checkout by Shopify" means little to a Saudi shopper. |
| Instalments | Tabby's own merchant page claims +18% conversion and +33% order value on average (vendor figure, no method given). A Tabby report cited by Arab News says 77% of Saudi consumers use BNPL for essential purchases. noon lists Tabby and Tamara splits in its store listing | Show a "4 payments of X" line on the product page and in the cart, only for providers the store really offers. |
| Cash on delivery | No reliable current share was found. Checkout.com describes a shift away from COD; noon still lists it | Show COD only if the store offers it. Do not lead with it. |
| Delivery speed | noon promises 60-minute and same-day services; Nahdi notes a 30-minute service; Baymard: slow delivery is the second abandonment reason | Keep the 48-hour promise honest and dated. Add branch pickup and reserve-at-branch as the "today" option. |
| Social proof | Snapchat/Publicis/NRG 2025: over 90% of Saudi consumers base purchase decisions on input from people they trust | Real Google rating and review count near the price. Never invented counters. |
| Loyalty | Nahdi shows points earned on orders; Zenni and Lenskart run rewards or membership | Points line on the product page exists. Repeat it in the cart. |

Honest urgency rule: a countdown only from a real `endsAt` in the manifest or offers engine, low-stock only from Shopify `quantityAvailable`, and no "N people are viewing" lines.

### 1.4 Sources

1. Baymard, cart abandonment statistics: https://baymard.com/blog/cart-abandonment-rate-statistics
2. Baymard, mobile e-commerce UX: https://baymard.com/blog/mobile-ux-ecommerce
3. Baymard, shipping costs on product pages: https://baymard.com/blog/show-shipping-costs-on-product-pages
4. Baymard, current state of checkout UX: https://baymard.com/blog/current-state-of-checkout-UX
5. SAMA, e-payments 85% of retail payments in 2025: https://www.sama.gov.sa/en-us/mediacenter/news/pages/news-1139.aspx
6. Checkout.com, payments in Saudi Arabia (June 2026): https://www.checkout.com/blog/mastering-payments-saudi-arabia
7. Tabby for business (vendor claims): https://tabby.ai/en-SA/business-2
8. Arab News, BNPL in Saudi Arabia (Dec 2024): https://www.arabnews.pk/node/2584441
9. Campaign Middle East on the Snapchat/Publicis/NRG study (Aug 2025): https://campaignme.com/94-of-saudis-use-social-platforms-to-decide-where-to-eat-shop-and-travel/
10. Fittingbox, virtual try-on and eyewear sales: https://fittingbox.com/en/resources/blog/how-virtual-try-on-boosts-eyewear-sales-a-data-driven-look
11. Digital Commerce 360, eyewear virtual try-on (sponsored, qualitative): https://www.digitalcommerce360.com/2025/09/18/how-eyeglasses-retailers-are-using-virtual-try-ons-to-boost-conversion-rates/
12. Warby Parker app page: https://www.warbyparker.com/app
13. Lenskart, App Store listing: https://apps.apple.com/us/app/id970343205
14. Zenni, App Store listing: https://apps.apple.com/US/app/id1524212453
15. Namshi, App Store listing: https://apps.apple.com/sa/app/id840127349
16. Nahdi, App Store listing: https://apps.apple.com/us/app/alnhdy-nahdi/id868704084
17. noon, App Store listing: https://apps.apple.com/sa/app/id1269038866
18. Ace & Tate size guide: https://www.aceandtate.com/gb/help/glasses-size

### 1.5 Benchmark table

Facts in the "Seen" column come from the listings and pages above. Rows marked (GK) are from general knowledge of the app, not verified in this session.

| App | Seen | Adopt |
|---|---|---|
| Warby Parker | Apple Pay at checkout, text order updates, home try-on box, photo booth sharing | Wallet mark at checkout; share a try-on photo (exists). Home try-on is out of scope: reserve-at-branch replaces it. |
| Lenskart | 3D try-on, selfie-based frame size, yearly Gold membership, COD and easy returns in the listing | "My size" fit answer on the product page (F7). |
| Zenni | 3D try-on, prescriptions stored for the family, favourites, rewards, 30-day returns, in-app chat, 4.9 from 260K ratings | Saved prescriptions exist. Put returns and chat next to the buy button. |
| Ace & Tate | Four frame sizes, three plain fit checks | Plain-words fit guidance (F7). |
| noon | 60-minute and same-day promises, COD, Tabby and Tamara, 15-day returns, seasonal events | Instalment line (F4), dated delivery, sale countdown (exists). |
| Namshi | "Get it fast", multi-item returns, item-level checkout, smart filters, wallet | Keep filters; clear returns line. |
| Nahdi | Branch pickup with nearest-branch finder, points on orders, e-prescription upload, 30-minute service | Reserve or pick up at branch (F3), points in cart. |
| All (GK) | Pinned search, five labelled tabs, cart badge, skeletons, persistent sale strip | Already in place after round 1. |

---

## 2. Funnel audit

Impact: H = directly blocks or loses purchases, M = raises doubt or effort, L = polish.

### Step 1. Open and onboarding (`src/onboarding/Onboarding.tsx`, `src/legal/ConsentScreen.tsx`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 1.1 | Three slides plus consent before the first product. Slide 3 asks for notification permission before the shopper has seen anything (`Onboarding.tsx:170-180`). | One screen: logo, language, country (when two stores). Then consent, then home. Ask for notifications later, in context: after the first "notify me" tap, after the first checkout hand-off, or from the eye-health hub. | M |
| 1.2 | Page dots "look reversed" in Arabic (known bug c). Measured in the web build: slide 1 active pill at x=197 (right), slide 2 at x=183 (middle), slide 3 at x=169 (left). That is the correct RTL order: progress starts on the right. The reason it reads as wrong is that an elongated pill gives no sense of direction, and the active colour is amber on red. | With 1.1 the dots disappear. If slides are kept, replace dots with cumulative segments that fill from the reading-start edge (`k <= i` is filled), so direction is unmistakable in both languages. | L |
| 1.3 | No swipe between slides; only the button moves forward. | Moot after 1.1. | L |
| 1.4 | Maroon-to-red gradient with an amber glasses icon is the old look. | White screen, red "bo" mark, black text, one red button (section 3). | M |
| 1.5 | Language toggle on slide 1 sets the language live. With per-language fonts (section 3.3) a language change reloads the app. | Handled in WP-A: reload lands back on the same screen. | L |

### Step 2. Home (`src/screens/HomeScreen.tsx`, `src/HomeSections.tsx`, `src/home/*`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 2.1 | Known bug a. The sale block's "All" tab showed contact lenses and lens products, not the sale. `SaleBlock.tsx:85` and `HomeScreen.tsx:42` call `useProducts(..., collection)`; when the collection is missing or empty, `useProducts.ts:38-42` silently runs a store-wide best-selling search. Seen in the web build: first cards under "All" were Frequency and Lensme contact lenses. | Strict mode (section 5, B1). No fallback for manifest-driven lists. An empty tab is removed; an empty grid hides the block's product area; an empty rail hides with its heading. | H |
| 2.2 | The sale video poster is the hero artwork cropped with `cover`. In Arabic the headline is cut ("خفيضات", "70"). | Poster drawn with `contain` on a black card until a real poster exists (owner action O2), then `cover`. | M |
| 2.3 | Header is a maroon gradient (`TopBar.tsx:46`). Brand is white with a pop of red. | White header, colour lockup, dark icons, red cart badge. Home sets `<StatusBar style="dark">` (`HomeScreen.tsx:186`). | M |
| 2.4 | Language toggle holds a permanent header slot (`TopBar.tsx:55`). | Move to Account. Header keeps wishlist and cart. | L |
| 2.5 | No trust message above the fold. | One quiet strip under the search field, rotating real facts: "توصيل خلال 48 ساعة", "فحص نظر مجاني في كل الفروع", "ضمان 12 شهر", "استرجاع خلال 7 أيام عمل". The existing `Strap` does this; restyle to white with a hairline, red icon. | M |
| 2.6 | Returning shoppers get no shortcut to what they did last. "Continue browsing" exists; nothing for the cart or last lenses. | Personal block order: cart reminder (when the cart has items), reorder lenses (F1), continue browsing, recently viewed, price drops on saved items (F2). | H |
| 2.7 | Rails show 10 cards with no way to tell sale items apart from the title. | Card: sale price red with the old price struck, saving badge. Already there. Add the instalment hint only on the product page, not on cards (keeps lists light). | L |
| 2.8 | "من بركات" in `home.default.json:258` and `i18n.tsx` `newArrSub` breaks the brand-name rule. | "من البركات للنظارات". Sweep in WP-B (json) and WP-A (i18n). | L |

### Step 3. Browse, search, filters (`src/screens/ShopScreen.tsx`, `src/discovery/*`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 3.1 | Known bug b. No code path hides internal lens add-on products. Product type `ADD LENS OPTIONS` exists in the live catalogue, the four `lens-addon-*` handles are ordinary products, and `/products/lens-addon-uv` opens as a normal buyable page with a frame size guide (seen in the web build). | Central visibility filter (section 5, B2) applied to every list, search, rail, recently viewed, similar, wishlist and to the product route. | H |
| 3.2 | A collection link that does not resolve falls back to all products with the collection's title still in the header (same `useProducts` path as 2.1). | Shop is not manifest-driven, so keep a fallback there but make it honest: show "هذي المجموعة غير متوفرة حالياً" with a button to all products. | M |
| 3.3 | No frame-size or face-fit filter. Fit is the main eyewear doubt. | Add a "المقاس" filter group (صغير / متوسط / عريض) from the same lens-width rule `product/fit.ts` uses, applied client-side on loaded pages; hidden for non-frame categories. | M |
| 3.4 | Product types and option names arrive in English inside the Arabic UI ("Eyeglasses", "Contact Lens", "Lens Power", "Color", "Velvet"). | App-side label map for product types and the common option names; owner translates option values in Shopify (O5). | M |
| 3.5 | `Dimensions.get('window')` at module load (`discovery/Sheet.tsx:12`, `discovery/motion.tsx:46`). Wrong after fold, rotation or split screen. | `useWindowDimensions`. | L |
| 3.6 | Cards carry `shadowSoft` elevation in a two-column list. | Hairline border, no elevation (section 3.5). | L |
| 3.7 | No stable selectors for automated tests (0 `testID` in the app). | `testID` convention in section 8.1. | L |

### Step 4. Product page (`src/screens/ProductScreen.tsx`, `src/product/*`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 4.1 | Nothing near the price says how to pay, that delivery is free over 150, or that returns and warranty exist. Those sit several screens down. | Under the price, in this order: instalment line (F4), then one trust row with four items: delivery date, free delivery over the threshold, 7-working-day returns, 12-month warranty (F8). | H |
| 4.2 | The description is the full SEO text, unclamped (`ProductScreen.tsx:375-377`). On the sampled frame it runs about four screens, pushing reviews and similar products out of reach. | Clamp to 4 lines with "اقرأ المزيد". Delivery, returns and size guide become collapsed rows. | H |
| 4.3 | Sold-out products are a dead end: the button is disabled and nothing else is offered (`StickyBar.tsx:44-58`). | Sold out: the main button becomes "نبّهني إذا توفّرت" (F2), with "اسأل عن بديل" on WhatsApp beside it and similar products pulled up directly under the options. | H |
| 4.4 | One long column of equal-weight cards: fit, notes, lens picker, two action tiles, delivery, pickup, two more tiles, size guide, description, returns. | Order: gallery, title and price, pay line, trust row, options, fit answer (F7), lens picker, reserve at branch (F3), then collapsed rows, reviews, complete the look (F5), similar, recently viewed. The four action tiles reduce to two text links. | M |
| 4.5 | Option chips are `accessibilityRole="button"` (`:341`) and 40dp high. | `radio` inside a `radiogroup`, 44dp. | L |
| 4.6 | `letterSpacing: 0.5` on the product type (`:295`) and `0.4` on vendor (`ui.tsx:236`). Letter spacing breaks Arabic joining on Android when the text is Arabic. | Remove letter spacing from any text that can be Arabic. | L |
| 4.7 | "Similar" is a store-wide query by product type (`:79`), so a frame at 500 can be followed by unrelated frames, and it can return internal products. | Use the siblings query in `product/api.ts` first (same collection or vendor), filter through the visibility rule, fall back to type. | M |
| 4.8 | Horizontal rails use `inverted={rtl}` (`:390`, `:451`) while the rest of the app uses `flip`. Same result today; diverges if native RTL is ever on. | Use `useDir().flip`. | L |
| 4.9 | Regular (non-sale) prices show in red in the cart line and some rails. Round 1 rule: red only for sale price. | Enforce in `Price` and cart rows. | L |
| 4.10 | Store reviews sit far below the fold. Rating from `fetchExtras` shows only when present. | Compact line under the title: Google stars, rating and "تقييمات فروعنا على Google", tapping scrolls to reviews. Only when real data exists. | M |

### Step 5. Lens and prescription (`src/LensPicker.tsx`, `src/screens/PrescriptionScreen.tsx`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 5.1 | "Frame only" is not a visible choice. Lens rows are radios that un-select on a second tap (`LensPicker.tsx:135`), which nobody discovers. | First row "الإطار فقط (بدون عدسات)" selected by default, price +0. | M |
| 5.2 | Incomplete selection raises a system alert (`lensAlert`, `LensPicker.tsx:70`). | Inline message under the step, scroll to it, shake the step number. Sticky button label becomes "اختر نوع العدسات" until complete. | M |
| 5.3 | Lens options lack a reason to choose one. | One benefit line each and a "الأكثر طلباً" tag on a single option chosen by the owner (O6). Link "وش الفرق؟" opens the lens guide in a sheet. | M |
| 5.4 | Prescription: after adding to cart a system alert offers to go to another screen and send the photo on WhatsApp (`ProductScreen.tsx` add flow). Easy to dismiss and forget. | Keep WhatsApp as the channel (no backend change). Replace the alert with a persistent card in the cart group: "باقي ترسل لنا وصفتك" with one button that opens WhatsApp prefilled; the card stays until tapped. Also say on step 2: "ما عندك وصفة؟ فحص النظر مجاني في فروعنا" with a booking link. | H |
| 5.5 | Contact lenses: about 50 power chips in a wrap (seen on Frequency Evolve), one power for both eyes, no way to set right and left separately, no box count guidance. | Power picker sheet (F1): two wheels, right eye and left eye, "نفس المقاس للعينين" switch, adds one line per distinct power. | H |
| 5.6 | `rxViaWa` and `lensPriceNote` are 12pt muted text carrying important promises. | 14pt body, icon, same card. | L |

### Step 6. Cart (`src/screens/CartScreen.tsx`, `src/product/CartParts.tsx`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 6.1 | Trust line reads "دفع آمن عبر Shopify" (`product/strings.ts:31`, shown at `CartScreen.tsx:340`). No payment marks, no instalment line, no returns or warranty. | Above the checkout button: payment marks row (F8), instalment line for the cart total (F4), and "استرجاع خلال 7 أيام عمل · ضمان 12 شهر". Copy: "دفع آمن ومشفّر". | H |
| 6.2 | Delivery date is on the product page only. | "يوصلك بحلول {date}" in the summary, same function as `DeliveryCard`. | M |
| 6.3 | Bottom bar label is "المجموع الفرعي" while the product bar says "الإجمالي". | "الإجمالي" plus "شامل الضريبة" if prices include VAT (O7). | L |
| 6.4 | Free-delivery bar exists and works. Under the threshold it does not suggest what to add. | When under the threshold, the first upsell rail title becomes "أضف بـ{n} ر.س ويصير التوصيل مجاني" and the rail is sorted to items that close the gap (F6). | M |
| 6.5 | Round 1 listed the quantity, remove and upsell "add" controls as under 44dp. They look fixed in the web build; not measured. | Confirm 44dp with test T-VIS-2; fix any that fail. | L |
| 6.6 | Promo code box is always open and prominent. An empty code box sends shoppers away to hunt for codes. | Collapsed row "عندك كود خصم؟"; opens on tap; stays open when a code is applied. | M |
| 6.7 | Points are not mentioned in the cart. | One line: "تكسب {n} نقطة مع هذا الطلب" using the same earn rate hook as the product page. Hidden where rewards are off. | L |

### Step 7. Checkout hand-off (`CartScreen.tsx:166-190`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 7.1 | The in-app browser opens with a maroon toolbar (`:174`). | White toolbar, black controls. | L |
| 7.2 | When the browser closes the app does nothing. A shopper who paid sees a full cart; one who gave up gets no help. | On return, re-read the cart with the existing `cartGet`. If Shopify reports it gone or empty, show "تم استلام طلبك" with order tracking, points and a notification opt-in. If it is still there, show a quiet card: "ما كمّلت الطلب؟ نساعدك على واتساب" plus the checkout button. No change to how the URL is built or opened. | H |
| 7.3 | Offline or pending cart changes block checkout with a banner at the top of the list while the button is at the bottom. | Keep the banner, and disable the button with the reason on the button's caption line. | L |
| 7.4 | Sign-in is optional before checkout. Correct. Keep it that way. | No change. | - |

### Step 8. Order tracking (`src/central/OrderTrackScreen.tsx`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 8.1 | Tracking asks for the order number each time. | Remember the last order number and phone on the device; signed-in users see their latest order status as a card on Account and Home. | M |
| 8.2 | No next action after "delivered". | Card: "قيّم تجربتك" and, for lenses, "اطلبها مرة ثانية". | L |
| 8.3 | Form has no `KeyboardAvoidingView` (noted in round 1, still open). | Add. | L |

### Step 9. Retention (`src/rewards/*`, `src/account/*`, `src/auth/AccountSections.tsx`, `src/push`)

| # | Friction | Fix | Impact |
|---|---|---|---|
| 9.1 | Reorder exists only for signed-in customers inside Account (`AccountSections.tsx:239`). Guests, the majority, have nothing. | F1: device-side "my lenses" card on Home and on the contact-lens product page. | H |
| 9.2 | Wishlist is a static list. No reason to come back. | F2: price drop and back-in-stock badges, checked when the app opens. | M |
| 9.3 | Reminders cover eye test and prescription expiry. Nothing for lens refill. | Local refill reminder scheduled when a contact-lens order is handed to checkout: pack days minus 5. Uses `expo-notifications`, already configured (`app.json:221`). Asked in context, only with permission. | M |
| 9.4 | Account ("More") is 20 equal rows. | Group: my orders and tracking, my lenses and prescriptions, rewards, branches and booking, help, settings and legal. Language moves here. | L |

### Cross-cutting

| Area | Finding | Fix |
|---|---|---|
| Typography | Tajawal. 20 sizes in use (10 to 26), several half sizes (11.5, 12.5, 13.5, 14.5, 15.5). | Almarai with the 7-step scale in 3.3. No half sizes. Minimum 12, badges 11. |
| Spacing | Gutter 16 in tokens but 20 on the product page (`padding: 20`, `paddingHorizontal: 20`). | 16 everywhere. |
| Colour | Maroon and beige carry the old identity; amber is the accent. | Section 3.2. |
| Icons | Mixed filled and outline Ionicons at 14 to 22. | Outline for idle, filled for active or selected. Sizes 18 inline, 22 controls, 24 tab bar. |
| RTL | Sound overall (`useDir`). Issues: 4.6 letter spacing, 4.8 `inverted={rtl}`, untranslated labels 3.4. | As listed. |
| Empty, loading, error | Good primitives in `ui.tsx`. Gaps: strict lists need a hidden state (2.1); sold-out has no path (4.3); checkout return has no state (7.2). | As listed. |
| Accessibility | Good labels. Gaps: option chips role (4.5), any target still under 44 (test T-VIS-2), gold must never be text on white (1.74:1). | As listed; contrast table in 3.2. |
| Low-end Android | Elevation on every list card; module-level `Dimensions`; hero parallax plus scale; `Enter` animations on every rail. | Borders in place of elevation; `useWindowDimensions`; drop the scale on the hero when reduce-motion is on or the window is under 360dp; one entrance animation per screen. |
| Functional bugs | a) fallback in `useProducts`; b) add-on products visible and buyable; c) dots (correct, perceived wrong); d) cropped Arabic poster; e) no state after checkout returns; f) sold-out dead end; g) contact-lens power wall. | Sections 4 and 5. |

---

## 3. Design system v2

Identity: Minto "Direction 2". Clean white, black type, one pop of red, gold as a rare accent.

### 3.1 Logo

`assets/brand/logo-mark-red.png` and `logo-mark-white.png` (400x360) are the interlocking "bo" emblem. `logo-lockup-color.png` and `logo-lockup-white.png` (900x131) are the emblem between "BARAKAT OPTICAL" and "نظارات البركات". `assets/icon.png` is the white emblem on red. All five are the new mark. Sampled red in all of them: `#DC1721`.

Rules:
- White header: `logo-lockup-color.png`, height 24, at the reading-start side. Product, cart and stack headers show no logo.
- The lockup is one image in both languages. Never rebuild it from text.
- Clear space around the mark: half the emblem height. Minimum lockup width 150dp.
- Splash and app icon are native config: not changed in this round.
- In running Arabic text the brand name is always "البركات للنظارات". "نظارات البركات" appears only inside the logo image.

### 3.2 Colour tokens (`src/theme.ts`)

Existing keys keep their names so no other file has to change. Values change; new keys are added.

| Key | Old | New | Use |
|---|---|---|---|
| `red` | `#DD1721` | `#DC1721` | Signature red (Pantone 48-16 C; hex sampled from the Minto files, confirm against the brand sheet, O1). Primary button, sale price, active state, badges. |
| `redPressed` (new) | | `#B3121A` | Pressed primary button. |
| `redSoft` | `#FDEBEC` | `#FDECEC` | Soft red fill behind red icons and error notes. |
| `sale` | `#DD1721` | `#DC1721` | Sale price. |
| `gold` (new) | | `#DBC28A` | Pure Gold. Rewards card, premium badge fill, thin rules. Never text on white. |
| `goldSoft` (new) | | `#FBF6EA` | Soft fill behind gold-ink text. |
| `goldInk` (new) | | `#806424` | Gold-family text on white or `goldSoft`. |
| `amber` | `#FFB547` | `#DBC28A` | Legacy accent now resolves to gold (stars, low-stock dot, onboarding accents). |
| `black` (new) | | `#111111` | Brand black for surfaces. |
| `text` | `#1E1415` | `#111111` | Body and headings. |
| `price` | `#1E1415` | `#111111` | Regular price. |
| `muted` | `#7A6E6F` | `#6B6B6B` | Secondary text. |
| `mutedOnBeige` | `#5F5455` | `#5E5E5E` | Secondary text on `beige`/`surfaceAlt`. |
| `bg` | `#FAF8F4` | `#FFFFFF` | Page background. |
| `card` | `#FFFFFF` | `#FFFFFF` | Cards. Separation comes from `line`, not from background contrast. |
| `surfaceAlt` | `#F3EFE8` | `#F6F6F6` | Image wells, input fill, skeletons. |
| `beige` | `#E0DDCE` | `#F1F1F1` | Legacy key; neutral grey fill. |
| `line` | `#ECE7DF` | `#E9E9E9` | Hairlines and card borders. |
| `maroon` | `#5B080B` | `#111111` | Legacy key now black: dark buttons, accent text, old gradient ends. |
| `dark` | `#3B0204` | `#000000` | Legacy key: sale card background, onboarding checking screen. |
| `success` | `#157A40` | `#137A3F` | In stock, free delivery reached, added. |
| `warn` (new) | | `#9A5B00` | Low-stock and caution text. |
| `onBrand` | `#FFFFFF` | `#FFFFFF` | Text on red or black. |
| `onBrandSoft` | `rgba(255,255,255,0.86)` | same | |
| `scrim` | `rgba(59,2,4,0.55)` | `rgba(0,0,0,0.5)` | Behind sheets. |

Contrast (WCAG, computed):

| Pair | Ratio | Verdict |
|---|---|---|
| White on `red` `#DC1721` | 5.01 | Pass for button labels |
| `red` on white | 5.01 | Pass for sale price and links |
| `red` on `redSoft` | 4.39 | Bold 14+ only |
| `muted` `#6B6B6B` on white | 5.33 | Pass |
| `muted` on `surfaceAlt` | 4.93 | Pass |
| `goldInk` on white | 5.58 | Pass |
| `goldInk` on `goldSoft` | 5.17 | Pass |
| `gold` on white | 1.74 | Fail. Fill and line only |
| `black` on `gold` | 10.88 | Pass (gold badge with black text) |
| `success` on white | 5.41 | Pass |

Red budget per screen: one primary button, sale prices, the active tab, badges. Everything else is black, grey or white.

### 3.3 Typography

Arabic: Almarai. `@expo-google-fonts/almarai` 0.4.1 is on npm and installable (`npx expo install @expo-google-fonts/almarai`). It ships four weights: 300, 400, 700, 800. There is no 500.

English: no Mosvita file exists in the repo (no `.ttf` or `.otf` anywhere outside `node_modules`), so English keeps the current Tajawal Latin until a licensed file is added (O4).

Mechanism (WP-A only; no other file changes): `theme.font` values become four alias names. `App.tsx` reads the stored language before loading fonts and registers the aliases from Almarai (Arabic) or Tajawal (English):

```ts
// src/theme.ts
export const font = { light: 'BO-Light', regular: 'BO-Regular', medium: 'BO-Medium', bold: 'BO-Bold', black: 'BO-Black' };

// App.tsx (after the stored language is known)
const AR = { 'BO-Light': Almarai_300Light, 'BO-Regular': Almarai_400Regular, 'BO-Medium': Almarai_400Regular, 'BO-Bold': Almarai_700Bold, 'BO-Black': Almarai_800ExtraBold };
const EN = { 'BO-Light': Tajawal_400Regular, 'BO-Regular': Tajawal_400Regular, 'BO-Medium': Tajawal_500Medium, 'BO-Bold': Tajawal_700Bold, 'BO-Black': Tajawal_800ExtraBold };
```

A font name can be registered once per run, so a language change must restart the JS: `setLang` saves the language and then reloads (`Updates.reloadAsync()` on native, `location.reload()` on web), the same way a country change already restarts. If the reload is not wanted, set `EN = AR` (Almarai for both languages); that is a one-line change and the only other safe option.

`font.medium` maps to Almarai 400 because Almarai is heavier and wider than Tajawal at the same weight. Emphasis uses `bold`.

Scale (`theme.type`), no half sizes:

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 26 / 38 | black | Product price, sale numbers |
| `h1` | 22 / 34 | black | Screen and product titles |
| `h2` | 18 / 28 | bold | Section titles |
| `title` | 16 / 26 | bold | Card titles, buttons |
| `body` | 14 / 24 | regular | Body |
| `caption` | 12 / 20 | regular | Secondary |
| `badge` | 11 / 16 | bold | Badges only |

Arabic rules: line height at least 1.6 times the size; no `letterSpacing`; no uppercase transforms on text that can be Arabic; numbers in Western digits as today; prices as "941.50 ر.س" with the amount first.

Almarai is wider than Tajawal. Every package checks its screens at 360dp width for clipped or wrapped labels after the switch (test T-VIS-3).

### 3.4 Spacing, radius, targets

```ts
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };   // unchanged
export const gutter = 16;                                                  // unchanged, now enforced on Product too
export const hit = { min: 44, primary: 52 };                               // unchanged
export const radius = { xs: 6, sm: 10, md: 14, lg: 20, pill: 999 };        // md 16 -> 14, lg 24 -> 20
```

Section rhythm: 24 between sections, 12 between a heading and its content, 12 between cards in a rail, 12 grid gap.

### 3.5 Elevation

```ts
export const shadowSoft = { shadowColor: '#000', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, elevation: 0 };
export const shadow = { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 };
export const border = { borderWidth: 1, borderColor: '#E9E9E9' };          // new: cards in lists
```

List cards use `border`. `shadow` is for floating things only: sticky bars, sheets, the try-on tab button.

### 3.6 Components (owned by WP-A)

| Component | Spec |
|---|---|
| Primary button | 52 high, pill, `red`, white bold 16. Pressed `redPressed`. One per screen. |
| Secondary button | 52 high, pill, white, 1.5 `black` border, black bold 16. |
| Dark button | 52, pill, `black`, white text. WhatsApp and "view cart". |
| Text link | Black bold 14 with chevron. Red only for destructive or sale links. |
| Chip | 44 high, pill, white, 1 `line` border. Selected: `black` fill, white text. Sale chips only: `red` fill. |
| Product card | White, `border`, radius `md`. Image well `surfaceAlt`, `contain`. Vendor 11 muted, title 14 two lines, price 16. Sale: red price, struck old price, red saving badge at the reading-start corner. Heart 44 box at the reading-end corner. |
| Header (tabs) | White, colour lockup 24 high, wishlist and cart 44 each, cart count in a red badge. Search field 44 high, `surfaceAlt`, radius `pill`. Hairline under the header once content scrolls. |
| Header (stack) | White, back chevron 44, title `title`, up to two actions. |
| Tab bar | White, hairline on top. Idle icon and label `muted`, active `red` filled icon and red label. Centre try-on button: `red` circle with white camera. |
| Sheet | White, radius `lg` on the top corners, grabber, close 44, `scrim`. |
| Trust row | Four cells, icon 18 black, caption 12. See F8. |
| Sale card | `black` card, white text, `gold` eyebrow badge with black text, red button, countdown cells white at 12% opacity. |
| Rewards card | `black` with a `gold` rule and gold-ink labels on `goldSoft` chips. |
| Empty state | Line icon 40 in `surfaceAlt` circle, title `title`, one sentence, one button. |
| Skeleton | `surfaceAlt` blocks, no shimmer under reduce-motion. |

### 3.7 Voice (Arabic and English)

- Arabic is written fresh in Saudi everyday Arabic, short and warm, not translated from English. Examples the packages should match in tone: "باقي لك 60 ر.س ويصير التوصيل مجاني", "نبّهني إذا توفّرت", "اطلب عدساتك مرة ثانية", "احجزها وجرّبها في الفرع", "قسّمها على 4 دفعات بدون فوائد", "خلصت الكمية", "ما كمّلت طلبك؟".
- Brand name in Arabic text: "البركات للنظارات". Never "بركات" alone, never "نظارات البركات" in text.
- Hotline: label "الخط الساخن", number "800 124 8882", written left to right. It is the only phone and WhatsApp number anywhere (`CONTACT` in `src/config.ts`; never hard-code it).
- English: plain retail English, sentence case, no exclamation marks.
- No invented urgency or scarcity. No health claims beyond what the product data says.
- The spin wheel stays off. Nothing in this plan touches `src/spin` or links to it.

---

## 4. Screen-by-screen changes

| Screen | Changes | Package |
|---|---|---|
| Onboarding | One white screen: red mark, "حيّاك في البركات للنظارات", language choice, country choice when two stores, one red button. Notification slide removed; permission asked in context. Segmented progress only if more than one step remains. | WP-A |
| Consent | White, black text, red button. Logic untouched. | WP-A |
| Tab header | White with colour lockup; language toggle removed; red cart badge. | WP-A |
| Tab bar | White; red active state; labels unchanged. | WP-A |
| Home | Dark status bar. Order: trust strip, hero, sale block (strict, 2.1), category tiles, personal block (cart reminder, F1 card, continue, recently viewed, F2 price drops), quick actions, rails (strict), promises, brands, reviews, branches, eye test, insurance, hotline, footer. Poster `contain` until O2. | WP-C (uses WP-B strict hook) |
| Shop | Honest missing-collection state; size filter; compare mode (F9, optional); border cards; `testID`s. | WP-C |
| Search overlay | Visible submit; results pass the visibility filter (from WP-B); recent and trending kept. | WP-C |
| Wishlist | Price-drop and back-in-stock badges (F2); "قارن" for 2 or 3 saved frames (F9, optional); shared header. | WP-C |
| Product | Section order in 4.4; pay line (F4); trust row (F8); clamp description; sold-out path (F2); fit answer (F7); reserve at branch (F3); complete the look (F5); radios; gutter 16; internal products show "not available". | WP-D |
| Lens picker | "Frame only" row; inline errors; benefit lines and one recommended tag; lens guide in a sheet. | WP-D |
| Contact-lens product | Power picker sheet with right and left eye; "my lenses" card (F1). | WP-D |
| Prescription | Bottom inset and 44dp delete from round 1 if still open; copy pass. | WP-D |
| Try-on | "أضف للسلة" for the frame on screen; tray padding fix from round 1 if still open. | WP-D |
| Cart | Payment marks, pay line, returns and warranty line (6.1); delivery date; "الإجمالي"; free-delivery gap rail (F6); collapsed promo; points line; rx reminder card (5.4); 44dp controls; white browser toolbar; return-from-checkout states (7.2). | WP-E |
| Order tracking | Remember last order; keyboard avoidance; next-action cards. | WP-E |
| Account / More | Grouped sections; language row; latest order card. | WP-E |
| Rewards, Plans, Qitaf, Support, Booking, Branches | Token pass only (they inherit the new values). Fix any hard-coded maroon or `#fff`. Branch card leads with "الاتجاهات". | WP-E |

---

## 5. Known bugs: exact fixes

### B1. Strict lists (bug a) - WP-B

File: `src/useProducts.ts`.

- New optional last argument `opts?: { strict?: boolean }`.
- With `strict: true` and a `collection`: never call `fetchProducts`. A null or empty collection returns `items: []`, `hasNext: false`, `error: null`, and a new field `empty: true` once loading finishes. `fallback.current` is never set.
- Without `strict` behaviour stays as today, so Shop and Try-on are unaffected.
- The disk-cache paint (`cacheOnly`) follows the same rule, so a previously cached fallback list cannot repaint. Cached fallback results were stored under the search query key, not the collection key, so no cache purge is needed.

Callers (WP-C): `SaleBlock.tsx:85` and `HomeScreen.tsx:42` pass `{ strict: true }`.
- Sale block: a tab whose collection reports `empty` is removed from the tab row; if the active tab disappears, select the first remaining one; if none remain, hide tabs, grid and the per-tab link, keep the video card and its main button. To avoid a flash, tabs other than the first are probed lazily: a tab is hidden only after its own load reports `empty`.
- Rail: when `empty`, hide the heading and the gamer promo together with the rail (today the heading stays).

`src/home/feed.ts` (WP-B): no fallback handles are injected for manifest sections; `feed.test.ts` gains cases for missing and empty collections.

Owner action O2 remains: publish `end-of-year-sale` and `eoy-sale-featured` to the app's sales channel. Until then the "All" tab and sale grid stay hidden, which is the correct behaviour.

### B2. Internal lens products never shown (bug b) - WP-B

New file `src/catalog/visibility.ts`:

```ts
export const INTERNAL_TYPES = ['add lens options', 'lens add-on', 'lens addon', 'lens option', 'lens options'];
export const isInternalProduct = (p: { handle?: string; productType?: string; tags?: string[]; title?: string }) =>
  /^lens-addon-/.test(p.handle ?? '') ||
  INTERNAL_TYPES.includes((p.productType ?? '').trim().toLowerCase()) ||
  (p.tags ?? []).some((t) => /^(app-hidden|internal|lens-addon)$/i.test(t));
export const visible = <T extends Parameters<typeof isInternalProduct>[0]>(list: T[]) => list.filter((p) => !isInternalProduct(p));
/** Appended to Storefront search queries so pages are not short. */
export const HIDE_QUERY = 'NOT product_type:"ADD LENS OPTIONS"';
```

Applied at the data layer so screens cannot forget:

| Path | File | Change |
|---|---|---|
| Product search lists | `src/shopify.ts` `fetchProductsNet` | Append `HIDE_QUERY` to the query; `visible()` on the result. |
| Collection lists | `src/shopify.ts` `fetchCollectionProductsNet` | `visible()` on the result (collections cannot take a search query). |
| Predictive search and recently viewed cards | `src/discovery/api.ts` `predictiveSearch`, `fetchByHandles` | `visible()`. |
| Filtered catalogue | `src/discovery/useCatalog.ts` | `visible()` on each page. |
| Similar, siblings, upsells | `src/product/api.ts` | `visible()`. |
| Offline catalogue | `src/catalog-offline/local.ts` | `visible()` on `localProducts`, `localCollectionProducts`. |
| Launch prefetch | `src/boot/prefetch.ts` | Skip internal products when warming images. |

Not filtered: `fetchProduct(handle)`, because the lens picker and the cart need the add-on products themselves.

Product route (WP-D): in `ProductScreen` `load()`, `if (isInternalProduct(prod)) setState('missing')`. Wishlist and recently viewed (WP-C) drop internal handles when rendering.

Unit test `src/catalog/visibility.test.ts`: the four `lens-addon-*` handles, type `ADD LENS OPTIONS` in any case, a tagged product, and normal frames, contact lenses and accessories (must stay visible: type `Contact Lens` is not internal).

Owner action O8: remove the add-on product from the gamer collection in Shopify. The app hides it either way.

### B3. Onboarding dots (bug c) - WP-A

Verified in the Arabic web build: the active dot moves right to left across slides, which is correct for RTL. No direction bug. Fix the perception as in 1.1 and 1.2: one-screen onboarding, or cumulative segments if slides stay. Acceptance in T-ONB-2.

---

## 6. Features

Eight features, all client-side with what exists: Storefront API (products, cart, checkout URL), the Rewards worker (read-only earn rate, unchanged contract), `branches.json`, `wa.me` to the hotline number, `expo-notifications` (already configured), AsyncStorage. F9 is optional.

Every feature keeps its data per store with `storeKey()` so the UAE store never shows Saudi data.

### F1. My lenses: one-tap contact-lens reorder - WP-D

Why: contact lenses lead the best-seller list and are bought again every month; guests have no reorder today.

- New `src/features/contactLens/`: `PowerPicker.tsx` (sheet: right eye, left eye, "نفس المقاس للعينين", boxes per eye), `store.ts` (last configuration per product: handle, title, image, variant ids and quantities, pack days, saved at), `MyLensesCard.tsx`, `strings.ts`.
- The contact-lens product page opens the picker in place of the chip wall when the power option has more than 12 values. Adding to cart saves the configuration.
- `MyLensesCard` shows on Home (inside the personal block) and at the top of that product's page: image, name, "يمين −2.25 · يسار −2.00", price, button "أضفها للسلة".
- Lines are added with the existing `addLines`. Each carries the hidden attribute `_supply_days` (30 for monthly, 1 x pack size for daily when known from the title, otherwise omitted).

Acceptance
- A product with more than 12 power values shows two pickers and no chip wall; with 12 or fewer the chips stay.
- Different powers for each eye add two lines; the same power adds one line with quantity 2.
- After one add, Home shows the card within the first two screen heights; one tap adds the same variants and the cart badge increases by the saved quantity.
- A saved variant that is sold out shows "خلصت الكمية لهذا المقاس" with a button to the product; nothing is added.
- Nothing is shown for a shopper who never configured lenses. Data is per store.

### F2. Wishlist watch: price drop and back in stock - WP-C

- New `src/features/watch/`: `watch.ts` (snapshot per saved handle: price, availability, time; `checkWatch()` compares against fresh cards from `fetchByHandles`, at most once per 6 hours and on wishlist open), `WatchBadge.tsx`, `NotifyButton.tsx`, `strings.ts`.
- Wishlist rows show "نزل سعرها {n} ر.س" or "رجعت متوفرة". Home personal block shows up to 6 saved items that dropped.
- Sold-out product page (WP-D places `NotifyButton`): "نبّهني إذا توفّرت" saves the product to the wishlist with a watch flag and, in context, asks for notification permission. When a later check finds it available, a local notification is scheduled once, deep link `barakat://products/<handle>`.
- No server. The check runs when the app is opened. The button text says so: "بننبّهك أول ما تفتح التطبيق وتكون متوفرة".

Acceptance
- Seeding a snapshot with a higher price shows the drop badge with the exact difference; equal or higher live price shows no badge.
- A watched sold-out product that becomes available shows "رجعت متوفرة" and fires at most one notification per product.
- Removing from the wishlist deletes the snapshot.
- Denied notification permission still gives in-app badges and no error.

### F3. Reserve and try at a branch (WhatsApp) - WP-D

- New `src/features/reserve/`: `ReserveSheet.tsx`, `message.ts`, `strings.ts`.
- Product page row "احجزها وجرّبها في الفرع" for frames. The sheet lists branches from `branches.ts` (nearest first when location is known, in-stock branches first when `useBranchStock` has data), then opens `wa.me/<CONTACT.whatsapp>` with: product title, variant, product URL, branch name, and "أبغى أحجزها وأجرّبها".
- Hidden when the store has no branches (`hasBranches()` false).

Acceptance
- The WhatsApp URL uses `CONTACT.whatsapp` (9668001248882 for Saudi Arabia) and the message contains title, variant when not default, the product URL and the chosen branch, in the app language.
- No branch chosen: the send button is disabled.
- UAE store with no branches: the row is absent.

### F4. Instalment line (display only) - WP-A kit, placed by WP-D and WP-E

- New `src/kit/payments.ts`: `PAYMENTS: Record<CountryCode, { methods: ('mada'|'visa'|'mastercard'|'applepay'|'tabby'|'tamara'|'stcpay'|'cod')[]; bnpl: { provider: 'tabby'|'tamara'; parts: 4; min: number; max: number }[] }>`. Ships with an empty `bnpl` list and `methods: []` until the owner confirms what the checkout really offers (O3). With empty config the components render nothing.
- New `src/kit/PayLater.tsx`: `<PayLater amount={number} />` shows "قسّمها على 4 دفعات بدون فوائد: {amount/4} ر.س لكل دفعة" with the provider word marks, only when a configured provider covers the amount. A tap opens a short sheet explaining the split and that approval happens at checkout.
- Product page: under the price, amount = frame plus selected lens. Cart: above the checkout button, amount = total.

Acceptance
- Empty config: no line anywhere.
- Configured: the per-part amount equals total divided by 4, rounded to 2 decimals, in the store currency; amounts outside min and max show nothing.
- The line updates when a lens is selected.
- Text never promises approval.

### F5. Complete the look and recently viewed - WP-D

- New `src/product/CompleteLook.tsx` using the existing extras in `product/api.ts` (accessories, clip-ons, cleaner spray), filtered through `visible()`.
- On frames: "كمّل طلبك" rail of up to 6 low-price add-ons with a one-tap "أضف" (44dp). On contact lenses: lens solution first.
- Recently viewed stays (exists) and moves below it.

Acceptance
- The rail never contains the current product, internal products or sold-out items.
- One tap adds the item and shows the standard added feedback without leaving the page.
- Zero suitable items: no heading, no gap.

### F6. Free-delivery gap helper - WP-E

- `FreeDeliveryBar` stays. New `src/cart/GapRail.tsx`: when the subtotal is under `CONTACT.freeDeliveryOver`, the upsell rail is titled "أضف بـ{gap} ر.س ويصير التوصيل مجاني" and sorted so items priced at or just above the gap come first.
- The same bar appears as a slim line in the product sticky area only when the cart is non-empty and under the threshold (placed by WP-D via the exported `GapLine` component).

Acceptance
- Subtotal 100 with threshold 150: bar reads 50 remaining; rail title shows 50; the first item costs at least 50 when such an item exists.
- Adding it flips the bar to the reached state without a reload.
- At or above the threshold: normal "أكمل طلبك" title.
- Threshold comes from config per store; no number is hard-coded.

### F7. Fit answer: "my size" - WP-D

- New `src/features/fit/`: `myFit.ts` (stores the shopper's size: narrow, medium or wide, or the three numbers from their current glasses), `FitAnswer.tsx`, `MyFitSheet.tsx`, `strings.ts`.
- First visit to a frame: a row "اعرف مقاسك في 10 ثواني" opens a sheet with two ways: type the three numbers printed inside the temple of current glasses, or pick small, medium or wide with the plain checks (cheekbone gap, temples).
- After that every frame page shows one line under the options: "تناسب مقاسك", "أضيق من مقاسك بشوي" or "أعرض من مقاسك بشوي", from the same lens-width bands `product/fit.ts` already uses. Frames with no size data show nothing.

Acceptance
- Saved size medium and a frame with lens width 52: "تناسب مقاسك". Lens width 57: wider. Lens width 47: narrower.
- No saved size: the prompt row shows; no verdict line.
- The verdict is labelled as guidance ("تقدير استرشادي") and links to the size guide.
- Stored on the device only.

### F8. Trust row and payment marks - WP-A kit, placed by WP-D and WP-E

- New `src/kit/TrustRow.tsx`: `<TrustRow variant="product" | "cart" />`. Product: delivery date (same computation as `DeliveryCard`), "توصيل مجاني فوق {n} ر.س", "استرجاع خلال 7 أيام عمل", "ضمان 12 شهر". Cart: the last two plus "دفع آمن ومشفّر".
- New `src/kit/PaymentMarks.tsx`: `<PaymentMarks />` draws the configured methods from `payments.ts` as small monochrome marks built with `react-native-svg` shapes and text (no third-party logo files in the repo until the owner supplies official artwork, O3). Empty config renders nothing.
- Policy numbers (7 working days, 12 months, 48 hours) already exist in the app's strings; they are read from one place, `src/kit/policy.ts`, so they cannot drift.

Acceptance
- Product page shows the row between the price block and the options, four cells, wrapping to two rows under 360dp.
- Cart shows marks, then the checkout button, with no overlap at 640dp height.
- Each cell has an accessibility label; the row is not a button unless a cell opens a policy sheet.
- UAE store: thresholds and currency follow its config; cells with unknown policy are omitted.

### F9 (optional). Compare frames - WP-C

- New `src/features/compare/`: `compareStore.ts` (up to 3 handles), `CompareSheet.tsx` (columns: image, price, sale, lens width, bridge, temple, fit verdict when F7 has a size, colours, add to cart), `CompareBar.tsx`.
- Entry points: Wishlist ("قارن" with checkboxes) and a compare toggle in the Shop tools row. Product page gets "أضفها للمقارنة" (placed by WP-D via the exported `CompareAdd` button).

Acceptance
- Selecting 2 or 3 frames enables "قارن"; a fourth selection is refused with a short message.
- Rows with no data show a dash, never an empty cell.
- Add to cart from the sheet behaves like the product card flow (opens the product when options or lenses must be chosen).

### Not chosen now

Abandoned-cart push from a server, home try-at-home kits, 3D face scanning, a spin wheel entry (stays off), live chat inside the app (WhatsApp covers it), new Saudi riyal symbol in prices (needs a font that carries the glyph; decide later).

---

## 7. Work packages

Five build packages. File sets do not overlap. A file not listed under any package is not edited.

Do not change, in any package: `src/auth/session.ts`, Shopify tokens and `src/config.ts` store credentials, `eas.json`, `app.json`, `app.config.ts`, the Rewards worker contracts (`src/rewards/rewardsApi.ts`, `redeemApi.ts`, `src/spin/*`, `src/push/index.ts`), cart mutations and checkout URL handling in `src/shopify.ts`, `src/store.tsx` and `src/net/cartOps.ts`.

Shared contracts (so packages can work in parallel):

| Export | Owner | Signature | Used by |
|---|---|---|---|
| `useProducts(query, sort, reverse, pageSize, collection, opts?)` returning also `empty: boolean` | WP-B | `opts?: { strict?: boolean }` | WP-C |
| `isInternalProduct`, `visible`, `HIDE_QUERY` | WP-B | section 5 B2 | WP-C, WP-D |
| `<PayLater amount />`, `<TrustRow variant />`, `<PaymentMarks />`, `policy` | WP-A | section 6 F4, F8 | WP-D, WP-E |
| `<NotifyButton handle />` | WP-C | renders nothing when the product is available | WP-D |
| `<CompareAdd handle />` (optional) | WP-C | | WP-D |
| `<MyLensesCard />` | WP-D | renders nothing without saved lenses | WP-C (Home personal block) |
| `<GapLine />` | WP-E | renders nothing when cart is empty or over the threshold | WP-D |
| Cart line attribute `_supply_days` | WP-D writes, WP-E reads | integer string | |

Order: WP-A and WP-B first create their exported files with the final signatures (stubs are fine), then all five run in parallel. Strings: each package adds new strings only to its own strings module listed below. `src/i18n.tsx` and `src/product/strings.ts` are edited only by their owners.

Checks for every package: `npm run typecheck`, `npm run lint`, `npm test`, `npx tsx scripts/check-i18n.ts`, then the package's rows of the test matrix in Arabic and English.

### WP-A. Brand foundation and shared kit

Owns
- `package.json`, `package-lock.json` (add `@expo-google-fonts/almarai` with `npx expo install`; nothing else)
- `App.tsx`
- `src/theme.ts`, `src/ui.tsx`, `src/i18n.tsx`, `src/TopBar.tsx`
- `src/Navigation.tsx` (tab bar styling only)
- `src/account/kit.tsx`, `src/auth/kit.tsx`, `src/discovery/Sheet.tsx`, `src/discovery/motion.tsx`, `src/discovery/dir.ts`, `src/product/motion.tsx`
- `src/onboarding/Onboarding.tsx`, `src/legal/ConsentScreen.tsx`
- `src/net/OfflineBanner.tsx`, `src/boot/Boot.tsx`, `src/boot/ErrorBoundary.tsx`
- New: `src/kit/payments.ts`, `src/kit/policy.ts`, `src/kit/PayLater.tsx`, `src/kit/TrustRow.tsx`, `src/kit/PaymentMarks.tsx`, `src/kit/strings.ts`

Do
- Tokens in 3.2 to 3.5. Fonts as in 3.3, including the reload on language change.
- Components in 3.6 that live in the owned files: buttons, chips, product card, headers, sheet, empty and skeleton states, tab bar, price colour rule.
- Onboarding and consent restyle; one-screen onboarding (1.1); remove the notification slide.
- Remove the header language toggle; keep `setLang` available for Account.
- `Dimensions` fixes in `Sheet.tsx` and `motion.tsx`.
- `i18n.tsx`: brand-name sweep, `newArrSub`, tab labels untouched.
- Kit components F4 and F8 with empty payment config.
- `testID` on shared primitives (8.1).

Acceptance
- No export of `theme.ts` or `ui.tsx` is renamed or removed; `colors.maroon`, `colors.amber`, `colors.beige`, `colors.dark` still exist.
- Arabic UI text renders in Almarai, English UI in Tajawal (check the computed font family in the web build).
- Switching language reloads once and lands on the same tab; no infinite reload; onboarding language choice works for both languages.
- Header is white with the colour lockup; status-bar icons are dark on every white-header screen.
- No gold text on white anywhere in the owned files.
- With empty payment config `PayLater` and `PaymentMarks` render nothing and take no space.

### WP-B. Catalogue integrity and home data

Owns
- `src/useProducts.ts`, `src/shopify.ts` (list fetchers only: `fetchProductsNet`, `fetchCollectionProductsNet`; no cart or checkout code)
- New: `src/catalog/visibility.ts`, `src/catalog/visibility.test.ts`
- `src/catalog.ts`
- `src/discovery/api.ts`, `src/discovery/useCatalog.ts`, `src/discovery/filters.ts`
- `src/product/api.ts`
- `src/catalog-offline/local.ts`
- `src/boot/prefetch.ts`, `src/data/prefetch.json`
- `src/home/feed.ts`, `src/home/types.ts`, `src/home/home.default.json`, `src/home/feed.test.ts`
- `scripts/` (test runner entries for the new tests)

Do
- B1 and B2 exactly as in section 5.
- `filters.ts`: add the size filter data and matcher (3.3); `useCatalog` applies it.
- `product/api.ts`: siblings-first similar products (4.7), all results through `visible()`.
- `home.default.json`: brand-name fix (2.8); sale video `posterFit: "contain"` flag (add to `types.ts`) until a real poster is supplied; no fallback collections.
- Label map for product types and common option names exported from `src/catalog.ts` (`typeLabel(type, lang)`, `optionLabel(name, lang)`) for 3.4.

Acceptance
- `useProducts(..., 'no-such-collection', { strict: true })` ends with `items.length === 0`, `empty === true`, `error === null`, and no `products(` search request is sent (assert in a unit test with a mocked `gql`).
- Without `strict` the previous behaviour is unchanged (existing tests pass).
- No list, search or rail result contains a product for which `isInternalProduct` is true; `fetchProduct('lens-addon-uv')` still returns the product.
- `feed.test.ts` covers missing, empty and unpublished collections.

### WP-C. Home, browse, search, wishlist

Owns
- `src/screens/HomeScreen.tsx`, `src/HomeSections.tsx`, `src/home/SaleBlock.tsx`, `src/home/HomeVideo.tsx`, `src/siteData.ts`
- `src/discovery/HomePersonal.tsx`, `src/discovery/Promos.tsx`, `src/discovery/SearchOverlay.tsx`, `src/discovery/FilterSheet.tsx`, `src/discovery/SortSheet.tsx`, `src/discovery/strings.ts`, `src/discovery/storage.ts`, `src/discovery/tint.ts`
- `src/screens/ShopScreen.tsx`, `src/screens/WishlistScreen.tsx`
- New: `src/features/watch/*` (F2), `src/features/compare/*` (F9, optional)

Do
- Strict callers and hide-when-empty behaviour (B1). Home order in section 4. Dark status bar on Home.
- Poster `contain` handling in `HomeVideo` from the manifest flag.
- Personal block: cart reminder, `MyLensesCard`, continue, recently viewed, price drops.
- Shop: honest missing-collection state, size filter UI, border cards, visible search submit.
- Wishlist: F2 badges, shared header, drop internal handles.
- Strings in `src/discovery/strings.ts` and the features' own `strings.ts`.

Acceptance
- With the two sale collections unpublished, Home shows the sale card and no product grid or tab row under it; no contact lens or add-on appears there.
- With them published, tabs and grid return without an app update.
- A rail whose collection is empty leaves no heading and no gap.
- F2 and F9 acceptance in section 6.

### WP-D. Product page, lenses, prescription, try-on

Owns
- `src/screens/ProductScreen.tsx`, `src/LensPicker.tsx`
- `src/product/Sections.tsx`, `src/product/StickyBar.tsx`, `src/product/Gallery.tsx`, `src/product/fit.ts`, `src/product/rules.ts`, `src/product/tint.ts`, `src/product/strings.ts`
- `src/screens/PrescriptionScreen.tsx`, `src/screens/FinderScreen.tsx`, `src/screens/LensGuideScreen.tsx`, `src/screens/TryOnScreen.tsx`, `src/tryon/*`
- New: `src/product/CompleteLook.tsx` (F5), `src/features/contactLens/*` (F1), `src/features/reserve/*` (F3), `src/features/fit/*` (F7)

Do
- Section 2 step 4 and step 5 fixes; section order 4.4; internal-product guard.
- Place `PayLater`, `TrustRow`, `NotifyButton`, `GapLine`, optional `CompareAdd`.
- F1, F3, F5, F7.
- Existing keys in `src/product/strings.ts` stay (the cart reads them); new strings go there or in the features' `strings.ts`.

Acceptance
- `/products/lens-addon-uv` shows the "not available" state with a button to the shop.
- A frame page at 390x844 shows, without scrolling past two screen heights: price, pay line (when configured), trust row, options, fit line, lens picker start.
- Description is 4 lines until expanded.
- Sold-out product shows "نبّهني إذا توفّرت" and WhatsApp, and no disabled dead button.
- Adding a frame with a lens still creates the paired lines with `_group` exactly as today (existing cart tests pass).
- F1, F3, F5, F7 acceptance in section 6.

### WP-E. Cart, checkout hand-off, orders, account, retention

Owns
- `src/screens/CartScreen.tsx`, `src/product/CartParts.tsx`, `src/product/cartGroups.ts`
- New: `src/cart/strings.ts`, `src/cart/GapRail.tsx` (exports `GapLine`), `src/cart/CheckoutReturn.tsx`, `src/cart/RxReminderCard.tsx`, `src/features/retention/lensRefill.ts`
- `src/central/OrderTrackScreen.tsx`, `src/central/SupportScreen.tsx`, `src/central/WebIntro.tsx`, `src/central/parts.tsx`, `src/central/strings.ts`, `src/central/QitafScreen.tsx`, `src/central/InsuranceScreen.tsx`, `src/central/RateUsScreen.tsx`, `src/central/BranchPicker.tsx`
- `src/screens/MoreScreen.tsx`, `src/screens/BookingScreen.tsx`, `src/screens/BranchesScreen.tsx`, `src/screens/PlansScreen.tsx`, `src/screens/RewardsRoute.tsx`
- `src/auth/AccountScreen.tsx`, `src/auth/AccountSections.tsx`, `src/auth/AccountEntry.tsx`, `src/auth/SignInScreen.tsx`, `src/auth/strings.ts` (screens and copy only)
- `src/account/EyeHealthHub.tsx`, `src/account/reminders.ts`, `src/account/DeleteAccountScreen.tsx`
- `src/rewards/RewardsScreen.tsx`, `src/rewards/parts.tsx`, `src/rewards/PlanCards.tsx`, `src/rewards/Plans.tsx`, `src/rewards/MemberExtras.tsx`, `src/rewards/RedeemWallet.tsx`, `src/rewards/Metallic.tsx`, `src/rewards/cardTheme.ts`, `src/rewards/strings.ts` (visual pass only)

Do
- Section 2 steps 6 to 9. Place `PaymentMarks`, `PayLater`, `TrustRow variant="cart"`.
- Checkout return states (7.2) using the existing `cartGet`; the URL, the customer attach and the note saving are not modified.
- F6. Lens refill reminder (9.3) from `_supply_days`, scheduled through `reminders.ts` helpers, only with permission.
- Account grouping and the language row (calls `setLang`).
- Visual pass: remove hard-coded maroon, beige and `#fff` in the owned files; rewards card to black and gold.

Acceptance
- Cart at 390x844 with one item shows, in order: free-delivery bar, lines, gap rail or upsells, collapsed promo, summary with delivery date, trust line, marks (when configured), checkout bar reading "الإجمالي".
- Closing the checkout browser with the cart unchanged shows the help card; with the cart gone shows the thank-you state. No duplicate carts are created.
- All quantity and remove controls are at least 44dp.
- The checkout URL opened is byte-for-byte what `openCheckout` produced before this change.
- F6 acceptance in section 6.

### Package summary

| Package | Scope | New files | Needs first |
|---|---|---|---|
| WP-A | Tokens, fonts, shared UI, header, tab bar, onboarding, kit (F4, F8) | `src/kit/*` | - |
| WP-B | Bugs a and b, data layer, home manifest | `src/catalog/visibility*` | - |
| WP-C | Home, shop, search, wishlist, F2, F9 | `src/features/watch/*`, `src/features/compare/*` | WP-B exports |
| WP-D | Product, lenses, prescription, try-on, F1, F3, F5, F7 | `src/features/contactLens/*`, `reserve/*`, `fit/*`, `src/product/CompleteLook.tsx` | WP-A kit, WP-B exports |
| WP-E | Cart, hand-off, orders, account, rewards visuals, F6, refill reminder | `src/cart/*`, `src/features/retention/*` | WP-A kit |

---

## 8. Test matrix for automated bots

Harness: `/home/claude/webtest`. Build with `npx expo export -p web --output-dir /home/claude/webtest/dist` from the app folder; the build is served at `http://127.0.0.1:8099`. `lib.mjs` exports `open({ lang })` returning `{ browser, page, errors }` at 390x844 with system Chrome, and `enterApp(page, lang)`.

Every test runs twice: `lang: 'ar'` and `lang: 'en'`. Every test ends by asserting `errors.length === 0`.

Skipping onboarding (all tests except T-ONB): before navigation add an init script that sets `localStorage`: `lang` = `ar` or `en`, `onboarding.done.v1` = `1`, `country.v1` = `SA`, and `barakat.consent.v1` = `{"version": <LEGAL_VERSION from src/legal/docs.ts>, "terms": true, "marketing": false, "at": <ISO time>}`. Deep links work on web: `/home`, `/collections/<handle>`, `/products/<handle>`, `/cart`, `/wishlist`, `/account/orders`.

Known web limits: no camera try-on, no native notifications (assert the in-app state only), the hosted checkout opens in a new tab or window (assert the URL, do not pay).

### 8.1 Selectors (`testID`, exposed as `data-testid` on web)

| testID | Element | Owner |
|---|---|---|
| `tab-home`, `tab-shop`, `tab-tryon`, `tab-branches`, `tab-account` | Tab bar items | WP-A |
| `header-logo`, `header-cart`, `header-cart-badge`, `header-wishlist` | Header | WP-A |
| `product-card`, `product-card-price`, `product-card-heart` | Product card | WP-A |
| `onb-lang-ar`, `onb-lang-en`, `onb-start`, `onb-progress` | Onboarding | WP-A |
| `pay-later`, `trust-row`, `payment-marks` | Kit | WP-A |
| `home-sale`, `home-sale-tab`, `home-sale-grid`, `home-rail`, `home-rail-title`, `home-personal`, `price-drop-badge`, `back-in-stock-badge` | Home, wishlist | WP-C |
| `shop-list`, `shop-filter`, `shop-sort`, `shop-missing`, `filter-size-narrow`, `filter-size-medium`, `filter-size-wide`, `search-input`, `search-submit` | Shop, search | WP-C |
| `pdp-title`, `pdp-price`, `pdp-desc`, `pdp-desc-more`, `pdp-option`, `pdp-add`, `pdp-total`, `pdp-missing`, `pdp-notify`, `pdp-reserve`, `pdp-fit-verdict`, `pdp-fit-prompt`, `pdp-complete-look`, `lens-none`, `lens-option`, `lens-error`, `rx-yes`, `rx-no` | Product | WP-D |
| `cl-picker`, `cl-right`, `cl-left`, `cl-same`, `cl-add`, `my-lenses-card`, `my-lenses-add` | Contact lenses | WP-D |
| `reserve-branch`, `reserve-send` | Reserve | WP-D |
| `cart-line`, `cart-qty-plus`, `cart-qty-minus`, `cart-remove`, `cart-free-bar`, `cart-gap-rail`, `cart-promo-toggle`, `cart-total`, `cart-total-label`, `cart-eta`, `cart-checkout`, `cart-return-help`, `cart-return-thanks`, `cart-rx-reminder` | Cart | WP-E |
| `account-language`, `order-track-input`, `order-track-submit` | Account, orders | WP-E |

### 8.2 Flows

Handles used: frame `F` = first product card in `/collections/eyeglasses-all-brands`; contact lens `CL` = `contact-lenses-coopervision-evolve-monthly`; add-on `A` = `lens-addon-uv`.

| ID | Steps | Expected (Arabic and English unless noted) |
|---|---|---|
| T-ONB-1 | Fresh context, no storage. Open `/`. | One onboarding screen: logo image visible, two language choices, one primary button. No notification request screen. |
| T-ONB-2 | On onboarding, if `onb-progress` exists, step forward. | Arabic: filled segments grow from the right edge. English: from the left edge. If there is one screen only, `onb-progress` is absent. |
| T-ONB-3 | Tap `onb-lang-en`, then `onb-start`, accept consent. | UI is English, `document` text has no Arabic tab labels, five tabs visible. Repeat with Arabic: tab `الرئيسية` is the right-most. |
| T-BRAND-1 | Open `/home`. Read computed styles. | Header background `rgb(255, 255, 255)`. `header-logo` image loaded (natural width > 0). Primary button background `rgb(220, 23, 33)`. Page background white. |
| T-BRAND-2 | Read `font-family` of a section title and a body text. | Arabic run: family is the Almarai alias (`BO-Bold`, `BO-Regular`) and the loaded face is Almarai (`document.fonts` has an Almarai face under the alias). English run: Tajawal face under the same alias. |
| T-BRAND-3 | Collect all visible text on Home, Shop, a product, Cart, Account. | Arabic: contains no "نظارات البركات" outside image alt text and no standalone "بركات" brand reference; hotline appears as "800 124 8882" with the label "الخط الساخن" (English: "Hotline"). No link to Spin anywhere. |
| T-BRAND-4 | Switch language from Account (`account-language`). | Page reloads once, lands in the other language, same tab, no console error. |
| T-HOME-1 | Open `/home`, wait for network idle. Inspect `home-sale`. | Sale card visible. Every card inside `home-sale-grid` (if present) links to a product whose type is Eyeglasses or Sunglasses. No card title contains "Lens Add-on", "Lensme", "Frequency" or "عدسات لاصقة". If the sale collections are unpublished: `home-sale-grid` and `home-sale-tab` are absent and there is no empty gap taller than 24px. |
| T-HOME-2 | Scroll the whole Home. For each `home-rail-title`. | It is followed by at least one `product-card`. No heading without cards. |
| T-HOME-3 | Intercept the Storefront request and return `collection: null` for one rail handle; reload. | That rail and its title are absent. No request with a `products(` search is sent for it. Other rails render. |
| T-HOME-4 | Arabic only. Screenshot the sale card. | Poster headline is fully inside the card (no cropped glyphs at the left or right edge): the poster element's rendered image box is within the card box. |
| T-HOME-5 | Tap each sale tab. | Grid changes; active tab has the selected state; a tab never shows an empty grid (it is removed). |
| T-SHOP-1 | Open `/collections/eyeglasses-all-brands`. | `shop-list` has at least 4 `product-card`. Prices show the currency label. Sale cards show a struck old price. |
| T-SHOP-2 | Open `/collections/no-such-collection-xyz`. | `shop-missing` visible with a button to all products. Header does not show a fake collection title. |
| T-SHOP-3 | Open filters, choose `filter-size-medium`, apply. | An applied-filter chip is visible above the list; list is non-empty or shows the empty state with a clear-filters button. |
| T-SRCH-1 | Open search, type `lens`, wait. Then type `ADD LENS`, then `lens-addon`. | Suggestions and results contain no product whose handle starts with `lens-addon-` and no title "Lens Add-on". `search-submit` is visible. |
| T-HIDE-1 | Open `/products/lens-addon-uv`. | `pdp-missing` visible. `pdp-add` absent. |
| T-HIDE-2 | Open `/collections/gamer-vision-blue-light-gaming-glasses`, scroll to the end of the list (up to 6 pages). | No card for an add-on product. |
| T-HIDE-3 | Seed `localStorage` `wishlist` and `recent` with `["lens-addon-uv", "<F handle>"]`. Open `/wishlist`, then a product page. | Only `F` appears in the wishlist and in recently viewed. |
| T-PDP-1 | Open frame `F`. | Within the first 1,700px of scroll: `pdp-title`, `pdp-price`, `trust-row` (4 cells), `pdp-option` (if the product has options), lens picker with `lens-none` selected. |
| T-PDP-2 | Measure `pdp-desc`. Tap `pdp-desc-more`. | Collapsed height is at most 4 lines (about 100px). After the tap it is taller and the control reads "less". |
| T-PDP-3 | Select a `lens-option`. | `pdp-total` increases by the lens price. `pay-later` (when configured) shows total / 4. |
| T-PDP-4 | Select a lens, leave prescription unanswered, tap `pdp-add`. | No browser dialog. `lens-error` visible and scrolled into view. Cart badge unchanged. |
| T-PDP-5 | Select a lens, tap `rx-no`, tap `pdp-add`. Open `/cart`. | Badge shows 1. Cart shows one group with the frame and the lens line; total equals frame plus lens. |
| T-PDP-6 | Open a sold-out product (find one by intercepting the product response and setting `availableForSale: false` on all variants). | `pdp-notify` visible; no disabled primary button; a WhatsApp action is present. Tapping `pdp-notify` adds the product to the wishlist. |
| T-PDP-7 | Check option chips. | `role="radio"` inside `role="radiogroup"`; each at least 44px high. |
| T-PDP-8 | Arabic. Read the product type label and option names. | Arabic labels (for example "نظارات طبية", "اللون"), not "Eyeglasses" or "Color". |
| T-FIT-1 | Clear storage. Open `F`. | `pdp-fit-prompt` visible, `pdp-fit-verdict` absent. |
| T-FIT-2 | Open the fit sheet, choose medium, save. Open a frame with lens width 50 to 54, one above 54, one below 50 (pick from product data). | Verdicts: fits, wider, narrower, in the page language. |
| T-RSV-1 | On `F` tap `pdp-reserve`, pick the first `reserve-branch`, tap `reserve-send` while intercepting `window.open` and navigation. | URL starts with `https://wa.me/9668001248882?text=`. Decoded text contains the product title, the product URL and the branch name. |
| T-CL-1 | Open `CL`. | `cl-picker` entry visible; fewer than 13 option chips on the page. |
| T-CL-2 | Choose right −2.25 and left −2.00, tap `cl-add`. Open `/cart`. | Two lines for the same product with different powers, quantity 1 each. |
| T-CL-3 | Turn `cl-same` on with −1.00, add. | One line, quantity 2. |
| T-CL-4 | After T-CL-2, empty the cart, open `/home`. Tap `my-lenses-add`. | `my-lenses-card` visible on Home; after the tap the badge shows 2 and the cart has the same two powers. |
| T-LOOK-1 | Open `F`, scroll to `pdp-complete-look`, tap the first add. | Badge increases by 1; still on the same product URL; the rail contains no add-on product and not `F` itself. |
| T-WATCH-1 | Seed the wishlist with `F` and the watch snapshot for `F` with price = live price + 100. Open `/wishlist`. | `price-drop-badge` on `F` showing 100. |
| T-WATCH-2 | Same with snapshot price = live price. | No badge. |
| T-WATCH-3 | Seed a watch snapshot with `available: false` for an available product. Open `/wishlist`. | `back-in-stock-badge` visible. |
| T-CART-1 | Add `F` (frame only). Open `/cart`. | `cart-line` count 1; `cart-total-label` reads "الإجمالي" / "Total"; `cart-eta` shows a date; `trust-row` visible; `cart-checkout` enabled. |
| T-CART-2 | Tap `cart-qty-plus`, then `cart-qty-minus`. | Quantity 2 then 1; total follows; controls at least 44px. |
| T-CART-3 | Add only a product under the free-delivery threshold (an accessory from `/collections/accessories-1`). | `cart-free-bar` shows the remaining amount = threshold − subtotal. `cart-gap-rail` title contains the same amount. |
| T-CART-4 | From T-CART-3 add the first gap-rail item whose price is at least the gap. | Bar flips to the reached state without a reload. |
| T-CART-5 | Check `cart-promo-toggle`. | Collapsed by default; opens on tap; a wrong code shows an inline message, not a dialog. |
| T-CART-6 | Text of the trust line. | Arabic "دفع آمن ومشفّر", English "Secure, encrypted payment". The word "Shopify" is not shown. |
| T-CHK-1 | Stub `window.open` and capture; tap `cart-checkout`. | Captured URL host is the store domain (or its checkout domain), path contains `/cart/c/` or `/checkouts/`. Nothing is submitted. |
| T-CHK-2 | After T-CHK-1, simulate return (focus event or the app's close callback) with the cart unchanged. | `cart-return-help` visible with a WhatsApp action and the checkout button. |
| T-CHK-3 | Simulate return while the cart query returns `cart: null`. | `cart-return-thanks` visible with an order-tracking action; badge is 0. |
| T-RX-1 | Add `F` with a lens and `rx-yes` (no photo). Open `/cart`. | `cart-rx-reminder` visible in that group; its action opens a `wa.me/9668001248882` URL. No browser dialog appeared during the add. |
| T-PAY-1 | With empty payment config. | `pay-later` and `payment-marks` absent on product and cart; no blank space above the checkout button. |
| T-PAY-2 | Build with test config (one provider, min 100, max 5000). Open `F`, then cart. | `pay-later` shows price / 4 on the product and total / 4 in the cart, 2 decimals, store currency. A product under 100 shows no line. |
| T-ORD-1 | Open `/account/orders`. Submit empty. Then type `1001` and submit with the tracking endpoint stubbed. | Inline validation on empty; with the stub a status card renders; the field stays visible above the keyboard area; reopening the screen pre-fills the last order number. |
| T-ACC-1 | Open the Account tab. | Sections in order: orders, lenses and prescriptions, rewards, branches and booking, help (hotline labelled as in T-BRAND-3), settings. `account-language` present. |
| T-VIS-1 | On Home, Shop, product, Cart, Account: collect computed colours of all visible elements. | No `rgb(91, 8, 11)` (old maroon), `rgb(59, 2, 4)`, `rgb(224, 221, 206)` (old beige) or `rgb(255, 181, 71)` (old amber). |
| T-VIS-2 | All elements with role button, tab, radio, link, checkbox on those screens. | Bounding box at least 44 x 44 px, or the element sits inside a 44px parent that is the click target. |
| T-VIS-3 | Repeat screenshots at 360x740. | `document.scrollingElement.scrollWidth` equals the viewport width on every screen; no text node is clipped (element `scrollWidth` <= `clientWidth` for single-line labels in buttons and chips). |
| T-VIS-4 | Arabic. All text elements. | `letter-spacing` is `normal` or `0px` on every element whose text contains Arabic letters. |
| T-A11Y-1 | Images and icon-only buttons on the five screens. | Each has an accessible name in the page language. |
| T-ERR-1 | Block the Storefront host, open `/home` and `/collections/eyeglasses-all-brands`. | Error state with retry and WhatsApp help; no blank screen; unblocking and tapping retry loads content. |
| T-PERF-1 | Web build with CPU throttling x4, open `/home`. | First product card visible within 6 seconds of navigation; no long task over 1 second after first paint (trace). |

Unit tests added by the packages (run with `npm test`): `src/catalog/visibility.test.ts`, strict cases in a `useProducts` test, `src/home/feed.test.ts` additions, `src/features/watch` snapshot diff, `src/features/fit` verdict bands, `src/features/contactLens` line building, `src/cart` gap sorting, `src/kit` instalment maths.

---

## 9. Owner actions

| # | Action | Blocks |
|---|---|---|
| O1 | Confirm the exact red against Minto's brand sheet. The supplied logo files use `#DC1721`. | Final token value. |
| O2 | Publish collections `end-of-year-sale` and `eoy-sale-featured` to the app's sales channel. Supply a sale video poster (first frame, same ratio as the video), Arabic and English. | Sale grid and tabs on Home; uncropped poster. |
| O3 | Confirm which payment methods the checkout offers in Saudi Arabia (mada, Visa, Mastercard, Apple Pay, STC Pay, Tabby, Tamara, COD), the Tabby and Tamara minimum and maximum order amounts, and supply the official mark artwork. | F4 and the marks in F8 stay hidden until then. |
| O4 | Supply a licensed Mosvita font file if English should use it. | English stays on Tajawal. |
| O5 | Translate option names and values and product types in Shopify (Translate & Adapt) for Arabic. | 3.4 is only partly fixed by the app-side map. |
| O6 | Choose the one lens add-on to tag "الأكثر طلباً". | 5.3. |
| O7 | Confirm whether catalogue prices include VAT, so the cart can say "شامل الضريبة". | 6.3. |
| O8 | Remove the lens add-on product from the gamer collection and keep add-on products out of all customer collections. | Clean data; the app hides them regardless. |
| O9 | Approve the language-change reload (needed for per-language fonts), or choose Almarai for both languages. | 3.3. |
| O10 | UAE store: hotline, WhatsApp, free-delivery threshold and policies are still placeholders in config. | UAE trust row and delivery copy. |
| O11 | After the build: a look on the Samsung with 3-button navigation in both languages, and an iPhone if available. | Sign-off. |
