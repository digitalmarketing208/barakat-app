# Barakat Optical app: redesign plan

Date: 29 Nov 2026. Scope: design audit, benchmark, runtime home content, work packages.
Plan only. No source file was changed to produce it.

How this was checked
- Code: read from the repo (Expo SDK 57, RN 0.86, React Navigation tabs + native stack).
- Live homepage: section list taken from the published theme's `templates/index.json` (theme `barakat-theme/main`, read-only through the Shopify Admin connector) and cross-checked against the rendered page. Media URLs below returned HTTP 200 on 29 Nov 2026.
- Not checked: nothing here was run on a device. Every safe-area and status-bar finding comes from reading the code and must be confirmed on the Samsung (3-button navigation) before sign-off.
- Benchmarks (section 3) are from general knowledge of those apps, not a fresh teardown in this session.

---

## 1. Key findings

### 1.1 Why the home looks like the "old Shopify setup"
The app home is a hand-copied snapshot (`src/siteData.ts`, `src/HomeSections.tsx`, `RAILS` in `src/screens/HomeScreen.tsx`). It has drifted from the live site:

| Live site today | App today |
|---|---|
| Hero slide 1 is the End of Year Sale (up to 70%) | Missing. App starts with New Arrivals |
| Sale block with an autoplay video, 6 category tabs and a sale product grid | Missing. No video support at all (`expo-video` and `expo-av` are both absent from `package.json`) |
| Rail order: sunglasses, eyeglasses, new arrivals, kids, gamer, accessories | new arrivals, gamer, eyeglasses, sunglasses, kids, accessories |
| Insurance check call-to-action at the bottom | Missing on home (the Insurance screen exists) |
| English hero files are `barakat-en-*-mobile-v2.jpg` | App requests `barakat-en-*-mobile.jpg` (old file names) |
| Google reviews pulled live (up to 15, rating 4+) | 12 hard-coded reviews |
| Brand strip: 26 logos | 23 hard-coded; `Tom_Ford_17.png` is linked to the Lensme collection on the site but to Tom Ford in the app |

The only runtime-driven pieces today are the product rails (Storefront API) and the offers manifest (`src/offers/manifest.ts`, Shopify page `app-offers`).

### 1.2 Bottom safe area (the Samsung nav-bar bug)
Already correct (use `insets.bottom`): tab bar, `product/StickyBar`, Cart checkout bar, both sheet components, `SearchOverlay`, `spin/PrizeSheet`, Onboarding, Consent, Wishlist, Account, DeleteAccount, SignIn, ReceiptScan.

Same bug still present. These stack screens end their scroll content with a fixed padding and never add the system inset, so with 3-button navigation (48dp) the last button sits flush with or under the bar:

| Screen | File | Current bottom padding |
|---|---|---|
| Booking form | `src/screens/BookingScreen.tsx:115` | 60 |
| Booking success state (2 buttons) | `src/screens/BookingScreen.tsx:99` | 20 |
| Prescription | `src/screens/PrescriptionScreen.tsx:131` | 60 |
| Frame finder | `src/screens/FinderScreen.tsx:127` | 60 |
| Lens guide | `src/screens/LensGuideScreen.tsx:37` | 48 |
| Plans | `src/screens/PlansScreen.tsx:27` | 48 |
| Rewards | `src/rewards/RewardsScreen.tsx:503` | 48 |
| Order tracking | `src/central/OrderTrackScreen.tsx:116` | 48 |
| Qitaf | `src/central/QitafScreen.tsx:71` | 48 |
| Support | `src/central/SupportScreen.tsx:32` | 48 |
| Insurance / Rate us intro | `src/central/WebIntro.tsx:19` | 48 |
| Legal | `src/legal/LegalScreen.tsx:23` (no `bottomPad` passed) | default |
| Spin | `src/spin/SpinScreen.tsx:379` | 40 (logged only, see "do not change") |

Rule to apply everywhere: `paddingBottom = insets.bottom + 24` for scroll content, `insets.bottom + 12` for fixed bars.

Related: `src/screens/TryOnScreen.tsx:416` pads its tray with `insets.bottom + 90`. The screen already sits above the tab bar, so this wastes roughly 70 to 110dp of camera view. Only the 22dp overlap of the centre button needs clearing.

### 1.3 Status bar (likely invisible clock and battery icons)
`App.tsx` sets `<StatusBar style="light" />` once for the whole app. White icons are right over the maroon `TopBar`, but:
- about 20 screens use a white header (`account/kit ScreenHeader`, `auth/kit ScreenHeader`, Cart, Wishlist, Product gallery), so the icons are white on white;
- on Home and More the `TopBar` is inside the scroll view, so once it scrolls away the content runs under the status bar with white icons on a beige background.

### 1.4 Consistency
- Type sizes in use: 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16, 17, 18, 19, 20, 21, 22, 26. No scale in `theme.ts`.
- Screen gutter is 20 on Home, Product, Booking, Finder and 16 on Shop, Cart, More, Branches.
- Three back-button/header implementations (`auth/kit`, `account/kit`, inline in Cart, Wishlist, Product) and two sheet implementations (`discovery/Sheet`, `product/motion Sheet`) with different close-button sizes.
- Hard-coded colours outside the theme: `#fff`, `#FDEBEC`, `rgba(...)` in `auth/kit`, `auth/AccountEntry`, `auth/SignInScreen`, `Navigation`, `TryOnScreen`.
- Every card uses the same `shadow` (elevation 3). Long lists stack many elevated views, which costs frames on low-end Android.
- Red is used for prices, sale tags, links, buttons and icons at once, so the sale price does not stand out.

