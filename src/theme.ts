// v2.6.0 design system: tokens mirror the product UI spec (uiux/ui.css). One red (#DD1721), no pink tints,
// warm paper neutrals, Almarai for Arabic and Outfit for Latin and numbers (merged into "Barakat Sans").
export const colors = {
  red: '#DD1721', // the only red: actions, sale, selected
  redPressed: '#DD1721', // owner rule: one red, pressed state is a scale/opacity change, never a darker red
  redSoft: '#F4F2EC', // legacy key: light fill behind red icons is the neutral stage (no pink)
  sale: '#DD1721',
  gold: '#FFC56E', // fill and thin rules only
  goldSoft: '#FFF8EA', // "online only" banner fill
  goldLine: '#F1D9A6',
  goldInk: '#4A3200', // text on goldSoft
  amber: '#FFC56E',
  black: '#111111',
  ink: '#111111',
  text: '#2B2B2B',
  price: '#111111',
  muted: '#6F6C66',
  mutedOnBeige: '#6F6C66',
  bg: '#FAF9F6', // canvas
  canvas: '#FAF9F6',
  card: '#FFFFFF', // paper
  stage: '#F4F2EC', // product image stage, soft fills
  surfaceAlt: '#F4F2EC',
  beige: '#E0DDCE',
  line: '#D9D6CE',
  line2: '#B5B1A6',
  maroon: '#111111', // legacy key
  dark: '#111111', // legacy key
  success: '#1E7A46',
  successBg: '#E6F3EC',
  warn: '#8A5A00',
  warnBg: '#FFF3DC',
  onBrand: '#FFFFFF',
  onBrandSoft: 'rgba(255,255,255,0.86)',
  scrim: 'rgba(17,17,17,0.45)',
  tabby: '#3BFFC1',
  tamara: '#F8D8B8',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
/** One horizontal page margin for every screen. */
export const gutter = 16;
/** Touch targets: every control at least `min`; main call-to-action buttons `primary`. */
export const hit = { min: 44, primary: 52 };
export const type = {
  display: { fontSize: 30, lineHeight: 40 }, // .disp
  h1: { fontSize: 24, lineHeight: 34 },
  h2: { fontSize: 20, lineHeight: 30 },
  title: { fontSize: 17, lineHeight: 26 }, // .h3
  body: { fontSize: 15, lineHeight: 24 },
  caption: { fontSize: 13, lineHeight: 20 }, // .sm
  badge: { fontSize: 11, lineHeight: 16 }, // .mi
};

export const radius = { xs: 6, sm: 10, md: 14, lg: 20, pill: 999 };
/** Elevation 1 (cards on canvas, round icon buttons) and 2 (sheets, toasts), as --e1 / --e2 in the spec. */
export const e1 = { shadowColor: '#111111', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 };
export const e2 = { shadowColor: '#111111', shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 8 }, elevation: 8 };

/** Floating things only: sticky bars, sheets, the try-on tab button. */
export const shadow = {
  shadowColor: '#111111',
  shadowOpacity: 0.1,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
};

/** List cards no longer lift: separation comes from `border`. Kept under its old name. */
export const shadowSoft = {
  shadowColor: '#000',
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
};

/** Hairline border for cards in lists. */
export const border = { borderWidth: 1, borderColor: '#D9D6CE' };

// "Barakat Sans" = Almarai (Arabic) + Outfit (Latin, digits) merged at build time (assets/fonts, see docs/DESIGN-2.6.md).
// Weights: Regular = Almarai 400 + Outfit 400, Medium = 400 + 500, Bold = 700 + 600, ExtraBold = 800 + 600.
export const font = {
  light: 'BarakatSans-Regular',
  regular: 'BarakatSans-Regular',
  medium: 'BarakatSans-Medium',
  bold: 'BarakatSans-Bold',
  black: 'BarakatSans-ExtraBold',
};
