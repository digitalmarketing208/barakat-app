# Design system in code (v2.6.0, 23 Dec 2026)

Source of truth: the product UI kit (`uiux/ui.css`, `SPEC.md`, `DESIGN-NOTES.md`, app screens `out/screens/app/*.html`).

## Tokens (`src/theme.ts`)
- One red `#DD1721` for actions, sale and selection. No pink tints, no maroon, no darker pressed red (press = scale).
- Neutrals: canvas `#FAF9F6`, paper `#FFFFFF`, stage `#F4F2EC`, lines `#D9D6CE` / `#B5B1A6`, ink `#111111`, text `#2B2B2B`, muted `#6F6C66`.
- Status: ok `#1E7A46` on `#E6F3EC`, warn `#8A5A00` on `#FFF3DC`, online-only banner `#FFF8EA` with a `#F1D9A6` line.
- Radii 6 / 10 / 14 / 20 / pill. Elevation `e1` (cards on canvas, round buttons) and `e2` (sheets, toasts).
- Type: display 30/40, h1 24/34, h2 20/30, h3 17/26, body 15/24, small 13/20, micro 11/16.

## Font
"Barakat Sans" = Almarai (Arabic) + Outfit (Latin, digits) merged into one family, so React Native renders the design's
pairing without switching fonts per run. Files: `assets/fonts/BarakatSans-{Regular,Medium,Bold,ExtraBold}.ttf`
(Almarai 400/400/700/800 + Outfit 400/500/600/600, both SIL OFL). Loaded in `App.tsx` from `src/fonts.ts`.
Rebuild: `python3 docs/tools/mergefonts.py assets/fonts` (fontTools).

## Icons
`src/kit/Icon.tsx` is generated from the kit's icon set (24 grid, 1.75 stroke). `src/kit/Ion.tsx` keeps the old
`Ionicons` API and maps each name to the design icon; names with no equivalent (brand logos) still use Ionicons.

## Shared components (`src/ui.tsx`)
`Button` (52 high, 14 radius; `small` 44/12; primary, secondary, dark, white), `IconButton`, `AppBar`, `Tag`, `BetaTag`,
`TextLink`, `Chip` (36 pill in a 44 touch box), `SectionHeader`, `ProductCard` (4:3 stage, heart on the reading-start
corner, sale tag and try-on button on the reading-end side, brand, name, price, 4 payments, size pill, swatches),
`ProductRow`, `Price`, `SizePill`, `Empty`, `ErrorState`, `BrandSwitch`. `TopBar` is the home header; the tab bar is in
`src/Navigation.tsx` (Home, Shop, Eye test, Cart, Account).

## Try-on
- Frame try-on is ON by default (`TRYON_V2`). Assets: `TRYON_ASSETS_URL` in `src/config.ts` (tryon-app-manifest.json on Shopify Files).
  `src/tryon/index.ts` answers `hasTryOn(handle)`; cards and the product page show the try-on only where an asset exists,
  otherwise the product page pill offers "try it in a branch". `EXPO_PUBLIC_TRYON=0` switches it off.
- Coloured-lens try-on is ON by default for Lensme (`LENS_TRYON`); `EXPO_PUBLIC_LENS_TRYON=0` switches it off.
- Both carry the Beta tag.

## Visual check
`docs/tools/compare.py` renders the Expo web build at 390x844 next to each design PNG (see CHANGES-2.6.0.md for the result).