### 1.5 Touch targets under 44dp
| Element | File | Size |
|---|---|---|
| Wishlist heart on product cards | `src/ui.tsx:273`, `src/screens/WishlistScreen.tsx:169` | 32 (+10 hitSlop, still tight) |
| Cart quantity minus / plus | `src/screens/CartScreen.tsx:445` | 32 |
| Cart suggestion "add" button | `src/product/CartParts.tsx:117` | 36 high |
| Product option chips (colour, size) | `src/screens/ProductScreen.tsx:458` | 40 high |
| Gallery expand | `src/product/Gallery.tsx:311` | 36 |
| Sheet close buttons | `src/discovery/Sheet.tsx:83`, `src/product/motion.tsx:128` | 32 and 34 |
| Saved prescription delete | `src/screens/PrescriptionScreen.tsx:213` | 22 (+12 hitSlop) |
| Eye-health stepper | `src/account/EyeHealthHub.tsx:172` | 34 |
| Address map nudge | `src/address/AddressForm.tsx:243` | 40 |
| Rewards segmented control | `src/rewards/parts.tsx:298` | 40 high |
| "Continue browsing" arrow | `src/discovery/HomePersonal.tsx:122` | 36 |

---

## 2. Screen-by-screen audit

Legend: H hierarchy, S spacing/type, T touch targets, R RTL, E empty/loading/error, A safe area, X accessibility, P low-end performance.

**Home** (`screens/HomeScreen.tsx`, `HomeSections.tsx`, `discovery/HomePersonal.tsx`, `discovery/Promos.tsx`)
- H: Above the fold is header, tagline, search, strap, hero, then four service shortcuts. No product and no sale is visible without scrolling. "Why Barakat" promise cards sit above every product rail.
- S: section titles 21 and 20; captions down to 11.5.
- R: correct (`useDir`, inverted lists). `tileArrow` and hero text follow direction.
- E: rails have skeleton, error and retry. No pull-to-refresh. Reviews use the reviewer name as list key (duplicates would collide).
- A: header scrolls away, see 1.3.
- X: good labels. Auto-rotating strap and hero respect reduce-motion.
- P: `Dimensions.get('window')` read once at module load (wrong after fold/unfold or split screen). Rails mount on timers up to 3.2s, so the footer area pops in late. Hero parallax plus scale on every slide is fine on mid-range, heavy on 2GB devices.

**TopBar** (`TopBar.tsx`)
- H: language toggle takes a permanent header slot although More and onboarding already offer it. Tagline adds 18dp on every tab.
- T: all 44. R and X fine.

**Shared UI** (`ui.tsx`)
- H: price always red; vendor at 10.5.
- T: heart 32.
- E: `ErrorState`, `Empty`, skeletons are good and should be the only ones used.
- P: `ProductCard` is memoised; image width 480 is right.

**Shop** (`screens/ShopScreen.tsx`, `discovery/FilterSheet`, `SortSheet`, `SearchOverlay`)
- H: clear. Sticky tools, applied-filter chips, grid/list toggle.
- E: skeleton, empty, error, pull-to-refresh, end-of-list marker all present. Best-built screen in the app.
- P: module-level `Dimensions` again; column width does not update on rotation or fold.
- X: sheet close buttons 32.

**Product** (`screens/ProductScreen.tsx`, `product/*`, `LensPicker.tsx`)
- H: the lens picker, try-on, prescription, delivery, pickup, booking, WhatsApp, size guide, description and returns are one long column of similar cards. The lens choice (the main up-sell) has no step framing and the two questions appear in the opposite order to how people decide (type first, then prescription).
- S: lens strings are inline Arabic/English ternaries instead of the strings module.
- T: option chips 40, gallery expand 36.
- R: fine. Sale badge handles the RTL percent sign.
- E: loading skeleton, missing, error states present. Lens add-on failure has a website fallback.
- A: sticky bar correct.
- X: lens rows use `accessibilityRole="button"`; they behave as radios.
- Other: the "reviews" block shows branch Google reviews under a product; title it as store reviews so it is not read as reviews of that frame.

**Cart** (`screens/CartScreen.tsx`, `product/CartParts.tsx`)
- H: the fixed bar can stack error, warnings, offline notes, subtotal, discount, after-discount, delivery line and button. On a 640dp-high phone that can cover half the screen.
- T: quantity 32.
- E: empty state with call-to-action and saved items. Good.
- A: correct, including the keyboard case.
- R: swipe-to-remove hint present; check swipe direction feels natural in Arabic.

**Wishlist** (`screens/WishlistScreen.tsx`): fine. Heart 32. Own header instead of the shared one.

**Try-on** (`screens/TryOnScreen.tsx`, `tryon/*`)
- H: tint chips, frame strip and product link compete in the tray. No "add to cart" from the try-on result.
- A: tray over-padded (1.2).
- R: `s.pill` hard-codes `flexDirection: 'row'`. Tint chip row does not scroll (can overflow at 320dp).
- E: permission-denied state present. Camera error shows only a hint pill.
- P: untested on a real device (see CONTEXT.md). Pause the camera whenever the tab is not focused (already done).

**Branches** (`screens/BranchesScreen.tsx`)
- H: good cards. Four equal actions per card; "Directions" should lead.
- T: 52. X: labels present.
- E: empty state present; no skeleton while locating (acceptable, list is local).
- P: the whole list re-renders every 30s (`extraData={now}`); fine at this size.

**Prescription** (`screens/PrescriptionScreen.tsx`): A bug (1.2). Delete target 22. Two-step WhatsApp flow is clear.

**Booking, Finder, Lens guide, Plans** (`screens/*`): A bug (1.2). Booking success state has no bottom inset at all.

**Onboarding** (`onboarding/Onboarding.tsx`): safe area correct, skip present, three slides. Slide 3 asks for notification permission before the user has seen any value; keep "Not now" equally visible (it is).

**Auth** (`auth/*`): safe area correct. Hard-coded colours. `auth/kit ScreenHeader` duplicates `account/kit ScreenHeader`.

**Account / More** (`screens/MoreScreen.tsx`, `account/*`, `auth/AccountSections.tsx`)
- H: More is a 20-row list with the same weight for "Rewards" and "Privacy policy". The tab is really the account hub but is labelled More with a menu icon.
- A: header scrolls away (1.3).

**Rewards** (`rewards/*`): A bug on the main scroll (1.2). Segmented control 40. QR modals are centred, so not affected by the nav bar.

**Central** (`central/*`): A bug on all four (1.2). No `KeyboardAvoidingView` on Order tracking and Qitaf forms; confirm on device that the focused field stays visible.

---

## 3. Benchmark: patterns worth adopting

Only what fits a Saudi optical retailer with branches, free eye tests and a hosted Shopify checkout.

| Area | Pattern | Seen in | Adopt as |
|---|---|---|---|
| Home | Pinned search bar; campaign hero first; a row of category shortcuts directly under it; first product rail within the second screen-height | Namshi, Noon, Lenskart | Pin a compact header with search. Order: hero, sale video block, category tiles, quick actions, rails |
| Home | Content managed remotely; the app is a renderer | Noon, Namshi | Runtime home manifest (section 4) |
| Home | Short muted campaign video inside the feed, never full screen, never with sound | Lenskart, Noon | One video block, rules in 4.4 |
| Home | Countdown on time-limited sales | Noon, Namshi | Show "ends 10 Jan" countdown from the manifest `endsAt` (the offers engine already has a trusted clock) |
| Product | Try-on button on the gallery itself, not lower in the page | Warby Parker, Lenskart | Floating "Try on" pill on the gallery for frames |
| Product | Frame measurements and face-fit shown as a simple diagram | Warby Parker, Zenni | Keep `FrameFit`, move it directly under options |
| Product | Collapsible detail sections | Ace & Tate, Warby Parker | Collapse description, delivery, returns, size guide into accordions; keep lens choice open |
| Lens flow | Step-by-step lens selection with a running total and one primary button | Zenni, Lenskart, Warby Parker | Two labelled steps in `LensPicker` (1 lens type, 2 prescription yes/no + upload), running total already in `StickyBar` |
| Cart | One-line summary bar; details expand on tap | Noon, Namshi | Collapse the cart bar to total + checkout; move notes into the scroll |
| Cart | Free-delivery progress | Noon | Already present (`FreeDeliveryBar`). Keep |
| Search | Recent and trending terms, live results while typing | Namshi, Noon | Already present (`SearchOverlay`). Keep |
| Bottom nav | Five tabs max, labelled; account as its own tab | all | Rename More to Account (person icon). Add a label under the try-on centre button |
| Services | Service shortcuts as a labelled icon grid; loyalty balance visible on home when signed in | Nahdi | Keep `QuickActions`, move below the tiles; show points on the Rewards shortcut when signed in (existing data only) |
| Onboarding | Language first, skip always visible, permission asked with reasons | Namshi, Nahdi | Already in place. No change |

Not adopted: home try-at-home kits (Warby Parker), 3D face scanning (Lenskart), in-app membership upsell banners on every screen, bottom-nav cart tab (the cart icon is already in the header).

---

## 4. Home content driven at runtime

### 4.1 Options considered
| Option | Verdict |
|---|---|
| Fetch and parse the website HTML | No. The storefront answered an automated request with a "Verifying your connection" page during this audit, and HTML structure changes with every theme edit |
| Section Rendering API (`/?sections=...`) | No. Returns theme HTML, needs parsing, breaks on theme changes |
| Public `/collections/<handle>/products.json` | Not needed. Rails already use the Storefront API |
| Storefront metaobjects | Good long-term (form-based editing, native video field) but needs a metaobject definition and the `unauthenticated_read_metaobjects` scope on the Storefront token. Phase 2 |
| **Shopify page `app-home` whose body is JSON, read with the existing Storefront token** | **Recommended.** Identical mechanism to the working `app-offers` page (`src/offers/manifest.ts`): no new token scope, no native change, editable from Shopify admin, per store (Saudi and UAE each have their own page) |

### 4.2 Manifest contract (v1)
Text is carried in both languages so no app release is needed for new copy.

```ts
type L10n = { ar: string; en: string };
type Link = { collection?: string; product?: string; screen?: 'Booking' | 'Insurance' | 'Branches' | 'Rewards' | 'TryOn' | 'Finder'; title?: L10n };
type HomeSection =
  | { type: 'hero'; id: string; slides: { id: string; image: L10n; ratio?: number; link: Link; label: L10n; startsAt?: string; endsAt?: string }[] }
  | { type: 'video'; id: string; video: L10n; videoLow?: L10n; poster: L10n; ratio: number; heading: L10n; sub?: L10n;
      cta?: { label: L10n; link: Link }; tabs?: { label: L10n; collection: string }[]; count?: number; startsAt?: string; endsAt?: string }
  | { type: 'tiles'; id: string; items: { key: string; label: L10n; image: string; link: Link }[] }
  | { type: 'rail'; id: string; collection: string; title: L10n; sub?: L10n; sort?: 'best' | 'new'; limit?: number }
  | { type: 'banner'; id: string; image: L10n; ratio: number; link?: Link }
  | { type: 'builtin'; id: string; key: 'quickActions' | 'personal' | 'promises' | 'brands' | 'reviews' | 'branches' | 'eyeTest' | 'insurance' };
type HomeManifest = { version: 1; updatedAt: string; sections: HomeSection[] };
```

Rules for the loader (`src/home/feed.ts`):
- Order on screen is the order of `sections`. Unknown `type` or `key` is skipped, never an error.
- Accept only `https` URLs on `cdn.shopify.com` or the active store domain. Drop a section whose media fails this check.
- Hide sections outside `startsAt`/`endsAt` using the offers trusted clock (`src/offers/clock.ts`).
- Start-up order: last good manifest from disk, else the bundled `home.default.json`; then fetch in the background and swap only if `updatedAt` changed.
- Refresh on launch, on return to foreground when older than 15 minutes, and on pull-to-refresh.
- Cache key includes `cacheScope()` so the UAE store never shows the Saudi home.
- Malformed JSON or network failure keeps the last good manifest. No page means use the bundled default.

### 4.3 Keeping the page current
The live theme's `templates/index.json` already contains everything the manifest needs. Add `scripts/build-home-manifest.mjs` that converts that file into manifest JSON:
`slider` to `hero`, `bo-eoy-sale` to `video`, `barakat-home-path` to `tiles`, `featured-collection` to `rail`, slim `slider` to `banner`, `brands-list`/`barakat-google-reviews`/`branch-locator`/`bo-eyetest-cta`/`bo-insurance-cta` to `builtin`. Disabled sections and blocks are skipped.
The output is pasted into the `app-home` page (or pushed by a scheduled job later). Updating the page becomes one step in the same routine that changes the theme home.

### 4.4 Video
- Library: `expo-video` (install with `npx expo install expo-video`). The config plugin is only needed for background playback or picture-in-picture, which this feature does not use, so `app.json` stays untouched.
- It is a native module, so video needs a new build. Because `runtimeVersion` follows the app version, an OTA update can reach builds without the module: load it with a guarded `require` (same pattern as `Auto` in `TryOnScreen.tsx`) and fall back to the poster image with the same link.
- Behaviour:
  - muted, looped, no native controls, `contentFit="cover"`, `surfaceType="textureView"` on Android so rounded corners clip correctly;
  - poster (expo-image) shown until the video is ready, and whenever it is not playing;
  - plays only while at least half the block is on screen, the Home tab is focused, the app is in the foreground and the device is online; paused otherwise;
  - never autoplays with reduce-motion on; shows the poster with a play button instead;
  - one player on the home at most; created only after the block first comes near the viewport; released on unmount;
  - `useCaching: true` on the source so a return visit costs no data;
  - use `videoLow` when the window is narrower than 360dp or the connection is cellular.
- Sizes measured for the current sale video: 720p 1.5 MB, 480p 0.85 MB.

### 4.5 Live homepage sections on 29 Nov 2026 (for the fallback snapshot)
Source: published theme `templates/index.json`. Arabic image names are theme image references; the URL form `https://barakatoptical.com.sa/cdn/shop/files/<name>` was confirmed for the hero files.

1. **Announcement strap** (header): "فصل نظارتك تصلك خلال 48 ساعة" to `/collections/all-glasses`; "افحص نظرك الآن مجاناً" to `/pages/eye-test`.
2. **Hero slider** (`slider`, auto-rotate 6s, artwork 5:4). Disabled autumn slide omitted.
   | Slide | Link | Arabic mobile | English mobile |
   |---|---|---|---|
   | End of Year Sale up to 70% | `/collections/end-of-year-sale` | `https://barakatoptical.com.sa/cdn/shop/files/eoy-sale-2026-hero-mobile-ar-v3.png?v=1795606156` | `https://cdn.shopify.com/s/files/1/0620/6888/3755/files/eoy-sale-2026-hero-mobile-en-v3.png?v=1795606156` |
   | New arrivals | `/collections/new-arrivals-all-collections` | `https://barakatoptical.com.sa/cdn/shop/files/barakat-ar-new-arrivals-mobile.jpg?v=1791460264` | `https://cdn.shopify.com/s/files/1/0620/6888/3755/files/barakat-en-new-arrivals-mobile-v2.jpg?v=1791460264` |
   | Free eye test | `/pages/eye-test?view=eye-test&book=1` (app: Booking) | `https://barakatoptical.com.sa/cdn/shop/files/barakat-ar-eye-test-mobile.jpg?v=1791460264` | `https://cdn.shopify.com/s/files/1/0620/6888/3755/files/barakat-en-eye-test-mobile-v2.jpg?v=1791460264` |
   | Gamer series | `/collections/gamer-vision-blue-light-gaming-glasses` | `https://barakatoptical.com.sa/cdn/shop/files/barakat-ar-gamer-mobile.jpg?v=1791460264` | `https://cdn.shopify.com/s/files/1/0620/6888/3755/files/barakat-en-gamer-mobile-v2.jpg?v=1791460264` |
3. **End of Year Sale block** (`bo-eoy-sale`): video + tabs + 20 products.
   - Mobile video (same file for both languages): `https://cdn.shopify.com/videos/c/vp/dc59c453f0b04b768c035158e0ec8566/dc59c453f0b04b768c035158e0ec8566.HD-720p-1.6Mbps-103100697.mp4`
   - Lower rendition: `https://cdn.shopify.com/videos/c/vp/dc59c453f0b04b768c035158e0ec8566/dc59c453f0b04b768c035158e0ec8566.SD-480p-0.9Mbps-103100697.mp4`
   - Stream playlist: `https://cdn.shopify.com/videos/c/vp/dc59c453f0b04b768c035158e0ec8566/dc59c453f0b04b768c035158e0ec8566.m3u8`
   - Desktop video (not for the app): `https://cdn.shopify.com/videos/c/vp/58a0583b8f8b4ba19cdbcd75cf51aacc/58a0583b8f8b4ba19cdbcd75cf51aacc.HD-1080p-4.8Mbps-103100696.mp4`
   - Heading: "تخفيضات نهاية العام حتى 70%" / "End of Year Sale up to 70% off"
   - Sub: "خصومات تلقاها ما تتكرر على أحلى النظارات، سارع قبل ما تخلص الكمية، والعرض لين ١٠ يناير" / "Premium sunglasses and eyeglasses at prices you will not see again. Grab yours before it sells out. Offer ends 10 January."
   - Button: "تسوّق التخفيضات" / "Shop the sale" to `end-of-year-sale`
   - Tabs (label, collection handle): الكل / All `eoy-sale-featured`; شمسية رجالي / Men sunglasses `mens-sunglasses`; شمسية نسائي / Women sunglasses `womens-sunglasses`; نظارات طبية / Eyeglasses `sale-eyeglasses`; أطفال / Kids `boys-sunglasses-all-brands`; ماركات البركات / Barakat brands `barakat-brand-sunglasses`
   - No poster image is configured on the site. One is needed for the app (first frame export, 5:4 or the video's own ratio).
4. **Category tiles** (`barakat-home-path`, "نظارتك، على طريقتك"): same five tiles and images the app already has in `TILES`.
5. **BOGO band** (`bo-bogo-band`, count 40): custom section with no settings in the template. Check on the live page whether it currently renders before adding it to the snapshot.
6. **Product rails** (`featured-collection`), in this order:
   | Heading | Sub | Collection |
   |---|---|---|
   | نظارات شمسية حضورك تحت الشمس | تصفّح إطارات شمسية مختارة من أشهر العلامات | `sunglasses-all-brands` |
   | نظارات طبية بإطلالة تناسبك | إطارات مختارة تجمع الراحة والأناقة لكل يوم | `eyeglasses-all-brands` |
   | وصل حديثًا | اكتشف اختيارات الموسم الجديدة من بركات | `new-arrivals-all-collections` |
   | إطارات مميزة للصغار | راحة وثبات وتصاميم مرحة لأيام مليئة بالحركة | `kids-collections-all-eyeglasses-and-sunglasses` |
   | جهّز نظرتك للجولة القادمة | عدسات برتقالية مصممة لتعكس الضوء الأزرق | `gamer-vision-blue-light-gaming-glasses` |
   | إكسسوارات تكمل أناقتك | تفاصيل عملية تضيف لمسة من الأناقة إلى إطاراتك | `accessories-1` |
   The contact-lens rail exists but is disabled on the site.
7. **Slim banner** (`slider`, one active slide, about 8:1, no link): `https://barakatoptical.com.sa/cdn/shop/files/d61cd30140262670ce2897c507553ce4_0e1cbd87-130d-4707-a0a2-62a9086fce14.png?v=1778567964`
8. **Brands** (`brands-list`, "علاماتنا التجارية و العالمية"): 26 logos. Differences from the app list: two logos without a link (`Brand_Logo_GA_8eb244fe-01ca-4bc1-9fb7-f642194706ec.png`, `Brand_Logo_Cartier_506be168-ebbc-4c81-8e31-6f72b81f599a.png`); Tom Ford now uses `Untitled_design_ab40881e-398a-42c6-8104-2281d13efe1a.png`; `Tom_Ford_17.png` links to `lensme-contact-lens`. Confirm these by eye before copying.
9. **Google reviews** (`barakat-google-reviews`): "آراء عملائنا تعكس جودة منتجاتنا" / "Our customers' reviews reflect the quality of our products", rating 4+, up to 15, loaded live on the site.
10. **Branch locator** (`branch-locator`): app equivalent is `BranchesRail`.
11. **Free eye test call-to-action** (`bo-eyetest-cta`): "فحص نظر مجاني في كل فروع نظارات البركات" to `/pages/eye-test?book=1`.
12. **Insurance call-to-action** (`bo-insurance-cta`): "عندك تأمين طبي؟ تحقق من تغطية نظارتك" to `/pages/insurance-check`.

Disabled on the site and therefore excluded: testimonials, collection list, product tabs by brand, two app blocks, two old sliders.

---

## 5. Design principles and token changes

### 5.1 Principles
1. Products and the current campaign come first. Service shortcuts and trust messages support them, they do not precede them.
2. Red means "act" or "you save". Regular prices are in the text colour; only the sale price, primary buttons and active states are red.
3. One of each: one header, one sheet, one empty/error/skeleton set, one gutter.
4. Arabic first. Minimum body text 14, minimum caption 12, line height 1.5 (already enforced by `T`). 11 only inside badges.
5. Every tappable thing is at least 44dp, primary actions 52dp.
6. Nothing is ever under the system bars: top inset on headers, bottom inset on every bar and every scroll.
7. Calm on cheap phones: one elevation level in lists, no more than one moving element on screen, media sized to the slot.

### 5.2 `src/theme.ts` changes (additive only; no existing key renamed or removed)
```ts
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const gutter = 16;                       // one horizontal page margin
export const hit = { min: 44, primary: 52 };
export const type = {
  display: { fontSize: 26, lineHeight: 38 },    // product price, hero numbers
  h1:      { fontSize: 22, lineHeight: 32 },    // screen and product titles
  h2:      { fontSize: 19, lineHeight: 28 },    // section titles
  title:   { fontSize: 16, lineHeight: 24 },    // card titles, buttons
  body:    { fontSize: 14, lineHeight: 21 },
  caption: { fontSize: 12, lineHeight: 18 },
  badge:   { fontSize: 11, lineHeight: 16 },
};
// colors: add
onBrand: '#FFFFFF', onBrandSoft: 'rgba(255,255,255,0.86)', surfaceAlt: '#F3EFE8',
redSoft: '#FDEBEC', scrim: 'rgba(59,2,4,0.55)', price: '#1E1415', sale: '#DD1721',
// radius: add xs: 6
// shadow: keep; add
export const shadowSoft = { shadowColor: '#3B0204', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 };
```
Other packages must not import the new tokens in this round (they run in parallel). They keep using existing keys and the literal rules written in their acceptance criteria.

---

## 6. Prioritised changes

**P0: must ship before launch**
1. Bottom inset on the 12 stack screens in 1.2 (WP5).
2. Status bar legibility on white headers and on scrolled Home/More (WP1 for headers, WP3 for Home, WP5 for More).
3. Home driven by the `app-home` manifest with the bundled fallback updated to today's site: sale hero, rail order, English v2 hero files, insurance call-to-action (WP2, WP3).
4. Sale video block with poster fallback (WP3; plays once a build containing `expo-video` is installed).

**P1: clearly better, low risk**
5. Touch targets in 1.5 (WP1, WP4, WP5).
6. Pinned compact header with search on Home; pull-to-refresh (WP3).
7. Home order: hero, sale video, tiles, quick actions, rails, then promises and the rest (WP2 default manifest).
8. Price colour rule and soft shadow on list cards (WP1).
9. Lens picker as two labelled steps, radios announced as radios (WP4).
10. Cart bar collapsed to total and checkout, notes moved into the scroll (WP4).
11. Try-on tray padding; try-on pill on the product gallery (WP4).
12. More tab relabelled Account; label under the try-on centre button (WP1).

**P2: after launch**
13. Product page accordions for description, delivery, returns, size guide.
14. Replace module-level `Dimensions.get` with `useWindowDimensions` in Shop and the two motion files.
15. Remove the language toggle from the header (More and onboarding keep it). Needs the owner's OK.
16. Reviews and brands from the manifest instead of the bundle.
17. Metaobject-based manifest (phase 2 of section 4).

---

## 7. Work packages

Five packages, one engineer each, about one hour each. File sets do not overlap. All five can run in parallel: WP1 is additive, and WP2 and WP3 share only the contract in 4.2. Files not listed under any package are not to be edited.

Checks for every package before hand-off: `npm run typecheck`, `npm run lint`, `npm test`, `npx tsx scripts/check-i18n.ts`. Each package then needs a look on the Samsung with 3-button navigation, in Arabic and English.

### WP1: Foundation (tokens, shared primitives, tab bar)
**Owns**
- `src/theme.ts`
- `src/ui.tsx`
- `src/TopBar.tsx`
- `src/Navigation.tsx` (tab bar options only)
- `src/i18n.tsx` (tab labels only)
- `src/account/kit.tsx`
- `src/auth/kit.tsx`
- `src/discovery/Sheet.tsx`
- `src/product/motion.tsx`

**Do**
- Add the tokens in 5.2.
- `ui.tsx`: heart button 44 (visual circle may stay 32 inside a 44 box); `Price` uses the text colour unless there is a compare-at price; list cards use `shadowSoft`; vendor label 11.
- Both `ScreenHeader`s: render `<StatusBar style="dark" />` (expo-status-bar) while the screen is focused, so white headers get dark icons. `TopBar` renders `style="light"` while focused.
- Sheet close buttons 44 in both sheet files.
- Tab bar: More becomes Account (حسابي / Account, person icon); add a text label under the try-on centre button; keep the existing inset maths exactly.
- Replace `#fff` literals in the owned files with `colors.card`.

**Acceptance**
- No existing export of `theme.ts` or `ui.tsx` changes name or signature.
- On a white-header screen (Order tracking) the clock and battery icons are dark and readable; on Shop they are white.
- Tab bar still clears the Android navigation bar in 3-button and gesture modes; 5 labelled tabs in both languages, Home on the right in Arabic.
- Heart, sheet close and tab items measure at least 44dp in the layout inspector.

**Do not change**: route names, `linking.ts`, the tab order logic, `SpinRoute`, push registration, anything in `Navigation.tsx` outside `Tabs()`.

### WP2: Home data layer and fallback snapshot
**Owns**
- `src/home/feed.ts` (new)
- `src/home/types.ts` (new)
- `src/home/home.default.json` (new)
- `src/home/feed.test.ts` (new)
- `src/siteData.ts`
- `src/data/prefetch.json`
- `scripts/build-home-manifest.mjs` (new)

**Do**
- Implement the contract and loader rules in 4.2: `initHome()`, `refreshHome()`, `useHomeFeed()` returning `{ sections, source, refresh }`. Model the fetch, validation and cache on `src/offers/manifest.ts` (page handle `app-home`). The hook starts and refreshes itself; do not edit `src/boot/Boot.tsx`.
- `home.default.json`: today's site from 4.5, in the order of priority 7. Use the 720p URL as `video`, the 480p URL as `videoLow`, and the sale hero artwork as the temporary `poster`.
- `siteData.ts`: fix the English hero file names to the `-v2` files; add the sale slide; keep all existing exports (other screens import `BRANDS`, `REVIEWS`, `GAMER_COLLECTION`, `Go`).
- `prefetch.json`: put `homeRails` in the live order and add `eoy-sale-featured`.
- Script: converts a theme `templates/index.json` given as a file path into manifest JSON on stdout (mapping in 4.3).

**Acceptance**
- Tests cover: valid manifest; unknown section type skipped; non-Shopify media URL dropped; section outside its dates hidden; malformed JSON keeps the previous manifest; missing page returns the bundled default; cache key differs per store.
- With no network on first launch the hook returns the bundled default synchronously.
- Running the script on the current live template yields 4 hero slides, 1 video section with 6 tabs, 6 rails in the live order.

**Do not change**: `src/shopify.ts`, `src/config.ts`, `src/offers/*`, tokens or env names, `eas.json`.

### WP3: Home screen and video
**Owns**
- `src/screens/HomeScreen.tsx`
- `src/HomeSections.tsx`
- `src/home/HomeVideo.tsx` (new)
- `src/home/SaleBlock.tsx` (new)
- `src/discovery/HomePersonal.tsx`
- `src/discovery/Promos.tsx`
- `src/discovery/strings.ts`
- `package.json` and `package-lock.json` (only to add `expo-video` via `npx expo install expo-video`)

**Do**
- Render Home from `useHomeFeed()` (import from `src/home/feed`, types from `src/home/types`; if WP2 has not landed, code against the contract in 4.2). Map each section type to a component; `builtin` keys map to the existing components. Add an insurance call-to-action (reuse `NativeBanner`) that navigates to `Insurance` when `feature('insurance')` is on.
- Pin the header: move `TopBar compact` with the search field out of the scroll view so it stays on screen. Add pull-to-refresh that calls `refresh()` and reloads rails.
- `HomeVideo`: all rules in 4.4, with the guarded `require('expo-video')` and poster fallback.
- `SaleBlock`: heading, sub, countdown to `endsAt`, video, tab chips, product grid of `count` items for the selected tab (reuse `ProductCard` and `useProducts`), button to the sale collection.
- Hero slides come from the manifest; keep the existing native-banner fallback when an image fails.
- Replace the `Later` timers for below-the-fold sections with mount-on-approach (render a section when the scroll position is within one screen of it).
- Gutter 16, section titles 19, captions at least 12 in the owned files. "Continue browsing" arrow 44.

**Acceptance**
- First paint shows header, strap and the sale hero; the sale video block starts within the second screen-height on a 360x780 phone.
- Video is silent, loops, pauses when scrolled off screen, when another tab is selected and when the app is backgrounded; with reduce-motion on, or on a build without the native module, the poster shows and the block still links to the sale.
- Editing the `app-home` page (reorder two rails) changes the app home after pull-to-refresh with no app update.
- Airplane mode on a fresh install shows the bundled home with skeleton or retry on rails, no blank screen.
- Status-bar icons stay readable at every scroll position.
- Arabic: rails scroll from the right, tabs start at the right, all text right-aligned.
- `SpinEntryCard` stays where it is and still renders nothing while the spin is off.

**Do not change**: `app.json`, `app.config.ts`, `eas.json` (no config plugin is needed), `src/spin/*`, `src/ui.tsx`, `src/TopBar.tsx`. A new build and the app-version bump are a release step for the owner, not part of this package.

### WP4: Shop, product, cart, try-on
**Owns**
- `src/screens/ShopScreen.tsx`
- `src/screens/ProductScreen.tsx`
- `src/screens/CartScreen.tsx`
- `src/screens/WishlistScreen.tsx`
- `src/screens/TryOnScreen.tsx`
- `src/LensPicker.tsx`
- `src/product/StickyBar.tsx`
- `src/product/Sections.tsx`
- `src/product/Gallery.tsx`
- `src/product/CartParts.tsx`
- `src/product/strings.ts`
- `src/discovery/SearchOverlay.tsx`
- `src/discovery/FilterSheet.tsx`
- `src/discovery/SortSheet.tsx`

**Do**
- Touch targets to 44: cart quantity buttons, cart suggestion button, product option chips, gallery expand, wishlist heart on its own card.
- Lens picker: step 1 "choose lens type", step 2 "prescription?" with the upload; `accessibilityRole="radio"` inside a `radiogroup`; move inline strings into `product/strings.ts`. Prices and add-on handles unchanged.
- Product: floating "Try on" pill on the gallery for frames; `FrameFit` directly under the options; title the review block as store reviews.
- Cart bar: one row (total + checkout). Errors, warnings and offline notes move to a banner at the top of the scroll area. Bar height at most 120dp plus the inset.
- Try-on: tray padding becomes 34 (no `insets.bottom`); tint chips in a horizontal scroll; result bar follows `row`; add "View product" as a clear button for the selected frame.
- Cart, Wishlist and Product own headers: dark status-bar icons while focused (`<StatusBar style="dark" />` from expo-status-bar).
- Shop: `useWindowDimensions` instead of module-level `Dimensions`.

**Acceptance**
- Checkout, add-to-cart and try-on capture buttons are fully visible and tappable above the system navigation bar in 3-button and gesture modes.
- With the keyboard open on the promo field the field is visible and the checkout bar is hidden (current behaviour kept).
- Adding a frame with a lens still creates the paired lines (`_group`, "For frame") and the lens quantity follows the frame.
- TalkBack reads lens options as "radio button, selected / not selected".
- On a 360x640 phone with a discount and a warning, at least 55% of the cart list height stays visible.

**Do not change**: `src/store.tsx`, `src/shopify.ts`, `src/product/api.ts`, `src/product/discount.ts`, `src/product/cartGroups.ts`, `src/offers/*`, `src/net/cartOps.ts`, checkout URL handling, lens add-on handles and prices, `src/tryon/*` maths.

### WP5: Secondary screens sweep (safe area, targets, consistency)
**Owns**
- `src/screens/BookingScreen.tsx`
- `src/screens/PrescriptionScreen.tsx`
- `src/screens/FinderScreen.tsx`
- `src/screens/LensGuideScreen.tsx`
- `src/screens/PlansScreen.tsx`
- `src/screens/MoreScreen.tsx`
- `src/screens/BranchesScreen.tsx`
- `src/screens/RewardsRoute.tsx`
- `src/rewards/RewardsScreen.tsx` (layout and styles only)
- `src/rewards/parts.tsx` (styles only)
- `src/central/OrderTrackScreen.tsx`
- `src/central/QitafScreen.tsx`
- `src/central/SupportScreen.tsx`
- `src/central/WebIntro.tsx`
- `src/legal/LegalScreen.tsx`
- `src/account/EyeHealthHub.tsx`
- `src/address/AddressForm.tsx`
- `src/auth/AccountEntry.tsx`
- `src/auth/SignInScreen.tsx` (colours only)
- `src/onboarding/Onboarding.tsx` (no flow change)

**Do**
- Every scroll view in the owned files: `paddingBottom: insets.bottom + 24` via `useSafeAreaInsets()` (Booking success state included; Legal passes `bottomPad`).
- More: pin `TopBar` above the scroll view; group rows into cards per section so the list reads as four groups; Rewards card stays first when `feature('rewards')` is on.
- Targets to 44: prescription delete, eye-health stepper, address nudge, rewards segmented control.
- Branches: "Directions" first and filled, the other three actions outlined.
- Forms (Booking, Order tracking, Qitaf, address): confirm on device that the focused field is not hidden by the keyboard; if it is, add `automaticallyAdjustKeyboardInsets` (iOS) and a keyboard-height bottom spacer (Android) as Cart does.
- Replace hard-coded `#FDEBEC` and `rgba(255,255,255,...)` with existing helpers (`tintRed`, `alpha`).

**Acceptance**
- On each of the 12 screens in 1.2 (Spin excluded), scrolling to the end leaves at least 24dp between the last control and the system navigation bar in 3-button mode.
- More: status-bar icons readable at every scroll position.
- No listed control is smaller than 44dp.
- Rewards join, OTP, redeem and QR flows behave exactly as before (same requests, same order).

**Do not change**: `src/auth/session.ts`, `src/auth/AuthProvider.tsx`, `src/auth/vault.ts`, `src/rewards/rewardsApi.ts`, `src/rewards/redeemApi.ts`, `src/rewards/session.ts`, `src/rewards/RedeemWallet.tsx` logic, `src/central/api.ts`, `src/push/*`, booking and Qitaf request payloads.

---

## 8. Not to be changed by any package
- Spin wheel stays OFF. No edits under `src/spin/`. The Spin screen's bottom padding (40, no inset) is logged here for whoever enables it later.
- `src/auth/session.ts` login logic, `src/auth/vault.ts`, Shopify sign-in configuration.
- Shopify tokens and env names, `eas.json`, `.env*`.
- `app.json`, `app.config.ts`, anything under `locales/`, native permissions, RTL native flags (`index.ts`).
- Rewards and Spin API contracts (`docs/CONTRACT-v1.3.md`), push payloads.
- `src/shopify.ts`, `src/store.tsx`, `src/config.ts`, `src/linking.ts`, `App.tsx`, `src/boot/*`.
- The 800 124 8882 hotline / WhatsApp number in `config.ts`.

## 9. Owner actions outside the packages
1. Create the Shopify page `app-home` (hidden from navigation) in the Saudi store and paste the JSON produced by `scripts/build-home-manifest.mjs`. Same for the UAE store when it opens.
2. Export a poster image for the sale video and upload it to Shopify Files.
3. Bump the app version and make a new Android build so `expo-video` is included; until then the video block shows its poster.
4. Decide on item 15 (language toggle out of the header).
5. Check items flagged "confirm by eye" in 4.5 (BOGO band, brand logo links).
